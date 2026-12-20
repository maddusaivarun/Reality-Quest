export type PracticeTurn = {
  role: string;
  question: string;
  options: string[];
  round: number;
  enabled: boolean;
  correct?: boolean;
  feedback?: string;
  level?: string;
  source?: string;
  reply?: string;
};
export type Role = "interview" | "investor" | "evidence";
type Turn = [string, string, string, string, string, number];
const roles: Record<Role, string> = {
  interview: "Meera · Hiring manager",
  investor: "Dev · Seed investor",
  evidence: "Isha · News editor",
};
const scripts: Record<Role, Turn[]> = {
  interview: [
    [
      "You’re applying for a role on my team. Tell me about a failed project.",
      "Describe the failure, what I changed and the result.",
      "Describe only the original plan.",
      "That gives me evidence of how you adapt.",
      "I still need to know what changed when the plan failed.",
      0,
    ],
    [
      "How would I check which part of that work was yours?",
      "Show the final team award.",
      "Show an annotated work sample and credit teammates.",
      "The award shows a team outcome. Your contribution is still unclear.",
      "A specific sample makes your role clear and gives others credit.",
      1,
    ],
    [
      "A client wants delivery tomorrow, but one test failed. What do you commit to?",
      "Offer a tested subset and agree on a checkpoint.",
      "Promise the full release and ask for help privately.",
      "A smaller commitment keeps the client informed about risk.",
      "Getting help is useful, but the client still expects an unverified release.",
      0,
    ],
  ],
  investor: [
    [
      "Before I invest, how do you know customers will pay?",
      "Show how many people liked our post.",
      "Show paid pilot orders and cancellations.",
      "Attention helps discovery. It doesn’t tell me who pays.",
      "Orders show willingness to pay. Cancellations reveal where demand breaks down.",
      1,
    ],
    [
      "You sell at ₹120 and pay ₹90 per order. How much is left to cover fixed costs from 20 orders?",
      "₹600 before fixed costs.",
      "₹2,400 before fixed costs.",
      "Correct. Each order contributes ₹30, so twenty contribute ₹600.",
      "₹2,400 is revenue. Subtract ₹1,800 in variable costs to get ₹600.",
      0,
    ],
    [
      "Our pilot doubles demand but cash covers one week. How do you respond?",
      "Buy a month of inventory on credit.",
      "Cap orders and test staged deposits.",
      "A large order commits cash before you know how many customers return.",
      "A smaller batch tests demand while deposits help fund delivery.",
      1,
    ],
  ],
  evidence: [
    [
      "A prize poster just arrived. Which detail should stop publication immediately?",
      "The sender asks for a login code.",
      "The designer used a bright gold seal.",
      "Login codes protect accounts. A prize claim should never require one.",
      "Color alone proves little. The request for a login code puts accounts at risk.",
      0,
    ],
    [
      "Compare the printed dates. What do they tell us?",
      "The stamp proves the award is current.",
      "The 2022 stamp conflicts with the 2026 headline.",
      "A stamp can be copied. Compare its date with the headline.",
      "The mismatch is a reason to verify independently, even if it could be a design mistake.",
      1,
    ],
    [
      "Someone claims the image is AI-generated. How should we cover that claim?",
      "State it is synthetic because the dates differ.",
      "Report the visible red flags and confirm with the school separately.",
      "A date mismatch cannot establish how an image was made.",
      "Good distinction. We can document the inconsistencies without guessing the image’s origin.",
      1,
    ],
  ],
};

export function builtIn(
  kind: Role,
  round: number,
  answer?: number,
  enabled = false,
): PracticeTurn {
  const [question, a, b, first, second, best] = scripts[kind][round];
  const role = roles[kind];
  const base = {
    role,
    question,
    options: [a, b],
    round,
    enabled,
  };
  if (answer === undefined) return base;
  const correct = answer === best;
  const feedback = answer === 0 ? first : second;
  const level = correct ? "stretch" : "support";
  const local = {
    ...base,
    correct,
    feedback,
    level,
    source: "Built-in scenario",
    reply: "",
  };
  return local;
}
