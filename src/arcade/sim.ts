import { random } from "./rules.ts";
export function rota(level: number) {
  const rng = random(level * 913);
  const count = level <= 4 ? 6 : level <= 8 ? 7 : 8;
  const crew = Array.from({ length: count }, (_, i) => ({
    name: ["Diya", "Ravi", "Ali", "Jia", "Tej", "Anu", "Zoya", "Neel"][i],
    hours: 1 + Math.floor(rng() * (level < 5 ? 4 : 7)),
  }));
  const order = crew.map((_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const goal = [0, 0, 0];
  order.forEach((id, i) => {
    goal[i % 3] += crew[id].hours;
  });
  const flex = level <= 3 ? 1 : 0;
  goal[2] = Math.max(1, goal[2] - flex);
  return { crew, goal };
}
export const routes = [
  ["Bus", "Train", "Express"],
  ["Packed meals", "Canteen", "Meal pass"],
  ["Repair club", "Workshop", "Same day"],
];
const events = [
  ["Projector rental", 2200, 4],
  ["Printing delay", 1600, 9],
  ["Lost adapter", 2900, 3],
  ["Venue change", 2400, 7],
  ["Extra lab session", 1200, 13],
  ["Damaged display", 3500, 3],
  ["Bus strike", 2000, 12],
  ["Replacement sensor", 3900, 4],
  ["Overnight courier", 3100, 9],
  ["Prototype rebuild", 2800, 12],
  ["Emergency venue", 4100, 7],
  ["Final exhibition", 3600, 11],
] as const;
export function budget(stage: number) {
  const [title, cost, delay] = events[stage - 1];
  const prices = [
    [750, 1600, 3100],
    [600, 1250, 2000],
    [1500, 2650, 3900],
  ];
  const times = [
    [23, 14, 8],
    [10, 6, 3],
    [20, 11, 4],
  ];
  const items = routes.map((row, i) =>
    row.map((name, j) => ({
      name,
      cost: prices[i][j] + ((stage * (3 + i + j)) % 6) * 50,
      hours: times[i][j],
    })),
  );
  return { title, cost, delay, items, work: 16 + Math.floor(stage / 3) };
}
export function plan(
  stage: number,
  basket: number[],
  shifts: number,
  booked: boolean,
) {
  const b = budget(stage);
  let cash = 10000 - (booked ? b.cost : 0) + 650 * shifts,
    hours = 72 - b.work - (booked ? b.delay : 0) - 4 * shifts;
  basket.forEach((item, i) => {
    cash -= b.items[i][item].cost;
    hours -= b.items[i][item].hours;
  });
  return {
    cash,
    hours,
    value: cash < 0 || hours < 0 ? 0 : 500 + Math.floor(cash / 10) + hours * 18,
  };
}
export function bestPlan(stage: number) {
  let best = 0;
  for (let i = 0; i < 27; i++)
    for (let shift = 0; shift <= 3; shift++)
      best = Math.max(
        best,
        plan(
          stage,
          [i % 3, Math.floor(i / 3) % 3, Math.floor(i / 9)],
          shift,
          true,
        ).value,
      );
  return best;
}
export const markets = [
  "Lemonade",
  "Fruit cups",
  "Wraps",
  "Cold coffee",
  "Millet bowls",
  "Fresh juice",
  "Sandwiches",
  "Smoothies",
  "Rice boxes",
  "Iced tea",
  "Snack packs",
  "Festival meals",
];
export function market(stage: number, day: number) {
  const cost = 10 + 5 * ((stage - 1) % 4);
  const events = [
    ["Lunch rush", 4, 0],
    ["Rain", -4, 0],
    ["Rival stall", 0, -5],
    ["Concert", 5, 5],
    ["Exam break", -2, 5],
    ["Team discount day", 7, -5],
  ] as const;
  const [event, change, shift] =
    events[(stage - 1 + day * ((stage % 3) + 1)) % events.length];
  const visitors = 15 + ((stage * day) % 5) + change;
  const fair = cost + 15 + shift;
  return { event, cost, visitors, fair, rent: 45 + stage * 5 };
}
export function trade(
  stage: number,
  day: number,
  stock: number,
  price: number,
) {
  const m = market(stage, day);
  const demand = Math.max(
    0,
    m.visitors - Math.max(0, (price - m.fair) / 5) * (3 + (stage % 3)),
  );
  const sold = Math.min(stock, demand);
  const waste = stock - sold;
  const profit = price * sold - m.cost * stock - m.rent;
  return { sold, waste, profit, value: profit - waste * 5 };
}
export function optimum(stage: number, day: number) {
  const m = market(stage, day);
  let best = 0;
  for (let p = m.cost; p <= m.cost + 35; p += 5)
    for (let n = 0; n <= 30; n++)
      best = Math.max(best, trade(stage, day, n, p).profit);
  return best;
}
export const topics = [
  "Sender",
  "Headline",
  "Action",
  "Deadline",
  "Location",
  "Source",
];
export const cases = [
  [
    "Prize draw",
    "Student office",
    "No cash draw",
    "No action",
    "No deadline",
    "Campus",
    "Office register",
    "Awards desk",
    "₹50,000 prize",
    "Send a login code",
    "Ten minutes",
    "Online",
    "Forwarded chat",
  ],
  [
    "Interview",
    "Career cell",
    "Open interviews",
    "Bring a portfolio",
    "Friday",
    "Hall B",
    "Placement board",
    "Recruiter",
    "Guaranteed offer",
    "Pay a deposit",
    "Tonight",
    "Hotel lobby",
    "Group message",
  ],
  [
    "Exam notice",
    "Registrar",
    "Exams as planned",
    "Check timetable",
    "Monday",
    "Block A",
    "Official timetable",
    "Student fan page",
    "Exams cancelled",
    "Share urgently",
    "Sunday",
    "Block B",
    "Edited clip",
  ],
  [
    "Scholarship",
    "Aid office",
    "Merit grants",
    "Use campus portal",
    "12 June",
    "Main office",
    "Grant index",
    "Prize team",
    "Instant grant",
    "Send bank PIN",
    "8 June",
    "Off campus",
    "Screenshot",
  ],
  [
    "AI quotation",
    "Science club",
    "Trial pending",
    "Read full paper",
    "May",
    "Lab 2",
    "Research notes",
    "Bot account",
    "Trial succeeded",
    "Publish as fact",
    "April",
    "Lab 3",
    "AI summary",
  ],
  [
    "Flood appeal",
    "Volunteer desk",
    "Supplies drive",
    "Drop off supplies",
    "Wednesday",
    "Gym",
    "Relief log",
    "Unknown user",
    "Cash drive",
    "Pay a private account",
    "Tuesday",
    "Parking lot",
    "Old photo",
  ],
  [
    "Internship",
    "Studio desk",
    "Two vacancies",
    "Apply on portal",
    "1 July",
    "Design lab",
    "Jobs board",
    "Agent",
    "Unlimited vacancies",
    "Buy access",
    "2 July",
    "Room 12",
    "Direct message",
  ],
  [
    "Transport",
    "Transit office",
    "Shuttle delayed",
    "Use stop C",
    "08:30",
    "North gate",
    "Route bulletin",
    "Driver chat",
    "Shuttle cancelled",
    "Use stop B",
    "08:00",
    "East gate",
    "Old map",
  ],
  [
    "Club poll",
    "Election team",
    "Voting opens",
    "Use student portal",
    "18 May",
    "Hall A",
    "Signed circular",
    "Fan club",
    "Results announced",
    "Text your vote",
    "16 May",
    "Hall C",
    "Cropped poll",
  ],
  [
    "Product claim",
    "Lab team",
    "Pilot results",
    "Read limitations",
    "September",
    "Campus lab",
    "Trial report",
    "Ad agency",
    "100% accuracy",
    "Skip review",
    "August",
    "National study",
    "Sales flyer",
  ],
  [
    "Campus photo",
    "Photo desk",
    "Practice drill",
    "Label as a drill",
    "March",
    "Training field",
    "Archive record",
    "Anonymous feed",
    "Live emergency",
    "Forward now",
    "Today",
    "Hostel",
    "Reposted image",
  ],
  [
    "Investor pitch",
    "Finance team",
    "Pilot revenue",
    "Check invoices",
    "Quarter 1",
    "One district",
    "Audited ledger",
    "Sales team",
    "Annual revenue",
    "Ignore refunds",
    "Full year",
    "All districts",
    "Pitch slide",
  ],
];
export function dossier(stage: number) {
  const [title, ...data] = cases[stage - 1],
    truth = data.slice(0, 6),
    rng = random(711 * stage);
  const changed = new Set<number>();
  while (changed.size < 2 + Math.floor((stage - 1) / 4))
    changed.add(Math.floor(rng() * 6));
  if (stage === 1) {
    changed.clear();
    changed.add(1);
    changed.add(2);
  }
  return {
    title,
    truth,
    changed,
    post: truth.map((v, i) => (changed.has(i) ? data[i + 6] : v)),
  };
}
