// Clean fullscreen Ren'Py-style Visual Novel controller.
// 3 daily locations: Morning (Lab), Day (Café), Evening (Dorm).
// 5-6 dialogue beats per location (4-5 natural choices + 1 composed beat).
// 5-day cohorts of 20 new words + multi-week FSRS spaced repetition.
// Zero audio, zero TTS, zero arcade stats.

import {
  buildFiveDayCohort,
  createCard,
  getDueReviewWordsForComposedBeat,
  getMemorySummary,
  getRecycleWordsForChoices,
  getUpcomingForecast,
  memoryStage,
  normalizeCard,
  recordExposure,
  retrievability,
  reviewCard,
} from "./fsrs.js";
import { generateDynamicScene, judgeReply, matchesTarget } from "./llm.js";
import { DAILY_TRACKS, PROLOGUE_SCENE, getDynamicSceneTemplate, getHandcraftedScene } from "./story_schedule.js";

const SAVE_KEY = "kestrel_bay_renpy_v2";
const SETTINGS = {
  llmMode: "api",
  apiBase: "/api/llm/v1",
  model: "deepseek-v4.1-flash-1214",
};

const $ = (id) => document.getElementById(id);

let bundle = null;
let vocabById = new Map();
let vocabByLookup = new Map();
let manifest = { backgrounds: {}, characters: {} };

let state = null;
let currentScene = null;
let currentTargets = [];
let attemptNumber = 1;
let lastJudge = null;
let lastApprovedText = "";
let waitingContinue = false;
let busy = false;
let nbTab = "words";
let activeLookupWord = null;
let essayTargets = [];
let essayCheckedText = "";

function dictionaryTerm(term) {
  return String(term || "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/\b(sth|sb|swh)(?:\/\w+)?\b/gi, " ")
    .split(/\s+or\s+/i)[0]
    .replace(/[^a-zA-Z' -]/g, " ")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-");
}

function cambridgeUrl(term) {
  return `https://dictionary.cambridge.org/dictionary/english/${encodeURIComponent(dictionaryTerm(term))}`;
}

function escapeHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function makeInitialState() {
  const cohort = buildFiveDayCohort({
    vocab: bundle.vocab,
    cardsMap: {},
    weekNumber: 1,
    startUnit: 3,
    seed: 1,
  });
  return {
    day: 1, // 1, 2, 3...
    week: 1,
    prologueDone: false,
    trackIdx: 0, // 0=lab, 1=cafe, 2=dorm
    beatIdx: 0,
    cohort,
    cards: {}, // vocabId -> FSRS card
    savedLines: [], // { speaker, text, words, day, track }
    sceneLog: [], // { who, text }
    dynamicScenes: {}, // "day:track" -> generated scene
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.cohort && parsed.cards) {
        const cards = {};
        for (const [id, c] of Object.entries(parsed.cards)) {
          cards[id] = normalizeCard(c, id);
        }
        parsed.cards = cards;
        if (!Array.isArray(parsed.savedLines)) parsed.savedLines = [];
        if (!Array.isArray(parsed.sceneLog)) parsed.sceneLog = [];
        if (!parsed.dynamicScenes) parsed.dynamicScenes = {};
        return parsed;
      }
    }
  } catch {}
  return makeInitialState();
}

function saveState() {
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
}

function currentTrack() {
  return DAILY_TRACKS[state.trackIdx] || DAILY_TRACKS[0];
}

function dayInWeek() {
  return ((state.day - 1) % 5) + 1;
}

function getCohortTargetsForScene(day, trackId) {
  const idx = ((day - 1) % 5);
  const slot = state.cohort?.days?.[idx] || {};
  const ids = slot[trackId] || [];
  const items = ids.map((id) => vocabById.get(id)).filter(Boolean);

  // In Week 2+, include at most 1 urgent due review word in the composed beat if available.
  if (state.week >= 2) {
    const due = getDueReviewWordsForComposedBeat({
      cardsMap: state.cards,
      vocabById,
      track: trackId,
      currentDay: day,
      excludeIds: items.map((x) => x.id),
      count: 1,
    });
    if (due.length) items.push(due[0]);
  }
  return items.slice(0, 2);
}

async function ensureSceneLoaded() {
  if (!state.prologueDone) {
    currentTargets = [];
    currentScene = PROLOGUE_SCENE;
    return;
  }
  const track = currentTrack();
  const key = `${state.day}:${track.id}`;
  currentTargets = getCohortTargetsForScene(state.day, track.id);

  // Ensure new cohort words exist in cards map with cohort metadata (still state="new").
  for (const t of currentTargets) {
    if (!state.cards[t.id]) {
      const c = createCard(t.id);
      c.cohortWeek = state.week;
      c.introducedDay = state.day;
      c.targetTrack = track.id;
      c.source = "curriculum";
      state.cards[t.id] = c;
    }
  }

  const handcrafted = getHandcraftedScene(state.day, track.id);
  if (handcrafted) {
    currentScene = handcrafted;
    return;
  }

  if (state.dynamicScenes[key]) {
    currentScene = state.dynamicScenes[key];
    return;
  }

  const tpl = getDynamicSceneTemplate(state.day, track.id);
  const recycle = getRecycleWordsForChoices({
    cardsMap: state.cards,
    vocabById,
    currentDay: state.day,
    excludeIds: currentTargets.map((t) => t.id),
    count: 2,
  });

  $("npcLine").textContent = "...";
  const gen = await generateDynamicScene({
    settings: SETTINGS,
    day: state.day,
    track: track.id,
    characterName: tpl.characterName,
    register: tpl.register,
    targets: currentTargets,
    recycleWords: recycle,
    unitTitle: currentTargets.find((t) => t.unit_title)?.unit_title || "",
  });

  currentScene = { ...tpl, beats: gen.beats };
  state.dynamicScenes[key] = currentScene;
  saveState();
}

function renderClickableLine(text) {
  const wrap = $("npcLine");
  wrap.innerHTML = "";
  const tokens = String(text || "").split(/(\s+)/);
  for (const tok of tokens) {
    if (/^\s+$/.test(tok)) {
      wrap.appendChild(document.createTextNode(tok));
      continue;
    }
    const clean = tok.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, "");
    if (!clean) {
      wrap.appendChild(document.createTextNode(tok));
      continue;
    }
    const prefix = tok.slice(0, tok.indexOf(clean));
    const suffix = tok.slice(tok.indexOf(clean) + clean.length);
    if (prefix) wrap.appendChild(document.createTextNode(prefix));

    const span = document.createElement("span");
    const entry = vocabByLookup.get(clean.toLowerCase());
    const saved = Boolean(entry && state.cards[entry.id]);
    span.className = `w-tok${saved ? " saved" : ""}`;
    span.textContent = clean;
    span.onclick = (e) => {
      e.stopPropagation();
      openGlossPopover(clean, span, entry || null);
    };
    wrap.appendChild(span);

    if (suffix) wrap.appendChild(document.createTextNode(suffix));
  }
}

