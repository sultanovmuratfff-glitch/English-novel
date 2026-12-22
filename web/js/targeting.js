// Context-aware, anti-interference target word selection.
// Filters unusable dictionary entries, prevents semantic-set clustering
// (Tinkham 1993/1997; Waring 1997), and fades cues by FSRS memory stage.

const STRICT_BAD_TERM = /[.!?…,;:]/;
const UNIT_DEF_RE = /^Unit\s+\d+\s*:/i;

const CONTEXT_KEYWORD_THEMES = [
  [/\b(kitchen|cafe|café|coffee|bakery|lunch|restaurant|pub|food|market)\b/, "food_cafes_social"],
  [/\b(lab|laboratory|library|lecture|conference|seminar|study|server)\b/, "academic_argumentation"],
  [/\b(lab|laboratory|code|server|cluster|device|comput\w*)\b/, "work_lab_code"],
  [/\b(gym|pool|beach|surf|trail|ski|climb|hike|hiking)\b/, "health_sport_body"],
  [/\b(bank|lease|contract|admin|grant|bureaucra\w*|supermarket)\b/, "money_rules_bureaucracy"],
  [/\b(dorm|dormitory|laundry|hallway|kitchen|lounge)\b/, "home_dorm_clothing"],
  [/\b(park|garden|conservatory|beach|lookout|ridge|trail|mountain|rooftop|balcony|ocean|coast)\b/, "nature_nz_weather"],
];

// Extra theme hints derived from who is in the scene (their job / personality).
const CHARACTER_KEYWORD_THEMES = [
  [/\b(surf\w*|ocean|marine|tide|wave|coast\w*|sail\w*|boat\w*)\b/, "nature_nz_weather"],
  [/\b(professor|lecturer|supervisor|faculty|dean|thesis|seminar)\b/, "academic_argumentation"],
  [/\b(comput\w*|program\w*|software|data|machine learning|algorithm\w*|lab|math\w*|physic\w*|engineer\w*|scientist)\b/, "work_lab_code"],
  [/\b(chef|cook\w*|barista|café|cafe|coffee|bakery|restaurant|pub|bartender|food|tea)\b/, "food_cafes_social"],
  [/\b(design\w*|artist|illustrat\w*|musician|writer|film|photo\w*|dance\w*|theatre|poet)\b/, "emotions_relationships"],
  [/\b(coach|fitness|climb\w*|hike\w*|hiking|ski\w*|sport\w*|trainer|gym|runner|cycl\w*)\b/, "health_sport_body"],
  [/\b(bank\w*|financ\w*|account\w*|estate|rental|lawyer|legal|admin\w*|clerk|grant|bureau\w*|insur\w*)\b/, "money_rules_bureaucracy"],
  [/\b(dorm|resident|caretaker|neighbour|neighbor|landlord|ra)\b/, "home_dorm_clothing"],
];

export function cleanDefinition(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (UNIT_DEF_RE.test(s)) return "";
  return s;
}

export function hasUsableDefinition(v) {
  return Boolean(cleanDefinition(v?.definition));
}

function unitTag(v) {
  const s = String(v?.definition || "").trim();
  const m = s.match(/^Unit\s+\d+/i);
  return m ? m[0].toLowerCase() : "";
}

export function isUsableTarget(v) {
  if (!v || typeof v.term !== "string") return false;
  const t = v.term.trim();
  if (t.length < 2) return false;
  // Sentence-like or fragmentary phrase-list entries ("He came into the room.",
  // "What kind of music do you") are not usable as target vocabulary.
  if (/^[A-Z]/.test(t)) return false;
  if (STRICT_BAD_TERM.test(t)) return false;
  if (/\betc\b/i.test(t)) return false;
  if (t.split(/\s+/).length > 7) return false;
  if (!/[a-z]/i.test(t)) return false;
  // Homograph index numbers ("can2", "wind1"), slash fragments ("around/round"),
  // OCR artifacts ("leftovers n food...", "i-n the lon~..."), prices/numbers.
  if (/^[a-z]+\d+$/i.test(t)) return false;
  if (/^[a-z]+\/[a-z]+$/i.test(t)) return false;
  if (/[€$£%~]|\d/.test(t)) return false;
  if (/\b(n|v|adj|adv)\s+[a-z]{2,}\s+[a-z]{2,}/i.test(t)) return false;
  if (/\b[a-z]-[a-z]\b/i.test(t)) return false;
  return true;
}

