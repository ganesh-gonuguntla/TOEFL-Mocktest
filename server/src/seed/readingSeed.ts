import { buildCompleteTheWords, type Topic } from "@mockband/shared";

export interface SeedItemInput {
  taskType: string;
  topic: Topic;
  difficulty: number;
  modulePath: string;
  groupId?: string;
  groupIndex?: number;
  payload: Record<string, unknown>;
  answerKey: Record<string, unknown>;
  explanation: string;
  contentHash: string;
}

function makeCompleteWords(
  hash: string,
  modulePath: string,
  topic: Topic,
  difficulty: number,
  title: string,
  paragraph: string,
  explanation: string,
): SeedItemInput {
  const { payload, answerKey } = buildCompleteTheWords(paragraph, title, explanation);
  return {
    taskType: "reading_complete_words",
    topic,
    difficulty,
    modulePath,
    groupId: hash,
    groupIndex: 0,
    payload: payload as unknown as Record<string, unknown>,
    answerKey: answerKey as unknown as Record<string, unknown>,
    explanation,
    contentHash: hash,
  };
}

interface McqSeedSpec {
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  skill?: string;
}

function makeDailyLifeGroup(
  groupId: string,
  modulePath: string,
  topic: Topic,
  difficulty: number,
  doc: {
    format: "notice" | "email" | "text_chain" | "menu" | "schedule" | "invoice" | "memo" | "flyer";
    title: string;
    meta?: Record<string, string>;
    body: string;
    messages?: Array<{ sender: string; time?: string; text: string }>;
    rows?: string[][];
  },
  questions: McqSeedSpec[],
): SeedItemInput[] {
  const ids = ["a", "b", "c", "d"];
  return questions.map((q, idx) => ({
    taskType: "reading_daily_life",
    topic,
    difficulty,
    modulePath,
    groupId,
    groupIndex: idx,
    payload: {
      ...doc,
      question: q.question,
      options: q.options.map((text, oi) => ({ id: ids[oi], text })),
      groupId,
      groupIndex: idx,
      groupSize: questions.length,
    },
    answerKey: {
      correctOptionId: ids[q.correctIndex],
      explanation: q.explanation,
      skill: q.skill ?? "detail",
    },
    explanation: q.explanation,
    contentHash: `${groupId}_q${idx}`,
  }));
}

function makeAcademicGroup(
  groupId: string,
  modulePath: string,
  topic: Topic,
  difficulty: number,
  title: string,
  paragraphs: string[],
  questions: McqSeedSpec[],
): SeedItemInput[] {
  const ids = ["a", "b", "c", "d"];
  return questions.map((q, idx) => ({
    taskType: "reading_academic_passage",
    topic,
    difficulty,
    modulePath,
    groupId,
    groupIndex: idx,
    payload: {
      title,
      paragraphs,
      question: q.question,
      options: q.options.map((text, oi) => ({ id: ids[oi], text })),
      groupId,
      groupIndex: idx,
      groupSize: questions.length,
      skill: q.skill ?? "detail",
    },
    answerKey: {
      correctOptionId: ids[q.correctIndex],
      explanation: q.explanation,
      skill: q.skill ?? "detail",
    },
    explanation: q.explanation,
    contentHash: `${groupId}_q${idx}`,
  }));
}

