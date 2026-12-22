import { isUsableTarget } from "./targeting.js";

// FSRS-4.5 / FSRS-5 inspired DSR (Difficulty, Stability, Retrievability) scheduler
// tailored for game-based productive vocabulary acquisition:
// - Separate incidental exposure vs. productive recall (Uchihara et al. 2019; ILH Plus)
// - Same-day micro-requeue after Again/Hard (FSRS-5 short-term dynamics)
// - Retrievability-prioritized due queue & leech detection
// - Anti-interference daily queue (Tinkham 1993/1997; Waring 1997)

export const FSRS_DEFAULTS = {
  requestRetention: 0.9,
  maxIntervalDays: 180,
  overloadThreshold: 35,
  // Simplified FSRS-4.5 calibrated weights
  w: {
    initStability: [0.4, 0.9, 2.3, 6.0], // Again, Hard, Good, Easy
    initDifficulty: [7.2, 6.0, 4.9, 3.3],
    factor: 19 / 81,
    decay: -0.5,
  },
};

const DAY_MS = 24 * 60 * 60 * 1000;

export function createCard(vocabId, now = Date.now()) {
  return {
    id: vocabId,
    state: "new", // new | learning | review | relearning
    difficulty: 5.0,
    stability: 0,
    reps: 0,
    lapses: 0,
    lastReview: null,
    due: now,
    writtenMastery: 0,
    spokenMastery: 0,
    needsVoice: false,
    bestSentence: "",
    lastRecast: "",
    // Science-backed encounter & micro-requeue tracking
    exposures: 0,
    receptiveHits: 0,
    productiveHits: 0,
    lastExposure: null,
    sameDayDue: false,
    history: [], // last 8 grades
    // 5-day cohort tracking
    cohortWeek: null,
    introducedDay: null,
    targetTrack: null, // "lab" | "cafe" | "dorm"
    source: "curriculum", // "curriculum" | "lookup"
  };
}

export function normalizeCard(card, vocabId = "") {
  const base = createCard(card?.id || vocabId);
  if (!card || typeof card !== "object") return base;
  return {
    ...base,
    ...card,
    id: card.id || base.id,
    exposures: Number(card.exposures || 0),
    receptiveHits: Number(card.receptiveHits || 0),
    productiveHits: Number(card.productiveHits || 0),
    lastExposure: card.lastExposure ?? null,
    sameDayDue: Boolean(card.sameDayDue),
    history: Array.isArray(card.history) ? card.history.slice(-8) : [],
    cohortWeek: card.cohortWeek ?? null,
    introducedDay: card.introducedDay ?? null,
    targetTrack: card.targetTrack ?? null,
    source: card.source || "curriculum",
  };
}

export function retrievability(card, now = Date.now()) {
  if (!card || !card.lastReview || card.stability <= 0) return 0;
  const elapsedDays = Math.max(0, (now - card.lastReview) / DAY_MS);
  const { factor, decay } = FSRS_DEFAULTS.w;
  return Math.pow(1 + (factor * elapsedDays) / card.stability, decay);
}

export function computeInterval(stability, retention = FSRS_DEFAULTS.requestRetention) {
  const { factor, decay } = FSRS_DEFAULTS.w;
  const raw = (stability / factor) * (Math.pow(retention, 1 / decay) - 1);
  return Math.min(FSRS_DEFAULTS.maxIntervalDays, Math.max(1, Math.round(raw)));
}

export function isLeech(card) {
  if (!card) return false;
  return Number(card.lapses || 0) >= 3 || (Number(card.reps || 0) >= 3 && Number(card.difficulty || 0) >= 8.0);
}

export function memoryStage(card) {
  if (!card) return "new";
  const reps = Number(card.reps || 0);
  const exposures = Number(card.exposures || 0);
  const stab = Number(card.stability || 0);
  const lapses = Number(card.lapses || 0);
  if (reps === 0 && exposures === 0) return "new";
  if (reps === 0) return "seen";
  if (card.state === "relearning" || stab < 2.0 || (lapses > 0 && stab < 4.0)) return "shaky";
  if (stab >= 21.0 || (stab >= 12.0 && lapses === 0)) return "mastered";
  return "solid";
}

// Logs an incidental or choice-click encounter WITHOUT falsely inflating productive stability.
export function recordExposure(card, { receptive = false, now = Date.now() } = {}) {
  const c = normalizeCard(card, card?.id);
  c.exposures += 1;
  if (receptive) c.receptiveHits += 1;
  c.lastExposure = now;
  return c;
}

