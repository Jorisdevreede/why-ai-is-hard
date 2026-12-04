// The ten reasons AI is hard, and the three quizzes built on them.
// Categories merge two public analyses of enterprise AI sales calls (a 103-item list with call counts,
// and the top 16 of 1,689 calls) and a practitioner's account. Every source item has exactly one home.

export const CATEGORIES = [
  {
    id: 'capacity',
    name: 'No builders, no time',
    short: 'Builders',
    definition: 'Too few people who can build AI, they are hard to hire and keep, and the day job eats the rest.',
    move: 'Free one strong builder for 90 days and pair them with the person who owns the process. Buy time before you buy tools.',
    evidence: { calls: 123, b: [7, 16], c: 0, examples: ['No internal engineers at all', 'AI engineers are hard to hire', 'The day job always comes first'] },
  },
  {
    id: 'pilot',
    name: 'Stuck in pilot',
    short: 'Pilot to live',
    definition: 'Demos come fast, but accuracy, trust in the output, testing and release keep AI from going live.',
    move: 'Pick one pilot, agree in numbers what good enough means, test it on real cases, and set a go-live date.',
    evidence: { calls: 174, b: [6, 12], c: 0, examples: ['Code is fast, review and release are slow', 'Prototypes that never ship', 'Stuck on the last 10 to 20% of accuracy'] },
  },
  {
    id: 'data',
    name: "Data isn't ready",
    short: 'Data',
    definition: "Data is scattered, inconsistent or undocumented, there is no trusted source, and know-how lives in people's heads.",
    move: 'Skip the data lake. Clean the few tables your first use case needs, write down its process, and name an owner for each.',
    evidence: { calls: 88, b: [4], c: 0, examples: ['No clean data foundation', 'No single source of truth after M&A', 'Process knowledge stuck in heads'] },
  },
  {
    id: 'systems',
    name: 'Old systems, manual work',
    short: 'Systems',
    definition: "Old or closed core systems AI can't plug into or update, so people still re-key, copy-paste and chase portals by hand.",
    move: 'Open one read-only door: an API in front of one system of record, logged, for one use case. Keep it that small.',
    evidence: { calls: 205, b: [1, 9], c: 0, examples: ['Core systems without APIs', 'AI can read but not write back', 'ERP and ordering chores done by hand'] },
  },
  {
    id: 'risk',
    name: 'Security and legal brakes',
    short: 'Security, legal',
    definition: 'Security, privacy, compliance, legal and contract reviews slow or block AI, while AI brings new risks of its own.',
    move: 'Agree a fast lane with security and legal: approved tools, approved data classes, and a two-week answer for anything new.',
    evidence: { calls: 86, b: [2], c: 0, examples: ['Sensitive-data rules and own-cloud hosting', 'Security reviews stall builds for months', 'Clients forbid AI on their data'] },
  },
  {
    // Added after review: platform and access items were spread over ownership, systems and risk.
    id: 'platform',
    name: 'Not one click away',
    short: 'Platform',
    definition: 'No approved AI one click away for each person, and no governed platform where teams build and share agents with security, privacy and risk handled once.',
    move: 'Put an approved assistant one click away for everyone, no ticket needed. Then give teams a sandbox where low-risk agents need no approval, on one platform that handles security and monitoring once.',
    evidence: { calls: 68, b: [5], c: 3, examples: ['Everyone builds their own agents, nothing shared', 'Shadow AI outruns governance', 'Plumbing blocks agents before they start'] },
  },
  {
    id: 'adoption',
    name: "People don't use it",
    short: 'Adoption',
    definition: 'Staff use AI as a search box, lack the skills, resist the change or fear for their jobs.',
    move: 'Swap generic training for one rebuilt workflow per team, led by a respected insider, and track use beyond search.',
    evidence: { calls: 66, b: [3, 10], c: 0, examples: ['No change playbook for frontline staff', 'AI used as a glorified search box', 'Nobody inside can scope a use case'] },
  },
  {
    id: 'ownership',
    name: 'No owner, no plan',
    short: 'Ownership',
    definition: 'Nobody owns, prioritises or maintains AI: mandates without direction, idea lists without choices, pilots without a home.',
    move: 'Name one accountable owner, keep a ranked list of three use cases, and decide who runs each one after go-live.',
    evidence: { calls: 72, b: [11, 13], c: 2, examples: ['Nobody maintains what gets built', 'Too many ideas, no way to pick', 'Nobody formally owns the AI programme'] },
  },
  {
    id: 'payoff',
    name: "Can't prove the payoff",
    short: 'Payoff',
    definition: 'No before-numbers, unpredictable bills, and boards or investors demanding results nobody can show yet.',
    move: 'Measure today before you build: time, cost and errors of the current process, plus a monthly cost cap per use case.',
    evidence: { calls: 94, b: [8], c: 0, examples: ['No baseline, so no proof', 'Token bill shock', 'Investors want EBITDA, not pilots'] },
  },
  {
    id: 'vendors',
    name: 'Vendor hype and lock-in',
    short: 'Vendors',
    definition: 'AI-washing, demos that never ship, hourly billing, tools that do not fit, lock-in and build-or-buy paralysis.',
    move: 'Pay for outcomes, not demos: a fixed-price working build on your own data within weeks, with code and data ownership in the contract.',
    evidence: { calls: 134, b: [14, 15], c: 1, examples: ['Everyone claims to be an AI company', 'Vendors demo fast and never ship', 'Partners still bill by the hour'] },
  },
];