export function buildReadingSeed(): SeedItemInput[] {
  const items: SeedItemInput[] = [];

  /* ======================== READING MODULE 1 (25 items) ======================== */
  // 1 Complete the Words (10 blanks)
  items.push(
    makeCompleteWords(
      "r_m1_ctw_1",
      "reading.m1",
      "life science",
      3,
      "Urban Tree Canopies",
      "City planners increasingly recognize the practical benefits of planting shade trees along residential streets. Beyond improving neighborhood appearance, mature canopies significantly reduce summer temperatures by blocking direct sunlight and releasing moisture into surrounding air. Furthermore, dense foliage captures fine airborne dust particles while sturdy root networks absorb excess rainwater during intense seasonal storms. Although municipal planting programs require steady maintenance budgets, long-term savings on cooling electricity and stormwater drainage regularly outweigh the initial public investment.",
      "Context clues about urban forestry, heat reduction, and stormwater management identify each missing suffix.",
    ),
  );

  // Daily Life Text 1 (2 Qs) - Email
  items.push(
    ...makeDailyLifeGroup(
      "r_m1_dl_1",
      "reading.m1",
      "campus life",
      2,
      {
        format: "email",
        title: "Updated Printing Quota for Spring Term",
        meta: {
          From: "IT Help Desk <helpdesk@harborview.edu>",
          To: "All Undergraduate Students",
          Date: "February 3",
          Subject: "Spring printing credit & duplex defaults",
        },
        body: "Starting Monday, February 10, every full-time student will receive 250 black-and-white printing pages per semester instead of 200. Unused credits do not roll over to the fall term. To reduce paper waste, all library printers now default to double-sided output; students who require single-sided copies for lab charts must select that option manually before sending the job. Color printing remains $0.15 per page and is deducted directly from your campus card balance rather than the free quota.",
      },
      [
        {
          question: "What happens to printing credits that are not used by the end of the spring term?",
          options: [
            "They are converted into campus card cash.",
            "They expire and cannot be carried into the fall term.",
            "They are transferred automatically to a lab partner.",
            "They pay for future color printing charges.",
          ],
          correctIndex: 1,
          explanation: "The email states explicitly that 'Unused credits do not roll over to the fall term.'",
          skill: "detail",
        },
        {
          question: "How can a student print a lab chart on only one side of each sheet?",
          options: [
            "By submitting a request ticket to the IT Help Desk",
            "By using a color printer instead of a black-and-white printer",
            "By changing the printer setting manually before printing",
            "By paying an extra $0.15 per page at the desk",
          ],
          correctIndex: 2,
          explanation: "The notice explains that printers default to double-sided, so single-sided printing must be selected manually before sending the job.",
          skill: "detail",
        },
      ],
    ),
  );

  // Daily Life Text 2 (3 Qs) - Text Chain
  items.push(
    ...makeDailyLifeGroup(
      "r_m1_dl_2",
      "reading.m1",
      "campus life",
      3,
      {
        format: "text_chain",
        title: "Group Study Chat — History Seminar",
        body: "Conversation among Maya, Devon, and Priya about their Thursday seminar presentation.",
        messages: [
          { sender: "Maya", time: "2:14 PM", text: "Hey both, Prof. Patel moved our slide check from Wednesday morning to Thursday at 9:30." },
          { sender: "Devon", time: "2:16 PM", text: "Good news—that gives me tonight to fix the citation format on slides 6–9." },
          { sender: "Priya", time: "2:18 PM", text: "Wait, is the presentation itself still on Friday? I booked the train home for Friday night." },
          { sender: "Maya", time: "2:19 PM", text: "Yes, Friday at 1 PM in Hall B. Also, let's meet in Study Room 204 tomorrow at 4 to rehearse timing once." },
          { sender: "Devon", time: "2:21 PM", text: "I'm in lab until 4:15, so I'll join right after. Could you save a chair?" },
        ],
      },
      [
        {
          question: "Why is Devon pleased about the schedule change?",
          options: [
            "His Friday train ticket will be cheaper.",
            "He has extra time to correct citations on several slides.",
            "He no longer has to attend Thursday's lab session.",
            "The presentation moved to a smaller classroom.",
          ],
          correctIndex: 1,
          explanation: "Devon says the extra time lets him 'fix the citation format on slides 6–9.'",
          skill: "detail",
        },
        {
          question: "What does Priya seem concerned about?",
          options: [
            "Whether her slide section is too long",
            "Whether the group can reserve Study Room 204",
            "Whether the change conflicts with her travel plans",
            "Whether Professor Patel will attend the rehearsal",
          ],
          correctIndex: 2,
          explanation: "Priya asks if the presentation is still on Friday because she booked her train home for Friday night.",
          skill: "inference",
        },
        {
          question: "When will Devon most likely arrive at Study Room 204 tomorrow?",
          options: [
            "At 2:15 PM",
            "At 4:00 PM sharp",
            "Shortly after 4:15 PM",
            "At 9:30 AM",
          ],
          correctIndex: 2,
          explanation: "Devon says he is in lab until 4:15 and will join right after.",
          skill: "detail",
        },
      ],
    ),
  );

  // Academic Passage 1 (5 Qs) - History
  items.push(
    ...makeAcademicGroup(
      "r_m1_ac_1",
      "reading.m1",
      "history",
      3,
      "Obsidian Trade Networks in the Ancient Mediterranean",
      [
        "Long before bronze tools became widespread, obsidian—a glossy black volcanic glass—was among the most prized materials in the ancient Mediterranean. Because it fractures along predictable curves, skilled toolmakers could strike off blades sharper than surgical steel, ideal for harvesting grain, carving leather, and shaping bone.",
        "Only a handful of islands, including Melos in the Aegean Sea and Lipari off the coast of Sicily, possessed high-quality obsidian deposits. Chemical fingerprinting of artifacts excavated on mainland Greece and Crete reveals that volcanic glass frequently traveled hundreds of kilometers across open water as early as 8000 BCE. Rather than relying on centralized state fleets, archaeologists suggest these voyages were conducted by small coastal communities trading obsidian alongside salt, pottery, and dried fish.",
        "Interestingly, the value of obsidian appears to have extended beyond practical utility. In several Neolithic settlements far from any volcanic source, researchers discovered unused obsidian blades placed carefully beneath house floors and inside ceremonial burials. Such finds imply that distant, hard-to-obtain stone also conveyed prestige and reinforced social bonds between neighboring villages that exchanged rare goods across generations.",
      ],
      [
        {
          question: "What is the passage mainly about?",
          options: [
            "How ancient sailors invented bronze navigation instruments",
            "The practical uses, movement, and social meaning of ancient obsidian",
            "Why volcanic eruptions destroyed settlements on Melos and Lipari",
            "Methods archaeologists use to reconstruct Neolithic houses",
          ],
          correctIndex: 1,
          explanation: "The passage explains obsidian's sharpness, its long-distance trade networks, and its ceremonial prestige.",
          skill: "main_idea",
        },
        {
          question: "According to paragraph 1, why was obsidian especially useful for toolmaking?",
          options: [
            "It could be melted and poured into molds easily.",
            "It resisted rust better than bronze alloys.",
            "It broke in predictable shapes that yielded extremely sharp edges.",
            "It was lightweight enough to float on seawater.",
          ],
          correctIndex: 2,
          explanation: "Paragraph 1 states it 'fractures along predictable curves' to produce blades 'sharper than surgical steel.'",
          skill: "detail",
        },
        {
          question: "The phrase 'Chemical fingerprinting' in paragraph 2 refers to a method used to:",
          options: [
            "determine the exact geographic source of obsidian artifacts",
            "measure how sharply a prehistoric blade had been worn down",
            "date the age of wooden boats preserved underwater",
            "identify the names of merchants engraved on pottery",
          ],
          correctIndex: 0,
          explanation: "Chemical fingerprinting identifies which volcanic island deposit an artifact originally came from.",
          skill: "vocabulary",
        },
        {
          question: "What does the discovery of unused obsidian blades beneath floors suggest?",
          options: [
            "Local villagers forgot where they had stored their tools.",
            "Obsidian had symbolic or status value in addition to practical use.",
            "Mainland toolmakers lacked the skill to sharpen imported glass.",
            "Ceremonial rituals prohibited any trade in salt or pottery.",
          ],
          correctIndex: 1,
          explanation: "Paragraph 3 notes unused blades imply the stone 'conveyed prestige and reinforced social bonds.'",
          skill: "inference",
        },
        {
          question: "Which of the following is NOT mentioned as a likely item traded alongside obsidian?",
          options: ["Salt", "Pottery", "Dried fish", "Woven silk"],
          correctIndex: 3,
          explanation: "Paragraph 2 lists salt, pottery, and dried fish, but never mentions woven silk.",
          skill: "negative_detail",
        },
      ],
    ),
  );

  // Academic Passage 2 (5 Qs) - Physical Science
  items.push(
    ...makeAcademicGroup(
      "r_m1_ac_2",
      "reading.m1",
      "physical science",
      3,
      "How Desert Dunes Sing",
      [
        "Travelers crossing certain arid deserts sometimes report hearing a low, booming drone that resembles a distant propeller aircraft or a cello note. Known as 'booming dunes,' these acoustic sand hills occur in roughly three dozen locations worldwide, from Morocco's Sahara to the Mojave Desert in North America.",
        "For decades, scientists assumed the sound came from grains rubbing randomly against one another as sand avalanched down a steep slope. Field recordings later overturned that assumption. Booming only happens when dry, well-rounded quartz grains of nearly uniform size slide together as a coherent sheet over a slightly damp or compacted core. As millions of grains collide in rhythm, they push the surrounding air like a flexible loudspeaker cone.",
        "Crucially, the pitch of the sound depends primarily on grain diameter rather than the height of the dune. Smaller grains vibrate faster and generate higher notes, while coarser sand emits deeper bass frequencies. High humidity silences the phenomenon immediately, because even a microscopic film of water causes individual grains to stick together instead of sliding freely.",
      ],
      [
        {
          question: "Why does the author mention 'a distant propeller aircraft or a cello note' in paragraph 1?",
          options: [
            "To explain why desert wind damages scientific microphones",
            "To help readers imagine what booming dunes sound like",
            "To suggest travelers frequently confuse wildlife with sand",
            "To argue that dunes vibrate faster than musical instruments",
          ],
          correctIndex: 1,
          explanation: "The comparison vividly describes the low booming drone heard near acoustic dunes.",
          skill: "purpose",
        },
        {
          question: "What did field recordings reveal about earlier theories of booming dunes?",
          options: [
            "Random friction between mixed grains could not explain the coherent sound.",
            "Only dunes taller than 100 meters are capable of producing music.",
            "Wind turbines nearby caused the acoustic resonance.",
            "The booming occurs mainly after heavy desert rainfall.",
          ],
          correctIndex: 0,
          explanation: "Paragraph 2 says recordings overturned the random-rubbing theory and showed grains slide together as a coherent sheet.",
          skill: "detail",
        },
        {
          question: "According to paragraph 3, what primarily determines the pitch of a booming dune?",
          options: [
            "The total height of the sand ridge",
            "The size of the individual sand grains",
            "The angle of the afternoon sun",
            "The amount of vegetation at the base",
          ],
          correctIndex: 1,
          explanation: "Paragraph 3 states pitch 'depends primarily on grain diameter rather than the height of the dune.'",
          skill: "detail",
        },
        {
          question: "What happens when humidity rises over a booming dune?",
          options: [
            "The sound becomes louder and travels farther.",
            "The pitch shifts upward like smaller grains.",
            "The sound stops because moisture makes grains cling together.",
            "The dune collapses completely within hours.",
          ],
          correctIndex: 2,
          explanation: "High humidity silences the dune because water films cause grains to stick instead of sliding freely.",
          skill: "detail",
        },
        {
          question: "What can be inferred about a beach composed of damp, jagged shells and mixed pebbles?",
          options: [
            "It would likely produce a very deep booming note.",
            "It would not meet the conditions required for booming sound.",
            "It would vibrate only during midday heat.",
            "It would create sound if compressed into a tall ridge.",
          ],
          correctIndex: 1,
          explanation: "Booming requires dry, well-rounded quartz grains of nearly uniform size.",
          skill: "inference",
        },
      ],
    ),
  );

  /* ======================== READING MODULE 2 UPPER (25 items) ======================== */
  items.push(
    makeCompleteWords(
      "r_m2u_ctw_1",
      "reading.m2_upper",
      "art",
      4,
      "Renaissance Fresco Pigments",
      "Renaissance painters working on monumental church ceilings relied on fresco techniques that demanded exceptional speed and foresight. Artists applied mineral pigments directly onto freshly laid lime plaster so that chemical carbonation permanently sealed color inside the drying wall. Because corrections became nearly impossible once sections hardened, workshop assistants meticulously transferred full-scale paper sketches every single morning. Consequently, surviving murals reveal not only aesthetic mastery but also remarkable logistical discipline under strict architectural deadlines.",
      "Academic art-history vocabulary about fresco chemistry and workshop logistics guides each blank.",
    ),
  );

  items.push(
    ...makeDailyLifeGroup(
      "r_m2u_dl_1",
      "reading.m2_upper",
      "business",
      4,
      {
        format: "memo",
        title: "Revised Travel Reimbursement Policy — Effective Q3",
        meta: {
          From: "Finance & Operations",
          To: "Regional Project Teams",
          Date: "June 12",
          Ref: "FIN-2026-08",
        },
        body: "Beginning July 1, rail travel is required for intercity trips under 350 kilometers unless an approved accessibility or urgent client exemption is logged in the portal beforehand. Meal per-diem caps remain unchanged at $65/day domestically; however, itemized receipts must now accompany every single expense above $20 rather than $35. Claims submitted more than 21 calendar days after trip completion require vice-president sign-off and may experience delayed payout cycles.",
      },
      [
        {
          question: "Under the revised policy, when is an employee allowed to fly on a 280-kilometer trip?",
          options: [
            "Whenever the flight costs less than the rail ticket",
            "Only if a qualifying exemption is pre-approved in the portal",
            "Whenever a vice president approves the trip after completion",
            "Never under any circumstances after July 1",
          ],
          correctIndex: 1,
          explanation: "Rail is required under 350 km unless an accessibility or urgent client exemption is logged beforehand.",
          skill: "detail",
        },
        {
          question: "Which rule specifically became stricter compared to the previous policy?",
          options: [
            "The domestic daily meal limit was cut in half.",
            "The threshold requiring itemized receipts was lowered from $35 to $20.",
            "Employees may no longer claim hotel parking fees.",
            "Reimbursements are issued only once per quarter.",
          ],
          correctIndex: 1,
          explanation: "The memo notes itemized receipts are now needed above $20 rather than $35.",
          skill: "inference",
        },
      ],
    ),
  );

  items.push(
    ...makeDailyLifeGroup(
      "r_m2u_dl_2",
      "reading.m2_upper",
      "campus life",
      4,
      {
        format: "schedule",
        title: "Botanical Greenhouse Volunteer Orientation",
        body: "Please arrive 10 minutes early at the North Conservatory entrance with closed-toe shoes.",
        rows: [
          ["Time", "Session", "Room / Zone", "Lead"],
          ["9:00–9:30", "Safety & Tool Check-in", "Lobby Annex", "Dr. Lindqvist"],
          ["9:30–10:15", "Humidity & Irrigation Logs", "Tropical Bay A", "M. Okafor"],
          ["10:15–10:30", "Break (Refreshments)", "Courtyard Bench", "All"],
          ["10:30–11:15", "Seed Cataloging Workshop", "Prep Lab 2", "R. Takahashi"],
          ["11:15–11:45", "Shift Selection & Q&A", "Lobby Annex", "Dr. Lindqvist"],
        ],
      },
      [
        {
          question: "Where should volunteers meet right after the refreshment break?",
          options: ["Lobby Annex", "Tropical Bay A", "Prep Lab 2", "North Conservatory gate"],
          correctIndex: 2,
          explanation: "Following the 10:15–10:30 break, the Seed Cataloging Workshop runs in Prep Lab 2.",
          skill: "detail",
        },
        {
          question: "Which session is led by someone who also facilitates the opening check-in?",
          options: [
            "Humidity & Irrigation Logs",
            "Seed Cataloging Workshop",
            "Shift Selection & Q&A",
            "Courtyard Refreshments",
          ],
          correctIndex: 2,
          explanation: "Dr. Lindqvist leads both Safety & Tool Check-in and Shift Selection & Q&A.",
          skill: "detail",
        },
        {
          question: "What footwear requirement is indicated for attending orientation?",
          options: [
            "Waterproof rubber boots only",
            "Closed-toe shoes",
            "Soft-soled running sneakers",
            "White laboratory overshoes",
          ],
          correctIndex: 1,
          explanation: "The note instructs volunteers to wear closed-toe shoes.",
          skill: "detail",
        },
      ],
    ),
  );

  items.push(
    ...makeAcademicGroup(
      "r_m2u_ac_1",
      "reading.m2_upper",
      "social science",
      5,
      "The Paradox of Choice in Civic Referendums",
      [
        "Democratic theorists long assumed that placing more policy options directly on ballots enhances representation by letting citizens tailor public decisions to local preferences. Yet empirical studies of municipal elections across Europe and North America reveal a counterintuitive trend: when ballots exceed a modest length, voter roll-off—the tendency to leave lower-ballot items blank—rises sharply.",
        "Behavioral economists attribute this pattern to cognitive fatigue rather than simple apathy. Evaluating trade-offs among complex fiscal initiatives demands sustained working memory. When faced with numerous competing measures containing dense legal phrasing, many voters either abstain from specific questions or rely on simplified mental shortcuts, such as voting against every proposed change to preserve the status quo.",
        "Critics caution, however, that eliminating direct referendums altogether would erode civic trust. Instead, several cities have piloted citizen assemblies—small, demographically representative panels tasked with studying one proposal deeply before publishing concise, neutral summaries of arguments for and against. Early evaluations suggest these plain-language voter guides measurably narrow the knowledge gap without curbing participation.",
      ],
      [
        {
          question: "What paradox does paragraph 1 introduce?",
          options: [
            "Longer ballots are intended to increase representation but often reduce completed votes.",
            "Citizens prefer voting only for national candidates rather than local mayors.",
            "European cities spend more money printing shorter ballots than longer ones.",
            "Voter turnout increases rapidly whenever legal jargon is added to measures.",
          ],
          correctIndex: 0,
          explanation: "More choices aim to improve representation, yet long ballots sharply raise voter roll-off.",
          skill: "main_idea",
        },
        {
          question: "The word 'roll-off' in paragraph 1 most closely means:",
          options: [
            "registering after the official deadline",
            "skipping questions further down the ballot",
            "switching political parties between elections",
            "protesting outside polling stations",
          ],
          correctIndex: 1,
          explanation: "The passage defines roll-off inline as 'the tendency to leave lower-ballot items blank.'",
          skill: "vocabulary",
        },
        {
          question: "According to paragraph 2, why do fatigued voters sometimes reject every proposed change?",
          options: [
            "They are legally penalized for leaving a ballot blank.",
            "They use a mental shortcut favoring the familiar status quo.",
            "They believe all municipal budgets are already balanced.",
            "They receive biased pamphlets from behavioral economists.",
          ],
          correctIndex: 1,
          explanation: "Paragraph 2 explains voters rely on shortcuts such as voting against every change to keep the status quo.",
          skill: "detail",
        },
        {
          question: "What is the primary function of the citizen assemblies described in paragraph 3?",
          options: [
            "To replace general elections with panel votes",
            "To draft new tax penalties for low voter turnout",
            "To study proposals and produce balanced, readable summaries for voters",
            "To shorten ballots by outlawing local policy petitions",
          ],
          correctIndex: 2,
          explanation: "Citizen assemblies review one proposal thoroughly and publish concise, neutral pros-and-cons summaries.",
          skill: "detail",
        },
        {
          question: "What does the author imply about plain-language voter guides?",
          options: [
            "They eliminate all disagreement over fiscal policy.",
            "They help balance broad democratic participation with informed judgment.",
            "They are only effective in small rural towns.",
            "They discourage citizens from reading legal documents entirely.",
          ],
          correctIndex: 1,
          explanation: "The guides 'measurably narrow the knowledge gap without curbing participation.'",
          skill: "inference",
        },
      ],
    ),
  );

  items.push(
    ...makeAcademicGroup(
      "r_m2u_ac_2",
      "reading.m2_upper",
      "life science",
      5,
      "Mycorrhizal Networks and Forest Resilience",
      [
        "Beneath the surface of most temperate forests lies an intricate web of microscopic fungal filaments known as mycorrhizae. These fungi attach directly to tree roots, exchanging soil-derived phosphorus and nitrogen for carbon-rich sugars produced through photosynthesis. Because a single fungal mycelium can connect multiple trees simultaneously, ecologists often describe the underground lattice as a shared vascular system.",
        "Controlled isotope-tracing experiments demonstrate that shaded seedlings occasionally receive net transfers of carbon from taller neighboring trees connected to the same fungal network. Early popular accounts enthusiastically framed this exchange as selfless forest altruism. More cautious researchers emphasize, however, that fungi themselves remain self-interested agents; they may preferentially shunt nutrients toward whichever host tree promises the highest future carbohydrate return.",
        "Regardless of evolutionary motive, the structural effect on ecosystem recovery appears significant. Following selective logging or severe drought, plots retaining intact fungal networks regenerate saplings notably faster than soils cleared of subterranean mycelium. Consequently, sustainable forestry guidelines increasingly recommend leaving legacy root systems undisturbed rather than aggressively tilling logged terrain.",
      ],
      [
        {
          question: "What do mycorrhizal fungi supply to host trees in the symbiosis described in paragraph 1?",
          options: [
            "Oxygen and excess rainwater",
            "Phosphorus and nitrogen from the soil",
            "Direct sunlight energy stored underground",
            "Protective bark compounds against insects",
          ],
          correctIndex: 1,
          explanation: "Fungi exchange 'soil-derived phosphorus and nitrogen' for tree sugars.",
          skill: "detail",
        },
        {
          question: "Why do 'more cautious researchers' push back against calling nutrient transfer 'altruism'?",
          options: [
            "Isotope tracing proved carbon never moves between trees.",
            "Fungi may allocate nutrients based on their own future sugar gains.",
            "Only evergreen species participate in fungal symbiosis.",
            "Shaded seedlings grow faster when severed from all roots.",
          ],
          correctIndex: 1,
          explanation: "Fungi are self-interested agents that may route nutrients toward hosts offering higher future return.",
          skill: "detail",
        },
        {
          question: "The word 'shunt' in paragraph 2 is closest in meaning to:",
          options: ["redirect", "evaporate", "consume", "measure"],
          correctIndex: 0,
          explanation: "To 'shunt nutrients' toward a host tree means to divert or redirect them.",
          skill: "vocabulary",
        },
        {
          question: "According to paragraph 3, what practical recommendation follows from mycorrhizal research?",
          options: [
            "Clearing every root stump after timber harvesting",
            "Replacing temperate trees with fast-growing annual crops",
            "Avoiding aggressive soil tilling so legacy root networks remain intact",
            "Adding synthetic sugar directly to forest floors",
          ],
          correctIndex: 2,
          explanation: "Sustainable forestry recommends leaving legacy root systems undisturbed rather than tilling aggressively.",
          skill: "detail",
        },
        {
          question: "Which statement best captures the author's overall stance?",
          options: [
            "Fungal networks have little measurable effect on forest health.",
            "Even if driven by mutual self-interest rather than altruism, fungal networks aid forest recovery.",
            "Trees consciously donate food to weaker relatives out of emotion.",
            "Isotope tracing is unreliable in temperate woodland soils.",
          ],
          correctIndex: 1,
          explanation: "Paragraph 3 notes 'Regardless of evolutionary motive, the structural effect on ecosystem recovery appears significant.'",
          skill: "inference",
        },
      ],
    ),
  );

  /* ======================== READING MODULE 2 LOWER (25 items) ======================== */
  items.push(
    makeCompleteWords(
      "r_m2l_ctw_1",
      "reading.m2_lower",
      "business",
      2,
      "Local Farmers Markets",
      "Weekend farmers markets give small growers a direct way to reach neighborhood shoppers. Instead of shipping produce across long distances, vendors harvest ripe fruits and vegetables just hours before opening their stalls. Customers enjoy fresher flavors while keeping a larger share of their spending inside the local community. Many markets also host simple cooking demonstrations so families can learn easy ways to prepare unfamiliar seasonal greens.",
      "Everyday vocabulary about fresh food markets and local shoppers completes each blank.",
    ),
  );

  items.push(
    ...makeDailyLifeGroup(
      "r_m2l_dl_1",
      "reading.m2_lower",
      "campus life",
      2,
      {
        format: "notice",
        title: "Pool Maintenance Closure",
        meta: { Location: "Campus Recreation Center", Dates: "May 14–16" },
        body: "The indoor lap pool will be closed from Thursday, May 14 through Saturday, May 16 for routine filter replacement. The pool will reopen Sunday, May 17 at 8:00 AM. During the closure, the fitness studio, basketball courts, and locker rooms will operate on normal hours. Questions? Call Ext. 4410.",
      },
      [
        {
          question: "Why is the lap pool closing?",
          options: [
            "For a weekend swimming competition",
            "For routine filter replacement",
            "For locker room painting",
            "Because of a holiday break",
          ],
          correctIndex: 1,
          explanation: "The notice says the pool closes 'for routine filter replacement.'",
          skill: "detail",
        },
        {
          question: "When will swimmers be able to use the indoor pool again?",
          options: ["Thursday at 8:00 AM", "Saturday afternoon", "Sunday at 8:00 AM", "Monday morning"],
          correctIndex: 2,
          explanation: "It reopens 'Sunday, May 17 at 8:00 AM.'",
          skill: "detail",
        },
      ],
    ),
  );

  items.push(
    ...makeDailyLifeGroup(
      "r_m2l_dl_2",
      "reading.m2_lower",
      "business",
      2,
      {
        format: "menu",
        title: "Corner Café — Weekday Lunch Specials",
        body: "Served 11:30 AM to 2:30 PM. Add a small soup or green salad to any sandwich for $2.50.",
        rows: [
          ["Item", "Notes", "Price"],
          ["Roasted Veggie Wrap", "Hummus, spinach, peppers (vegan)", "$8.50"],
          ["Turkey & Apple Panini", "Cheddar, whole-grain bread", "$9.75"],
          ["Tomato Basil Soup", "Served with toasted baguette", "$5.50"],
          ["Iced Matcha Latte", "Oat milk included", "$4.75"],
        ],
      },
      [
        {
          question: "Which menu item is listed as vegan?",
          options: [
            "Turkey & Apple Panini",
            "Roasted Veggie Wrap",
            "Tomato Basil Soup",
            "Cheddar Melt",
          ],
          correctIndex: 1,
          explanation: "The Roasted Veggie Wrap is explicitly labeled '(vegan)'.",
          skill: "detail",
        },
        {
          question: "How much would a Turkey & Apple Panini with an added small salad cost?",
          options: ["$9.75", "$11.25", "$12.25", "$15.25"],
          correctIndex: 2,
          explanation: "$9.75 + $2.50 for the added small salad equals $12.25.",
          skill: "detail",
        },
        {
          question: "When are the weekday lunch specials available?",
          options: [
            "All day from open to close",
            "11:30 AM to 2:30 PM",
            "12:00 PM to 4:00 PM",
            "Weekends only",
          ],
          correctIndex: 1,
          explanation: "The menu notes specials are served 11:30 AM to 2:30 PM.",
          skill: "detail",
        },
      ],
    ),
  );

  items.push(
    ...makeAcademicGroup(
      "r_m2l_ac_1",
      "reading.m2_lower",
      "life science",
      2,
      "Why Birds Migrate at Night",
      [
        "Every spring and autumn, millions of songbirds travel thousands of kilometers between breeding grounds and winter homes. While hawks and geese often fly during daylight, most small songbirds choose to migrate after sunset.",
        "Flying at night provides three clear advantages. First, night air is cooler and calmer, helping tiny birds avoid overheating during hours of steady wingbeats. Second, predators such as falcons are far less active in the dark, making the journey much safer. Third, songbirds can navigate reliably by observing the stars and sensing Earth's magnetic field, even when familiar landmarks below are hidden in shadow.",
        "Unfortunately, bright city lights can confuse nighttime travelers. Tall glass buildings that glow all night pull birds off course and waste precious energy. In response, many cities have launched 'Lights Out' campaigns encouraging offices to dim unnecessary exterior lighting during peak migration weeks.",
      ],
      [
        {
          question: "What is the main topic of the passage?",
          options: [
            "How hawks hunt small mammals during winter",
            "Why most songbirds travel at night and a challenge they face",
            "How scientists tag geese in tropical forests",
            "The history of skyscraper construction in cities",
          ],
          correctIndex: 1,
          explanation: "The passage explains the advantages of nocturnal migration and the problem of city lights.",
          skill: "main_idea",
        },
        {
          question: "Why is cooler night air helpful to migrating songbirds?",
          options: [
            "It keeps them from overheating while flapping constantly.",
            "It pushes them southward without any wingbeats.",
            "It freezes insects on the wing for easy eating.",
            "It blocks Earth's magnetic field.",
          ],
          correctIndex: 0,
          explanation: "Paragraph 2 says cooler air helps birds 'avoid overheating during hours of steady wingbeats.'",
          skill: "detail",
        },
        {
          question: "How do songbirds find their way in the dark?",
          options: [
            "By following highways and streetlights",
            "By watching stars and sensing Earth's magnetic field",
            "By listening to waves crashing on beaches",
            "By staying close to large flocks of hawks",
          ],
          correctIndex: 1,
          explanation: "They navigate 'by observing the stars and sensing Earth's magnetic field.'",
          skill: "detail",
        },
        {
          question: "What problem do bright office towers cause?",
          options: [
            "They make night air much warmer than daytime air.",
            "They confuse songbirds and cause them to waste energy.",
            "They attract dangerous falcons into rural parks.",
            "They encourage birds to stop breeding permanently.",
          ],
          correctIndex: 1,
          explanation: "Paragraph 3 states bright buildings 'pull birds off course and waste precious energy.'",
          skill: "detail",
        },
        {
          question: "What is the goal of 'Lights Out' campaigns?",
          options: [
            "To reduce summer electricity bills for homeowners",
            "To help migrating birds fly safely past cities at night",
            "To stop planes from flying during autumn",
            "To close city parks after sunset",
          ],
          correctIndex: 1,
          explanation: "Dimming exterior lights during migration weeks helps protect nocturnal travelers.",
          skill: "inference",
        },
      ],
    ),
  );

  items.push(
    ...makeAcademicGroup(
      "r_m2l_ac_2",
      "reading.m2_lower",
      "art",
      3,
      "The Invention of Postcards",
      [
        "Before inexpensive postcards appeared in the late nineteenth century, sending even a short greeting required stationery, an envelope, and a fairly costly stamp. In 1869, Austria issued the first official government postal card—a stiff, plain rectangle printed with a stamp already attached. Because it cost half as much to mail as a regular letter, citizens embraced it immediately for quick reminders, appointments, and holiday wishes.",
        "Soon after, printers began adding small engravings and scenic photographs to the blank side. Tourism surged as railroads expanded, and travelers loved mailing vivid pictures of mountains, harbors, and historic monuments back home. Within a decade, collecting decorative postcards had become a hugely popular hobby across Europe and North America.",
        "Today, instant digital messages have largely replaced quick postal notes. Still, postcards retain a lasting charm as tangible souvenirs that capture a specific moment in travel and design history.",
      ],
      [
        {
          question: "Why did Austrians adopt the 1869 postal card so quickly?",
          options: [
            "It included colorful photographs of famous mountains.",
            "It cost only half the price of mailing a standard letter.",
            "It arrived twice as fast as railroad telegrams.",
            "It was required for every business contract.",
          ],
          correctIndex: 1,
          explanation: "Paragraph 1 says 'it cost half as much to mail as a regular letter.'",
          skill: "detail",
        },
        {
          question: "What helped drive the popularity of picture postcards?",
          options: [
            "A shortage of paper envelopes",
            "Growing tourism linked to expanding railroads",
            "A government ban on personal letters",
            "The invention of digital cameras",
          ],
          correctIndex: 1,
          explanation: "Paragraph 2 links surging railroad tourism to mailing scenic views home.",
          skill: "detail",
        },
        {
          question: "The word 'tangible' in paragraph 3 most closely means:",
          options: [
            "physical and touchable",
            "secret and encrypted",
            "expensive and rare",
            "temporary and digital",
          ],
          correctIndex: 0,
          explanation: "In contrast to digital messages, tangible souvenirs are physical objects you can hold.",
          skill: "vocabulary",
        },
        {
          question: "What did the first official Austrian postal card look like?",
          options: [
            "A folded booklet with six photos",
            "A stiff, plain card with a pre-printed stamp",
            "A round wooden token stamped by hand",
            "A bright red envelope containing a postcard",
          ],
          correctIndex: 1,
          explanation: "It was 'a stiff, plain rectangle printed with a stamp already attached.'",
          skill: "detail",
        },
        {
          question: "According to the passage, what happened within ten years of picture postcards appearing?",
          options: [
            "Collecting them became a widespread hobby.",
            "Governments banned mailing photographs.",
            "Railroads stopped offering passenger tickets.",
            "Postcards became more expensive than letters.",
          ],
          correctIndex: 0,
          explanation: "Paragraph 2 states 'collecting decorative postcards had become a hugely popular hobby.'",
          skill: "detail",
        },
      ],
    ),
  );

  return items;
}