/**
 * Productive recall review (typed or spoken reply verified by Judge).
 * Grade: 1 = Again, 2 = Hard, 3 = Good, 4 = Easy
 * mode: "text" | "voice"
 */
export function reviewCard(card, grade, mode = "text", now = Date.now()) {
  const c = normalizeCard(card, card?.id);
  const g = Math.max(1, Math.min(4, Math.round(grade)));
  const idx = g - 1;
  const elapsedDays = c.lastReview ? Math.max(0, (now - c.lastReview) / DAY_MS) : Infinity;
  const sameDayRepeat = c.state !== "new" && elapsedDays < 0.5;

  c.reps += 1;
  c.exposures += 1;
  c.lastExposure = now;
  if (g >= 2) c.productiveHits += 1;
  c.history = [...c.history, g].slice(-8);

  if (c.state === "new") {
    c.stability = FSRS_DEFAULTS.w.initStability[idx];
    c.difficulty = FSRS_DEFAULTS.w.initDifficulty[idx];
    c.state = g === 1 ? "relearning" : "review";
    if (g === 1) c.lapses += 1;
  } else if (sameDayRepeat) {
    // FSRS-5 inspired short-term adjustment: prevent runaway difficulty/stability
    // when the player practices a word again within the same day.
    const deltaD = (3 - g) * 0.25;
    c.difficulty = Math.max(1, Math.min(10, c.difficulty + deltaD));
    if (g === 1) {
      c.lapses += 1;
      c.state = "relearning";
      c.stability = Math.max(0.35, c.stability * 0.55);
    } else if (g === 2) {
      c.state = "review";
      c.stability = Math.min(FSRS_DEFAULTS.maxIntervalDays, Math.max(0.6, c.stability * 1.05));
    } else {
      c.state = "review";
      const mult = g === 4 ? 1.25 : 1.12;
      c.stability = Math.min(FSRS_DEFAULTS.maxIntervalDays, Math.max(1.0, c.stability * mult));
    }
  } else {
    const r = Math.max(0.05, Math.min(1, retrievability(c, now)));
    // Difficulty update (mean-reverting)
    const deltaD = (3 - g) * 0.65;
    c.difficulty = Math.max(1, Math.min(10, c.difficulty + deltaD * 0.85));

    if (g === 1) {
      c.lapses += 1;
      c.state = "relearning";
      c.stability = Math.max(0.35, c.stability * 0.35);
    } else {
      c.state = "review";
      const hardPenalty = g === 2 ? 0.78 : 1.0;
      const easyBonus = g === 4 ? 1.32 : 1.0;
      const growth =
        1 +
        (11 - c.difficulty) *
          0.16 *
          Math.pow(Math.max(0.4, c.stability), -0.18) *
          (1 + (1 - r) * 1.4) *
          hardPenalty *
          easyBonus;
      c.stability = Math.min(FSRS_DEFAULTS.maxIntervalDays, c.stability * Math.max(1.12, growth));
    }
  }

  // Same-day micro-requeue: bring missed or hard words back 1-2 scenes later.
  c.sameDayDue = g <= 2;

  const days = g === 1 ? 0.15 : computeInterval(c.stability);
  c.lastReview = now;
  c.due = now + days * DAY_MS;

  // Separate written vs spoken mastery
  if (g >= 2) {
    if (mode === "voice") {
      c.spokenMastery = Math.min(5, c.spokenMastery + (g >= 3 ? 1 : 0.5));
      c.writtenMastery = Math.min(5, c.writtenMastery + 0.25);
      c.needsVoice = false;
    } else {
      c.writtenMastery = Math.min(5, c.writtenMastery + (g >= 3 ? 1 : 0.5));
      if (c.spokenMastery < 1) c.needsVoice = true;
    }
  } else {
    if (mode === "voice") c.spokenMastery = Math.max(0, c.spokenMastery - 0.5);
    else c.writtenMastery = Math.max(0, c.writtenMastery - 0.5);
  }

  return c;
}

// Prioritize same-day requeues first, then lowest current retrievability R(t).
export function getDueCards(cardsMap, now = Date.now()) {
  return Object.values(cardsMap || {})
    .map((c) => normalizeCard(c))
    .filter((c) => c.sameDayDue || (c.state !== "new" && c.due <= now))
    .sort((a, b) => {
      if (a.sameDayDue !== b.sameDayDue) return a.sameDayDue ? -1 : 1;
      return retrievability(a, now) - retrievability(b, now);
    });
}