// ---------- shared questions ----------
const TOP3 = {
  type: 'rank',
  max: 3,
  prompt: 'What really slows AI down here? Tap your top three, in order.',
  help: 'Your first tap counts most. No wrong answers, only expensive ones.',
  options: [
    { id: 'a', label: 'No one free to build it', scores: { capacity: 3 } },
    { id: 'b', label: 'Great demos, nothing goes live', scores: { pilot: 3 } },
    { id: 'c', label: 'Our data is a mess', scores: { data: 3 } },
    { id: 'd', label: 'Old systems and endless copy-paste', scores: { systems: 3 } },
    { id: 'e', label: "Security and legal say 'not yet'", scores: { risk: 3 } },
    { id: 'j', label: 'No approved tool, no shared platform', scores: { platform: 3 } },
    { id: 'f', label: "People don't actually use it", scores: { adoption: 3 } },
    { id: 'g', label: 'Nobody owns it, no real plan', scores: { ownership: 3 } },
    { id: 'h', label: "Can't prove it pays off", scores: { payoff: 3 } },
    { id: 'i', label: 'Vendors overpromise and lock us in', scores: { vendors: 3 } },
  ],
};

// Single player or multiplayer: John Hurley's four levels of AI maturity, as used in John Cutler's
// "AI Maturity Through a Behavioral Lens" (github.com/johnpcutler/ai-action-plan).
const MODE = {
  type: 'single',
  context: 'mode',
  prompt: 'How does AI work at your company today?',
  help: 'Pick what most people there would recognise.',
  options: [
    {
      id: 'a', label: 'Barely, or on personal accounts', mode: 'none', level: 0, levelName: 'Not started',
      next: 'Start with permission: one page that says AI is welcome, which tools are approved and which data stays out, plus a login that needs no IT ticket.',
    },
    {
      id: 'b', label: 'A thinking partner: drafts, ideas, questions', mode: 'single', level: 1, levelName: 'Thought partner',
      next: 'Have three to five senior leaders show their own imperfect AI use in public. Social permission unlocks everything after it.',
    },
    {
      id: 'c', label: 'An assistant: own tasks done faster', mode: 'single', level: 2, levelName: 'Assistant',
      next: 'Give every team an AI lead with real time for it, and make AI the default in two or three team workflows, so personal gains start to compound.',
    },
    {
      id: 'd', label: 'Teammates: agents take on routine team work', mode: 'multi', level: 3, levelName: 'Teammates',
      next: 'Settle who owns agents, give teams a sandbox where low-risk agents need no approval, and run one cross-department process with full governance.',
    },
    {
      id: 'e', label: 'The system: AI runs core workflows', mode: 'multi', level: 4, levelName: 'System',
      next: 'Build the control architecture before you scale autonomy, and expect resistance dressed up as governance concerns.',
    },
  ],
};

