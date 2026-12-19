import { skills, zones, modes, type Mission, type Choice } from "../shared.ts";
// Zone, skill, title, opening, two paths and outcomes, complication and two responses.
const rows = `0|2|The festival favor|It's your first morning on campus. Your booth opens in 8 hours. The robotics crew next door just lost their volunteers. Your own banner is still blank.|Help build their robot|Their captain offers you a favor. Your banner is still blank.|Hire a banner artist|Your booth looks sharp. The crew works alone.|Rain floods the courtyard. You have to move inside before the doors open.|Rent a covered cart|Everything arrives dry, with less money for prizes.|Carry the boxes yourself|You save cash but start the show tired.
2|5|The ₹10,000 challenge|Stretch your wallet over 72 hours of travel, food and project work. Your laptop screen also needs repair.|Bus, packed meals and a repair shop|You spend two long days on the road but keep a reserve.|Express train, café and same-day repair|You finish early with a much smaller reserve.|Your group needs an emergency replacement projector.|Rent one for the day|The presentation runs smoothly. The deposit is tied up.|Work a paid shift for the venue|You earn rental credit but lose rehearsal time.
4|8|Truth Hunter|A prize message flashes on your phone. A friend wants to claim it too. Examine the evidence before you respond.|Verify with the school office|The office confirms there is no prize draw.|Ignore the message|Your details stay private. Your friend still believes the claim.|The message spreads to the whole class.|Report to the moderator|The moderator removes the post and pins a warning.|Investigate the original poster|You find a copied logo. The post remains visible during your search.
7|1|The quiet teammate|A teammate keeps missing practice. The final is tomorrow.|Ask privately what changed|A bus schedule explains the late arrivals.|Book a closer space|Everyone travels less but the fee eats into snacks.|The new practice slot clashes with class.|Reserve an evening hour|Everyone attends but travels home late.|Record a short walkthrough|It is easy to replay but live feedback is lost.
5|4|Lunch without waste|The canteen throws out rice daily. You have one lunch break to test an idea.|Count leftovers by table|You learn which portions are too large.|Buy small reusable bowls|Students can choose portions but washing takes time.|A sports team arrives hungry.|Offer a staffed refill line|Fewer plates go to waste. The line needs supervision.|Organize a student refill relay|Queues shrink but volunteers miss their break.
1|1|The interview gap|An interviewer asks for a project you have never built.|Walk through a related failure|They appreciate honesty and ask for evidence.|Build a quick sample with a paid tool|They see working output but ask who made it.|You have one minute to prove your contribution.|Present a hosted recording|The demo is clear but offers no live interaction.|Sketch the hardest decision|They see your reasoning but miss the finished experience.
3|10|First customer|Your startup has ten interested visitors but nobody pays your asking price.|Interview five visitors|They value support more than features.|Buy targeted ads|Traffic doubles without a matching rise in sales.|A competitor launches a free tier.|Fund a supported trial|Users return for help. Costs rise.|Run a small paid workshop|You learn who will pay but serve fewer people.
4|9|Borrowed words|An AI draft includes a quote with no source. Your team wants to publish.|Trace the original article|The article says something quite different.|Hire an editor|The quote is flagged before printing.|The author cannot be reached.|License a verified excerpt|The citation holds up but uses your budget.|Rewrite from public records|You gain confidence and lose an evening.
0|7|Double booking|Two clubs have the same auditorium ticket.|Meet both captains|They agree to shorter sets.|Reserve a second room|Both acts keep their time but split the audience.|There is only one sound system.|Hire speakers|Both audiences can hear clearly.|Run an acoustic set|A small crowd loves it but the back rows struggle.
6|0|The broken prototype|Your sensor shows impossible readings an hour before judging.|Test a known sample|You isolate a loose wire.|Buy a new sensor|The readings stabilize but calibration is unknown.|Judges request a repeatable test.|Rent a calibration kit|Your error range is clear.|Run repeated comparisons|You spot drift but lose rehearsal time.
2|5|The subscription trap|A club has six overlapping software subscriptions.|Audit actual usage|Two accounts are unused.|Switch to a discounted bundle|The team gains features but a longer commitment.|A member needs offline access.|Purchase one offline seat|They can work during outages.|Configure local exports|It saves money but needs weekly updates.
7|2|Who gets credit?|A presenter omitted the research team from the program.|Arrange a private discussion|The presenter acknowledges the omission.|Pay for a corrected poster|Names are visible in the hall only.|A recording is about to go online.|Order new title cards|All contributors appear on screen.|Record a spoken acknowledgment|Credit is audible but harder to find.
1|6|Deadline collision|A client asks for two extra features by Friday.|Negotiate a smaller release|They agree to prioritize their main workflow.|Hire temporary help|Work accelerates but onboarding takes focus.|A core feature fails its review.|Pay for an independent review|You get a clear defect list.|Pair with a teammate|Knowledge spreads but other tasks wait.
5|3|Solar or shade?|Your campus wants cooler walkways and cheaper electricity.|Measure midday temperatures|You find the hottest corridor.|Commission a solar estimate|You learn the payback period.|Construction would block a wheelchair route.|Fund a temporary ramp|Access continues during construction.|Redraw the layout with users|The plan improves but takes longer.
3|4|The failed release|Your first customers cannot open the product after an update.|Roll back and call users|Service returns with old bugs.|Rent extra infrastructure|Some users recover while the bug persists.|An early customer requests compensation.|Issue service credits|Trust recovers at a cost.|Offer personal onboarding|You hear valuable feedback and lose development time.
1|9|A flattering metric|A manager wants to exclude unhappy customers from a public satisfaction figure.|Document the full sample|The result falls but can be reproduced.|Order a fresh survey|A new sample arrives with different biases.|A sponsor asks for a single number.|Fund a methods review|The published estimate includes its uncertainty.|Show both samples side by side|Readers see the disagreement and ask more questions.
3|7|Runway at risk|Your venture has two payroll cycles left. A partner offers exclusivity.|Negotiate a short pilot|You retain options with no guaranteed renewal.|Buy a contract review|You discover an expensive exit clause.|An investor asks how you will survive a failed pilot.|Pay for a smaller backup launch|You diversify demand but shrink reserves.|Presell a limited batch|Cash arrives with a delivery obligation.
4|3|Synthetic witness|A viral clip appears to show a fictional mayor cancelling exams. Students are sharing it as proof.|Find the earliest upload|The first post labels it satire.|Order an audio review|The analyst finds edits but cannot prove origin.|A second account posts the same clip without context.|Sponsor a correction|A wider audience sees the original context.|Compile an evidence thread|A few readers verify it themselves.
6|0|The silent outage|Your check-in system drops every tenth ticket during a sold-out event.|Reproduce with test tickets|You find duplicate batch numbers.|Rent a backup terminal|Queues shrink but missing entries remain.|Two people hold the same seat.|Fund alternative seats|Both attend while records are reconciled.|Reconcile the paper ledger|The rightful ticket is clear but the queue grows.
5|9|The green contract|A supplier promises zero waste without disclosing subcontractors.|Request a material ledger|A hidden disposal stage appears.|Commission an inspection|One facility passes. The others remain unknown.|The bid closes today.|Pay for a traceable supplier|Costs rise with clearer records.|Split the order into trials|You limit exposure but delay delivery.
2|5|Cash flow cliff|A customer pays in 60 days. Your student studio owes a printer this week.|Arrange staged delivery|The printer accepts a smaller first batch.|Pay a rush deposit|Production begins with little flexibility.|The customer cuts their order in half.|Pay a cancellation fee|You cap losses and keep goodwill.|Resell surplus prints|You recover part of the bill after extra work.
7|1|Public apology|A community event excluded remote speakers despite an access pledge.|Listen to affected speakers|You understand which barriers mattered.|Hire a captioning service|Future talks improve but earlier ones remain inaccessible.|The press asks for a commitment.|Budget for an accessible rerun|Absent speakers get another chance.|Publish a dated repair plan|People can follow progress but must wait.
4|8|Model under pressure|An AI tool rejects more applications from one language group. Launch is tomorrow.|Compare errors by language|You uncover missing examples.|Commission an external audit|The reviewer questions label quality.|The vendor offers an untested patch.|Fund a supervised pilot|You limit exposure but pay reviewers.|Pause and build evaluation cases|Launch slips while evidence improves.
0|6|Blackout night|A power cut hits a packed campus exhibition. Staff have cleared the hall.|Coordinate an outdoor schedule|Visitors regroup but screens are unavailable.|Hire an approved backup venue|Space is safe but smaller.|Half the presenters need electricity.|Book staggered powered slots|Demos resume with shorter turns.|Design paper walkthroughs|Teams explain ideas but lose live interaction.
3|2|Founder split|One founder wants enterprise deals. Another wants low-cost access for students.|Map both cost structures|Support costs dominate the student plan.|Buy a market study|Companies want customization.|A major buyer demands exclusive rights.|Pay to negotiate a carve-out|Campus access survives with lower margins.|Build a separate community edition|You retain control but double maintenance.
7|2|Night market crew|Plan a campus market together. Exchange private constraints before voting.|Map stalls together|The layout fits fewer vendors.|Rent modular stands|Setup is fast but costs rise.|A vendor cancels.|Fund a shared stand|New sellers share exposure.|Rotate volunteer stalls|More sellers join with shorter slots.
3|7|Launch council|Agree on a launch plan for a student delivery service.|Interview riders|You find a routing bottleneck.|Rent dispatch software|Routes improve but training is needed.|Orders double overnight.|Hire an extra shift|The queue clears at a cost.|Limit deliveries to one zone|Local customers are served first.
6|0|Rescue the showcase|A live stream is freezing during a team exhibition.|Reduce video quality|Audio recovers.|Rent a dedicated line|Quality improves at one venue.|Remote judges ask for detail.|Fund a replay server|They review later in high quality.|Narrate each demonstration|Judges follow live with less detail.
5|4|River collective|Choose a community river cleanup plan.|Map litter sources|You find two hotspots.|Buy sorting equipment|Collection is faster.|One site loses vehicle access.|Hire cargo bicycles|Both sites remain served.|Organize a walking relay|Less material moves but neighbors join.
1|1|Client rescue|A client rejects your team's handover. Compare evidence before agreeing on a fix.|Hold a listening session|The missing training becomes clear.|Purchase a support package|Help is available only on weekdays.|The client launches on Sunday.|Pay for weekend coverage|Support is ready at launch.|Run a rehearsal with staff|Staff gain confidence but must handle surprises.`;
const intel = [
  "₹900 total;Vendors need shade;Only six stands fit;Setup ends at dusk",
  "₹700 for riders;Customers want evening slots;Only two bikes;Last pickup at six",
  "₹600 for streaming;Judges need closeups;One stable microphone;Results due tonight",
  "₹800 for transport;Residents want quiet;No truck access east;Rain at noon",
  "₹950 for support;Staff prefer practice;One trainer;Launch at dawn",
];
export const seeds: Mission[] = rows.split("\n").map((line, i) => {
  const [z, s, title, story, a, b, c, d, twist, e, f, g, h] = line.split("|");
  const level = i < 5 ? 0 : i < 15 ? 1 : i < 25 ? 2 : 1;
  function choice(
    label: string,
    result: string,
    money: number,
    energy: number,
    rep: number,
    hours: number,
    skill = skills[+s],
  ): Choice {
    return { label, result, money, energy, rep, hours, skill };
  }
  return {
    title,
    story,
    twist,
    zone: zones[+z],
    category: skills[+s],
    difficulty: modes[level],
    xp: 100 + level * 50,
    hours: i === 1 ? 72 : 8,
    requires: i ? 1 : 0,
    ally: i === 0,
    clues: i >= 25 ? intel[i - 25].split(";") : [],
    choices: [
      choice(a, b, i === 1 ? -3500 : 0, -12, 6, i === 1 ? 48 : 4),
      choice(
        c,
        d,
        i === 1 ? -8300 : i === 2 ? 0 : -450,
        2,
        1,
        i === 1 ? 24 : 2,
      ),
    ],
    responses: [
      choice(e, f, i === 1 ? -2200 : i === 2 ? 0 : -600, -3, 5, 2),
      choice(g, h, i === 1 ? 800 : 0, -14, 3, i === 1 ? 20 : 4, skills[6]),
    ],
    ...(i === 2
      ? {
          evidence: {
            Sender: "awards@prize.invalid",
            URL: "https://claim.invalid/bonus",
            Message: "You won ₹50,000! Send your login code in ten minutes.",
            Source: "School noticeboard lists no draw.",
            Image: "The seal has the wrong school year.",
            Claim: "No entry required. Everyone wins.",
            Evidence:
              "The posted rules say no staff member asks for login codes.",
          },
        }
      : {}),
  };
});