function openGlossPopover(word, anchorEl, dictEntry = null) {
  activeLookupWord = { word, entry: dictEntry };
  const pop = $("glossPopover");
  const term = dictEntry?.lookup || dictEntry?.term || word;
  $("glossWord").textContent = term;
  $("glossDictLink").href = cambridgeUrl(term);

  const defEl = $("glossDef");
  if (dictEntry?.definition) {
    defEl.textContent = dictEntry.definition;
    defEl.classList.remove("hidden");
  } else {
    defEl.textContent = "";
    defEl.classList.add("hidden");
  }

  const saveBtn = $("glossSaveBtn");
  const existingId = dictEntry?.id || `lookup_${word.toLowerCase()}`;
  const alreadySaved = Boolean(state.cards[existingId]);
  saveBtn.textContent = alreadySaved ? "Saved ✓" : "+ Add to list";
  saveBtn.disabled = alreadySaved;

  pop.classList.remove("hidden");
  const rect = anchorEl.getBoundingClientRect();
  const popW = 280;
  const left = Math.min(window.innerWidth - popW - 12, Math.max(12, rect.left));
  const top = Math.max(12, rect.top - 128);
  pop.style.left = `${left}px`;
  pop.style.top = `${top}px`;
}

function closeGlossPopover() {
  $("glossPopover").classList.add("hidden");
  activeLookupWord = null;
}