const CLICKS = {
  type: 'single',
  prompt: 'How many clicks to an approved AI assistant?',
  help: 'For an ordinary employee, today.',
  options: [
    { id: 'a', label: "None: it's already in our tools", scores: {} },
    { id: 'b', label: 'A request, then a few days', scores: { platform: 1 } },
    { id: 'c', label: 'A business case and a contract', scores: { platform: 3, risk: 1 } },
    { id: 'd', label: "There's no approved one", scores: { platform: 3 } },
    { id: 'e', label: 'No idea. People use their own.', scores: { platform: 2, ownership: 1 } },
  ],
};

const SHARE = {
  type: 'single',
  prompt: 'Someone builds a brilliant prompt or agent. What happens next?',
  help: 'The usual outcome, not the best one.',
  options: [
    { id: 'a', label: "It's on a shared platform; teams reuse it", scores: {} },
    { id: 'b', label: "It's shared in a chat, then copy-pasted", scores: { platform: 2 } },
    { id: 'c', label: 'It stays on their laptop', scores: { platform: 3 } },
    { id: 'd', label: 'Security asks who approved it', scores: { platform: 2, risk: 1 } },
    { id: 'e', label: 'Nobody here builds those', scores: { capacity: 2, adoption: 1 } },
  ],
};

const PILOT = {
  type: 'single',
  prompt: 'Your most recent AI pilot is now…',
  help: 'No pilot yet? Pick the reason why.',
  options: [
    { id: 'a', label: 'Live and earning its keep', scores: {} },
    { id: 'b', label: 'Still a pilot. Forever a pilot.', scores: { pilot: 3 } },
    { id: 'c', label: 'Live, but nobody can prove value', scores: { payoff: 3 } },
    { id: 'd', label: 'Live, but nobody uses it', scores: { adoption: 3 } },
    { id: 'e', label: 'Stuck in security or legal review', scores: { risk: 3 } },
    { id: 'j', label: 'Works for one person, not for the team', scores: { platform: 3 } },
    { id: 'f', label: 'Waiting for data that never comes', scores: { data: 3 } },
    { id: 'g', label: "Can't plug it into our systems", scores: { systems: 3 } },
    { id: 'h', label: 'Orphaned: its builder moved on', scores: { ownership: 2, capacity: 1 } },
    { id: 'i', label: "Pilot? We're still picking a vendor", scores: { vendors: 2, ownership: 1 } },
  ],
};

const OWNER = {
  type: 'single',
  prompt: 'Be honest: who actually owns AI here?',
  help: 'The real answer, not the org chart.',
  options: [
    { id: 'a', label: 'I do, and everyone knows it', scores: {} },
    { id: 'b', label: 'IT, by default', scores: { ownership: 2 } },
    { id: 'c', label: 'Everyone. So, no one.', scores: { ownership: 3 } },
    { id: 'd', label: 'A steering committee, meeting monthly', scores: { ownership: 2, risk: 1 } },
    { id: 'e', label: 'The one person who gets it', scores: { capacity: 2, ownership: 1 } },
    { id: 'f', label: 'Whichever vendor pitched us last', scores: { vendors: 3 } },
  ],
};

const COPYPASTE = {
  type: 'scale',
  category: 'systems',
  highIsPain: true,
  prompt: "How much of your team's week is copy-paste between systems?",
  lowLabel: 'none of it',
  highLabel: 'basically all of it',
};

const ROLE = {
  type: 'single',
  context: 'role',
  prompt: 'Your seat at the table?',
  help: 'Only used to split the results by role. Groups under three people stay hidden.',
  options: [
    { id: 'a', label: 'CEO / founder', short: 'CEOs', group: 'biz' },
    { id: 'b', label: 'CFO', short: 'CFOs', group: 'biz' },
    { id: 'c', label: 'COO / operations', short: 'COOs', group: 'biz' },
    { id: 'd', label: 'CIO / CTO', short: 'CIOs and CTOs', group: 'tech' },
    { id: 'e', label: 'CDO / data and analytics', short: 'Data leaders', group: 'tech' },
    { id: 'f', label: 'CHRO / people', short: 'People leaders', group: 'biz' },
    { id: 'g', label: 'Commercial / CMO / CRO', short: 'Commercial leaders', group: 'biz' },
    { id: 'h', label: 'Other leader', short: 'Other leaders', group: 'other' },
  ],
};