export function getUpcomingForecast(cardsMap, days = 7, now = Date.now()) {
  const buckets = Array.from({ length: days }, (_, i) => ({
    dayOffset: i,
    label: i === 0 ? "Now" : i === 1 ? "Tmrrw" : `+${i}d`,
    count: 0,
  }));
  for (const raw of Object.values(cardsMap || {})) {
    const c = normalizeCard(raw);
    if (c.state === "new" && !c.sameDayDue) continue;
    if (c.sameDayDue || c.due <= now) {
      buckets[0].count += 1;
      continue;
    }
    const diffDays = Math.ceil((c.due - now) / DAY_MS);
    if (diffDays >= 1 && diffDays < days) {
      buckets[diffDays].count += 1;
    } else if (diffDays <= 0) {
      buckets[0].count += 1;
    }
  }
  return buckets;
}

export function getMemorySummary(cardsMap, now = Date.now()) {
  const stages = { new: 0, seen: 0, shaky: 0, solid: 0, mastered: 0 };
  let leeches = 0;
  let sameDayDue = 0;
  let dueNow = 0;
  let rSum = 0;
  let rCount = 0;
  for (const raw of Object.values(cardsMap || {})) {
    const c = normalizeCard(raw);
    const st = memoryStage(c);
    stages[st] = (stages[st] || 0) + 1;
    if (isLeech(c)) leeches += 1;
    if (c.sameDayDue) sameDayDue += 1;
    if (c.sameDayDue || (c.state !== "new" && c.due <= now)) dueNow += 1;
    if (c.state !== "new" && c.lastReview && c.stability > 0) {
      rSum += retrievability(c, now);
      rCount += 1;
    }
  }
  return {
    stages,
    leeches,
    sameDayDue,
    dueNow,
    avgRetrievability: rCount ? Math.round((rSum / rCount) * 100) : 0,
  };
}

/**
 * Pick today's new target words (default: 4 academic + 16 casual),
 * obeying anti-overload & anti-interference (no two same root verbs or
 * overcrowded same-theme/same-POS clusters in one day).
 */
export function buildDailyNewQueue({
  vocab,
  cardsMap,
  overdueCount,
  preferredThemes = [],
  academicTarget = 4,
  casualTarget = 16,
  seed = 1,
}) {
  const factor = overdueCount > FSRS_DEFAULTS.overloadThreshold ? 0.5 : 1;
  const needAcad = Math.max(1, Math.round(academicTarget * factor));
  const needCasual = Math.max(4, Math.round(casualTarget * factor));

  const usedRoots = new Set();
  const themePosCounts = new Map();
  const seen = new Set(Object.keys(cardsMap || {}));

  // Deterministic pseudo-random helper
  let s = (seed * 1664525 + 1013904223) >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const scoreItem = (item) => {
    let sc = rand() * 1.5;
    if (preferredThemes.includes(item.macro_theme)) sc += 2.2;
    if (item.kind === "phrasal_verb" || item.kind === "idiom") sc += 0.6;
    if (item.level === "C1") sc += 0.4;
    if (item.definition && !/^Unit\s+\d+\s*:/i.test(item.definition)) sc += 0.35;
    return sc;
  };

  const pick = (pool, count, kindQuotas = null) => {
    const sorted = pool
      .filter((it) => !seen.has(it.id))
      .map((it) => ({ it, sc: scoreItem(it) }))
      .sort((a, b) => b.sc - a.sc)
      .map((x) => x.it);

    const out = [];
    const quotaLeft = kindQuotas ? { ...kindQuotas } : null;

    // Pass 1: respect kind quotas, unique roots, and theme+POS anti-interference cap (max 2).
    for (const it of sorted) {
      if (out.length >= count) break;
      const r = (it.root || it.lookup || "").toLowerCase();
      if (r && usedRoots.has(r)) continue;
      const tpKey = `${it.macro_theme || "core_mixed"}|${it.pos || it.kind}`;
      if (it.kind === "word" && (themePosCounts.get(tpKey) || 0) >= 2) continue;
      if (quotaLeft) {
        const k = it.kind;
        if ((quotaLeft[k] ?? 0) <= 0) continue;
        quotaLeft[k] -= 1;
      }
      out.push(it);
      seen.add(it.id);
      if (r) usedRoots.add(r);
      themePosCounts.set(tpKey, (themePosCounts.get(tpKey) || 0) + 1);
    }

    // Pass 2: fill remainder ignoring quotas (still keeping unique roots).
    for (const it of sorted) {
      if (out.length >= count) break;
      if (seen.has(it.id)) continue;
      const r = (it.root || it.lookup || "").toLowerCase();
      if (r && usedRoots.has(r)) continue;
      out.push(it);
      seen.add(it.id);
      if (r) usedRoots.add(r);
    }
    return out;
  };

  const eligible = vocab.filter(isUsableTarget);
  const acadPool = eligible.filter((v) => v.mode_bucket === "academic");
  const casualPool = eligible.filter((v) => v.mode_bucket === "casual" || v.mode_bucket === "mixed");

  const acad = pick(acadPool, needAcad, { word: 2, phrase: 1, phrasal_verb: 1, idiom: 0 });
  const casual = pick(casualPool, needCasual, { word: 8, phrase: 2, phrasal_verb: 4, idiom: 2 });

  return {
    academic: acad.map((x) => x.id),
    casual: casual.map((x) => x.id),
    overloaded: factor < 1,
  };
}