function saveLookedUpWord() {
  if (!activeLookupWord) return;
  const { word, entry } = activeLookupWord;
  const id = entry?.id || `lookup_${word.toLowerCase()}`;
  if (!vocabById.has(id)) {
    const custom = {
      id,
      term: word,
      lookup: word.toLowerCase(),
      root: word.toLowerCase(),
      kind: "word",
      pos: "",
      level: "",
      register: "neutral",
      definition: "",
      scene_track: currentTrack().id,
    };
    vocabById.set(id, custom);
    vocabByLookup.set(word.toLowerCase(), custom);
  }
  const prev = state.cards[id] || createCard(id);
  const next = recordExposure(prev, { receptive: true });
  next.source = entry ? prev.source || "lookup" : "lookup";
  if (next.introducedDay == null) next.introducedDay = state.day;
  if (next.cohortWeek == null) next.cohortWeek = state.week;
  if (!next.targetTrack) next.targetTrack = currentTrack().id;
  state.cards[id] = next;
  saveState();

  $("glossSaveBtn").textContent = "Saved ✓";
  $("glossSaveBtn").disabled = true;
}

function renderScene() {
  if (!currentScene) return;
  const track = currentTrack();
  const isPrologue = !state.prologueDone;
  document.body.className = `track-${isPrologue ? "dorm" : track.id}`;

  const beats = currentScene.beats || [];
  const beat = beats[state.beatIdx] || beats[beats.length - 1];
  if (!beat) return;

  const bgId = beat.bg || currentScene.bg || track.bg;
  const bgUrl = manifest.backgrounds?.[bgId] || "";
  $("vnBg").style.backgroundImage = bgUrl ? `url("${bgUrl}")` : "";

  const activeSpeakerId = beat.speakerId || currentScene.characterId;
  const activeSpeakerName = beat.speakerName || currentScene.characterName || "";
  const cast = (Array.isArray(currentScene.cast) && currentScene.cast.length
    ? currentScene.cast
    : [currentScene.characterId].filter(Boolean)
  ).slice(0, 3);

  const spritesWrap = $("vnSprites");
  spritesWrap.innerHTML = "";
  for (const cid of cast) {
    const spUrl = manifest.characters?.[cid];
    if (!spUrl) continue;
    const slot = document.createElement("div");
    slot.className = `vn-sprite-slot ${cid === activeSpeakerId ? "speaking" : "listening"}`;
    const img = document.createElement("img");
    img.className = "vn-sprite";
    img.src = spUrl;
    img.alt = cid;
    slot.appendChild(img);
    spritesWrap.appendChild(slot);
  }

  $("cornerBadge").textContent = isPrologue
    ? `Prologue · ${currentScene.title}`
    : `Week ${state.week} · Day ${dayInWeek()} · ${track.label}`;
  $("speakerName").textContent = activeSpeakerName;

  if (waitingContinue) {
    renderClickableLine(beat.followUp || "Nice phrasing.");
    $("vnChoices").classList.add("hidden");
    $("composeStrip").classList.add("hidden");
    $("continueIndicator").classList.remove("hidden");
    return;
  }

  $("continueIndicator").classList.add("hidden");
  renderClickableLine(beat.text);

  if (beat.compose) {
    $("vnChoices").classList.add("hidden");
    $("composeStrip").classList.remove("hidden");
    renderComposeTargets();
    const hint = $("composeHint");
    const hText = beat.hint || "";
    hint.textContent = hText;
    hint.classList.toggle("hidden", !hText);
    $("judgeBox").classList.add("hidden");
    $("replyInput").value = "";
    attemptNumber = 1;
    lastJudge = null;
    lastApprovedText = "";
  } else {
    $("composeStrip").classList.add("hidden");
    const choicesWrap = $("vnChoices");
    choicesWrap.innerHTML = "";
    const choices = Array.isArray(beat.choices) && beat.choices.length
      ? beat.choices
      : ["Continue..."];
    choices.forEach((choiceText) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice-btn";
      btn.textContent = choiceText;
      btn.onclick = () => onChoiceClick(choiceText, beat);
      choicesWrap.appendChild(btn);
    });
    choicesWrap.classList.remove("hidden");
  }
}

function renderComposeTargets() {
  const wrap = $("composeTargets");
  wrap.innerHTML = "";
  for (const t of currentTargets) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "target-chip";
    chip.textContent = t.lookup || t.term;
    chip.title = "Open Cambridge Dictionary / Add to list";
    chip.onclick = (e) => {
      e.stopPropagation();
      openGlossPopover(t.lookup || t.term, chip, t);
    };
    wrap.appendChild(chip);
  }
}

