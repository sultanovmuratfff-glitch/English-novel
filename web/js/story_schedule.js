// 3-scene-per-day Ren'Py Visual Novel schedule:
// 1) Morning · Lab (PhD research, interviews, academic writing, handling pressure)
// 2) Day · Café / Public (ordering, paying, everyday life, polite boundaries)
// 3) Evening · Dorm & Bathroom (absurd dorm situations, Kate the plumber arc, psychology & feelings)
//
// Supports multi-character scenes (1-3 sprites on stage, active speaker highlighted).

export const DAILY_TRACKS = [
  { id: "lab", label: "Morning · Lab", bg: "lab_main", register: "academic" },
  { id: "cafe", label: "Day · Café", bg: "downtown_cafe", register: "casual" },
  { id: "dorm", label: "Evening · Dorm", bg: "dorm_bathroom", register: "casual" },
];

export const PROLOGUE_SCENE = {
  day: 0,
  track: "arrival",
  title: "Arrival at Kestrel Bay",
  bg: "train_station_airport",
  cast: ["uncle_ben", "kate_callahan"],
  register: "casual",
  beats: [
    {
      speakerId: "uncle_ben",
      speakerName: "Uncle Ben",
      text: "Easy with the suitcase, newcomer! Welcome to Kestrel Bay — cold ocean wind on the right, snow peaks on the left, and a dorm radiator that sounds like an angry goose.",
      choices: [
        "Thanks, Ben. Long trip — I'm glad I finally made it here.",
        "An angry goose? Sounds like a fun first week.",
        "Nice to meet you. Where do I grab my room keys?",
      ],
    },
    {
      speakerId: "kate_callahan",
      speakerName: "Kate Callahan",
      bg: "dorm_entrance",
      text: "Don't scare them before they even unpack, Ben. I'm Kate — I fix the pipes in this building. If the fourth-floor bathroom starts singing opera tonight, that's normal. Mostly.",
      choices: [
        "Hi Kate! Should I be worried about the hot water?",
        "Singing opera? I'll bring earplugs to the shower.",
        "Good to know who to call when something breaks.",
      ],
    },
    {
      speakerId: "uncle_ben",
      speakerName: "Uncle Ben",
      bg: "dorm_entrance",
      text: "Here's the key to Room 412. Tomorrow starts early: lab in the morning, coffee downtown at midday, and dorm life every evening. Get some sleep — you're going to need it.",
      choices: ["Thanks, both of you. See you tomorrow!"],
    },
  ],
};

