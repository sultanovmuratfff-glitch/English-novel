// Simplified Dual-AI Pipeline for the Ren'Py Visual Novel:
// AI #1: Judge (checks ONLY the 1 composed beat per location for grammar, context & target words)
// AI #2: Director (continues Day 3+ scenes dynamically, weaving previously learned words into choices)

function cleanJsonText(raw) {
  const s = (raw || "").trim();
  const fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();
  const first = s.indexOf("{");
  const last = s.lastIndexOf("}");
  if (first >= 0 && last > first) return s.slice(first, last + 1);
  return s;
}

function isApiReady(settings) {
  const base = String(settings?.apiBase || "");
  return (
    settings?.llmMode === "api" &&
    Boolean(
      settings.apiKey ||
        base.startsWith("/api/") ||
        base.includes("localhost") ||
        base.includes("127.0.0.1")
    )
  );
}

async function callOpenAICompatible({ settings, system, user, temperature = 0.3, maxTokens = 1200 }) {
  const base = (settings.apiBase || "/api/llm/v1").replace(/\/+$/, "");
  const headers = { "Content-Type": "application/json" };
  if (settings.apiKey) headers.Authorization = `Bearer ${settings.apiKey}`;
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: settings.model || "deepseek-v4.1-flash-1214",
      temperature,
      max_tokens: maxTokens,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`LLM HTTP ${res.status}: ${body.slice(0, 140)}`);
  }
  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content || "{}";
  return JSON.parse(cleanJsonText(content));
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const IRREGULAR_FORMS = {
  get: ["got", "gotten"],
  take: ["took", "taken"],
  make: ["made"],
  run: ["ran"],
  give: ["gave", "given"],
  come: ["came"],
  keep: ["kept"],
  bring: ["brought"],
  find: ["found"],
  go: ["went", "gone"],
  hold: ["held"],
  stand: ["stood"],
  lose: ["lost"],
  break: ["broke", "broken"],
  fall: ["fell", "fallen"],
  feel: ["felt"],
  think: ["thought"],
  leave: ["left"],
  see: ["saw", "seen"],
  tell: ["told"],
  write: ["wrote", "written"],
  draw: ["drew", "drawn"],
  wear: ["wore", "worn"],
  speak: ["spoke", "spoken"],
  grow: ["grew", "grown"],
  throw: ["threw", "thrown"],
  know: ["knew", "known"],
  pay: ["paid"],
  say: ["said"],
  meet: ["met"],
  catch: ["caught"],
  build: ["built"],
  buy: ["bought"],
  send: ["sent"],
  spend: ["spent"],
  sit: ["sat"],
  begin: ["began", "begun"],
  lead: ["led"],
  have: ["had", "has"],
  do: ["did", "done", "does"],
};

function wordPattern(w) {
  const stem = w.length > 5 ? w.slice(0, -2) : w.length > 3 ? w.slice(0, -1) : w;
  const forms = [escapeRegExp(stem) + "[a-z'-]*", ...(IRREGULAR_FORMS[w] || []).map(escapeRegExp)];
  return `\\b(?:${forms.join("|")})\\b`;
}