export function gradeFromAttempt(attemptNumber, usedHint, passed, registerOk) {
  if (!passed) return 1; // Again (after 4 failed attempts or force-reveal)
  if (usedHint || attemptNumber >= 3) return 2; // Hard
  if (attemptNumber === 1 && registerOk) return 4; // Easy
  return 3; // Good
}

// 5-day cohort planner: 20 new words / 5 days = 4 words/day (7 lab + 5 cafe + 8 dorm).
// Evening dorm words walk sequentially through Idioms in Use units 3..62.
export function buildFiveDayCohort({
  vocab,
  cardsMap = {},
  weekNumber = 1,
  startUnit = 3,
  excludeIds = [],
  seed = 1,
}) {
  const seen = new Set([...Object.keys(cardsMap || {}), ...excludeIds]);
  const usedRoots = new Set();
  const unitCursor = 3 + ((startUnit - 3) % 60);

  let s = ((seed + weekNumber * 997) * 1664525 + 1013904223) >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const eligible = vocab.filter(isUsableTarget);
  const CAFE_AVOID_RE = /\b(kill|injure|vehicle|plough|murder|arrest|prison|weapon|bomb|war|drug|blood)\b/i;

  const pickTrack = (track, count, { preferUnit = false, quotas = null } = {}) => {
    const pool = eligible
      .filter((v) => {
        if (seen.has(v.id) || v.scene_track !== track) return false;
        // Skip meta-grammar units (Unit 1-2: "What are idioms / phrasal verbs?") for topic lessons.
        if (preferUnit && v.unit != null && Number(v.unit) <= 2) return false;
        if (track === "cafe" && CAFE_AVOID_RE.test(`${v.term || ""} ${v.definition || ""}`)) return false;
        return true;
      })
      .map((v) => {
        let sc = rand() * 1.1;
        if (v.definition) sc += 0.15;
        if (v.level === "B2" || v.level === "C1" || v.level === "B2-C1") sc += 0.35;
        if (v.level === "B1" || v.level === "B1-B2") sc += 0.25;
        if (v.level === "A1") sc -= 0.7;
        if (v.level === "A2") sc -= 0.4;
        if (preferUnit && v.unit != null && Number(v.unit) >= 3) {
          const dist = Math.abs(Number(v.unit) - unitCursor);
          if (dist <= 2) sc += 1.6;
          else if (dist <= 5) sc += 0.7;
        }
        return { v, sc };
      })
      .sort((a, b) => b.sc - a.sc)
      .map((x) => x.v);

    const out = [];
    const quotaLeft = quotas ? { ...quotas } : null;
    const usedWordPos = new Set();

    // Pass 1: honor balanced kind quotas (words + phrases + phrasal verbs + idioms).
    for (const v of pool) {
      if (out.length >= count) break;
      const root = (v.root || v.lookup || "").toLowerCase();
      if (root && usedRoots.has(root)) continue;
      if (quotaLeft && (quotaLeft[v.kind] ?? 0) <= 0) continue;
      const pos = String(v.pos || "").toLowerCase().trim();
      if (v.kind === "word" && pos && usedWordPos.has(pos) && pool.length > count * 4) continue;
      out.push(v);
      seen.add(v.id);
      if (root) usedRoots.add(root);
      if (quotaLeft) quotaLeft[v.kind] -= 1;
      if (v.kind === "word" && pos) usedWordPos.add(pos);
    }
    // Pass 2: fill any remaining slots while keeping unique roots.
    if (out.length < count) {
      for (const v of pool) {
        if (out.length >= count) break;
        if (seen.has(v.id)) continue;
        const root = (v.root || v.lookup || "").toLowerCase();
        if (root && usedRoots.has(root)) continue;
        out.push(v);
        seen.add(v.id);
        if (root) usedRoots.add(root);
      }
    }
    return out;
  };

  const lab = pickTrack("lab", 7, { quotas: { word: 3, phrasal_verb: 2, phrase: 1, idiom: 1 } });
  const cafe = pickTrack("cafe", 5, { quotas: { word: 2, phrase: 1, phrasal_verb: 1, idiom: 1 } });
  const dorm = pickTrack("dorm", 8, { preferUnit: true, quotas: { word: 3, phrasal_verb: 2, idiom: 2, phrase: 1 } });

  const split = [
    { lab: [lab[0], lab[1]], cafe: [cafe[0]], dorm: [dorm[0]] },
    { lab: [lab[2]], cafe: [cafe[1]], dorm: [dorm[1], dorm[2]] },
    { lab: [lab[3], lab[4]], cafe: [cafe[2]], dorm: [dorm[3]] },
    { lab: [lab[5]], cafe: [cafe[3]], dorm: [dorm[4], dorm[5]] },
    { lab: [lab[6]], cafe: [cafe[4]], dorm: [dorm[6], dorm[7]] },
  ];

  const days = split.map((d) => ({
    lab: d.lab.filter(Boolean).map((v) => v.id),
    cafe: d.cafe.filter(Boolean).map((v) => v.id),
    dorm: d.dorm.filter(Boolean).map((v) => v.id),
  }));

  return {
    weekNumber,
    startUnit: unitCursor,
    totalWords: days.reduce((acc, d) => acc + d.lab.length + d.cafe.length + d.dorm.length, 0),
    days,
  };
}