const HEARD = {
  type: 'multi',
  max: 3,
  prompt: 'Which of these have you heard this quarter? Pick up to three.',
  help: 'Bonus points if you said it yourself.',
  options: [
    { id: 'a', label: "Let's run another pilot first", scores: { pilot: 3 } },
    { id: 'b', label: 'Which number is the right one?', scores: { data: 3 } },
    { id: 'c', label: "It can't write back into our systems", scores: { systems: 3 } },
    { id: 'd', label: 'Legal needs another month', scores: { risk: 3 } },
    { id: 'j', label: 'Which AI tool are we allowed to use?', scores: { platform: 3 } },
    { id: 'e', label: 'Everyone has Copilot. Nothing changed.', scores: { adoption: 3 } },
    { id: 'f', label: "Who's going to maintain this?", scores: { ownership: 3 } },
    { id: 'g', label: 'Why is the AI bill this high?', scores: { payoff: 3 } },
    { id: 'h', label: 'The vendor said it was ready', scores: { vendors: 3 } },
    { id: 'i', label: "We'll pick it up after quarter-end", scores: { capacity: 3 } },
  ],
};

const IF_ONLY = {
  type: 'text',
  prompt: 'Finish the sentence: AI would work here if only…',
  help: 'Optional. The presenter decides whether answers go on the big screen.',
  placeholder: '…someone owned it after the pilot.',
};

const likert = (category, prompt, highIsPain = true, help = '') => ({ type: 'likert', category, prompt, highIsPain, help });

const EXPERT_QUITS = {
  type: 'single',
  prompt: 'If your one AI expert quit tomorrow, you would…',
  help: 'Think of a name. Now imagine their resignation letter.',
  options: [
    { id: 'a', label: 'Barely notice. We have a bench.', scores: {} },
    { id: 'b', label: 'Lose a quarter hiring a replacement', scores: { capacity: 2 } },
    { id: 'c', label: 'Lose everything only they understood', scores: { capacity: 3 } },
    { id: 'd', label: 'Wait, we have one?', scores: { capacity: 3 } },
  ],
};
const REVENUE = {
  type: 'single',
  prompt: "Ask three departments for last month's revenue. You get…",
  help: 'Nobody here works for your auditor.',
  options: [
    { id: 'a', label: 'One number, everywhere', scores: {} },
    { id: 'b', label: 'Three numbers, close enough', scores: { data: 1 } },
    { id: 'c', label: 'Three numbers and a meeting', scores: { data: 2 } },
    { id: 'd', label: 'A spreadsheet war', scores: { data: 3 } },
  ],
};
const NEW_TOOL = {
  type: 'single',
  prompt: 'Trying a new AI tool here takes…',
  help: "From 'I want to try this' to actually trying it.",
  options: [
    { id: 'a', label: 'A credit card and an afternoon', scores: {} },
    { id: 'b', label: 'A few weeks of forms', scores: { risk: 1 } },
    { id: 'c', label: 'A contract, legal and a quarter', scores: { risk: 3 } },
    { id: 'd', label: 'Nobody asks. They just use ChatGPT.', scores: { platform: 2, risk: 1 } },
  ],
};
const BEYOND_SEARCH = {
  type: 'scale',
  category: 'adoption',
  highIsPain: false,
  prompt: 'Of every 10 people with AI licences, how many use it beyond search?',
  lowLabel: 'nobody',
  highLabel: 'all of them',
};
const VENDORS_MOSTLY = {
  type: 'single',
  prompt: 'Our AI vendors and partners mostly…',
  help: 'Pick the one that made you smile first.',
  options: [
    { id: 'a', label: 'Ship what they promised', scores: {} },
    { id: 'b', label: 'Demo fast, deliver never', scores: { vendors: 3 } },
    { id: 'c', label: "Bill hours like it's 2015", scores: { vendors: 3 } },
    { id: 'd', label: 'Lock us into their platform', scores: { vendors: 3 } },
    { id: 'e', label: 'Advise in slides, never build', scores: { vendors: 3 } },
    { id: 'f', label: "Haven't found one we trust", scores: { vendors: 2 } },
  ],
};
const BOARD_SAVINGS = likert('payoff', "I could show the board AI's savings in hard numbers today.", false);
const SEND_UNCHECKED = likert('pilot', "I'd let AI send a number to a customer unchecked.", false);
const GOVERNED = likert('platform', 'Teams build AI on one governed platform, with security handled once.', false);
const RULES_FIT = likert('platform', 'Our AI rules fit one person with a chatbot, not teams with agents.');
const TEAM_SKILLS = likert('capacity', 'Building AI for a team takes skills our AI power users lack.');
const HIDE = likert('adoption', 'People here still hide that they use AI.');

