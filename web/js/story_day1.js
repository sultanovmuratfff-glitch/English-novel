// Day 1 Full Demo Narrative: Prologue ("Arrival at Kestrel Bay") + 5 Linked Acts
// Style: JoJo's Bizarre Adventure Part 4 (Diamond is Unbreakable)

export const PROLOGUE_BG = "train_station_airport";

export const PROLOGUE_BEATS = [
  {
    kicker: "PROLOGUE · EPISODE 01",
    title: "ARRIVAL: KESTREL BAY",
    text: "Early morning. The regional train pulls in with a short metallic sigh. A cold, salty ocean wind hits you at once — and to the left, snow-capped peaks rise above the pines.",
    sub: "A suitcase, a folder with your admission letter, and a slightly jet-lagged head.",
  },
  {
    kicker: "THE SETUP",
    title: "THE NEW PhD CONTRACT",
    text: "You've come to Kestrel Bay for a PhD in Applied Mathematics & Programming. Ahead lie years of optimization, numerical methods, GPU clusters, deadlines — and English, which everyone here speaks, from professors to surfers.",
    sub: "Locals call this town a quiet harbour. But for a first day, the sky is far too bright.",
  },
  {
    kicker: "DAY ONE PLAN",
    title: "FIVE ENCOUNTERS BEFORE MIDNIGHT",
    text: "Today you have to do it all: pick up your dorm keys, survive your first meeting with your supervisor, sort out the code in the lab, don't go hungry in the evening — and finally see why people fall in love with this bay.",
    sub: "Each dialogue checks your English (AI #1 Judge) and changes your relationships in town (AI #2 Director).",
  },
];

export const ARRIVAL_MOODS = [
  {
    id: "ambitious",
    label: "Take the department by storm from day one",
    detail: "+confident tone · academic ambition",
    fact: "The player arrived in Kestrel Bay with an ambitious mindset: eager to prove themselves in the department and squeeze the most out of the PhD.",
    startRelBonus: { trust: 1, chemistry: 0, tension: 1 },
  },
  {
    id: "steady",
    label: "Settle in calmly, step by step",
    detail: "+even tone · focus on adapting",
    fact: "The player decided not to burn out on day one: settle in calmly, learn the rules and move step by step.",
    startRelBonus: { trust: 1, chemistry: 0, tension: 0 },
  },
  {
    id: "alive",
    label: "People, ocean and life first",
    detail: "+warm tone · open to meeting people",
    fact: "The PhD isn't the only thing on the player's mind: they came to feel the town, meet people and keep life alive beyond the equations.",
    startRelBonus: { trust: 0, chemistry: 1, tension: 0 },
  },
];

