import type { Topic } from "@mockband/shared";
import type { SeedItemInput } from "./readingSeed.js";

type Role = "student" | "professor" | "advisor" | "staff" | "announcer" | "narrator" | "colleague";
type Accent = "us" | "uk" | "au";

interface Turn {
  speaker: string;
  role: Role;
  accent: Accent;
  text: string;
}

interface McqSpec {
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  skill?: string;
}

function makeChooseResponse(
  hash: string,
  modulePath: string,
  topic: Topic,
  difficulty: number,
  turn: Turn,
  options: [string, string, string, string],
  correctIndex: 0 | 1 | 2 | 3,
  explanation: string,
): SeedItemInput {
  const ids = ["a", "b", "c", "d"];
  return {
    taskType: "listening_choose_response",
    topic,
    difficulty,
    modulePath,
    groupId: hash,
    groupIndex: 0,
    payload: {
      audioTurns: [turn],
      options: options.map((text, i) => ({ id: ids[i], text })),
      promptLabel: "Listen to the speaker and choose the best response.",
    },
    answerKey: {
      correctOptionId: ids[correctIndex],
      explanation,
      skill: "pragmatic_response",
    },
    explanation,
    contentHash: hash,
  };
}

function makeListeningGroup(
  groupId: string,
  taskType: "listening_conversation" | "listening_announcement" | "listening_academic_talk",
  audioType: "conversation" | "announcement" | "academic_talk",
  modulePath: string,
  topic: Topic,
  difficulty: number,
  title: string,
  sceneLabel: string,
  audioTurns: Turn[],
  questions: McqSpec[],
): SeedItemInput[] {
  const ids = ["a", "b", "c", "d"];
  return questions.map((q, idx) => ({
    taskType,
    topic,
    difficulty,
    modulePath,
    groupId,
    groupIndex: idx,
    payload: {
      audioType,
      title,
      sceneLabel,
      audioTurns,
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

export function buildListeningSeed(): SeedItemInput[] {
  const items: SeedItemInput[] = [];

  /* ======================== LISTENING M1 (24 items) ======================== */
  // 10 Listen and Choose a Response
  const m1Responses: Array<[string, Topic, number, Turn, [string, string, string, string], 0 | 1 | 2 | 3, string]> = [
    [
      "l_m1_cr_1", "campus life", 2,
      { speaker: "Maya", role: "student", accent: "us", text: "Do you happen to know if the reserve desk is still open?" },
      ["It closes at nine on weeknights, so you still have about twenty minutes.", "I reserved two seats near the back window.", "No, I left my textbook at home yesterday.", "The desk is made of solid oak wood."],
      0, "Directly answers whether the reserve desk is open with its closing time."
    ],
    [
      "l_m1_cr_2", "campus life", 2,
      { speaker: "Liam", role: "student", accent: "uk", text: "Would you mind if I borrowed your phone charger for a few minutes?" },
      ["Sorry, I don't know where the bus stop is.", "Not at all, just leave it on my desk when you're done.", "Yes, I bought this laptop last autumn.", "I charged the club fifty dollars."],
      1, "'Not at all' politely agrees to the request 'Would you mind...?'"
    ],
    [
      "l_m1_cr_3", "business", 3,
      { speaker: "Hannah", role: "colleague", accent: "au", text: "We're running behind on the quarterly slides—should we move the client call to Thursday?" },
      ["The client lives on Fourth Avenue.", "Thursday morning works better; I'll email them now.", "I really liked the color of those slides.", "Last quarter ended in March."],
      1, "Addresses the scheduling proposal and takes a constructive next step."
    ],
    [
      "l_m1_cr_4", "campus life", 2,
      { speaker: "Advisor", role: "advisor", accent: "us", text: "Have you had a chance to meet with your thesis supervisor this week?" },
      ["No, I sent an email, but we're still confirming a time.", "Yes, the library roof was repaired last summer.", "I usually prefer afternoon exams.", "My thesis is printed on recycled paper."],
      0, "Appropriately answers a status question about meeting the supervisor."
    ],
    [
      "l_m1_cr_5", "campus life", 3,
      { speaker: "Sam", role: "student", accent: "us", text: "I could have sworn the seminar started at two, not one-thirty." },
      ["You're right—they updated the room schedule last Friday.", "I usually drink coffee before noon.", "Two pencils should be enough for the quiz.", "The seminar covers modern sculpture."],
      0, "Confirms the speaker's confusion about the time change."
    ],
    [
      "l_m1_cr_6", "business", 3,
      { speaker: "Claire", role: "colleague", accent: "uk", text: "Thanks for catching that spreadsheet error before it went to accounting." },
      ["You should probably rewrite the whole website.", "Happy to help—I'm glad I checked the totals one more time.", "The printer is out of blue toner.", "Accounting moved downstairs two years ago."],
      1, "Natural response to gratitude for catching a mistake."
    ],
    [
      "l_m1_cr_7", "campus life", 2,
      { speaker: "Noah", role: "student", accent: "us", text: "Why didn't you take the shuttle back from the science center?" },
      ["Because the next one wasn't coming for half an hour, so I walked.", "The science center has three biology labs.", "No, I returned my shuttle pass last week.", "I took statistics last semester."],
      0, "Explains the reason for skipping the shuttle."
    ],
    [
      "l_m1_cr_8", "social science", 3,
      { speaker: "Elena", role: "professor", accent: "au", text: "Are you planning to include interviews in your final research paper?" },
      ["I'd love to, provided the ethics committee approves my questions in time.", "The paper is due next Tuesday in PDF format.", "I interviewed for a café job once.", "Most surveys are printed in black ink."],
      0, "Directly addresses the research methodology question."
    ],
    [
      "l_m1_cr_9", "campus life", 2,
      { speaker: "Staff", role: "staff", accent: "us", text: "Could you spell your last name for the equipment checkout log?" },
      ["Sure, it's M-E-N-D-O-Z-A.", "I'm returning the microphone tomorrow.", "The checkout line is very long today.", "Yes, I spelled it correctly on the poster."],
      0, "Responds directly to the request to spell a name."
    ],
    [
      "l_m1_cr_10", "campus life", 3,
      { speaker: "Ben", role: "student", accent: "us", text: "Don't forget the workshop registration closes tonight at midnight." },
      ["Oh, thanks for the reminder—I'll fill out the form right after lunch.", "I forgot my umbrella in the hallway.", "Midnight is the darkest part of the evening.", "No, the workshop takes place indoors."],
      0, "Acknowledges the deadline reminder appropriately."
    ],
  ];
  for (const r of m1Responses) {
    items.push(makeChooseResponse(r[0], "listening.m1", r[1], r[2], r[3], r[4], r[5], r[6]));
  }

  // 3 Conversations (2 Qs each = 6)
  items.push(
    ...makeListeningGroup(
      "l_m1_conv_1", "listening_conversation", "conversation", "listening.m1", "campus life", 3,
      "Housing Office Key Issue", "A student speaks with a residence hall coordinator.",
      [
        { speaker: "Student", role: "student", accent: "us", text: "Hi, I tried tapping my student ID at the West Hall entrance just now, and the reader flashed red three times." },
        { speaker: "Coordinator", role: "staff", accent: "uk", text: "Let me check your account. Oh, you switched from North Hall to West Hall yesterday, right? Access updates usually take overnight, and it looks like the sync didn't push through." },
        { speaker: "Student", role: "student", accent: "us", text: "That explains it. My roommate is out until tonight, so I'm locked out of my stuff." },
        { speaker: "Coordinator", role: "staff", accent: "uk", text: "No problem. I can manually activate West Hall on your card right now, and I'll also issue a temporary brass key for 24 hours just in case the side door reader is slow." },
      ],
      [
        {
          question: "Why did the student's ID card fail at West Hall?",
          options: [
            "The card was physically cracked inside the reader.",
            "The recent room transfer had not synced to the door system yet.",
            "The student forgot to pay the semester housing deposit.",
            "West Hall entrances are locked after midday.",
          ],
          correctIndex: 1,
          explanation: "The coordinator explains the room switch sync didn't push through overnight.",
        },
        {
          question: "What backup solution does the coordinator offer?",
          options: [
            "Moving the student back to North Hall for the night",
            "Calling the roommate to return early",
            "Providing a temporary brass key valid for 24 hours",
            "Leaving the main entrance propped open",
          ],
          correctIndex: 2,
          explanation: "The coordinator issues a temporary 24-hour brass key in case the side door reader is slow.",
        },
      ],
    ),
    ...makeListeningGroup(
      "l_m1_conv_2", "listening_conversation", "conversation", "listening.m1", "campus life", 3,
      "Lab Report Peer Review", "Two biology classmates discuss their draft report.",
      [
        { speaker: "Rosa", role: "student", accent: "us", text: "Have you looked at the feedback Dr. Chen left on our plant growth table?" },
        { speaker: "Tariq", role: "student", accent: "au", text: "Yes, she said our measurements look solid, but we forgot to list the soil pH units and the error bars on Figure 2." },
        { speaker: "Rosa", role: "student", accent: "us", text: "I have the raw spreadsheet right here. If I add the error bars in the graphing tool, can you update the discussion paragraph to mention the slight drop in week three?" },
        { speaker: "Tariq", role: "student", accent: "au", text: "Deal. Let's compare both edits before five so we can upload it tonight and avoid the weekend rush." },
      ],
      [
        {
          question: "What did Dr. Chen note was missing from the students' draft?",
          options: [
            "The hypothesis statement at the start",
            "Soil pH units and error bars on Figure 2",
            "Citations from at least five journal articles",
            "Photographs of the greenhouse lamps",
          ],
          correctIndex: 1,
          explanation: "Tariq reports they forgot the soil pH units and error bars on Figure 2.",
        },
        {
          question: "What does Tariq agree to revise?",
          options: [
            "The graphing tool settings",
            "The soil pH lab procedure",
            "The discussion paragraph covering week three's drop",
            "The bibliography formatting",
          ],
          correctIndex: 2,
          explanation: "Rosa asks Tariq to update the discussion paragraph to mention the drop in week three, and he says 'Deal.'",
        },
      ],
    ),
    ...makeListeningGroup(
      "l_m1_conv_3", "listening_conversation", "conversation", "listening.m1", "art", 3,
      "Museum Internship Application", "An art history student speaks with a career advisor.",
      [
        { speaker: "Student", role: "student", accent: "us", text: "I'm applying for the summer curatorial internship at the City Art Museum, and they ask for a short writing sample." },
        { speaker: "Advisor", role: "advisor", accent: "us", text: "Great opportunity. You don't need a twenty-page thesis—pick a concise two-to-three page exhibition review or label text that shows clear analysis for a general visitor." },
        { speaker: "Student", role: "student", accent: "us", text: "Oh, I wrote a wall label analysis for my printmaking class last term. Maybe I should polish that?" },
        { speaker: "Advisor", role: "advisor", accent: "us", text: "That sounds ideal. Bring it to drop-in hours on Tuesday and we'll tighten the opening paragraph together." },
      ],
      [
        {
          question: "What kind of writing sample does the advisor recommend?",
          options: [
            "A twenty-page research thesis",
            "A concise, accessible piece such as an exhibition review or label text",
            "A statistical spreadsheet of museum ticket sales",
            "A cover letter copied from another museum",
          ],
          correctIndex: 1,
          explanation: "The advisor suggests a 2–3 page exhibition review or label text written for a general visitor.",
        },
        {
          question: "What will the student likely do next Tuesday?",
          options: [
            "Attend drop-in hours to refine the opening paragraph",
            "Submit the final museum interview recording",
            "Visit the printmaking gallery to take photographs",
            "Begin the summer internship orientation",
          ],
          correctIndex: 0,
          explanation: "The advisor invites the student to bring the draft Tuesday so they can tighten the opening.",
        },
      ],
    ),
  );

  // 2 Announcements (2 Qs each = 4)
  items.push(
    ...makeListeningGroup(
      "l_m1_ann_1", "listening_announcement", "announcement", "listening.m1", "campus life", 2,
      "Library Roof Repair Notice", "Campus public announcement.",
      [
        { speaker: "Announcer", role: "announcer", accent: "us", text: "Attention library visitors. Beginning tomorrow morning at eight o'clock, the third-floor quiet reading room will be closed for skylight repairs. Quiet study tables have been relocated temporarily to the second-floor media wing, and noise-canceling headphones are available at the circulation desk with a valid student ID. Normal access to the third floor is expected to resume next Monday." },
      ],
      [
        {
          question: "Where should students looking for quiet study space go during the closure?",
          options: [
            "The basement café lounge",
            "The second-floor media wing",
            "The main auditorium balcony",
            "The outdoor skylight terrace",
          ],
          correctIndex: 1,
          explanation: "The announcement states quiet study tables were relocated to the second-floor media wing.",
        },
        {
          question: "What can students borrow at the circulation desk using their ID?",
          options: ["Laptop chargers", "Keycards for study rooms", "Noise-canceling headphones", "Extra printing credits"],
          correctIndex: 2,
          explanation: "Noise-canceling headphones are available at the circulation desk with a valid student ID.",
        },
      ],
    ),
    ...makeListeningGroup(
      "l_m1_ann_2", "listening_announcement", "announcement", "listening.m1", "campus life", 3,
      "Evening Shuttle Detour", "Transit service update.",
      [
        { speaker: "Announcer", role: "announcer", accent: "au", text: "Please note a route update for the Blue Line campus shuttle. Due to water-main work along Oak Street after six PM this week, buses will detour via Maple Avenue and skip the Engineering Quad stop. Riders heading to the Engineering buildings should exit at the Central Library stop and use the lit footpath north. Regular Oak Street service operates all day until six PM." },
      ],
      [
        {
          question: "When does the Blue Line detour take effect?",
          options: ["Only on weekends", "Every day after 6:00 PM this week", "Only before 8:00 AM", "Permanently starting next month"],
          correctIndex: 1,
          explanation: "The detour occurs after 6 PM this week due to water-main work.",
        },
        {
          question: "Which stop is temporarily skipped during the detour?",
          options: ["Central Library", "Maple Avenue", "Engineering Quad", "Oak Street Station"],
          correctIndex: 2,
          explanation: "Buses will skip the Engineering Quad stop after 6 PM.",
        },
      ],
    ),
  );

  // 1 Academic Talk (4 Qs)
  items.push(
    ...makeListeningGroup(
      "l_m1_talk_1", "listening_academic_talk", "academic_talk", "listening.m1", "life science", 3,
      "Acoustic Camouflage in Moths", "Excerpt from an introductory ecology lecture.",
      [
        { speaker: "Professor", role: "professor", accent: "us", text: "When we think of camouflage, we usually picture colors and patterns—a moth whose wings resemble tree bark. Tonight, let's consider acoustic camouflage, because bats hunt in complete darkness using sonar. When a bat sends out a high-frequency click, echoes bounce off an insect and reveal its exact location." },
        { speaker: "Professor", role: "professor", accent: "us", text: "Several species of giant silk moths have evolved a remarkable defense: thick, velvety scales covering their bodies and wings. Instead of reflecting a crisp echo like a hard beetle shell, these microscopic hairs absorb sound waves and soften the returning signal, almost like foam panels inside a recording studio. Researchers found that stripping those scales off made moths far easier for bats to detect. In other words, evolution solved an acoustic engineering problem long before humans built soundproof rooms." },
      ],
      [
        {
          question: "What is the main focus of the lecture excerpt?",
          options: [
            "How bats navigate between continents during winter",
            "How velvety scales help some moths evade bat sonar",
            "Why tree-bark coloration stopped working in cities",
            "How recording studios invent foam insulation",
          ],
          correctIndex: 1,
          explanation: "The talk explains acoustic camouflage via sound-absorbing moth scales.",
        },
        {
          question: "Why does the professor compare moth scales to foam panels in a recording studio?",
          options: [
            "Both are brightly colored to warn off predators.",
            "Both absorb sound waves instead of reflecting sharp echoes.",
            "Both produce loud ultrasonic clicks to confuse enemies.",
            "Both are made of synthetic rubber compounds.",
          ],
          correctIndex: 1,
          explanation: "The analogy illustrates how microscopic scales absorb sound waves and soften echoes.",
        },
        {
          question: "How do hard-shelled beetles differ from velvety silk moths in bat sonar?",
          options: [
            "Beetles reflect crisper echoes back to hunting bats.",
            "Beetles fly too fast for bats to emit clicks.",
            "Beetles hunt bats at night using visual sight.",
            "Beetles absorb all frequencies below human hearing.",
          ],
          correctIndex: 0,
          explanation: "The professor contrasts velvety scales with a hard beetle shell that reflects a crisp echo.",
        },
        {
          question: "What happened when researchers removed the scales from moths?",
          options: [
            "The moths lost the ability to fly straight.",
            "Bats detected the moths much more easily.",
            "The moths changed color to bright yellow.",
            "Bat sonar stopped functioning altogether.",
          ],
          correctIndex: 1,
          explanation: "Stripping the scales made the moths far easier for bats to detect.",
        },
      ],
    ),
  );

  /* ======================== LISTENING M2 UPPER (23 items) ======================== */
  const m2uResponses: Array<[string, Topic, number, Turn, [string, string, string, string], 0 | 1 | 2 | 3, string]> = [
    ["l_m2u_cr_1", "business", 4, { speaker: "Colleague", role: "colleague", accent: "uk", text: "Had we finalized the vendor contract before legal flagged clause four?" },
      ["Almost, but we paused signing until they revise the indemnity wording.", "Clause four is printed on blue paper.", "No, the vendor's warehouse is near the port.", "We finalized the lunch catering order."], 0, "Directly answers the timing/status question regarding legal review."],
    ["l_m2u_cr_2", "social science", 4, { speaker: "Professor", role: "professor", accent: "us", text: "You might want to narrow your survey sample so your findings stay statistically defensible." },
      ["That makes sense—limiting it to first-year commuters should sharpen the comparison.", "The survey contains ten printed pages.", "I defended my cousin's debate team once.", "Most commuters prefer earlier trains."], 0, "Shows constructive uptake of methodological feedback."],
    ["l_m2u_cr_3", "campus life", 4, { speaker: "Student", role: "student", accent: "au", text: "I could swap my Wednesday evening shift if you really need to attend the colloquium." },
      ["I'd genuinely appreciate that—could I take your Friday afternoon slot in return?", "The colloquium hall has marble stairs.", "No, I bought my textbook on Wednesday.", "Shifts never pay overtime wages."], 0, "Accepts the swap offer and proposes a fair reciprocal shift."],
    ["l_m2u_cr_4", "art", 4, { speaker: "Curator", role: "staff", accent: "us", text: "Is the lighting in Gallery C still too harsh for the watercolor sketches?" },
      ["Somewhat—lowering the track fixtures by twenty percent should protect the pigments.", "Watercolors always cost less than oil canvases.", "Yes, the café sells sandwiches near Gallery C.", "I sketched a portrait on Tuesday."], 0, "Directly addresses conservation lighting concerns."],
    ["l_m2u_cr_5", "physical science", 4, { speaker: "Lab Lead", role: "professor", accent: "uk", text: "Did the second calibration run remove that drift we noticed around noon?" },
      ["Only partially; I suspect temperature swings near the vent are causing it.", "No, we ran out of paper towels.", "Calibration takes place on the roof.", "The vent leads to the parking garage."], 0, "Answers technically and identifies a plausible cause."],
    ["l_m2u_cr_6", "business", 4, { speaker: "Manager", role: "colleague", accent: "us", text: "What's keeping us from shipping the beta release next Monday?" },
      ["Only the mobile checkout bug, and QA expects to verify the patch by Friday.", "Beta releases usually happen in spring.", "I shipped a birthday parcel yesterday.", "Monday is my sister's graduation."], 0, "Identifies the exact blocker and expected resolution."],
    ["l_m2u_cr_7", "campus life", 4, { speaker: "Advisor", role: "advisor", accent: "us", text: "If you drop that elective now, won't you fall below full-time credit status?" },
      ["Good catch—I'd need to add a two-credit seminar first so my aid isn't affected.", "I dropped my keys near the fountain.", "No, the elective meets in the afternoon.", "Full-time tuition doubled ten years ago."], 0, "Recognizes the academic consequence and mentions the corrective step."],
    ["l_m2u_cr_8", "history", 4, { speaker: "Archivist", role: "staff", accent: "uk", text: "Please remember those nineteenth-century ledgers cannot be photocopied overhead." },
      ["Understood—I'll stick to handwritten notes and approved flash-free photos.", "The nineteenth century lasted one hundred years.", "I copied my syllabus yesterday.", "Yes, the ledger weighs nearly ten pounds."], 0, "Acknowledges archival handling rules politely."],
    ["l_m2u_cr_9", "campus life", 4, { speaker: "Roommate", role: "student", accent: "au", text: "I thought you were pulling an all-nighter for organic chemistry." },
      ["I planned to, but I realized I remember reactions much better after a few hours of sleep.", "Organic chemistry covers carbon compounds.", "Yes, the library turns off lights at midnight.", "I bought a new pillow last weekend."], 0, "Explains the change in study plan naturally."],
  ];
  for (const r of m2uResponses) {
    items.push(makeChooseResponse(r[0], "listening.m2_upper", r[1], r[2], r[3], r[4], r[5], r[6]));
  }

  items.push(
    ...makeListeningGroup(
      "l_m2u_conv_1", "listening_conversation", "conversation", "listening.m2_upper", "business", 4,
      "Grant Budget Reallocation", "A researcher and a grants officer discuss travel funds.",
      [
        { speaker: "Researcher", role: "student", accent: "us", text: "Since the autumn conference moved online, we have about twelve hundred dollars left in our travel line. Could we redirect that toward cloud computing hours for our climate simulations?" },
        { speaker: "Officer", role: "staff", accent: "uk", text: "That's generally permissible under federal mini-grants as long as the shift stays under fifteen percent of the total award. You'll just need a brief justification memo showing how the compute hours advance the original project aims." },
        { speaker: "Researcher", role: "student", accent: "us", text: "Twelve hundred is roughly eight percent of our total award, so we're well inside that ceiling. Who signs off first?" },
        { speaker: "Officer", role: "staff", accent: "uk", text: "Your department chair approves it internally, then send it to my inbox before the fifteenth so it clears this quarter's audit." },
      ],
      [
        {
          question: "Why does the researcher have unspent travel money?",
          options: [
            "The airline refunded a canceled flight due to storms.",
            "The planned autumn conference switched to an online format.",
            "A teammate withdrew from the research grant.",
            "The university waived hotel expenses.",
          ],
          correctIndex: 1,
          explanation: "The conference moved online, leaving $1,200 in the travel budget.",
        },
        {
          question: "What condition applies to moving the funds without federal re-approval?",
          options: [
            "The transfer must be under 15% of the total grant and justified by memo.",
            "The money must be spent within forty-eight hours.",
            "Only printing supplies can receive leftover travel funds.",
            "The department chair must pay half of the cloud bill.",
          ],
          correctIndex: 0,
          explanation: "Shifts under 15% are permissible with a brief justification memo linking to project aims.",
        },
      ],
    ),
    ...makeListeningGroup(
      "l_m2u_conv_2", "listening_conversation", "conversation", "listening.m2_upper", "history", 4,
      "Oral History Transcription", "A student consults a history librarian on archival audio.",
      [
        { speaker: "Student", role: "student", accent: "us", text: "I digitized six cassette tapes from the 1970s dockworkers project, but automated transcription garbles half the harbor slang." },
        { speaker: "Librarian", role: "staff", accent: "au", text: "That's common with vintage tape hiss and regional idioms. Run a light high-pass filter to reduce rumble, then build a custom glossary of local terms while proofreading alongside the audio." },
        { speaker: "Student", role: "student", accent: "us", text: "Should I edit out pauses and false starts to make the transcript cleaner for readers?" },
        { speaker: "Librarian", role: "staff", accent: "au", text: "Preserve meaningful hesitations in brackets—historians often analyze tone and uncertainty, not just polished words." },
      ],
      [
        {
          question: "Why did automated transcription perform poorly on the tapes?",
          options: [
            "The recordings were spoken in three different languages.",
            "Background tape hiss and regional harbor slang confused the software.",
            "The cassettes were accidentally recorded at double speed.",
            "The library computer lacked microphone input.",
          ],
          correctIndex: 1,
          explanation: "The librarian attributes the errors to vintage tape hiss and regional idioms.",
        },
        {
          question: "What does the librarian advise regarding pauses and hesitations?",
          options: [
            "Delete all pauses silently to keep transcripts short.",
            "Keep meaningful hesitations noted in brackets for scholarly tone analysis.",
            "Replace every pause with a summary sentence.",
            "Upload raw audio without any transcript.",
          ],
          correctIndex: 1,
          explanation: "Historians analyze tone and uncertainty, so meaningful hesitations should stay in brackets.",
        },
      ],
    ),
    ...makeListeningGroup(
      "l_m2u_ann_1", "listening_announcement", "announcement", "listening.m2_upper", "campus life", 4,
      "Interlibrary Loan Policy Update", "Library services announcement.",
      [
        { speaker: "Announcer", role: "announcer", accent: "us", text: "Effective next Monday, faculty and graduate researchers may hold up to fifteen active interlibrary loan items simultaneously, up from ten. Please note that rare books and fragile folio volumes borrowed from partner archives must remain inside the Special Collections reading room and cannot be checked out overnight. Automated email renewals may be submitted up to three days prior to the due date, subject to lending-library approval." },
      ],
      [
        {
          question: "What restriction applies to borrowed rare books?",
          options: [
            "They must stay inside the Special Collections reading room.",
            "They can only be borrowed during summer break.",
            "They require a $50 refundable deposit per volume.",
            "They cannot be viewed by graduate students.",
          ],
          correctIndex: 0,
          explanation: "Rare books and fragile folios must remain inside the Special Collections reading room.",
        },
        {
          question: "When must automated email renewal requests be sent?",
          options: [
            "Exactly one week after the due date",
            "Up to three days prior to the due date",
            "Only in person at the archive counter",
            "On the morning a book is first picked up",
          ],
          correctIndex: 1,
          explanation: "Requests may be submitted up to three days prior to the due date.",
        },
      ],
    ),
    ...makeListeningGroup(
      "l_m2u_talk_1", "listening_academic_talk", "academic_talk", "listening.m2_upper", "physical science", 5,
      "Subglacial Lakes Under Antarctica", "Excerpt from a glaciology lecture.",
      [
        { speaker: "Professor", role: "professor", accent: "uk", text: "For much of the twentieth century, geologists assumed Antarctic ice sheets sat solidly frozen to bedrock from coast to interior. Airborne ice-penetrating radar shattered that assumption by revealing hundreds of liquid subglacial lakes trapped beneath up to four kilometers of ice." },
        { speaker: "Professor", role: "professor", accent: "uk", text: "How does water remain liquid in one of the coldest places on Earth? Two mechanisms act together. First, immense pressure from the overlying ice lowers the freezing point of water by several degrees. Second, the thick ice acts like an insulating blanket, trapping faint geothermal heat rising slowly from the crust. Even more intriguing, satellite altimetry shows that some of these lakes periodically drain into neighboring basins, lubricating the underside of glaciers and accelerating ice flow toward the sea." },
      ],
      [
        {
          question: "Which technology first revealed hidden liquid lakes beneath Antarctic ice?",
          options: ["Deep-sea submarines", "Airborne ice-penetrating radar", "Seismic ocean buoys", "Infrared weather balloons"],
          correctIndex: 1,
          explanation: "Airborne ice-penetrating radar exposed hundreds of subglacial lakes.",
        },
        {
          question: "Which TWO factors allow subglacial water to stay liquid?",
          options: [
            "High salt concentration and direct sunlight",
            "Immense overlying pressure and geothermal heat trapped beneath insulating ice",
            "Tidal waves from the Arctic and volcanic smoke",
            "Warm ocean currents and seasonal summer rain",
          ],
          correctIndex: 1,
          explanation: "Pressure lowers the freezing point, and the ice blanket traps geothermal heat.",
        },
        {
          question: "What effect occurs when a subglacial lake drains into another basin?",
          options: [
            "It thickens nearby ice sheets immediately.",
            "It lubricates the glacier base and speeds up ice flow toward the sea.",
            "It halts geothermal heating across the continent.",
            "It evaporates directly into the stratosphere.",
          ],
          correctIndex: 1,
          explanation: "Drainage lubricates the underside of glaciers and accelerates ice flow.",
        },
        {
          question: "What did scientists previously assume before radar surveys?",
          options: [
            "That Antarctica had no solid bedrock underneath",
            "That the ice sheet was frozen solid directly to bedrock everywhere",
            "That subglacial lakes flowed uphill during winter",
            "That satellites could measure lake temperature directly",
          ],
          correctIndex: 1,
          explanation: "They assumed ice sheets sat solidly frozen to bedrock from coast to interior.",
        },
      ],
    ),
    ...makeListeningGroup(
      "l_m2u_talk_2", "listening_academic_talk", "academic_talk", "listening.m2_upper", "social science", 5,
      "The Bystander Effect Revisited", "Excerpt from a social psychology lecture.",
      [
        { speaker: "Professor", role: "professor", accent: "us", text: "Introductory textbooks love citing the classic bystander effect: the idea that the more witnesses present during an emergency, the less likely any single person is to intervene. Lab experiments often explain this through diffusion of responsibility—everyone assumes someone else will step forward." },
        { speaker: "Professor", role: "professor", accent: "us", text: "However, a landmark cross-national study using real public surveillance footage challenged how universal this rule really is. Analyzing over two hundred street conflicts across Amsterdam, Cape Town, and Lancaster, researchers found that bystanders actually intervened in roughly nine out of ten cases—and larger crowds increased the probability that at least someone would help. That doesn't mean diffusion of responsibility never happens; rather, in ambiguous real-world crises, seeing others react also provides social proof and practical backup." },
      ],
      [
        {
          question: "What traditional explanation accounts for the classic bystander effect?",
          options: [
            "Witnesses lack mobile phones to call help.",
            "Diffusion of responsibility leads individuals to assume someone else will act.",
            "Large crowds make emergency alarms impossible to hear.",
            "People only help relatives in laboratory tests.",
          ],
          correctIndex: 1,
          explanation: "Diffusion of responsibility is the classic explanation cited by the professor.",
        },
        {
          question: "How did the surveillance-footage study differ from classic lab experiments?",
          options: [
            "It analyzed real-world street conflicts across three cities.",
            "It surveyed only police officers after shifts ended.",
            "It excluded any incident involving more than two witnesses.",
            "It used staged actors inside university hallways.",
          ],
          correctIndex: 0,
          explanation: "The study examined over 200 real street conflicts captured on public surveillance footage.",
        },
        {
          question: "Roughly how often did bystanders intervene in the analyzed footage?",
          options: ["About one in ten times", "About half the time", "About nine out of ten times", "Never without a siren"],
          correctIndex: 2,
          explanation: "Bystanders intervened in roughly nine out of ten cases.",
        },
        {
          question: "What conclusion does the professor draw about the classic theory?",
          options: [
            "It is totally false in every situation imaginable.",
            "While diffusion of responsibility can occur, crowds can also offer social proof and backup.",
            "Only cities in Europe show cooperative bystanders.",
            "Surveillance cameras decrease willingness to help.",
          ],
          correctIndex: 1,
          explanation: "The professor balances both findings: diffusion exists, yet crowds also provide social proof and backup.",
        },
      ],
    ),
  );

  /* ======================== LISTENING M2 LOWER (23 items) ======================== */
  const m2lResponses: Array<[string, Topic, number, Turn, [string, string, string, string], 0 | 1 | 2 | 3, string]> = [
    ["l_m2l_cr_1", "campus life", 2, { speaker: "Student", role: "student", accent: "us", text: "Is this seat taken?" },
      ["No, go right ahead.", "I took the bus this morning.", "Yes, the table is blue.", "My homework is finished."], 0, "Polite direct answer allowing someone to sit."],
    ["l_m2l_cr_2", "campus life", 2, { speaker: "Clerk", role: "staff", accent: "us", text: "Would you like a printed receipt or an email copy?" },
      ["An email copy is fine, thanks.", "I received the package yesterday.", "No, the bookstore is closed.", "I prefer black pens."], 0, "Selects one of the two offered receipt formats."],
    ["l_m2l_cr_3", "campus life", 2, { speaker: "Friend", role: "student", accent: "uk", text: "Are you free for coffee after class?" },
      ["Sure, let's meet by the main stairs.", "Coffee grows in warm regions.", "My class is on the second floor.", "I bought a mug last week."], 0, "Accepts the invitation with a meeting spot."],
    ["l_m2l_cr_4", "campus life", 2, { speaker: "Student", role: "student", accent: "us", text: "Excuse me, which floor is the math tutoring center on?" },
      ["It's on the fourth floor, right next to the elevator.", "Math is my favorite subject.", "The center sells calculators.", "I arrived five minutes early."], 0, "Gives the requested location."],
    ["l_m2l_cr_5", "business", 2, { speaker: "Coworker", role: "colleague", accent: "au", text: "Did you remember to lock the conference room?" },
      ["Yes, I checked the handle before I left.", "The conference lasts three days.", "No, the chairs are comfortable.", "I mailed the letters today."], 0, "Confirms locking the room."],
    ["l_m2l_cr_6", "campus life", 2, { speaker: "Student", role: "student", accent: "us", text: "How did your history quiz go?" },
      ["Pretty well! I studied the timeline carefully last night.", "The classroom has big windows.", "History books are usually heavy.", "It starts next Wednesday."], 0, "Answers how the quiz went."],
    ["l_m2l_cr_7", "campus life", 2, { speaker: "Staff", role: "staff", accent: "us", text: "Can I see your student ID card, please?" },
      ["Of course, here you go.", "I study environmental science.", "The card reader is green.", "No, I left my umbrella outside."], 0, "Complies politely with the ID check."],
    ["l_m2l_cr_8", "campus life", 2, { speaker: "Friend", role: "student", accent: "uk", text: "Sorry I'm ten minutes late—the train stopped between stations." },
      ["No worries, I just got here myself.", "I love riding bikes in the park.", "The station sells fresh fruit.", "Ten is an even number."], 0, "Accepts the apology graciously."],
    ["l_m2l_cr_9", "business", 2, { speaker: "Receptionist", role: "staff", accent: "us", text: "Would you like me to leave a message for Dr. Park?" },
      ["Yes, please ask her to call me back this afternoon.", "Dr. Park drove a red car.", "The park is very sunny today.", "I left my jacket upstairs."], 0, "Provides a clear message."],
  ];
  for (const r of m2lResponses) {
    items.push(makeChooseResponse(r[0], "listening.m2_lower", r[1], r[2], r[3], r[4], r[5], r[6]));
  }

  items.push(
    ...makeListeningGroup(
      "l_m2l_conv_1", "listening_conversation", "conversation", "listening.m2_lower", "campus life", 2,
      "Borrowing a Calculator", "Two classmates talk before a statistics quiz.",
      [
        { speaker: "Mia", role: "student", accent: "us", text: "Oh no, my calculator battery died right before the quiz!" },
        { speaker: "Owen", role: "student", accent: "us", text: "Relax, I packed a spare solar one in my backpack. Just return it to me after class." },
        { speaker: "Mia", role: "student", accent: "us", text: "You're a lifesaver! Do you want a coffee afterward as a thank-you?" },
        { speaker: "Owen", role: "student", accent: "us", text: "Sounds great—let's grab one at the student union." },
      ],
      [
        { question: "What problem does Mia have?", options: ["She forgot her pencil case.", "Her calculator battery died.", "She missed the morning bus.", "She lost her quiz sheet."], correctIndex: 1, explanation: "Mia says her calculator battery died right before the quiz." },
        { question: "Where will they go after class?", options: ["To the library basement", "To the student union for coffee", "To the bookstore", "To the gym"], correctIndex: 1, explanation: "Owen agrees to grab coffee at the student union." },
      ],
    ),
    ...makeListeningGroup(
      "l_m2l_conv_2", "listening_conversation", "conversation", "listening.m2_lower", "business", 2,
      "Bookstore Order Pickup", "A student picks up a textbook at the campus bookstore.",
      [
        { speaker: "Student", role: "student", accent: "us", text: "Hi, I ordered an introductory economics textbook online last week. Is it ready?" },
        { speaker: "Clerk", role: "staff", accent: "uk", text: "Let me check. Yes, it's here on shelf B. Would you like a paperback cover protector for two dollars?" },
        { speaker: "Student", role: "student", accent: "us", text: "No thanks, just the book. And could you print a receipt for my parents?" },
        { speaker: "Clerk", role: "staff", accent: "uk", text: "Sure thing, here's your book and receipt." },
      ],
      [
        { question: "What item is the student picking up?", options: ["A lab coat", "An economics textbook", "A laptop bag", "A sketchbook"], correctIndex: 1, explanation: "The student ordered an introductory economics textbook." },
        { question: "What does the student ask the clerk to include?", options: ["A cover protector", "A printed receipt", "A gift bag", "A free bookmark"], correctIndex: 1, explanation: "The student asks for a printed receipt for their parents." },
      ],
    ),
    ...makeListeningGroup(
      "l_m2l_ann_1", "listening_announcement", "announcement", "listening.m2_lower", "campus life", 2,
      "Student Café Extended Hours", "Campus dining announcement.",
      [
        { speaker: "Announcer", role: "announcer", accent: "us", text: "Good news for exam week! Starting Monday, the Oak Hall Café will stay open until eleven PM instead of eight PM. Hot soup, tea, and fresh fruit will be available all evening. Please remember to clean your tables before leaving so everyone has a tidy place to study." },
      ],
      [
        { question: "What time will Oak Hall Café close during exam week?", options: ["8:00 PM", "9:00 PM", "11:00 PM", "Midnight"], correctIndex: 2, explanation: "It will stay open until 11 PM instead of 8 PM." },
        { question: "What are students asked to do before leaving?", options: ["Pay an evening fee", "Clean their tables", "Stack chairs against the wall", "Turn off the lamps"], correctIndex: 1, explanation: "Students are reminded to clean their tables before leaving." },
      ],
    ),
    ...makeListeningGroup(
      "l_m2l_talk_1", "listening_academic_talk", "academic_talk", "listening.m2_lower", "life science", 2,
      "How Honeybees Share Directions", "Short talk in an introductory biology class.",
      [
        { speaker: "Professor", role: "professor", accent: "us", text: "Honeybees live in large colonies and need to tell each other where to find flowers. When a worker bee discovers a rich patch of nectar, she flies back to the hive and performs a special figure-eight movement called the waggle dance. The angle of the dance shows the direction of the flowers relative to the sun, and the length of the waggle tells other bees how far away the food is. Using this simple body language, the whole colony can gather food quickly without wasting energy searching randomly." },
      ],
      [
        { question: "What is the waggle dance used for?", options: ["Scaring away hungry bears", "Showing other bees where to find flowers", "Cooling down the hive in summer", "Building hexagonal wax cells"], correctIndex: 1, explanation: "Worker bees use it to share the location of rich nectar patches." },
        { question: "What does the angle of the dance indicate?", options: ["The color of the flowers", "The direction relative to the sun", "The size of the hive", "The time until sunset"], correctIndex: 1, explanation: "The angle indicates direction relative to the sun." },
        { question: "What tells bees the distance to the food?", options: ["How loud the bee buzzes", "How long the waggle lasts", "How high the bee flies", "How many bees watch"], correctIndex: 1, explanation: "The length of the waggle indicates distance." },
        { question: "Why is this dance helpful to the colony?", options: ["It prevents energy waste from random searching.", "It replaces the need for flower pollen.", "It keeps bees asleep during daylight.", "It stops rain from entering the hive."], correctIndex: 0, explanation: "It lets the colony gather food quickly without wasting energy." },
      ],
    ),
    ...makeListeningGroup(
      "l_m2l_talk_2", "listening_academic_talk", "academic_talk", "listening.m2_lower", "history", 3,
      "Public Libraries in the Nineteenth Century", "Short history overview.",
      [
        { speaker: "Professor", role: "professor", accent: "au", text: "Two hundred years ago, borrowing a book usually meant paying a yearly membership fee to a private library. Only wealthy families could easily afford that cost. In the mid-1800s, towns began opening free public libraries funded by local taxes. Citizens could walk in, read newspapers, borrow novels, and study science without paying a fee. Many historians say free public libraries played a huge role in spreading literacy and helping ordinary workers learn new skills." },
      ],
      [
        { question: "How were many libraries accessed before the mid-1800s?", options: ["Through free town websites", "By paying a yearly membership fee to private libraries", "By borrowing only from schools", "Through postal card requests"], correctIndex: 1, explanation: "Private libraries charged a yearly membership fee." },
        { question: "Who funded the new free public libraries?", options: ["Local town taxes", "Private shipping companies", "Foreign emperors", "Bookstore owners alone"], correctIndex: 0, explanation: "Towns opened free public libraries funded by local taxes." },
        { question: "What could visitors do inside free public libraries?", options: ["Only buy rare books", "Read newspapers, borrow novels, and study science for free", "Take overnight trains", "Pay to join clubs"], correctIndex: 1, explanation: "All three activities are mentioned directly." },
        { question: "What major impact do historians credit to free public libraries?", options: ["Making paper twice as expensive", "Spreading literacy and helping workers learn new skills", "Closing down public schools", "Ending newspaper printing"], correctIndex: 1, explanation: "They spread literacy and helped ordinary workers gain new skills." },
      ],
    ),
  );

  return items;
}