// Number the questions per quiz and resolve each insight to the question it is about.
function build(id, meta, prefix, questions, insights) {
  const qs = questions.map((q, i) => ({ ...q, id: `${prefix}${i + 1}` }));
  const idOf = (src) => {
    const i = questions.indexOf(src);
    if (i < 0) throw new Error(`insight in ${id} points at a question that is not in it`);
    return qs[i].id;
  };
  return { id, ...meta, questions: qs, insights: insights.map(({ about, ...rule }) => ({ ...rule, q: idOf(about) })) };
}

const STILL_PILOT = { about: PILOT, opts: ['b'], text: '{pct}% say their latest AI pilot is still a pilot. Forever.' };
const NO_ONE = { about: OWNER, opts: ['c'], text: "{pct}% say AI here is owned by 'everyone, so no one'." };
const NOT_ONE_CLICK = { about: CLICKS, opts: ['c', 'd', 'e'], text: '{pct}% have no approved AI assistant one click away.' };
const ON_LAPTOPS = { about: SHARE, opts: ['b', 'c'], text: "{pct}% say a brilliant agent ends up in a chat or on someone's laptop." };
const ONE_PERSON = { about: PILOT, opts: ['j'], text: '{pct}% have a pilot that works for one person but not for the team.' };

// ---------- the three quizzes ----------
const short = build(
  'short',
  { title: 'The 60-second AI confession', subtitle: 'Five taps. Name optional. The room sees the total, nobody sees you.', minutes: 1 },
  's',
  [TOP3, MODE, CLICKS, PILOT, OWNER],
  [NOT_ONE_CLICK, STILL_PILOT, NO_ONE, { about: PILOT, opts: ['a'], text: 'Only {pct}% have a pilot that is live and earning its keep.' }],
);

const medium = build(
  'medium',
  // The conference format: seven taps, about two minutes.
  { title: 'The AI reality check', subtitle: 'Seven questions, two minutes. Find out whether your excuse is the room’s excuse.', minutes: 2 },
  'm',
  [ROLE, MODE, TOP3, PILOT, CLICKS, SHARE, OWNER],
  [
    STILL_PILOT,
    NO_ONE,
    NOT_ONE_CLICK,
    ON_LAPTOPS,
    ONE_PERSON,
    { about: PILOT, opts: ['a'], text: 'Only {pct}% have a pilot that is live and earning its keep.' },
    { about: SHARE, opts: ['a'], text: 'Only {pct}% put a brilliant agent on a shared platform where teams reuse it.' },
  ],
);