export const HANDCRAFTED_SCENES = {
  // ==================== DAY 1 ====================
  "1:lab": {
    day: 1,
    track: "lab",
    title: "First Morning in the Lab",
    bg: "lab_main",
    cast: ["hana_sato", "prof_arthur_pendleton"],
    register: "academic",
    beats: [
      {
        speakerId: "hana_sato",
        speakerName: "Hana Sato",
        text: "You made it on time. I'm Hana — second-year PhD, numerical methods. Fair warning: I've been staring at this solver bug since 6 a.m., so my patience is hanging by a thread.",
        choices: [
          "Sounds rough. Want a fresh pair of eyes on it?",
          "Morning, Hana! We'll figure it out step by step.",
          "I totally get that feeling when code refuses to behave.",
        ],
      },
      {
        speakerId: "prof_arthur_pendleton",
        speakerName: "Prof. Arthur Pendleton",
        text: "Good, you're both here. Before we jump into the equations, remember: frustration makes people rush claims. Calmly explain what failed, not who you're annoyed with.",
        choices: [
          "That's fair. Separating frustration from the data helps a lot.",
          "Morning, Professor. We'll walk through the failing case cleanly.",
          "Good reminder — especially under a tight deadline.",
        ],
      },
      {
        speakerId: "hana_sato",
        speakerName: "Hana Sato",
        text: "Right. The residuals spike along the outer boundary right after we add noisy input. Part of me wanted to delete the whole script out of pure anger.",
        choices: [
          "Been there. Good thing you paused before deleting anything.",
          "Let's isolate the boundary block and run a tiny test.",
          "How do you usually cool off when a run fails overnight?",
        ],
      },
      {
        speakerId: "prof_arthur_pendleton",
        speakerName: "Prof. Arthur Pendleton",
        text: "Every PhD student feels that spike of resentment when a theory meets messy data. The difference between a rookie and a scholar is naming that feeling without letting it drive the analysis.",
        choices: [
          "Makes sense — stay honest about the weak link.",
          "I'll keep that in mind when we write the methods section.",
          "Naming the frustration actually takes some pressure off.",
        ],
      },
      {
        speakerId: "hana_sato",
        speakerName: "Hana Sato",
        compose: true,
        text: "Okay, pretend this is our first real research interview: in one clear sentence, how should we approach this problem without rushing?",
        hint: "Use today's Lab target word(s) naturally.",
        followUp: "Sharp and grounded. Okay — I feel way less tense about this solver now.",
      },
      {
        speakerId: "prof_arthur_pendleton",
        speakerName: "Prof. Arthur Pendleton",
        text: "Very well. Run the small test case this afternoon and send me a two-line summary. Now go grab coffee before you two burn out on day one.",
        choices: ["Thanks, Professor. See you tomorrow!"],
      },
    ],
  },

  "1:cafe": {
    day: 1,
    track: "cafe",
    title: "Midday Coffee Stop",
    bg: "downtown_cafe",
    cast: ["tessa_morgan", "maren_solberg"],
    register: "casual",
    beats: [
      {
        speakerId: "tessa_morgan",
        speakerName: "Tessa Morgan",
        text: "Hey, welcome to Harbor Espresso! I'm Tessa. You look like someone whose morning lab session already tried to test your last nerve.",
        choices: [
          "Is it that obvious? I really need a strong coffee.",
          "Hi Tessa! Yeah, busy first morning already.",
          "You nailed it — what do you recommend?",
        ],
      },
      {
        speakerId: "maren_solberg",
        speakerName: "Maren",
        text: "Go for the flat white. Oh, Tessa — the guy behind us just yelled at the toaster because his bagel popped out early. Whole town's wound up today.",
        choices: [
          "Yelling at a toaster? That's one way to vent.",
          "Sounds like everyone's running on zero sleep.",
          "At least coffee helps lower the tension a bit.",
        ],
      },
      {
        speakerId: "tessa_morgan",
        speakerName: "Tessa Morgan",
        text: "Haha, I'm used to it. Honestly, I don't mind when people admit they're stressed — it's only annoying when they take their anger out on the counter staff.",
        choices: [
          "Totally fair. Being stressed doesn't excuse being rude.",
          "I respect how calm you stay when it gets busy.",
          "Setting clear boundaries makes a big difference.",
        ],
      },
      {
        speakerId: "maren_solberg",
        speakerName: "Maren",
        text: "Wait — Tessa, did you make my drink with almond milk? No pressure, just checking because my stomach hates regular milk.",
        choices: [
          "Good example of asking nicely without making it awkward.",
          "Always smart to double-check before the first sip.",
          "Glad you spoke up right away instead of suffering through it.",
        ],
      },
      {
        speakerId: "tessa_morgan",
        speakerName: "Tessa Morgan",
        compose: true,
        text: "Your turn at the counter — place an order or politely ask a quick question about your drink.",
        hint: "Use today's Café target word naturally.",
        followUp: "Easy, polite, and natural! Coming right up — on the house for surviving morning one.",
      },
      {
        speakerId: "maren_solberg",
        speakerName: "Maren",
        text: "Enjoy the coffee! Watch out tonight — the dorm pipes near the fourth floor always act up right after heavy rain.",
        choices: ["Haha, thanks for the warning! See you around."],
      },
    ],
  },

  "1:dorm": {
    day: 1,
    track: "dorm",
    title: "The Fourth-Floor Bathroom Incident",
    bg: "dorm_bathroom",
    cast: ["kate_callahan", "chloe_miller"],
    register: "casual",
    beats: [
      {
        speakerId: "chloe_miller",
        speakerName: "Chloe Miller",
        text: "Okay, don't panic — I turned on the left shower, and somehow the right sink started spraying cold water straight at the mirror. Now it's making a foghorn noise.",
        choices: [
          "Wait... the sink is jealous of the shower?",
          "Well, that's definitely not in the dorm brochure.",
          "Should I grab a towel or call a priest?",
        ],
      },
      {
        speakerId: "kate_callahan",
        speakerName: "Kate Callahan",
        text: "Step back, I got it. Classic airlock in the old copper line. Every time I think I fixed this bathroom, it invents a new way to insult me personally.",
        choices: [
          "Hi Kate — looks like you're battling the building again.",
          "Honestly impressive that you're still joking about it.",
          "Need someone to hold the flashlight while you shut the valve?",
        ],
      },
      {
        speakerId: "chloe_miller",
        speakerName: "Chloe Miller",
        text: "I actually felt like screaming a minute ago because I had a terrible critique today, and then the toilet flushed itself twice for no reason. Kinda broke my brain.",
        choices: [
          "When you're already overwhelmed, one tiny thing sets you off.",
          "Honestly, laughing at an absurd bathroom beats staying angry.",
          "Rough day? Want to vent over tea once Kate saves us?",
        ],
      },
      {
        speakerId: "kate_callahan",
        speakerName: "Kate Callahan",
        text: "That's the secret, Chloe. Nobody explodes because of a cursed toilet — it's always three days of bottled-up stress looking for an exit. Hand me that wrench, Room 412.",
        choices: [
          "Fair point. Bottled-up stress always spills over somewhere.",
          "Here you go — try not to let the foghorn win.",
          "You're weirdly wise for someone standing in a puddle.",
        ],
      },
      {
        speakerId: "kate_callahan",
        speakerName: "Kate Callahan",
        compose: true,
        text: "Alright, honest check-in while I tighten this valve: how are you actually handling the chaos and stress of your first day?",
        hint: "Use today's Evening target word(s) naturally.",
        followUp: "Respect. Most newcomers pretend everything's fine until they snap. Good to know you can actually talk straight.",
      },
      {
        speakerId: "chloe_miller",
        speakerName: "Chloe Miller",
        text: "And boom — silence! Kate, you're officially my hero. Come on, let's get out of this steam before the radiator remembers how to sing.",
        choices: ["Goodnight, Chloe. Night, Kate!"],
      },
    ],
  },

  // ==================== DAY 2 ====================
  "2:lab": {
    day: 2,
    track: "lab",
    title: "Defending Your First Draft",
    bg: "supervisor_office",
    cast: ["prof_arthur_pendleton", "hana_sato"],
    register: "academic",
    beats: [
      {
        speakerId: "prof_arthur_pendleton",
        speakerName: "Prof. Arthur Pendleton",
        text: "Have a seat, both of you. I read your short note. It's honest, though your introduction still dances around the main flaw in the existing literature.",
        choices: [
          "Fair critique. I can state the gap much more directly.",
          "Thank you for reading it so quickly, Professor.",
          "Which paragraph felt too vague to you?",
        ],
      },
      {
        speakerId: "hana_sato",
        speakerName: "Hana Sato",
        text: "Honestly, I rewrote that opening paragraph three times last night because I was terrified of sounding arrogant.",
        choices: [
          "There's a big line between being clear and being arrogant.",
          "I feel the same way when critiquing published papers.",
          "Clear evidence usually speaks louder than soft wording.",
        ],
      },
      {
        speakerId: "prof_arthur_pendleton",
        speakerName: "Prof. Arthur Pendleton",
        text: "Exactly. Assertive academic writing isn't aggression — it's precision. Say what the evidence shows, admit where uncertainty remains, and move forward.",
        choices: [
          "Good distinction: assertive, not aggressive.",
          "That actually makes revising the draft much easier.",
          "I'll tighten those claims before Friday's seminar.",
        ],
      },
      {
        speakerId: "hana_sato",
        speakerName: "Hana Sato",
        compose: true,
        text: "Give us one crisp academic sentence that clearly states your position without sounding defensive.",
        hint: "Use today's Lab target word naturally.",
        followUp: "Now *that* sounds like a real paper. Nicely done.",
      },
      {
        speakerId: "prof_arthur_pendleton",
        speakerName: "Prof. Arthur Pendleton",
        text: "Agreed. Keep that standard and you'll survive peer review with your sanity intact. Dismissed.",
        choices: ["Thanks, Professor. See you tomorrow!"],
      },
    ],
  },

  "2:cafe": {
    day: 2,
    track: "cafe",
    title: "Overcharged & Keeping Your Cool",
    bg: "downtown_cafe",
    cast: ["tessa_morgan", "kate_callahan"],
    register: "casual",
    beats: [
      {
        speakerId: "kate_callahan",
        speakerName: "Kate Callahan",
        text: "Oh, hey! Didn't expect to run into you here without a wrench in your hand. Tessa, save me before I fall asleep standing up.",
        choices: [
          "Hey Kate! Rough morning with the dorm pipes?",
          "Good to see you somewhere dry for once.",
          "Morning! Coffee definitely beats cold shower spray.",
        ],
      },
      {
        speakerId: "tessa_morgan",
        speakerName: "Tessa Morgan",
        text: "Rough rush hour too — I accidentally double-charged someone's card and I felt awful. Good thing they pointed it out kindly instead of blowing up.",
        choices: [
          "Mistakes happen — calm honesty fixes them in ten seconds.",
          "Good reminder to always glance at the receipt.",
          "Way better when nobody turns a tiny error into a fight.",
        ],
      },
      {
        speakerId: "kate_callahan",
        speakerName: "Kate Callahan",
        text: "Half the arguments I see in that dorm happen because people swallow small annoyances until they explode at the wrong person.",
        choices: [
          "So true. Speaking up early keeps things simple.",
          "Sounds like you're part plumber, part therapist.",
          "I'm definitely working on saying things calmly right away.",
        ],
      },
      {
        speakerId: "kate_callahan",
        speakerName: "Kate Callahan",
        compose: true,
        text: "Say something natural here — order your lunch, mention the bill, or tell Kate what you think about handling annoyance calmly.",
        hint: "Use today's Café target word naturally.",
        followUp: "See? Direct, chill, and no drama. I like talking with you.",
      },
      {
        speakerId: "tessa_morgan",
        speakerName: "Tessa Morgan",
        text: "Here you go — checked the receipt twice this time! Have a good afternoon, you two.",
        choices: ["Thanks, Tessa! Catch you later, Kate."],
      },
    ],
  },

  "2:dorm": {
    day: 2,
    track: "dorm",
    title: "The Mystery of the Self-Locking Stall",
    bg: "dorm_bathroom",
    cast: ["kate_callahan", "uncle_ben"],
    register: "casual",
    beats: [
      {
        speakerId: "uncle_ben",
        speakerName: "Uncle Ben",
        text: "Alright, Kate, explain this one to me. The door on stall two locks itself every time somebody slams the hallway window.",
        choices: [
          "Please tell me nobody got trapped in there today.",
          "This dorm really has its own personality.",
          "Do we need a secret knock to use the bathroom now?",
        ],
      },
      {
        speakerId: "kate_callahan",
        speakerName: "Kate Callahan",
        text: "Vibration shakes the old latch loose. Honestly, Ben, I almost laughed when you tried to explain it with a broomstick through the gap.",
        choices: [
          "A broomstick? Now I wish I'd seen that.",
          "At least nobody broke down crying this time.",
          "Sounds like a wild Tuesday in Kestrel Bay.",
        ],
      },
      {
        speakerId: "uncle_ben",
        speakerName: "Uncle Ben",
        text: "Hey, stress makes a man creative! Even if I was half ready to kick the door off the hinges.",
        choices: [
          "Good thing Kate saved the door from your temper.",
          "Funny how tension makes simple problems feel huge.",
          "Respect for staying patient with a 30-year-old building.",
        ],
      },
      {
        speakerId: "kate_callahan",
        speakerName: "Kate Callahan",
        compose: true,
        text: "Real talk before I pack up my tools: what usually helps you stay calm when something absurd pushes your buttons?",
        hint: "Use today's Evening target word(s) naturally.",
        followUp: "That's actually a really healthy habit. If the door traps you tomorrow, knock twice — I'll bring coffee too.",
      },
      {
        speakerId: "uncle_ben",
        speakerName: "Uncle Ben",
        text: "Latch is fixed, pride is bruised, and it's time for bed. Go get some rest, kid — day three's waiting.",
        choices: ["Goodnight, Ben. Thanks, Kate!"],
      },
    ],
  },
  "3:cafe": {
    day: 3,
    track: "cafe",
    title: "Afternoon Walk by the Beach",
    bg: "sandy_beach",
    cast: ["maren_solberg", "tessa_morgan"],
    register: "casual",
    beats: [
      {
        speakerId: "maren_solberg",
        speakerName: "Maren",
        text: "Good thing we ditched the café counter for an hour. The tide's low and the wind finally calmed down — feels like a totally different town out here.",
        choices: [
          "Honestly, I needed this break from the screens.",
          "Glad you invited me out here today.",
          "The ocean looks unreal in this afternoon light.",
        ],
      },
      {
        speakerId: "tessa_morgan",
        speakerName: "Tessa Morgan",
        text: "Right? I forget how close the bay is until someone actually drags me away from the espresso machine. Feels nice just standing here with no rush.",
        choices: [
          "Definitely beats watching a clock in the lab.",
          "You two make a pretty good team for finding quiet spots.",
          "Sometimes slowing down for ten minutes fixes the whole day.",
        ],
      },
      {
        speakerId: "maren_solberg",
        speakerName: "Maren",
        text: "Hey — I noticed you've been way more relaxed around us than on day one. First week can be lonely when you don't know anyone yet.",
        choices: [
          "Having you guys around honestly made it feel like home.",
          "Yeah, I was pretty tense at first, not gonna lie.",
          "Easy to relax when the company is this good.",
        ],
      },
      {
        speakerId: "maren_solberg",
        speakerName: "Maren",
        compose: true,
        text: "Tell us in one honest sentence what you've enjoyed most about getting closer to people here.",
        hint: "Use today's target word naturally.",
        followUp: "Okay, that actually made my whole afternoon. Let's stay out here until the breeze cools off.",
      },
      {
        speakerId: "tessa_morgan",
        speakerName: "Tessa Morgan",
        text: "Best break all week. Walk back together before sunset?",
        choices: ["I'd really like that. Let's go."],
      },
    ],
  },

  "3:dorm": {
    day: 3,
    track: "dorm",
    title: "Late Steam & Quiet Talks",
    bg: "dorm_bathroom",
    cast: ["kate_callahan", "chloe_miller"],
    register: "casual",
    beats: [
      {
        speakerId: "kate_callahan",
        speakerName: "Kate Callahan",
        text: "Okay, official victory — zero whistling pipes tonight. Just warm steam and quiet. Honestly, I didn't expect fixing this floor to become my favorite part of the day.",
        choices: [
          "Pretty sure that's the first nice thing you've said about this bathroom.",
          "Glad you're here — this hallway's way better with you around.",
          "Victory earned. Any chance you're off the clock now?",
        ],
      },
      {
        speakerId: "chloe_miller",
        speakerName: "Chloe Miller",
        text: "Careful, Kate — that sounded almost romantic. Though honestly, I kind of like how quiet the dorm gets once everyone stops stressing about deadlines.",
        choices: [
          "Quiet evenings like this feel way too rare.",
          "You two are making it very hard to stay stressed.",
          "Tea on the rooftop after this sounds pretty good too.",
        ],
      },
      {
        speakerId: "kate_callahan",
        speakerName: "Kate Callahan",
        text: "I'm not great at pretending I don't care. When I trust someone, I'd rather just stay and talk straight instead of hiding behind jokes.",
        choices: [
          "I really appreciate that about you, Kate.",
          "Honest conversations are worth a lot more than small talk.",
          "Sounds like we're on the same page.",
        ],
      },
      {
        speakerId: "chloe_miller",
        speakerName: "Chloe Miller",
        compose: true,
        text: "Your turn — say one warm, honest line about how close you feel to your evening crew here.",
        hint: "Use today's Evening target word(s) naturally.",
        followUp: "Aw, okay, now you're actually making me blush. Come on — let's call it a night on a good note.",
      },
      {
        speakerId: "kate_callahan",
        speakerName: "Kate Callahan",
        text: "Goodnight, Room 412. Knock anytime you want to talk — broken pipe or not.",
        choices: ["Goodnight, Kate. Night, Chloe!"],
      },
    ],
  },
};