export const DAY1_ACTS = [
  {
    id: "act_1_dorm",
    actNumber: 1,
    totalActs: 5,
    phaseIdx: 0, // morning
    title: "Act I · Keys to a New Life",
    subtitle: "Dormitory · Morning",
    locationId: "dorm_entrance",
    characterId: "uncle_ben",
    register: "casual",
    minTurns: 1,
    questObjective: "Get the key to Room 412 from Ben",
    questReward: { xp: 75, label: "Room 412 unlocked" },
    sfx: "dodo",
    sfxText: "ドドドド",
    introBeats: [
      "The dorm lobby smells of coffee and wet cedar. A ring of brass keys jingles behind the oak counter.",
      "The mustachioed caretaker sizes up your suitcase with a single glance — as if deciding whether you'll last even one semester.",
    ],
    openingEmotion: "smiling",
    openingLine:
      "Well, look who finally rolled in — the new applied-math PhD! Room 412, corner window facing the ridge. The wind's rough this morning, so tell me straight: how are you holding up?",
    options: [
      {
        tone: "Playful",
        text: "To cut a long story short, my flight was bumpy enough to shake loose a few brain cells, so I can't wait to settle in and get used to the cold wind. What should I know about this dorm?",
      },
      {
        tone: "Honest",
        text: "To cut a long story short, I'm exhausted but ready to settle in and get used to the wind. Honestly, is the coffee in this dorm as legendary as the view?",
      },
      {
        tone: "Confident",
        text: "To cut a long story short, I plan to settle in fast and get used to the ridge wind by tomorrow. Give me the key, and I'll prove it!",
      },
    ],
    targetVocabIds: ["pv_adv_0869", "ox_3618", "idm_0008"], // settle in, get used to sth, cut a long story short
    goals: [
      { id: "friendly", label: "Joke about the flight and ask about the dorm", intent: "trust" },
      { id: "honest", label: "Admit you're tired and just want to settle in", intent: "honest" },
      { id: "confident", label: "Answer cheerfully that you're ready for any local wind", intent: "playful" },
    ],
    localReplies: [
      "Hah! Honest answer — I like that already. Room 412 has the quietest radiators on the floor, and there's spare coffee in the kitchen after six. Don't lose that key, rookie, or I'll charge you in stories!",
      "Fair enough, kid! Most folks take two weeks just to stop squinting at the ocean glare. Give yourself a couple of days — Kestrel Bay grows on you faster than you expect.",
    ],
    localNote: "Ben handed you the key to Room 412 and remembered your first impression.",
  },
  {
    id: "act_2_advisor",
    actNumber: 2,
    totalActs: 5,
    phaseIdx: 1, // day
    title: "Act II · A Glint on the Supervisor's Glasses",
    subtitle: "Prof. Pendleton's Office · Day",
    locationId: "supervisor_office",
    characterId: "prof_arthur_pendleton",
    register: "academic",
    minTurns: 1,
    questObjective: "Survive Prof. Pendleton's opening question",
    questReward: { xp: 75, label: "First-year scope approved" },
    sfx: "menacing",
    sfxText: "ゴゴゴゴ",
    introBeats: [
      "Stripes of daylight slice through the blinds. On the chalkboard: phase portraits and crossed-out lemmas.",
      "Professor Pendleton adjusts his glasses. For a moment the lenses flash white. It has begun.",
    ],
    openingEmotion: "thinking",
    openingLine:
      "Have a seat. You crossed half the planet to join this department, so let's skip the pleasantries. In two crisp sentences: what question drives your first year here, and what could break it?",
    options: [
      {
        tone: "Defend",
        text: "My hypothesis is that the reduced model captures the main mixing, and I'll keep the scope tight enough to account for the missing boundary data.",
      },
      {
        tone: "Pilot",
        text: "My working hypothesis is that we can defend a narrow scope first, then account for the gaps with a small pilot test.",
      },
      {
        tone: "Cautious",
        text: "I'd start with one clear hypothesis, keep the scope small, and account for any weak spots before we chase the whole ocean.",
      },
    ],
    targetVocabIds: ["ox_4908", "ox_5595", "pv_adv_0001"], // hypothesis, scope, account for sth
    goals: [
      { id: "defend", label: "Clearly defend your topic and define the scope of the research", intent: "defend" },
      { id: "compromise", label: "Propose a narrow pilot to validate the data first", intent: "compromise" },
      { id: "challenge", label: "Honestly point out a weakness in the standard method", intent: "challenge" },
    ],
    localReplies: [
      "Precise. I rarely hear a first-year student frame that cleanly without hiding behind buzzwords. Bring me a preliminary convergence test on Friday — and don't bury your caveats in the appendix.",
      "Good instinct questioning the scope early. A disciplined PhD isn't about solving the entire ocean in year one — it's about proving one claim so solidly nobody can knock it down. Now go meet Hana in the lab.",
    ],
    localNote: "Prof. Pendleton approved your starting plan and expects a first test on Friday.",
  },
  {
    id: "act_3_lab",
    actNumber: 3,
    totalActs: 5,
    phaseIdx: 1, // day
    title: "Act III · The Lab Above the Bay",
    subtitle: "Computational Lab · Day",
    locationId: "lab_main",
    characterId: "hana_sato",
    register: "academic",
    minTurns: 1,
    questObjective: "Help Hana spot what breaks the solver",
    questReward: { xp: 75, label: "Lab partnership opened" },
    sfx: "spark",
    sfxText: "ズキュゥゥン",
    introBeats: [
      "The lab's huge window opens onto both halves of Kestrel Bay at once: the snowy ridge and the turquoise bay.",
      "Hana Sato turns from two monitors full of Lorenz attractors and nudges her glasses up.",
    ],
    openingEmotion: "smiling",
    openingLine:
      "So you're the newcomer Pendleton didn't scare off? Good. My solver finally ran overnight, but the residuals keep spiking along the edge. Before we trust these numbers, what's your read on how we should check them?",
    options: [
      {
        tone: "Rigorous",
        text: "I think the key assumption breaks near the boundary, so we should verify the residuals on a smaller grid before trusting the solver.",
      },
      {
        tone: "Practical",
        text: "Let's question that assumption at the boundary and verify the code with a tiny test case first.",
      },
      {
        tone: "Skeptical",
        text: "Maybe the model's core assumption fails at the boundary; I'd verify the solver against a clean benchmark before we trust these plots.",
      },
    ],
    targetVocabIds: ["ox_4136", "ox_4219", "ox_5941"], // assumption, boundary, verify
    goals: [
      { id: "debug", label: "Work through the boundary conditions and propose a code check", intent: "defend" },
      { id: "team", label: "Suggest checking together on a small dataset step by step", intent: "compromise" },
      { id: "challenge", label: "Question the model's core assumption", intent: "challenge" },
    ],
    localReplies: [
      "Oh? Sharp eye — I suspected that corner case too, though I secretly hoped it would behave. Fine, let's isolate that block before the seminar. Maybe having a second pair of eyes in this lab won't be terrible after all.",
      "Fair enough. I hate rushing verification when the plots look pretty — pretty plots lie the loudest. Pull up a chair; I'll grab two espressos after we lock down the test case.",
    ],
    localNote: "Hana liked your approach — now you're working through the solver together.",
  },
  {
    id: "act_4_kitchen",
    actNumber: 4,
    totalActs: 5,
    phaseIdx: 2, // evening
    title: "Act IV · Fairy Lights and Late Tea",
    subtitle: "Shared Dorm Kitchen · Evening",
    locationId: "dorm_kitchen",
    characterId: "chloe_miller",
    register: "casual",
    minTurns: 1,
    questObjective: "Break the ice with Chloe over late-night ramen",
    questReward: { xp: 75, label: "Lookout spot revealed" },
    sfx: "doki",
    sfxText: "ドキドキ",
    introBeats: [
      "Outside the window the sky has turned a violet-gold sunset. The shared kitchen hums quietly with a kettle and warm fairy lights.",
      "A bowl of ramen is already steaming on the table, and the girl from down the hall waves at you with her mug.",
    ],
    openingEmotion: "warm",
    openingLine:
      "Hey, Room 412! Surviving your first day in Kestrel Bay without turning into a whiteboard ghost? I'm Chloe — design grad, officially undefeated at late-night ramen. Sit down before the kettle dies. How did day one treat you?",
    options: [
      {
        tone: "Flirty",
        text: "I'm still trying to figure out this wild first day, but I'd love to hang out here more often — I look forward to our next late-night ramen.",
      },
      {
        tone: "Warm",
        text: "I can't figure out how you made this ramen taste like home. We should hang out again soon; I look forward to it.",
      },
      {
        tone: "Curious",
        text: "I'm trying to figure out why every corner of this dorm smells like coffee. Let's hang out more — I look forward to meeting your friends on the floor.",
      },
    ],
    targetVocabIds: ["pv_int_0269", "pv_adv_0518", "pv_adv_0642"], // figure out, hang out, look forward to
    goals: [
      { id: "flirt", label: "Joke that the ramen saved you and suggest hanging out more", intent: "romance" },
      { id: "support", label: "Open up honestly about how your first day went", intent: "trust" },
      { id: "explore", label: "Ask where the best places to go in town are this weekend", intent: "playful" },
    ],
    localReplies: [
      "Ha, see? That's the best decision you've made since getting off the train! You should come up to the cliff lookout before it gets pitch dark — seriously, the whole bay glows like a postcard. Wait, are you smiling at the ramen or at me?",
      "Honestly, that sounds like a killer first day. Pendleton hasn't scared everyone off yet! Stick around this floor — I'll drag you to the farmers' market this weekend so you don't live solely on coffee and equations.",
    ],
    localNote: "Chloe became your first warm connection on the floor.",
  },
  {
    id: "act_5_lookout",
    actNumber: 5,
    totalActs: 5,
    phaseIdx: 3, // night
    title: "Act V · Between the Mountains and the Ocean",
    subtitle: "Scenic Lookout · Night",
    locationId: "scenic_lookout",
    characterId: "maren_solberg",
    register: "casual",
    mode: "dialogue",
    minTurns: 3,
    questObjective: "Win Maren's respect in a 3-line conversation at the lookout",
    questReward: { xp: 150, label: "Day 1 Finale & Ocean Arc unlocked" },
    sfx: "menacing",
    sfxText: "ゴゴゴゴ",
    introBeats: [
      "Following Chloe's advice, you climb up to the rocky lookout. To the left — icy peaks under the stars; to the right — the dark, glittering bay.",
      "A girl in a sea windbreaker stands at the wooden railing. The wind tugs at her light hair — she was clearly waiting for exactly this tide.",
    ],
    openingEmotion: "excited",
    openingLine:
      "You picked a wild night to find this cliff. Name's Maren — I track ocean currents down by the surf shack. Look at that tide pulling the whole bay like a silver thread. From up here, the mountains and the sea almost stare each other down. So tell me — what do you notice first?",
    targetVocabIds: ["ox_5844", "idm_0608", "idm_0009"], // tide, the tide turns, have second thoughts
    // Key plot-moving scene: the player composes a three-line dialogue.
    dialogueTurns: [
      {
        targetId: "ox_5844",
        replyHint: "React to the tide, the water, or the view from the cliff.",
        followUp:
          "Ha, you've got an eye for it. The tide turns fast around these cliffs — one minute the bay is black, the next it's glowing silver. Be honest: did anything about Kestrel Bay change for you today?",
        followUpEmotion: "smiling",
        note: "Maren noticed how closely you watched the tide.",
      },
      {
        targetId: "idm_0608",
        replyHint: "Say how your mood or perspective shifted today (try “the tide turns”).",
        followUp:
          "I know that feeling. Be honest with me — now that you've seen this view, do you have second thoughts about moving here, or does it already feel like home?",
        followUpEmotion: "thinking",
        note: "Maren liked your honesty about how the bay changed things.",
      },
      {
        targetId: "idm_0009",
        replyHint: "Answer honestly whether you have doubts about moving here (try “have second thoughts”).",
        followUp:
          "Ha! I like your style. Most newcomers stare at their phones and miss the entire sky changing color. Stop by the surf shack when your code gives you a headache — I'll trade you a real wave forecast for one good equation. Welcome to Kestrel Bay — I think you're going to fit in just fine.",
        followUpEmotion: "warm",
        note: "Day 1 finale: you met Maren Solberg — the ocean storyline is now open!",
      },
    ],
    localReplies: [
      "Ha! I like your style. Most newcomers stare at their phones and miss the entire sky changing color. Stop by the surf shack when your code gives you a headache — I'll trade you a real wave forecast for one good equation.",
      "Good. Hold onto that feeling when the semester gets loud. Kestrel Bay has a funny way of pulling people in — looks like your real story here just kicked off.",
    ],
    localNote: "Day 1 finale: you met Maren Solberg — the ocean storyline is now open!",
  },
];

export function getDay1Act(index) {
  return DAY1_ACTS[index] || null;
}

export function getDay1Summary(state, bundle) {
  const metIds = ["uncle_ben", "prof_arthur_pendleton", "hana_sato", "chloe_miller", "maren_solberg"];
  const charMap = new Map(bundle.characters.map((c) => [c.id, c]));
  const met = metIds
    .map((id) => {
      const ch = charMap.get(id);
      const r = state.relationships?.[id] || { trust: 0, chemistry: 0, tension: 0 };
      return ch ? { id, name: ch.name, role: ch.role, romanceable: ch.romanceable, ...r } : null;
    })
    .filter(Boolean);

  return {
    wordsPracticed: state.dailyDoneAcad.length + state.dailyDoneCasual.length,
    acadDone: state.dailyDoneAcad.length,
    casualDone: state.dailyDoneCasual.length,
    quotesCount: state.bestQuotes.length,
    moodLabel: ARRIVAL_MOODS.find((m) => m.id === state.playerMood)?.label || "—",
    met,
  };
}
