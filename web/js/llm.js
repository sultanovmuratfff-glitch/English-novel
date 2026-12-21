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

export function matchesTarget(text, item) {
  const lower = String(text || "").toLowerCase().replace(/[’‘]/g, "'");
  const base = (item?.lookup || item?.term || "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .replace(/\b(sth|sb|swh)\b/g, "")
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ")
    .trim();

  const words = base.split(/\s+/).filter((w) => w.length >= 2);
  if (!words.length) return true;

  if (words.length === 1) {
    const w = words[0];
    const stem = w.length > 5 ? w.slice(0, -2) : w.length > 3 ? w.slice(0, -1) : w;
    return new RegExp(`\\b${escapeRegExp(stem)}[a-z'-]*\\b`, "i").test(lower);
  }
  if (words.length === 2) {
    const firstStem = words[0].length > 4 ? words[0].slice(0, -1) : words[0];
    return new RegExp(
      `\\b${escapeRegExp(firstStem)}[a-z'-]*\\b(?:\\s+\\S+){0,3}\\s+\\b${escapeRegExp(words[1])}[a-z'-]*\\b`,
      "i"
    ).test(lower);
  }
  const content = words.filter((w) => !["a", "an", "the", "to", "of", "in", "on", "at", "and", "or"].includes(w));
  const check = content.length ? content : words;
  const hits = check.filter((w) => {
    const st = w.length > 5 ? w.slice(0, -1) : w;
    return new RegExp(`\\b${escapeRegExp(st)}[a-z'-]*\\b`, "i").test(lower);
  }).length;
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

      const res = await callOpenAICompatible({ settings, system, user, temperature: 0.1, maxTokens: 900 });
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

// Generates a cohesive 5-beat scene for Day 3+ (4 choice beats recycling earlier words + 1 compose beat).
export async function generateDynamicScene({
  settings,
  day,
  track,
  characterName,
  register,
  targets = [],
  recycleWords = [],
  unitTitle = "",
}) {
  if (isApiReady(settings)) {
    try {
      const system = [
        "You write concise, natural American English scenes for a quiet Ren'Py visual novel about a PhD student in Kestrel Bay.",
        "Respond ONLY in strict JSON matching:",
        "{ beats: [{ text: string, choices?: [string, string, string] | [string], compose?: boolean, hint?: string, followUp?: string }] }",
        "Rules:",
        "- Return exactly 5 beats.",
        "- Beats 0, 1, 2: normal NPC lines (1-2 vivid sentences) with 3 simple, natural reply choices. Choices must NOT be forced to use target_words; instead gently recycle 1-2 recycle_words where natural.",
        "- Beat 3: set compose: true, NO choices. Ask a clear question that makes using target_words natural and easy. Include a 1-line hint and a warm natural followUp reaction.",
        "- Beat 4: short closing NPC line with 1 simple choice to move to the next scene.",
        "- Match track: lab = PhD/research/interviews/academic writing; cafe = ordering/paying/everyday public life; dorm = daily life/roommates/theme unit.",
      ].join("\n");

      const user = JSON.stringify({
        day,
        track,
        character: characterName,
        register,
        unit_title: unitTitle,
        target_words: targets.map((t) => ({ term: t.lookup || t.term, definition: t.definition || "" })),
        recycle_words: recycleWords.map((w) => w.lookup || w.term),
      });

      const res = await callOpenAICompatible({ settings, system, user, temperature: 0.72, maxTokens: 1800 });
      if (Array.isArray(res.beats) && res.beats.length >= 4) {
        return { beats: res.beats };
      }
    } catch {}
  }
  return localDynamicScene({ day, track, characterName, register, targets, recycleWords });
}