export function characterThemes(character) {
  if (!character) return [];
  const hay = `${character.role || ""} ${character.personality || ""} ${character.english_style || ""}`.toLowerCase();
  const themes = new Set();
  for (const [re, theme] of CHARACTER_KEYWORD_THEMES) {
    if (re.test(hay)) themes.add(theme);
  }
  return [...themes];
}

export function contextThemesForLocation(loc, character = null) {
  const themes = new Set((loc?.macro_themes || []).filter(Boolean));
  const hay = `${loc?.id || ""} ${loc?.name || ""}`.toLowerCase().replace(/_/g, " ");
  for (const [re, theme] of CONTEXT_KEYWORD_THEMES) {
    if (re.test(hay)) themes.add(theme);
  }
  // Character personality adds a relevant flavour without dominating register.
  for (const theme of characterThemes(character)) themes.add(theme);
  if (!themes.size) themes.add("core_mixed");
  return [...themes];
}

const MEDICAL_TERM_RE = /\b(hospital|clinic|medicine|medication|doctor|nurse|surgery|surgical|symptom|illness|disease|patient|ambulance|prescription|pill|pharmacy|dental|dentist|fever|cough|infection|vaccine|therapy|wound|bleeding)\b/i;

export function fitsSceneContext(v, { bucket, themes, locationRegister = null, allowMedical = false }) {
  if (!v || !isUsableTarget(v)) return false;
  const isAcademic = bucket === "academic";
  if (isAcademic) {
    if (v.mode_bucket !== "academic") return false;
  } else if (v.mode_bucket !== "casual" && v.mode_bucket !== "mixed") {
    return false;
  }
  // Never recommend stiff academic vocabulary in a casual chat or slang in a lab.
  const reg = String(v.register || "").toLowerCase();
  if (isAcademic && /\b(informal|casual)\b/.test(reg)) return false;
  if (!isAcademic && /\bacademic\b/.test(reg)) return false;
  if (locationRegister === "academic" && /\b(informal|casual)\b/.test(reg)) return false;

  // Keep medical/hospital terms confined to clinic/medical scenes.
  if (!allowMedical && MEDICAL_TERM_RE.test(`${v.term || ""} ${v.lookup || ""}`)) return false;

  const theme = v.macro_theme || "core_mixed";
  if (theme === "core_mixed") return true;
  const allowed = new Set(themes || []);
  if (allowed.has(theme)) return true;
  // "Problems, decisions, time" is the cross-scene glue theme in the world plan.
  if (theme === "problems_decisions_time" && !isAcademic) return true;
  return false;
}

export function isMedicalScene(location, character = null) {
  const hay = `${location?.id || ""} ${location?.name || ""} ${character?.role || ""}`.toLowerCase();
  return /\b(clinic|hospital|pharmacy|doctor|nurse|medical|dentist)\b/.test(hay);
}

