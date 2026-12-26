import { shuffleChunks, type Topic } from "@mockband/shared";
import type { SeedItemInput } from "./readingSeed.js";

function makeBuildSentence(
  hash: string,
  topic: Topic,
  difficulty: number,
  context: string,
  correctOrder: string[],
  fullSentence: string,
  explanation: string,
  promptLead?: string,
  promptTrail = ".",
): SeedItemInput {
  const chunks = shuffleChunks(correctOrder, hash);
  return {
    taskType: "writing_build_sentence",
    topic,
    difficulty,
    modulePath: "writing",
    groupId: hash,
    groupIndex: 0,
    payload: {
      context,
      ...(promptLead ? { promptLead } : {}),
      promptTrail,
      chunks,
      slotCount: correctOrder.length,
    },
    answerKey: {
      correctOrder,
      fullSentence,
      explanation,
    },
    explanation,
    contentHash: hash,
  };
}

export function buildWritingSpeakingSeed(): SeedItemInput[] {
  const items: SeedItemInput[] = [];

  /* ======================== WRITING: BUILD A SENTENCE (10 items) ======================== */
  const sentences: Array<[string, Topic, number, string, string[], string, string, string?]> = [
    [
      "w_bs_1", "campus life", 2,
      "Your roommate asks where the biology review session is taking place.",
      ["The review session", "will be held", "in Room 214", "right after", "lunch"],
      "The review session will be held in Room 214 right after lunch.",
      "Subject ('The review session') + passive future verb ('will be held') + place + time.",
    ],
    [
      "w_bs_2", "business", 3,
      "You are replying to a manager who asked why the shipment arrived late.",
      ["Although we", "ordered the parts", "early,", "heavy snow", "delayed the truck"],
      "Although we ordered the parts early, heavy snow delayed the truck.",
      "Concessive clause starting with 'Although' followed by the main result clause.",
    ],
    [
      "w_bs_3", "life science", 3,
      "Summarize the main finding of a student lab report.",
      ["Plants grown", "under blue light", "developed", "wider leaves", "than the control group"],
      "Plants grown under blue light developed wider leaves than the control group.",
      "Reduced relative clause 'Plants grown under blue light' acts as the subject.",
    ],
    [
      "w_bs_4", "campus life", 2,
      "Tell your advisor why you need an extension on your essay.",
      ["Could I", "submit my final draft", "on Friday", "instead of", "Wednesday"],
      "Could I submit my final draft on Friday instead of Wednesday?",
      "Polite question form 'Could I' + verb + object + time contrast.",
    ],
    [
      "w_bs_5", "history", 3,
      "Complete a sentence describing ancient trade routes.",
      ["Merchants traveled", "across the desert", "in large groups", "to stay safe", "from thieves"],
      "Merchants traveled across the desert in large groups to stay safe from thieves.",
      "Main action followed by manner phrase and infinitive purpose clause.",
    ],
    [
      "w_bs_6", "art", 3,
      "Explain why a painting became famous after an exhibition.",
      ["The gallery", "featured her portrait", "because it captured", "everyday city life", "with vivid color"],
      "The gallery featured her portrait because it captured everyday city life with vivid color.",
      "Main clause followed by 'because' reason clause.",
    ],
    [
      "w_bs_7", "physical science", 4,
      "State a cause-and-effect relationship about ocean temperatures.",
      ["Warmer surface water", "makes it harder", "for deep nutrients", "to rise", "toward coastal reefs"],
      "Warmer surface water makes it harder for deep nutrients to rise toward coastal reefs.",
      "Pattern: 'make it + adjective + for + noun + to-infinitive'.",
    ],
    [
      "w_bs_8", "social science", 3,
      "Describe what a survey revealed about public parks.",
      ["Residents who live", "near green spaces", "report lower stress", "than those", "without park access"],
      "Residents who live near green spaces report lower stress than those without park access.",
      "Relative clause identifies the subject group before the comparative main predicate.",
    ],
    [
      "w_bs_9", "business", 3,
      "Share a recommendation during a team project meeting.",
      ["If we", "test the survey", "with five students", "first, we can", "fix confusing questions"],
      "If we test the survey with five students first, we can fix confusing questions.",
      "First conditional structure: 'If + present simple, ... can + base verb'.",
    ],
    [
      "w_bs_10", "campus life", 4,
      "Explain why the computer lab is busy this week.",
      ["Not only is", "the lab full,", "but several printers", "are also", "waiting for paper"],
      "Not only is the lab full, but several printers are also waiting for paper.",
      "Correlative inversion 'Not only is...' paired with 'but ... also'.",
    ],
  ];

  for (const s of sentences) {
    const isQuestion = s[5].endsWith("?");
    items.push(makeBuildSentence(s[0], s[1], s[2], s[3], s[4], s[5], s[6], s[7], isQuestion ? "?" : "."));
  }

  /* ======================== WRITING: WRITE AN EMAIL (2 items; 1 picked per exam) ======================== */
  items.push(
    {
      taskType: "writing_email",
      topic: "campus life",
      difficulty: 3,
      modulePath: "writing",
      groupId: "w_email_1",
      groupIndex: 0,
      payload: {
        scenario:
          "You are a student taking an Environmental Studies course. You recently realized that a required field trip next Saturday conflicts with a family commitment that cannot be rescheduled. Write a polite email to your professor explaining the situation.",
        recipientName: "Dr. Elena Morales",
        recipientRole: "Professor, Environmental Studies",
        suggestedTo: "e.morales@harborview.edu",
        requirements: [
          "Clearly state the reason you cannot attend Saturday's field trip.",
          "Ask whether there is an alternative assignment or recording to make up the missed credit.",
          "Confirm when you will complete any alternative work and thank the professor for her time.",
        ],
        timeLimitSec: 7 * 60,
      },
      answerKey: {
        sampleStrongResponse:
          "Subject: Absence from Saturday's Field Trip — Request for Alternative Assignment\n\nDear Dr. Morales,\n\nI am writing regarding the Environmental Studies field trip scheduled for this Saturday, April 18. Unfortunately, I will not be able to attend because my sister's wedding was scheduled several months ago out of town, and my family needs me to travel on Friday evening.\n\nI really value the hands-on learning in this course and want to ensure I do not fall behind. Would it be possible to complete an alternative assignment—such as reviewing the field guide notes, analyzing the shared water-sample data, and submitting a brief reflection report—to earn the credit for the trip?\n\nIf you approve an alternative option, I will gladly submit it by next Wednesday, April 22, or earlier if you prefer. Thank you very much for your understanding and time.\n\nSincerely,\nJordan Lee",
        keyCriteria: [
          "Clearly explains the conflict",
          "Asks for an alternative assignment or makeup credit",
          "States a timeline and uses polite, formal academic tone",
        ],
      },
      explanation: "Strong responses address all three bullets clearly with appropriate academic greeting, subject line, and polite closing.",
      contentHash: "w_email_1",
    },
    {
      taskType: "writing_email",
      topic: "business",
      difficulty: 3,
      modulePath: "writing",
      groupId: "w_email_2",
      groupIndex: 0,
      payload: {
        scenario:
          "You ordered a standing desk lamp from an online office supply store for your home study space. When it arrived, the base was cracked and the switch would not stay on. Write an email to customer support.",
        recipientName: "Customer Support Team",
        recipientRole: "Northstar Office Supplies",
        suggestedTo: "support@northstaroffice.example",
        requirements: [
          "Describe the damage and include a reference to your order (#NS-4821).",
          "State whether you prefer a replacement or a full refund.",
          "Ask how to return the damaged lamp without paying extra shipping fees.",
        ],
        timeLimitSec: 7 * 60,
      },
      answerKey: {
        sampleStrongResponse:
          "Subject: Damaged Item Report — Order #NS-4821\n\nHello Northstar Support Team,\n\nI recently received the standing desk lamp from Order #NS-4821, delivered on March 4. Unfortunately, when I unpacked the box, I noticed that the plastic base was cracked along one side and the power switch will not remain in the 'on' position.\n\nBecause I still need the lamp for my desk, I would prefer to receive a replacement unit rather than a refund. Could you also let me know how to return the damaged lamp using a prepaid shipping label so I am not charged return postage?\n\nI have photos of the damage ready to share if helpful. Thank you for resolving this quickly.\n\nBest regards,\nAlex Rivera",
        keyCriteria: [
          "Describes damage and cites order #NS-4821",
          "States preference for replacement or refund",
          "Asks about free return shipping",
        ],
      },
      explanation: "Effective complaint emails are concise, factual, polite, and specify the exact resolution requested.",
      contentHash: "w_email_2",
    },
  );

  /* ======================== WRITING: ACADEMIC DISCUSSION (2 items; 1 picked per exam) ======================== */
  items.push(
    {
      taskType: "writing_discussion",
      topic: "social science",
      difficulty: 4,
      modulePath: "writing",
      groupId: "w_disc_1",
      groupIndex: 0,
      payload: {
        course: "Urban Studies 204",
        professorName: "Dr. Kevin Osei",
        professorPost:
          "Many major cities are debating whether to make public buses and trains completely free to ride, funded through local taxes. Supporters argue free transit reduces traffic and helps lower-income residents, while critics worry cities would lose essential revenue needed to maintain clean, frequent service. What is your view? Should cities eliminate transit fares, or keep modest fares while improving reliability?",
        studentPosts: [
          {
            name: "Sofia",
            text: "I believe free public transit is worth the tax cost. When riders no longer have to buy tickets or worry about topping up cards, buses board faster and more people leave their cars at home. Over time, cleaner air and less congestion save cities money anyway.",
          },
          {
            name: "Daniel",
            text: "I disagree with eliminating fares completely. Surveys show most commuters care much more about buses arriving on time than saving two dollars per ride. Keeping affordable fares—while giving free passes only to students and low-income families—protects the maintenance budget.",
          },
        ],
        minWords: 100,
        timeLimitSec: 10 * 60,
      },
      answerKey: {
        sampleStrongResponse:
          "While Sofia makes a compelling point about faster boarding and environmental benefits, I side more closely with Daniel's targeted approach. Making transit completely free removes a steady funding stream that many municipalities depend on for repairs, lighting, and night routes. For example, in cities where rail lines already face aging signals, cutting fare revenue without guaranteed tax replacements could lead to slower service—which would ironically push commuters right back into cars. A stronger solution is to keep modest fares for regular earners while offering deeply discounted or free passes to students, seniors, and low-income households. That preserves equitable access without sacrificing long-term reliability.",
        keyCriteria: [
          "States a clear position on the debate",
          "Engages thoughtfully with the professor or classmates",
          "Provides concrete reasoning or an example with cohesive academic prose",
        ],
      },
      explanation: "Aim for at least 100 words, take a clear stance, build upon or contrast with classmates, and support your view with specific examples.",
      contentHash: "w_disc_1",
    },
    {
      taskType: "writing_discussion",
      topic: "campus life",
      difficulty: 3,
      modulePath: "writing",
      groupId: "w_disc_2",
      groupIndex: 0,
      payload: {
        course: "Education Policy 101",
        professorName: "Prof. Naomi Sato",
        professorPost:
          "Some universities are considering replacing traditional final exams with project-based assessments in most undergraduate courses. They argue projects mirror real workplace skills better than timed tests. Others say final exams are still fairer because they confirm each student actually mastered the core material individually. Which approach do you think universities should prioritize?",
        studentPosts: [
          {
            name: "Marcus",
            text: "Projects are far more realistic. At work, nobody locks you in a quiet hall for three hours without notes. Building a research prototype or writing an analysis teaches collaboration and problem solving.",
          },
          {
            name: "Mei",
            text: "I like projects in theory, but in group assignments one student often does most of the work. A well-designed individual exam still gives professors clear proof that everyone learned the fundamentals.",
          },
        ],
        minWords: 100,
        timeLimitSec: 10 * 60,
      },
      answerKey: {
        sampleStrongResponse:
          "Both Marcus and Mei highlight genuine strengths, which is why universities should blend the two approaches rather than choosing only one. In technical fields like engineering or journalism, project-based assessments clearly build practical judgment, drafting habits, and iteration skills that a timed memory test cannot capture. At the same time, Mei's concern about uneven group effort is valid. If courses pair an applied individual or small-group project with a shorter, focused final check—such as an oral defense or brief problem-solving exam—professors can encourage workplace readiness while still verifying every student's core mastery fairly.",
        keyCriteria: [
          "Takes a clear, well-justified stance",
          "Adds original reasoning beyond repeating the student posts",
          "Uses clear structure, transitions, and accurate grammar",
        ],
      },
      explanation: "Strong academic discussion posts add a distinct perspective with concrete examples and accurate academic vocabulary.",
      contentHash: "w_disc_2",
    },
  );

  /* ======================== SPEAKING: LISTEN AND REPEAT (7 rising-length sentences) ======================== */
  const repeatSentences: Array<[string, number]> = [
    ["Welcome to the central campus library.", 8],
    ["Please keep your student card visible at the desk.", 8],
    ["Group study rooms are located on the second floor.", 9],
    ["You may reserve a room online for up to two hours.", 10],
    ["If you need printing help, ask the staff beside the elevators.", 10],
    ["Remember to return borrowed laptops before the building closes at ten o'clock.", 11],
    ["New visitors can join a free twenty-minute orientation tour starting every hour near the main entrance.", 12],
  ];

  repeatSentences.forEach(([sentenceText, recordDurationSec], idx) => {
    items.push({
      taskType: "speaking_listen_repeat",
      topic: "campus life",
      difficulty: Math.min(5, 2 + Math.floor(idx / 2)),
      modulePath: "speaking",
      groupId: "s_lr_scenario_1",
      groupIndex: idx,
      payload: {
        scenarioTitle: "Central Library Orientation",
        scenarioDescription:
          "You are helping guide new students during a short welcome walk inside the campus library. Listen carefully to each sentence and repeat it aloud exactly as you heard it.",
        illustrationKey: "library_desk",
        sequenceIndex: idx,
        totalInScenario: 7,
        accent: idx % 3 === 0 ? "us" : idx % 3 === 1 ? "uk" : "us",
        recordDurationSec,
        sentenceText,
      },
      answerKey: {
        targetSentence: sentenceText,
        explanation: "Repeat every word accurately, preserving exact wording and natural pacing.",
      },
      explanation: `Target sentence: "${sentenceText}"`,
      contentHash: `s_lr_${idx + 1}`,
    });
  });

  /* ======================== SPEAKING: TAKE AN INTERVIEW (4 questions, experience -> opinion) ======================== */
  const interviewQs: Array<["experience" | "detail" | "comparison" | "opinion", string, string]> = [
    [
      "experience",
      "Tell me about a time when you used technology to learn something new outside of class.",
      "Last semester I wanted to learn basic data visualization before starting a part-time research assistant job. I followed short interactive tutorials every evening and rebuilt charts from public weather datasets. Practicing on real numbers helped the concepts stick much faster than simply reading a textbook chapter.",
    ],
    [
      "detail",
      "What features or habits made that digital learning experience effective for you?",
      "Two things helped most: instant feedback and short daily sessions. Whenever my code produced an error or a confusing chart, I could fix it immediately instead of waiting a week for class. Setting a steady thirty-minute goal kept me consistent without feeling overwhelmed.",
    ],
    [
      "comparison",
      "How does learning online compare with learning in a traditional face-to-face classroom?",
      "Online learning gives you flexibility to pause, replay explanations, and explore topics at your own pace. However, a live classroom is still better for spontaneous discussion, teamwork, and accountability. Being in a room with peers pushes you to hear different perspectives right away.",
    ],
    [
      "opinion",
      "Looking ahead, do you think universities should require students to take at least one fully online course before graduating? Why or why not?",
      "Yes, I think requiring one well-designed online course is a smart idea. Almost every modern career expects people to collaborate digitally, manage deadlines independently, and communicate clearly in writing. Having structured practice before graduation prepares students well, as long as the rest of their degree still includes rich in-person mentorship.",
    ],
  ];

  interviewQs.forEach(([focus, questionText, sampleResponse], idx) => {
    items.push({
      taskType: "speaking_interview",
      topic: "social science",
      difficulty: 2 + Math.min(3, idx),
      modulePath: "speaking",
      groupId: "s_int_scenario_1",
      groupIndex: idx,
      payload: {
        topicTitle: "Learning & Digital Technology",
        interviewerName: "Dr. Sarah Bennett",
        sequenceIndex: idx,
        totalInScenario: 4,
        accent: "us",
        recordDurationSec: 45,
        questionFocus: focus,
        questionText,
      },
      answerKey: {
        questionText,
        sampleResponse,
        criteria: [
          "Directly answers the question on topic",
          "Provides specific elaboration and examples",
          "Maintains natural fluency without excessive pauses or fillers",
          "Uses accurate grammar and varied vocabulary",
        ],
      },
      explanation: "Speak immediately after the question finishes. Aim for clear structure: direct answer, reason, and specific example.",
      contentHash: `s_int_${idx + 1}`,
    });
  });

  return items;
}