export function getHandcraftedScene(day, trackId) {
  return HANDCRAFTED_SCENES[`${day}:${trackId}`] || null;
}

export function getDynamicSceneTemplate(day, trackId) {
  if (trackId === "lab") {
    return {
      day,
      track: "lab",
      title: `Day ${day} · Morning in the Lab`,
      bg: day % 2 === 0 ? "supervisor_office" : "lab_main",
      cast: day % 2 === 0 ? ["prof_arthur_pendleton", "hana_sato"] : ["hana_sato"],
      characterId: day % 2 === 0 ? "prof_arthur_pendleton" : "hana_sato",
      characterName: day % 2 === 0 ? "Prof. Arthur Pendleton" : "Hana Sato",
      register: "academic",
      };
  }
  if (trackId === "cafe") {
    return {
      day,
      track: "cafe",
      title: `Day ${day} · Midday Café`,
      bg: "downtown_cafe",
      cast: day % 2 === 0 ? ["tessa_morgan", "maren_solberg"] : ["tessa_morgan"],
      characterId: "tessa_morgan",
      characterName: "Tessa Morgan",
      register: "casual",
      };
  }
  return {
    day,
    track: "dorm",
    title: `Day ${day} · Evening in the Dorm`,
    bg: day % 3 === 0 ? "dorm_bathroom" : day % 2 === 0 ? "dorm_entrance" : "dorm_kitchen",
    cast: day % 3 === 0 ? ["kate_callahan", "chloe_miller"] : day % 2 === 0 ? ["uncle_ben", "kate_callahan"] : ["chloe_miller"],
    characterId: day % 3 === 0 ? "kate_callahan" : day % 2 === 0 ? "uncle_ben" : "chloe_miller",
    characterName: day % 3 === 0 ? "Kate Callahan" : day % 2 === 0 ? "Uncle Ben" : "Chloe Miller",
    register: "casual",
    };
}