function seedRandom(seed) {
  let s = (Number(seed) || 1) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function scoreTargetForContext(v, { bucket, themes, primaryThemes = [], locationRegister = null, rand = Math.random }) {
  let sc = rand() * 0.9;
  const theme = v.macro_theme || "core_mixed";
  const primary = primaryThemes.length ? primaryThemes : (themes || []).slice(0, 1);
  const allowed = new Set(themes || []);
  if (primary[0] && theme === primary[0]) sc += 3.8;
  else if (primary.includes(theme)) sc += 2.8;
  else if (allowed.has(theme)) sc += 2.2;
  else if (theme === "core_mixed") sc += 1.4;
  else if (theme === "problems_decisions_time") sc += 1.1;

  // Tie-breaker favoring entries with genuine definitions (never overrides theme fit).
  if (hasUsableDefinition(v)) sc += 0.2;

  switch (v.kind) {
    case "word": sc += 0.55; break;
    case "phrase": sc += 0.35; break;
    case "phrasal_verb": sc += 0.25; break;
    case "idiom": sc -= 0.1; break;
    default: break;
  }

  const reg = String(v.register || "").toLowerCase();
  const wantReg = locationRegister || (bucket === "academic" ? "academic" : "casual");
  if (reg === wantReg || reg === "neutral") sc += 0.2;

  if (bucket === "academic") {
    if (v.level === "B2" || v.level === "C1" || v.level === "B2-C1") sc += 0.35;
    if (v.level === "A1") sc -= 0.6;
    if (v.level === "A2") sc -= 0.4;
  } else {
    if (v.level === "B1" || v.level === "B2" || v.level === "B1-B2" || v.level === "B2-C1") sc += 0.3;
    if (v.level === "A1") sc -= 0.5;
    if (v.level === "A2") sc -= 0.3;
    if (v.level === "C1") sc -= 0.05;
  }
  return sc;
}

// Thematic diversification (Tinkham 1993/1997; Waring 1997):
// avoid clustering same roots, same narrow POS words, or same-unit idioms in one turn.
export function pickContextTargets({
  vocab,
  bucket,
  location,
  character = null,
  count = 3,
  excludeIds = [],
  seed = 1,
  diversify = true,
}) {
  const themes = contextThemesForLocation(location, character);
  const primaryThemes = (location?.macro_themes || []).filter(Boolean);
  const allowMedical = isMedicalScene(location, character);
  const excluded = new Set(excludeIds);
  const rand = seedRandom(seed * 2654435761 + count * 97 + 13);
  const scoredEntries = vocab
    .filter((v) => !excluded.has(v.id) && fitsSceneContext(v, { bucket, themes, locationRegister: location?.register, allowMedical }))
    .map((v) => ({ v, sc: scoreTargetForContext(v, { bucket, themes, primaryThemes, locationRegister: location?.register, rand }) }))
    .sort((a, b) => b.sc - a.sc);
  const scored = scoredEntries.map((x) => x.v);

  if (!diversify || count <= 1) return scored.slice(0, count);

  const topScore = scoredEntries[0]?.sc ?? 0;
  // Pass 1 only diversifies within strong scene-fitting candidates so we never
  // force an off-scene phrase just to fill a kind quota.
  const strongScored = scoredEntries.filter((x) => topScore - x.sc <= 1.25).map((x) => x.v);

  const chosen = [];
  const usedIds = new Set();
  const usedRoots = new Set();
  const usedKinds = new Set();
  const usedWordPos = new Set();
  const usedUnits = new Set();

  const tryAdd = (v, { strictKind = false, strictPos = false } = {}) => {
    if (!v || usedIds.has(v.id)) return false;
    const root = (v.root || v.lookup || "").toLowerCase();
    if (root && usedRoots.has(root)) return false;
    const unit = unitTag(v);
    if (unit && usedUnits.has(unit)) return false;
    if (strictKind && usedKinds.has(v.kind)) return false;
    const pos = String(v.pos || "").toLowerCase().trim();
    if (strictPos && v.kind === "word" && pos && usedWordPos.has(pos)) return false;
    chosen.push(v);
    usedIds.add(v.id);
    if (root) usedRoots.add(root);
    if (unit) usedUnits.add(unit);
    usedKinds.add(v.kind);
    if (v.kind === "word" && pos) usedWordPos.add(pos);
    return true;
  };

  // Pass 1: maximize kind + POS diversity inside the top scene-fitting pool.
  for (const v of strongScored) {
    if (chosen.length >= count) break;
    tryAdd(v, { strictKind: true, strictPos: true });
  }
  // Pass 2: allow repeated kind while still diversifying single-word POS.
  for (const v of strongScored) {
    if (chosen.length >= count) break;
    tryAdd(v, { strictKind: false, strictPos: true });
  }
  // Pass 3: widen to full scored pool while keeping unique root & unit.
  for (const v of scored) {
    if (chosen.length >= count) break;
    tryAdd(v, { strictKind: false, strictPos: false });
  }
  // Pass 4: absolute fallback if pool is tiny.
  for (const v of scored) {
    if (chosen.length >= count) break;
    if (!usedIds.has(v.id)) {
      chosen.push(v);
      usedIds.add(v.id);
    }
  }
  return chosen.slice(0, count);
}

// Replaces a single optional target word with a context-fitting alternative.
export function swapContextTarget({
  currentTarget,
  existingIds = [],
  vocab,
  bucket,
  location,
  character = null,
  seed = 1,
}) {
  const byId = new Map(vocab.map((v) => [v.id, v]));
  const exclude = new Set([...existingIds, currentTarget?.id].filter(Boolean));
  const otherRoots = new Set();
  const otherWordPos = new Set();
  for (const id of existingIds) {
    if (id === currentTarget?.id) continue;
    const item = byId.get(id);
    if (!item) continue;
    const r = (item.root || item.lookup || "").toLowerCase();
    if (r) otherRoots.add(r);
    if (item.kind === "word" && item.pos) otherWordPos.add(String(item.pos).toLowerCase().trim());
  }
  const cands = pickContextTargets({
    vocab,
    bucket,
    location,
    character,
    count: 20,
    excludeIds: [...exclude],
    seed,
    diversify: false,
  });
  const preferred = cands.find((v) => {
    const r = (v.root || v.lookup || "").toLowerCase();
    if (r && otherRoots.has(r)) return false;
    if (v.kind === "word" && v.pos && otherWordPos.has(String(v.pos).toLowerCase().trim())) return false;
    return true;
  });
  if (preferred) return preferred;
  const fallbackRoot = cands.find((v) => {
    const r = (v.root || v.lookup || "").toLowerCase();
    return !r || !otherRoots.has(r);
  });
  return fallbackRoot || cands[0] || currentTarget;
}

// Calibrates cue richness to FSRS memory stage (desirable difficulty / Cepeda spacing).
export function buildSceneCue(v, { stage = "new", leech = false, forceFull = false } = {}) {
  const def = cleanDefinition(v?.definition);
  const metaParts = [v?.pos, v?.level, v?.register && v.register !== "neutral" ? v.register : ""]
    .filter(Boolean)
    .join(" · ");
  if (!forceFull && !leech && stage === "mastered") {
    return {
      text: "Mastered — recall from memory (use in a fresh way!)",
      isMinimal: true,
    };
  }
  if (forceFull || leech || stage === "new" || stage === "seen" || stage === "shaky") {
    if (def) {
      return { text: def, isMinimal: false };
    }
    const kindTip =
      v?.kind === "phrasal_verb"
        ? "Phrasal verb — weave it naturally into a sentence"
        : v?.kind === "idiom"
          ? "Idiom — use it where it fits the mood of the line"
          : v?.kind === "phrase"
            ? "Natural phrase — drop it into your reply"
            : metaParts;
    return {
      text: kindTip ? (metaParts && kindTip !== metaParts ? `${kindTip} (${metaParts})` : kindTip) : "",
      isMinimal: false,
    };
  }
  // Solid stage: concise cue so retrieval stays active.
  return {
    text: metaParts || (def ? "Hover/hint if you need the meaning" : ""),
    isMinimal: true,
  };
}

// Replaces not-yet-practiced plan items that do not fit the current scene
// with fitting words, keeping the plan length (and progress denominator) intact.
export function refreshPlanForContext({
  planIds,
  doneIds = [],
  vocab,
  bucket,
  location,
  character = null,
  totalTarget,
  seed = 1,
}) {
  const done = new Set(doneIds);
  const themes = contextThemesForLocation(location, character);
  const allowMedical = isMedicalScene(location, character);
  const byId = new Map(vocab.map((v) => [v.id, v]));
  const plan = Array.isArray(planIds) ? [...planIds] : [];
  const desiredLength = Math.max(totalTarget || plan.length, done.size);

  // Keep all done words; for the rest keep only context-fitting items.
  const kept = [];
  const usedRoots = new Set();
  for (const id of plan) {
    const v = byId.get(id);
    if (!v) continue;
    if (done.has(id)) {
      kept.push(id);
      const r = (v.root || v.lookup || "").toLowerCase();
      if (r) usedRoots.add(r);
      continue;
    }
    if (fitsSceneContext(v, { bucket, themes, locationRegister: location?.register, allowMedical })) {
      kept.push(id);
      const r = (v.root || v.lookup || "").toLowerCase();
      if (r) usedRoots.add(r);
    }
  }

  // Fill the remaining slots with fitting unused words.
  const need = Math.max(0, desiredLength - kept.length);
  if (need > 0) {
    const cands = pickContextTargets({
      vocab,
      bucket,
      location,
      character,
      count: need * 8,
      excludeIds: [...kept, ...done],
      seed,
      diversify: false,
    });
    for (const v of cands) {
      if (kept.length >= desiredLength) break;
      if (kept.includes(v.id)) continue;
      const r = (v.root || v.lookup || "").toLowerCase();
      if (r && usedRoots.has(r)) continue;
      kept.push(v.id);
      if (r) usedRoots.add(r);
    }
    if (kept.length < desiredLength) {
      const extra = pickContextTargets({
        vocab,
        bucket,
        location,
        character,
        count: desiredLength * 2,
        excludeIds: [...kept, ...done],
        seed: seed + 11,
        diversify: false,
      });
      for (const v of extra) {
        if (kept.length >= desiredLength) break;
        if (!kept.includes(v.id)) kept.push(v.id);
      }
    }
  }

  return kept.slice(0, desiredLength);
}