const large = build(
  'large',
  { title: 'The full AI diagnosis', subtitle: 'Seven minutes, ten symptoms, one honest picture of what is really in the way.', minutes: 7 },
  'l',
  [
    ROLE,
    MODE,
    TOP3,
    PILOT,
    HIDE,
    EXPERT_QUITS,
    TEAM_SKILLS,
    SEND_UNCHECKED,
    REVENUE,
    likert('data', 'Critical know-how lives in a few heads, not in writing.'),
    COPYPASTE,
    likert('systems', 'Our core systems are too old or closed to plug AI into.'),
    NEW_TOOL,
    CLICKS,
    SHARE,
    GOVERNED,
    RULES_FIT,
    BEYOND_SEARCH,
    likert('adoption', 'Our people quietly fear AI will take their jobs.'),
    OWNER,
    BOARD_SAVINGS,
    likert('vendors', "We're stuck deciding whether to build, buy or partner."),
    VENDORS_MOSTLY,
    HEARD,
    IF_ONLY,
  ],
  [
    STILL_PILOT,
    NOT_ONE_CLICK,
    ON_LAPTOPS,
    ONE_PERSON,
    { about: HIDE, agree: true, text: '{pct}% say people still hide that they use AI. Nobody said it was okay.' },
    { about: GOVERNED, agree: true, text: 'Only {pct}% build AI on one governed platform with security handled once.' },
    { about: RULES_FIT, agree: true, text: '{pct}% say their AI rules fit one person with a chatbot, not teams with agents.' },
    { about: TEAM_SKILLS, agree: true, text: '{pct}% say building AI for a team takes skills their power users lack.' },
    { about: EXPERT_QUITS, opts: ['c', 'd'], text: '{pct}% would lose everything, or find out they never had anyone, if their AI expert quit.' },
    { about: SEND_UNCHECKED, agree: true, text: 'Only {pct}% would let AI send a customer a number unchecked.' },
    { about: REVENUE, opts: ['d'], text: "Ask for last month's revenue and {pct}% of this room get a spreadsheet war." },
    { about: COPYPASTE, mean: true, text: 'This room spends {avg} out of 10 of its week on copy-paste between systems.' },
    { about: NEW_TOOL, opts: ['c'], text: 'For {pct}%, trying a new AI tool takes a contract, legal and a quarter.' },
    { about: BEYOND_SEARCH, mean: true, text: 'By this room’s count, {avg} in 10 licence holders use AI beyond search.' },
    NO_ONE,
    { about: BOARD_SAVINGS, agree: true, text: 'Only {pct}% could show the board AI savings in hard numbers today.' },
    { about: HEARD, opts: ['h'], text: "{pct}% heard 'the vendor said it was ready' this quarter." },
  ],
);

// ---------- the keynote quiz: four taps, every answer on one screen ----------
// It names its own ten reasons, so the screen and the phone speak the words used on stage. Where a reason
// matches one of the site's ten it keeps that id (and its first move); talent, BAU and output are its own.
const byId = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
const ROI_CATEGORIES = [
  { ...byId.platform, name: 'No shared AI platform', short: 'Platform', definition: 'Every team finds its own tools, so nothing built once is reused, governed or scaled, and capable AI sits behind tickets and approvals.' },
  { ...byId.pilot, name: 'Initiatives stay in prototype', short: 'Prototype', move: 'Pick one prototype, agree in numbers what good enough means, test it on real cases, and set a go-live date.' },
  { ...byId.risk, name: 'Security and legal say “Not yet”', short: 'Security, legal' },
  { ...byId.data, name: 'Data not ready', short: 'Data' },
  {
    id: 'talent', name: 'Hard to find the right talent', short: 'Talent',
    definition: 'People who can build with AI and also know the business are scarce, hard to hire and quickly poached.',
    move: 'Grow your own: pair two curious insiders with one experienced builder for a quarter, on a real process, and let them teach the next two.',
  },
  { ...byId.ownership, name: 'Nobody owns it, no real plan', short: 'Owner' },
  { ...byId.vendors, name: 'Vendors overpromise and lock in', short: 'Vendors' },
  {
    id: 'bau', name: 'No one free to build it (BAU)', short: 'BAU',
    definition: 'The people who could build it are fully booked on business as usual, so AI is always next quarter.',
    move: byId.capacity.move,
  },
  {
    ...byId.systems, name: 'AI not connected to real processes and tools', short: 'Processes',
    definition: 'AI sits next to the work in a chat window, not inside the systems and processes where the work happens, so people copy and paste.',
  },
  {
    id: 'quality', name: 'AI output not good enough', short: 'Output',
    definition: 'Answers are generic, wrong or hard to check for real work, often because the AI lacks your context, data and tools.',
    move: 'Before blaming the model, give it context: connect it to the right documents and data, test it on twenty real cases, and compare its error rate with a person’s.',
  },
].map(({ evidence, ...c }) => c);