// Selects previously learned or user-saved lookup words for effortless recycling inside choice beats.
export function getRecycleWordsForChoices({
  cardsMap = {},
  vocabById,
  currentDay = 1,
  excludeIds = [],
  count = 2,
  now = Date.now(),
}) {
  const excluded = new Set(excludeIds);
  const cands = [];
  for (const raw of Object.values(cardsMap || {})) {
    const c = normalizeCard(raw);
    if (excluded.has(c.id)) continue;
    const isEarlier = c.introducedDay != null && c.introducedDay < currentDay;
    const isLookup = c.source === "lookup";
    if (!isEarlier && !isLookup) continue;
    const v = vocabById?.get(c.id);
    if (!v || !isUsableTarget(v)) continue;
    const r = c.lastReview ? retrievability(c, now) : 0.85;
    const needsExposure = c.exposures < 8 || (r >= 0.72 && r <= 0.98) || c.sameDayDue;
    if (!needsExposure) continue;
    cands.push({ v, c, score: (c.sameDayDue ? 2 : 0) + (isLookup ? 1 : 0) + (1 - r) });
  }
  cands.sort((a, b) => b.score - a.score);
  return cands.slice(0, count).map((x) => x.v);
}

// Picks urgent due review word(s) for composed beats in Week 2+.
export function getDueReviewWordsForComposedBeat({
  cardsMap = {},
  vocabById,
  track = null,
  currentDay = 1,
  excludeIds = [],
  count = 1,
  now = Date.now(),
}) {
  const excluded = new Set(excludeIds);
  const due = getDueCards(cardsMap, now).filter((c) => {
    if (excluded.has(c.id)) return false;
    if (c.introducedDay != null && c.introducedDay >= currentDay && !c.sameDayDue) return false;
    const v = vocabById?.get(c.id);
    return Boolean(v && isUsableTarget(v));
  });
  const trackMatches = track ? due.filter((c) => vocabById.get(c.id)?.scene_track === track) : due;
  const picked = (trackMatches.length ? trackMatches : due).slice(0, count);
  return picked.map((c) => vocabById.get(c.id)).filter(Boolean);
}