function recordPassiveChoiceExposures(text) {
  const lower = String(text || "").toLowerCase();
  for (const c of Object.values(state.cards)) {
    const v = vocabById.get(c.id);
    if (!v) continue;
    const key = (v.lookup || "").toLowerCase();
    if (key.length >= 3 && lower.includes(key)) {
      state.cards[c.id] = recordExposure(c, { receptive: true });
    }
  }
}

function onChoiceClick(choiceText, beat) {
  if (busy) return;
  closeGlossPopover();
  state.sceneLog.push({ who: currentScene.characterName, text: beat.text });
  state.sceneLog.push({ who: "You", text: choiceText });
  recordPassiveChoiceExposures(beat.text);
  recordPassiveChoiceExposures(choiceText);
  advanceBeatOrScene();
}

async function handleJudgeSubmit() {
  if (busy) return;
  const beat = currentScene?.beats?.[state.beatIdx];
  if (!beat?.compose) return;
  const text = $("replyInput").value.trim();
  if (!text) return;

  busy = true;
  $("submitBtn").disabled = true;
  $("submitBtn").textContent = "...";

  const res = await judgeReply({
    settings: SETTINGS,
    text,
    targets: currentTargets,
    register: currentScene.register || currentTrack().register,
    sceneContext: beat.text,
    characterName: currentScene.characterName,
    attemptNumber,
    usedHint: false,
  });

  busy = false;
  $("submitBtn").disabled = false;
  $("submitBtn").textContent = "Send";
  lastJudge = res;

  const box = $("judgeBox");
  box.classList.remove("hidden", "pass", "fail");
  box.classList.add(res.passed ? "pass" : "fail");
  $("judgeMsg").textContent = res.passed
    ? "Good — sounds natural."
    : (res.errors || []).join(" ") || "Try adjusting your phrasing.";

  const rec = $("judgeRecast");
  rec.textContent = res.recast ? `Natural version: ${res.recast}` : "";
  rec.classList.toggle("hidden", !res.recast);

  const canContinue = res.passed || attemptNumber >= 3;
  $("judgeNextRow").classList.toggle("hidden", !canContinue);

  if (canContinue) {
    lastApprovedText = text;
    const grade = res.passed ? res.fsrs_grade : 1;
    for (const t of currentTargets) {
      const prev = state.cards[t.id] || createCard(t.id);
      const updated = reviewCard(prev, grade, "text");
      if (res.passed) updated.bestSentence = text;
      if (res.recast) updated.lastRecast = res.recast;
      state.cards[t.id] = updated;
    }
    saveState();
  } else {
    attemptNumber += 1;
  }
}

function handleComposeContinue() {
  if (!lastApprovedText) return;
  const beat = currentScene.beats[state.beatIdx];
  state.sceneLog.push({ who: currentScene.characterName, text: beat.text });
  state.sceneLog.push({ who: "You", text: lastApprovedText });
  waitingContinue = true;
  saveState();
  renderScene();
}

async function advanceBeatOrScene() {
  waitingContinue = false;
  if (state.beatIdx < (currentScene.beats.length - 1)) {
    state.beatIdx += 1;
    saveState();
    renderScene();
    return;
  }

  // Finish Prologue -> start Day 1 Morning Lab
  if (!state.prologueDone) {
    state.prologueDone = true;
    state.day = 1;
    state.trackIdx = 0;
    state.beatIdx = 0;
    state.sceneLog = [];
    await ensureSceneLoaded();
    saveState();
    renderScene();
    return;
  }

  // End of scene -> move to next daily track (Lab -> Cafe -> Dorm)
  if (state.trackIdx < DAILY_TRACKS.length - 1) {
    state.trackIdx += 1;
    state.beatIdx = 0;
    state.sceneLog = [];
    await ensureSceneLoaded();
    saveState();
    renderScene();
    return;
  }

  // End of Day -> open End-of-Day Essay (up to 10 accumulated review words)
  openEssayModal();
}