export function matchesTarget(text, item) {
  const lower = String(text || "").toLowerCase().replace(/[’‘]/g, "'");
  const base = (item?.lookup || item?.term || "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/\b(sb's|sth's|one's|sb|sth|swh)\b/g, " ")
    .replace(/[’‘]/g, "'")
    .replace(/\s*\/\s*/g, "/")
    .replace(/\s+/g, " ")
    .trim();

  const stop = new Set(["a", "an", "the", "to", "of", "in", "on", "at", "and", "or", "be", "your", "my", "his", "her", "its", "their", "our"]);
  const rawTokens = base.split(/\s+/).filter((w) => w.length >= 2);
  if (!rawTokens.length) return true;

  const tokenMatches = (tok) => {
    const alts = tok.split("/").filter((w) => w.length >= 2);
    if (!alts.length) return true;
    return alts.some((w) => new RegExp(wordPattern(w), "i").test(lower));
  };

  if (rawTokens.length === 1) return tokenMatches(rawTokens[0]);

  if (rawTokens.length === 2 && !rawTokens[0].includes("/") && !rawTokens[1].includes("/")) {
    return new RegExp(
      `${wordPattern(rawTokens[0])}(?:\\s+\\S+){0,3}\\s+${wordPattern(rawTokens[1])}`,
      "i"
    ).test(lower);
  }

  const content = rawTokens.filter((w) => !stop.has(w));
  const check = content.length ? content : rawTokens;
  const hits = check.filter(tokenMatches).length;
  return hits / check.length >= 0.7;
}

function localJudge({ text, targets, register, attemptNumber, usedHint }) {
  const clean = (text || "").trim();
  const wordCount = clean.split(/\s+/).filter(Boolean).length;
  const errors = [];
  const missing = [];

  if (wordCount < 5) {
    errors.push("Write at least one short complete sentence (5+ words).");
  }
  for (const t of targets || []) {
    if (!matchesTarget(clean, t)) missing.push(t.lookup || t.term);
  }
  if (missing.length) {
    errors.push(`Target word not used: ${missing.join(", ")}.`);
  }

  let registerOk = true;
  if (register === "academic" && /\b(gonna|wanna|kinda|sorta|dude|bro)\b/i.test(clean)) {
    registerOk = false;
    errors.push("Keep it slightly more formal for the lab.");
  }
  if (wordCount >= 5 && !/[.!?…]$/.test(clean)) {
    errors.push("Add final punctuation (. ? !).");
  }

  const passed = missing.length === 0 && wordCount >= 5 && registerOk;
  const fsrsGrade = !passed ? 1 : usedHint || attemptNumber >= 3 ? 2 : attemptNumber === 1 ? 4 : 3;

  return {
    passed,
    errors,
    missing_words: missing,
    hint: missing.length ? `Try weaving “${missing[0]}” naturally into your sentence.` : "",
    recast: passed ? clean : attemptNumber >= 3 ? `Example: try expressing the same idea clearly using “${missing[0] || targets?.[0]?.lookup || "it"}”.` : "",
    fsrs_grade: fsrsGrade,
    source: "local",
  };
}

export async function judgeReply({
  settings,
  text,
  targets,
  register,
  sceneContext = "",
  characterName = "",
  attemptNumber = 1,
  usedHint = false,
}) {
  if (isApiReady(settings)) {
    try {
      const system = [
        "You are a concise, fair American English editor inside a calm visual novel.",
        "Respond ONLY in strict JSON:",
        "{ passed: boolean, errors: string[], missing_words: string[], hint: string, recast: string, fsrs_grade: 1|2|3|4 }",
        "Rules:",
        "- Keep errors and hint short and practical (1 line each).",
        "- Check grammar, naturalness, scene fit, and that every listed target word is used correctly and naturally.",
        "- If a target word is omitted, list it in missing_words and set passed=false.",
        "- If the sentence is off-topic or uses the target word unnaturally, set passed=false.",
        "- On attempt < 3 and !passed, leave recast empty. If passed, always provide a natural native-like recast.",
        "- fsrs_grade: 4=Easy (1st try spotless), 3=Good, 2=Hard (hint/3rd try), 1=Again.",
      ].join("\n");

      const user = JSON.stringify({
        character: characterName,
        register,
        scene_context: sceneContext,
        attempt_number: attemptNumber,
        used_hint: usedHint,
        targets: (targets || []).map((t) => ({
          term: t.lookup || t.term,
          kind: t.kind,
          definition: t.definition || "",
        })),
        player_reply: text,
      });

      const res = await callOpenAICompatible({ settings, system, user, temperature: 0.1, maxTokens: 2600 });
      const missing = Array.isArray(res.missing_words)
        ? res.missing_words.map((w) => String(w || "").trim()).filter(Boolean)
        : [];
      const passed = Boolean(res.passed) && missing.length === 0;
      const errors = Array.isArray(res.errors) ? res.errors.filter(Boolean).map(String) : [];
      return {
        passed,
        errors,
        missing_words: missing,
        hint: String(res.hint || ""),
        recast: String(res.recast || ""),
        fsrs_grade: [1, 2, 3, 4].includes(res.fsrs_grade)
          ? res.fsrs_grade
          : !passed ? 1 : usedHint || attemptNumber >= 3 ? 2 : 3,
        source: "api",
      };
    } catch {
      return localJudge({ text, targets, register, attemptNumber, usedHint });
    }
  }
  return localJudge({ text, targets, register, attemptNumber, usedHint });
}

function localDynamicScene({ day, track, characterName, register, targets, recycleWords }) {
  const tTerm = targets?.[0]?.lookup || targets?.[0]?.term || "this idea";
  const rTerm = recycleWords?.[0]?.lookup || recycleWords?.[0]?.term || "";
  const isLab = register === "academic";
  const c1 = rTerm ? `Good point — I still keep “${rTerm}” in mind.` : isLab ? "That makes sense. Let's inspect it step by step." : "Sounds good — I'm glad we caught up today.";
  return {
    beats: [
      {
        text: isLab
          ? `Day ${day} check-in. Ready to look over the latest notes before our next draft?`
          : `Hey! Good seeing you on day ${day}. How's your week going so far?`,
        choices: [c1, "Pretty steady — taking it one step at a time.", "Got a quick question about what we talked about before."],
      },
      {
        text: isLab
          ? "I flagged one part of the methodology that needs sharper wording before the seminar."
          : "I had a funny moment earlier today that reminded me of our last chat.",
        choices: ["Tell me what stood out.", "I was thinking about that too.", "Let's walk through it right now."],
      },
      {
        text: isLab
          ? `Think about how you'd explain ${tTerm} to a reviewer who only skims the abstract.`
          : `By the way, it's been great hearing how naturally people around here say things like “${tTerm}”.`,
        choices: ["Yeah, I noticed that phrase right away.", "Right, context makes it so much clearer.", "Good reminder to practice it out loud."],
      },
      {
        compose: true,
        text: isLab
          ? `In one clear sentence, respond to ${characterName} using “${tTerm}”.`
          : `Say one natural line in this moment using “${tTerm}”.`,
        hint: `Include: ${(targets || []).map((t) => t.lookup || t.term).join(", ")}`,
        followUp: isLab
          ? "Nice phrasing — clean, direct, and easy to follow in a paper or meeting."
          : "Natural! That fits right into the conversation.",
      },
      {
        text: isLab
          ? "Solid work today. Go grab some air before the next block."
          : "Always good chatting. Let's pick this up again tomorrow!",
        choices: ["Sounds good. See you next!"],
      },
    ],
  };
}

// Opens a new interactive scene by generating ONLY Beat 0 (title, bg, cast, opening line + 3 choices).
export async function openInteractiveScene({
  settings,
  day,
  track,
  characterName,
  register,
  targets = [],
  recycleWords = [],
  unitTitle = "",
  storyMemory = [],
  playerJournal = [],
  rapport = {},
  availableLocations = [],
  availableCharacters = [],
}) {
  if (isApiReady(settings)) {
    try {
      const system = [
        "You are opening a new interactive scene in a quiet Ren'Py visual novel about a PhD student in Kestrel Bay (coastal-alpine university town).",
        "Respond ONLY in strict JSON matching:",
        "{ title: string, bg: string, cast: string[], beat: { speakerId: string, speakerName: string, text: string, choices: [string, string, string] } }",
        "Rules:",
        "- Pick bg ONLY from available_locations and cast (1-3 characters) ONLY from available_characters IDs.",
        "- Continue the story naturally from story_memory and rapport (higher rapport -> warmer, closer, more romantic/honest).",
        "- narrator_only_player_journal is the player's PRIVATE diary. Characters DO NOT KNOW it — NEVER mention or quote it! Use it ONLY behind the scenes to inspire an interesting situation if no other plot is pending.",
        "- track='lab': PhD research, interviews, academic writing, handling stress/critique. track='cafe': public life, ordering, paying, small talk, coastal walks. track='dorm': dorm life (including bathroom/maintenance humor with Kate Callahan), relationships, feelings, anger/boundaries/stress.",
        "- beat.text: 1-2 vivid, natural American English sentences opening the scene.",
        "- beat.choices: 3 simple, natural first-person player replies (NOT forced to use target_words; gently weave 1 recycle_word if natural).",
      ].join("\n");

      const user = JSON.stringify({
        day,
        track,
        default_character: characterName,
        register,
        unit_title: unitTitle,
        target_words: targets.map((t) => ({ term: t.lookup || t.term, definition: t.definition || "" })),
        recycle_words: recycleWords.map((w) => w.lookup || w.term),
        story_memory: storyMemory.slice(-12),
        narrator_only_player_journal: playerJournal.slice(-5),
        rapport,
        available_locations: availableLocations,
        available_characters: availableCharacters,
      });

      const res = await callOpenAICompatible({ settings, system, user, temperature: 0.78, maxTokens: 1800 });
      if (res?.beat?.text) {
        return {
          title: res.title ? String(res.title) : null,
          bg: res.bg ? String(res.bg) : null,
          cast: Array.isArray(res.cast) ? res.cast.map(String).slice(0, 3) : null,
          beat: {
            speakerId: res.beat.speakerId ? String(res.beat.speakerId) : null,
            speakerName: res.beat.speakerName ? String(res.beat.speakerName) : characterName,
            text: String(res.beat.text),
            choices: Array.isArray(res.beat.choices) && res.beat.choices.length
              ? res.beat.choices.map(String).slice(0, 3)
              : ["Sounds good — tell me more.", "Yeah, I was just thinking about that.", "Let's take a look."],
          },
        };
      }
    } catch {}
  }
  const fb = localDynamicScene({ day, track, characterName, register, targets, recycleWords });
  return { title: null, bg: null, cast: null, beat: fb.beats[0] };
}

// Generates the NEXT interactive beat in direct response to what the player just clicked or typed.
export async function generateNextBeat({
  settings,
  day,
  track,
  register,
  sceneTitle = "",
  castInfo = [],
  sceneHistory = [],
  playerText = "",
  beatIndex = 1,
  totalBeats = 5,
  isComposeNext = false,
  isFinalNext = false,
  targets = [],
  recycleWords = [],
  storyMemory = [],
  playerJournal = [],
  rapport = {},
}) {
  if (isApiReady(settings)) {
    try {
      const modeRule = isComposeNext
        ? "- THIS BEAT IS THE COMPOSE BEAT: set compose=true and OMIT choices. End your 1-2 sentence reply with a natural question or opening that makes using target_words easy and natural. Include a concise 1-line hint."
        : isFinalNext
          ? "- THIS IS THE FINAL CLOSING BEAT OF THE SCENE: wrap up naturally in 1-2 sentences, set choices to a 1-item array (e.g. [\"Sounds good, see you later!\"]), and include memory_note (1 sentence summarizing what happened in this scene)."
          : "- Normal interactive beat: reply in 1-2 natural sentences and provide 3 distinct, natural first-person choices (NOT forced to use target_words; gently recycle 1 recycle_word if natural).";

      const system = [
        "You are writing the NEXT immediate line in a live interactive Ren'Py visual novel in Kestrel Bay.",
        "CRITICAL RULE: Directly answer any question in player_message and react genuinely to what the player just said. NEVER ignore their message or jump to an unrelated scripted topic!",
        "Respond ONLY in strict JSON matching:",
        "{ speakerId: string, speakerName: string, text: string, choices?: string[], compose?: boolean, hint?: string, memory_note?: string }",
        "Rules:",
        "- Pick speakerId and speakerName from cast_info (if multiple characters are present, they can naturally trade lines!).",
        "- Keep American English natural, warm, and aligned with register (academic in lab, casual elsewhere) and rapport.",
        "- narrator_only_player_journal is PRIVATE — characters NEVER mention or quote it.",
        modeRule,
      ].join("\n");

      const user = JSON.stringify({
        day,
        track,
        scene_title: sceneTitle,
        register,
        beat_progress: `${beatIndex + 1}/${totalBeats}`,
        cast_info: castInfo,
        scene_so_far: sceneHistory.slice(-10),
        player_message: playerText,
        target_words: isComposeNext ? targets.map((t) => ({ term: t.lookup || t.term, definition: t.definition || "" })) : [],
        recycle_words: recycleWords.map((w) => w.lookup || w.term),
        story_memory: storyMemory.slice(-8),
        narrator_only_player_journal: playerJournal.slice(-3),
        rapport,
      });

      const res = await callOpenAICompatible({ settings, system, user, temperature: 0.75, maxTokens: 1600 });
      if (res?.text) {
        const primary = castInfo[0] || { id: "", name: "" };
        const beat = {
          speakerId: res.speakerId ? String(res.speakerId) : primary.id,
          speakerName: res.speakerName ? String(res.speakerName) : primary.name,
          text: String(res.text),
        };
        if (isComposeNext) {
          beat.compose = true;
          beat.hint = res.hint
            ? String(res.hint)
            : `Use naturally: ${targets.map((t) => t.lookup || t.term).join(", ")}`;
        } else if (isFinalNext) {
          beat.choices = Array.isArray(res.choices) && res.choices.length
            ? [String(res.choices[0])]
            : ["Sounds good — see you next!"];
          beat.isFinal = true;
          if (res.memory_note) beat.memory_note = String(res.memory_note);
        } else {
          beat.choices = Array.isArray(res.choices) && res.choices.length >= 2
            ? res.choices.map(String).slice(0, 3)
            : ["Makes sense — tell me more.", "I hear you.", "Good point, let's do that."];
        }
        return beat;
      }
    } catch {}
  }

  // Graceful local fallback if API is unavailable
  const primary = castInfo[0] || { id: "", name: "" };
  const tList = targets.map((t) => t.lookup || t.term).join(", ");
  if (isComposeNext) {
    return {
      speakerId: primary.id,
      speakerName: primary.name,
      text: `Fair point. How would you put your own take on that right now?`,
      compose: true,
      hint: tList ? `Use naturally: ${tList}` : "",
    };
  }
  if (isFinalNext) {
    return {
      speakerId: primary.id,
      speakerName: primary.name,
      text: "Good talking with you — let's pick this up again soon.",
      choices: ["Sounds good, see you later!"],
      isFinal: true,
      memory_note: `Finished ${sceneTitle || track} on Day ${day}.`,
    };
  }
  return {
    speakerId: primary.id,
    speakerName: primary.name,
    text: "I hear you — that actually makes a lot of sense. What do you think we should do next?",
    choices: ["Let's take it one step at a time.", "Good question — what do you suggest?", "I'm up for trying something new."],
  };
}
