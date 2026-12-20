import { skills, type Choice } from "../shared";

function option(
  label: string,
  result: string,
  skill: number,
  hours: number,
  money: number,
  energy: number,
  rep: number,
): Choice {
  return { label, result, skill: skills[skill], hours, money, energy, rep };
}

// IDs above the shared seed range keep existing browser saves compatible.
export const schoolMissions = [
  {
    title: "The missing receipt",
    zone: "Finance Street",
    category: skills[5],
    story:
      "Your class has ₹600 left for the fair. A friend says they spent ₹240 on art supplies but lost the receipt. You manage the cash box.",
    choices: [
      option(
        "Visit the shop together",
        "The shop confirms the purchase and prints a copy. You pay your friend back, but lose setup time.",
        5,
        4,
        -240,
        -8,
        5,
      ),
      option(
        "Make a partial payment now",
        "Your friend can pay for the bus. You still need to confirm the remaining ₹120.",
        1,
        1,
        -120,
        -2,
        2,
      ),
    ],
    twist:
      "The stall needs a sign before opening. The class asks how much money is still available.",
    responses: [
      option(
        "Record the payment and paint a sign",
        "The class can check your figures. You finish painting just as the doors open.",
        5,
        5,
        0,
        -12,
        5,
      ),
      option(
        "Show the balance and order a sign",
        "The printer delivers on time. The class has less cash for supplies.",
        5,
        2,
        -180,
        -3,
        3,
      ),
    ],
  },
  {
    title: "A voice in the group chat",
    zone: "Digital World",
    category: skills[8],
    story:
      "A voice note that sounds like your captain says the bus will leave early. The official timetable still says 9 am. Your teammates are worried.",
    choices: [
      option(
        "Call the captain on a known number",
        "The captain never sent the recording. You still do not know who made it.",
        8,
        2,
        0,
        -4,
        6,
      ),
      option(
        "Check with the transport desk",
        "The desk confirms 9 am. A few teammates have already left home early.",
        3,
        3,
        0,
        -6,
        4,
      ),
    ],
    twist:
      "Someone wants to post the recording publicly to find out who made it.",
    responses: [
      option(
        "Send the evidence privately to a teacher",
        "The teacher can investigate without spreading the recording. The team waits for an update.",
        9,
        3,
        0,
        -4,
        4,
      ),
      option(
        "Pin the official timetable and ask the chat admin for help",
        "The team sees the correction quickly. The source of the recording is still unknown.",
        1,
        2,
        0,
        -6,
        5,
      ),
    ],
  },
  {
    title: "The quiet science show",
    zone: "Thinking Lab",
    category: skills[4],
    story:
      "Your science show uses sound to explain vibrations. A visitor asks how to follow the experiment without hearing it.",
    choices: [
      option(
        "Show rice bouncing on a drum",
        "The rice makes the vibrations visible. People at the back cannot see the grains.",
        4,
        3,
        -60,
        -5,
        4,
      ),
      option(
        "Build a touch station",
        "Visitors can feel the drum move. Only one person can try it at a time.",
        0,
        4,
        -100,
        -7,
        5,
      ),
    ],
    twist: "A whole class arrives together. You have one table.",
    responses: [
      option(
        "Run small groups with a written guide",
        "Each group gets a close look. The last group waits longer.",
        2,
        5,
        -50,
        -10,
        5,
      ),
      option(
        "Borrow a screen for a close-up",
        "Everyone sees the details at once. You spend part of the budget on a cable.",
        4,
        2,
        -180,
        -3,
        4,
      ),
    ],
  },
  {
    title: "The team photo",
    zone: "Social Hub",
    category: skills[9],
    story:
      "Your team won the art contest. One teammate asks you to keep their picture off the school page. The editor wants a photo today.",
    choices: [
      option(
        "Photograph the artwork instead",
        "Everyone stays private. The editor asks how to credit the artists.",
        9,
        2,
        0,
        -4,
        5,
      ),
      option(
        "Arrange a new photo with volunteers",
        "Only willing teammates appear. You miss part of the celebration.",
        1,
        4,
        0,
        -8,
        5,
      ),
    ],
    twist:
      "Two artists want their names included. Others prefer a shared credit.",
    responses: [
      option(
        "Use the club name for everyone",
        "The editor publishes on time. Individual contributions are harder to see.",
        2,
        1,
        0,
        -2,
        3,
      ),
      option(
        "Collect permission for optional credits",
        "Students choose how to be named. The editor waits for replies.",
        9,
        5,
        0,
        -7,
        6,
      ),
    ],
  },
  {
    title: "The garden rota",
    zone: "Future City",
    category: skills[7],
    story:
      "Your garden club needs to water the plants during a school break. Three volunteers live too far away to come every day.",
    choices: [
      option(
        "Build a slow drip system",
        "The bottles save water, but some empty faster than others.",
        4,
        5,
        -180,
        -10,
        4,
      ),
      option(
        "Pair nearby volunteers for shifts",
        "Each shift has a backup. The nearby students take on more work.",
        7,
        2,
        0,
        -6,
        4,
      ),
    ],
    twist: "A hot day is forecast. The youngest plants need extra care.",
    responses: [
      option(
        "Move the pots into shade",
        "The soil stays damp longer. Moving the heavy pots takes most of the afternoon.",
        0,
        5,
        0,
        -14,
        4,
      ),
      option(
        "Buy mulch and ask for a midday check",
        "The mulch slows drying. A volunteer spends part of their break checking the garden.",
        7,
        3,
        -140,
        -6,
        5,
      ),
    ],
  },
].map((m, i) => ({
  ...m,
  id: 31 + i,
  difficulty: "School",
  xp: 100,
  hours: 8,
  requires: 1,
  team: false,
  locked: true,
  done: false,
  ally: false,
  evidence: undefined,
}));