function getEssayWords(maxCount = 10) {
  const picked = [];
  const seen = new Set();
  const add = (id) => {
    if (picked.length >= maxCount || !id || seen.has(id)) return;
    const v = vocabById.get(id);
    if (!v) return;
    seen.add(id);
    picked.push(v);
  };

  // 1. Today's cohort words first
  const idx = ((state.day - 1) % 5);
  const slot = state.cohort?.days?.[idx] || {};
  for (const id of [...(slot.lab || []), ...(slot.cafe || []), ...(slot.dorm || [])]) add(id);

  // 2. Same-day rescue / due words & user-saved Cambridge lookup words
  const allCards = Object.values(state.cards || {}).sort((a, b) => {
    if (Boolean(a.sameDayDue) !== Boolean(b.sameDayDue)) return a.sameDayDue ? -1 : 1;
    if ((a.source === "lookup") !== (b.source === "lookup")) return a.source === "lookup" ? -1 : 1;
    return (b.lastExposure || 0) - (a.lastExposure || 0);
  });
  for (const c of allCards) add(c.id);
  return picked;
}

function openEssayModal() {
  essayTargets = getEssayWords(10);
  essayCheckedText = "";
  $("essayTitle").textContent = `End of Day ${state.day} Essay`;
  $("essayInput").value = "";
  $("essayJudgeBox").classList.add("hidden");
  $("essayContinueBtn").classList.add("hidden");
  $("essayCheckBtn").classList.remove("hidden");
  $("essayCheckBtn").disabled = false;

  const wrap = $("essayTargets");
  wrap.innerHTML = "";
  for (const t of essayTargets) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "target-chip";
    chip.textContent = t.lookup || t.term;
    chip.title = "Open Cambridge Dictionary";
    chip.onclick = (e) => {
      e.stopPropagation();
      openGlossPopover(t.lookup || t.term, chip, t);
    };
    wrap.appendChild(chip);
  }
  $("essayModal").classList.remove("hidden");
}

async function handleEssayCheck() {
  if (busy) return;
  const text = $("essayInput").value.trim();
  if (!text) return;

  busy = true;
  $("essayCheckBtn").disabled = true;
  $("essayCheckBtn").textContent = "...";

  const used = essayTargets.filter((t) => matchesTarget(text, t));
  const res = await judgeReply({
    settings: SETTINGS,
    text,
    targets: used.length ? used : essayTargets.slice(0, 3),
    register: "neutral",
    sceneContext: `End of day ${state.day} personal journal essay describing the day (lab, cafe, dorm) and what the player looks forward to next.`,
    characterName: "Journal Editor",
    attemptNumber: 1,
    usedHint: false,
  });

  busy = false;
  $("essayCheckBtn").disabled = false;
  $("essayCheckBtn").textContent = "Check Essay";

  const usedNames = used.map((t) => t.lookup || t.term);
  const missingNames = essayTargets.filter((t) => !used.includes(t)).map((t) => t.lookup || t.term);

  const box = $("essayJudgeBox");
  box.classList.remove("hidden", "pass", "fail");
  box.classList.add(used.length > 0 && res.errors.length === 0 ? "pass" : "fail");
  $("essayJudgeMsg").textContent =
    `Used ${used.length}/${essayTargets.length} words${usedNames.length ? ` (${usedNames.join(", ")})` : ""}. ` +
    (res.errors?.length ? res.errors.join(" ") : "Clean writing.") +
    (missingNames.length ? ` Missing: ${missingNames.join(", ")}.` : "");

  const rec = $("essayJudgeRecast");
  rec.textContent = res.recast ? `Natural version: ${res.recast}` : "";
  rec.classList.toggle("hidden", !res.recast);

  // Record real FSRS reviews for every word actually used in the essay
  for (const t of used) {
    const prev = state.cards[t.id] || createCard(t.id);
    const updated = reviewCard(prev, res.passed ? 4 : 3, "text");
    updated.bestSentence = text.slice(0, 220);
    if (res.recast) updated.lastRecast = res.recast;
    state.cards[t.id] = updated;
  }
  essayCheckedText = text;
  state.savedLines.push({
    text,
    words: usedNames,
    day: state.day,
    track: "essay",
  });
  saveState();
  $("essayContinueBtn").classList.remove("hidden");
}

async function finishDayAfterEssay() {
  $("essayModal").classList.add("hidden");
  if (state.day % 5 === 0) {
    showWeekEnd();
    return;
  }
  state.day += 1;
  state.trackIdx = 0;
  state.beatIdx = 0;
  state.sceneLog = [];
  await ensureSceneLoaded();
  saveState();
  renderScene();
}