const ROLE_ROI = {
  type: 'single',
  context: 'role',
  title: 'Who is in the room',
  prompt: 'Your seat at the table?',
  help: 'Only used to split the results by role. Groups under three people stay hidden.',
  options: [
    { id: 'a', label: 'CEO', short: 'CEOs', group: 'biz' },
    { id: 'b', label: 'CFO', short: 'CFOs', group: 'biz' },
    { id: 'c', label: 'CIO', short: 'CIOs', group: 'tech' },
    { id: 'd', label: 'C(P)TO', short: 'C(P)TOs', group: 'tech' },
    { id: 'e', label: 'AI transformation', short: 'AI transformation leads', group: 'other' },
  ],
};

const CAPABLE = {
  type: 'single',
  title: 'Clicks and approvals to capable AI',
  prompt: 'How many clicks and approvals before an employee gets capable AI?',
  help: 'More than a chatbot: AI that calls tools, uses skills and your data, and makes artefacts.',
  options: [
    { id: 'a', label: "One click: it's already there", short: 'One click', scores: {} },
    { id: 'b', label: 'One request, done in days', short: 'A request, days', scores: { platform: 1 } },
    { id: 'c', label: 'Several approvals, takes weeks', short: 'Approvals, weeks', scores: { platform: 2, risk: 1 } },
    { id: 'd', label: 'A business case, takes months', short: 'Business case, months', scores: { platform: 3, risk: 2 } },
    { id: 'e', label: 'Not possible: a chatbot at most', short: 'Not possible', scores: { platform: 3 } },
  ],
};

const USAGE = {
  type: 'single',
  context: 'mode',
  title: 'How AI is used',
  prompt: 'How is AI used in your organisation today?',
  help: 'Pick what most people there would recognise.',
  options: [
    { ...MODE.options[0], label: 'Barely', levelName: 'Barely' },
    { ...MODE.options[1], label: 'A thought partner: ideas, drafts, questions' },
    { ...MODE.options[2], label: 'An assistant: own tasks done faster' },
    { ...MODE.options[3], label: 'A teammate: agents do routine team work', levelName: 'Teammate' },
  ],
};

const ROI_TOP3 = {
  type: 'rank',
  max: 3,
  title: 'What holds back ROI · share with it in their top three',
  prompt: 'What holds back ROI on AI the most? Tap your top three, in order.',
  help: 'Your first tap counts most.',
  options: ROI_CATEGORIES.map((c, i) => ({ id: 'abcdefghij'[i], label: c.name, scores: { [c.id]: 3 } })),
};

const roi = build(
  'roi',
  {
    title: 'What holds back AI ROI?',
    subtitle: 'Four taps, one minute: your seat, how far AI reaches in your company, and what holds back the return.',
    minutes: 1,
    categories: ROI_CATEGORIES,
    overview: true, // the big screen opens on one view with every answer
    profile: false, // four questions make no pain profile worth a slide
    blockerFromRank: true, // the phone names your own first pick as your biggest blocker
  },
  'r',
  [ROLE_ROI, CAPABLE, USAGE, ROI_TOP3],
  [
    { about: CAPABLE, opts: ['a'], summary: true, text: '{pct}% give employees capable AI in one click.' },
    { about: USAGE, opts: ['d'], summary: true, text: '{pct}% use AI as a teammate.' },
    { about: CAPABLE, opts: ['c', 'd'], text: '{pct}% need weeks or months of approvals before an employee gets capable AI.' },
    { about: CAPABLE, opts: ['e'], text: '{pct}% cannot offer employees more than a chatbot today.' },
    { about: USAGE, opts: ['a'], text: '{pct}% barely use AI at all.' },
  ],
);

export const QUIZZES = { roi, short, medium, large };
export const DEFAULT_QUIZ = 'roi';
// The reasons a quiz scores against: its own list if it has one, else the site's ten.
export const categoriesFor = (quiz) => quiz?.categories || CATEGORIES;