function showWeekEnd() {
  $("weekEndTitle").textContent = `Week ${state.week} Complete`;
  const wrap = $("weekEndWords");
  wrap.innerHTML = "";
  const weekIds = state.cohort.days.flatMap((d) => [...d.lab, ...d.cafe, ...d.dorm]);
  for (const id of weekIds) {
    const v = vocabById.get(id);
    if (!v) continue;
    const c = state.cards[id];
    const card = document.createElement("div");
    card.className = "nb-word-card";
    card.innerHTML = `
      <a class="nb-word-term" href="${cambridgeUrl(v.lookup || v.term)}" target="_blank" rel="noopener noreferrer">${escapeHtml(v.lookup || v.term)} ↗</a>
      <div class="nb-word-meta">${escapeHtml(v.scene_track || "")} · ${c ? memoryStage(c) : "new"}</div>
      ${v.definition ? `<div class="nb-word-def">${escapeHtml(v.definition)}</div>` : ""}
    `;
    wrap.appendChild(card);
  }
  $("weekEndOverlay").classList.remove("hidden");
}

async function startNextWeek() {
  $("weekEndOverlay").classList.add("hidden");
  state.week += 1;
  state.day += 1;
  state.trackIdx = 0;
  state.beatIdx = 0;
  state.sceneLog = [];
  const nextUnit = (state.cohort.startUnit || 3) + 5;
  state.cohort = buildFiveDayCohort({
    vocab: bundle.vocab,
    cardsMap: state.cards,
    weekNumber: state.week,
    startUnit: nextUnit,
    seed: state.week * 17,
  });
  await ensureSceneLoaded();
  saveState();
  renderScene();
}

function renderLogModal() {
  const list = $("logList");
  list.innerHTML = "";
  if (!state.sceneLog.length) {
    list.innerHTML = `<div class="log-entry">Nothing yet in this scene.</div>`;
    return;
  }
  for (const entry of state.sceneLog) {
    const div = document.createElement("div");
    div.className = `log-entry ${entry.who === "You" ? "player" : ""}`;
    div.innerHTML = `<strong>${escapeHtml(entry.who)}</strong>${escapeHtml(entry.text)}`;
    list.appendChild(div);
  }
}

function renderNotebook() {
  document.querySelectorAll(".nb-tab").forEach((b) => {
    b.classList.toggle("active", b.dataset.nbTab === nbTab);
  });
  const body = $("notebookContent");
  body.innerHTML = "";

  if (nbTab === "words") {
    const cards = Object.values(state.cards);
    if (!cards.length) {
      body.innerHTML = `<div class="nb-word-def">No words yet. Play through scenes or click any unknown word to add it.</div>`;
      return;
    }
    const grid = document.createElement("div");
    grid.className = "word-list-grid";
    for (const c of cards.sort((a, b) => (b.lastExposure || 0) - (a.lastExposure || 0))) {
      const v = vocabById.get(c.id);
      if (!v) continue;
      const st = memoryStage(c);
      const rPct = c.lastReview ? `${Math.round(retrievability(c) * 100)}%` : "—";
      const d = document.createElement("div");
      d.className = "nb-word-card";
      d.innerHTML = `
        <a class="nb-word-term" href="${cambridgeUrl(v.lookup || v.term)}" target="_blank" rel="noopener noreferrer">${escapeHtml(v.lookup || v.term)} ↗</a>
        <div class="nb-word-meta">${escapeHtml(st)} · ${escapeHtml(c.source || "curriculum")} · Exp:${c.exposures} · R:${rPct}</div>
        ${v.definition ? `<div class="nb-word-def">${escapeHtml(v.definition)}</div>` : ""}
      `;
      grid.appendChild(d);
    }
    body.appendChild(grid);
    return;
  }

  if (nbTab === "schedule") {
    const mem = getMemorySummary(state.cards);
    const forecast = getUpcomingForecast(state.cards, 7);
    const maxVal = Math.max(1, ...forecast.map((d) => d.count));
    body.innerHTML = `
      <div class="nb-word-meta" style="margin-bottom:8px;">
        Week ${state.week} cohort: 20 words (4/day) · Due now: ${mem.dueNow} · Seen: ${mem.stages.seen} · Solid: ${mem.stages.solid} · Mastered: ${mem.stages.mastered}
      </div>
      <div class="forecast-bars">
        ${forecast
          .map((d) => {
            const pct = Math.round((d.count / maxVal) * 100);
            return `<div class="forecast-col">
              <span class="forecast-val">${d.count}</span>
              <div class="forecast-bar-track"><div class="forecast-bar-fill ${d.count === 0 ? "zero" : ""}" style="height:${d.count ? Math.max(10, pct) : 6}%"></div></div>
              <span class="forecast-lbl">${escapeHtml(d.label)}</span>
            </div>`;
          })
          .join("")}
      </div>
    `;
    return;
  }

  // Saved lines
  if (!state.savedLines.length) {
    body.innerHTML = `<div class="nb-word-def">No saved lines yet. Save any sentence you wrote on a composed beat.</div>`;
    return;
  }
  for (const s of [...state.savedLines].reverse()) {
    const d = document.createElement("div");
    d.className = "log-entry player";
    d.innerHTML = `<strong>Day ${s.day} · ${escapeHtml(s.track)}</strong>${escapeHtml(s.text)}`;
    body.appendChild(d);
  }
}

function bindEvents() {
  $("glossCloseBtn").onclick = closeGlossPopover;
  $("glossSaveBtn").onclick = saveLookedUpWord;
  document.addEventListener("click", (e) => {
    const pop = $("glossPopover");
    if (!pop.classList.contains("hidden") && !pop.contains(e.target)) {
      closeGlossPopover();
    }
  });

  $("submitBtn").onclick = handleJudgeSubmit;
  $("continueBtn").onclick = handleComposeContinue;
  $("nextBeatBtn").onclick = () => advanceBeatOrScene();
  $("nextWeekBtn").onclick = startNextWeek;
  $("essayCheckBtn").onclick = handleEssayCheck;
  $("essaySkipBtn").onclick = finishDayAfterEssay;
  $("essayContinueBtn").onclick = finishDayAfterEssay;

  $("saveQuoteBtn").onclick = () => {
    if (!lastApprovedText) return;
    state.savedLines.push({
      text: lastApprovedText,
      words: currentTargets.map((t) => t.lookup || t.term),
      day: state.day,
      track: currentTrack().id,
    });
    saveState();
    $("saveQuoteBtn").textContent = "Saved ✓";
    setTimeout(() => { $("saveQuoteBtn").textContent = "Save line"; }, 1200);
  };

  $("replyInput").addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !busy) {
      handleJudgeSubmit();
    }
  });

  $("openLogBtn").onclick = () => {
    renderLogModal();
    $("logModal").classList.remove("hidden");
  };
  $("openNotebookBtn").onclick = () => {
    renderNotebook();
    $("notebookModal").classList.remove("hidden");
  };
  $("fullscreenBtn").onclick = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  document.querySelectorAll("[data-close]").forEach((btn) => {
    btn.onclick = () => $(btn.dataset.close).classList.add("hidden");
  });
  document.querySelectorAll(".nb-tab").forEach((btn) => {
    btn.onclick = () => {
      nbTab = btn.dataset.nbTab;
      renderNotebook();
    };
  });

  $("exportSaveBtn").onclick = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kestrel_bay_week_${state.week}_day_${state.day}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  $("importSaveInput").onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (parsed && parsed.cohort && parsed.cards) {
        localStorage.setItem(SAVE_KEY, JSON.stringify(parsed));
        state = loadState();
        await ensureSceneLoaded();
        renderScene();
        renderNotebook();
      }
    } catch {}
  };

  $("resetSaveBtn").onclick = async () => {
    localStorage.removeItem(SAVE_KEY);
    state = makeInitialState();
    $("notebookModal").classList.add("hidden");
    await ensureSceneLoaded();
    saveState();
    renderScene();
  };
}

async function boot() {
  const [bundleRes, manifestRes] = await Promise.all([
    fetch("data/game_bundle.json"),
    fetch("assets/jojo/manifest.json").catch(() => null),
  ]);
  bundle = await bundleRes.json();
  if (manifestRes && manifestRes.ok) {
    try { manifest = await manifestRes.json(); } catch {}
  }

  vocabById = new Map(bundle.vocab.map((v) => [v.id, v]));
  vocabByLookup = new Map();
  for (const v of bundle.vocab) {
    const k = String(v.lookup || v.term || "").toLowerCase().trim();
    if (k && !vocabByLookup.has(k)) vocabByLookup.set(k, v);
  }

  state = loadState();
  bindEvents();
  await ensureSceneLoaded();
  saveState();
  renderScene();
}

boot().catch((err) => {
  $("npcLine").textContent = `Failed to load game data: ${err.message}`;
});
