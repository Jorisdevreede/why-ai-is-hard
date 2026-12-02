// The nine reasons AI is hard, and the three quizzes built on them.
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
    evidence: { calls: 222, b: [1, 9], c: 0, examples: ['Plumbing blocks agents before they start', 'Core systems without APIs', 'ERP and ordering chores done by hand'] },
  },
  {
    id: 'risk',
    name: 'Security and legal brakes',
    short: 'Security, legal',
    definition: 'Security, privacy, compliance, legal and contract reviews slow or block AI, while AI brings new risks of its own.',
    move: 'Agree a fast lane with security and legal: approved tools, approved data classes, and a two-week answer for anything new.',
    evidence: { calls: 98, b: [2], c: 3, examples: ['Sensitive-data rules and own-cloud hosting', 'Security reviews stall builds for months', 'Clients forbid AI on their data'] },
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
    definition: 'Nobody owns, prioritises or maintains AI: mandates without direction, idea lists without choices, everyone building their own.',
    move: 'Name one accountable owner, keep a ranked list of three use cases, and one shared place where agents are registered and reused.',
    evidence: { calls: 111, b: [5, 11, 13], c: 2, examples: ['Nobody maintains what gets built', 'Everyone builds their own agents', 'Shadow AI outruns governance'] },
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
    { id: 'f', label: "People don't actually use it", scores: { adoption: 3 } },
    { id: 'g', label: 'Nobody owns it, no real plan', scores: { ownership: 3 } },
    { id: 'h', label: "Can't prove it pays off", scores: { payoff: 3 } },
    { id: 'i', label: 'Vendors overpromise and lock us in', scores: { vendors: 3 } },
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

const STAGE = {
  type: 'single',
  context: 'stage',
  prompt: 'Where is AI at your company today?',
  help: 'Your best guess is fine.',
  options: [
    { id: 'a', label: 'Still talking about it', stage: 'early' },
    { id: 'b', label: 'A few pilots running', stage: 'early' },
    { id: 'c', label: 'Some AI live in production', stage: 'live' },
    { id: 'd', label: 'AI live at scale', stage: 'live' },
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
    { id: 'e', label: 'I mostly use it for emails', scores: { adoption: 3 } },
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
const ids = (prefix, questions) => questions.map((q, i) => ({ ...q, id: `${prefix}${i + 1}` }));

// ---------- the three quizzes ----------
const short = {
  id: 'short',
  title: 'The 60-second AI confession',
  subtitle: 'Four taps. Name optional. The room sees the total, nobody sees you.',
  minutes: 1,
  questions: ids('s', [TOP3, PILOT, OWNER, COPYPASTE]),
  insights: [
    { q: 's2', opts: ['b'], text: '{pct}% say their latest AI pilot is still a pilot. Forever.' },
    { q: 's2', opts: ['a'], text: 'Only {pct}% have a pilot that is live and earning its keep.' },
    { q: 's3', opts: ['c'], text: "{pct}% say AI here is owned by 'everyone, so no one'." },
    { q: 's4', mean: true, text: 'This room spends {avg} out of 10 of its week on copy-paste between systems.' },
  ],
};

const medium = {
  id: 'medium',
  title: 'The AI reality check',
  subtitle: 'Three minutes to find out whether your excuse is the room’s excuse.',
  minutes: 3,
  questions: ids('m', [
    ROLE,
    STAGE,
    TOP3,
    PILOT,
    OWNER,
    COPYPASTE,
    likert('risk', 'Security or legal has frozen one of our AI ideas this year.'),
    likert('payoff', "I could show the board AI's savings in hard numbers today.", false),
    HEARD,
    IF_ONLY,
  ]),
  insights: [
    { q: 'm4', opts: ['b'], text: '{pct}% say their latest AI pilot is still a pilot. Forever.' },
    { q: 'm5', opts: ['c'], text: "{pct}% say AI here is owned by 'everyone, so no one'." },
    { q: 'm6', mean: true, text: 'This room spends {avg} out of 10 of its week on copy-paste between systems.' },
    { q: 'm7', agree: true, text: '{pct}% had an AI idea frozen by security or legal this year.' },
    { q: 'm8', agree: true, text: 'Only {pct}% could show the board AI savings in hard numbers today.' },
    { q: 'm9', opts: ['h'], text: "{pct}% heard 'the vendor said it was ready' this quarter." },
    { q: 'm9', opts: ['e'], text: "{pct}% heard 'I mostly use it for emails' this quarter." },
    { q: 'm9', opts: ['f'], text: "{pct}% heard 'who's going to maintain this?' this quarter." },
  ],
};

const large = {
  id: 'large',
  title: 'The full AI diagnosis',
  subtitle: 'Seven minutes, nine symptoms, one honest picture of what is really in the way.',
  minutes: 7,
  questions: ids('l', [
    ROLE,
    STAGE,
    TOP3,
    PILOT,
    likert('capacity', 'Our best people are too busy with the day job to build AI.'),
    {
      type: 'single',
      prompt: 'If your one AI expert quit tomorrow, you would…',
      help: 'Think of a name. Now imagine their resignation letter.',
      options: [
        { id: 'a', label: 'Barely notice. We have a bench.', scores: {} },
        { id: 'b', label: 'Lose a quarter hiring a replacement', scores: { capacity: 2 } },
        { id: 'c', label: 'Lose everything only they understood', scores: { capacity: 3 } },
        { id: 'd', label: 'Wait, we have one?', scores: { capacity: 3 } },
      ],
    },
    likert('pilot', 'We have more AI demos than AI in daily use.'),
    likert('pilot', "I'd let AI send a number to a customer unchecked.", false),
    {
      type: 'single',
      prompt: "Ask three departments for last month's revenue. You get…",
      help: 'Nobody here works for your auditor.',
      options: [
        { id: 'a', label: 'One number, everywhere', scores: {} },
        { id: 'b', label: 'Three numbers, close enough', scores: { data: 1 } },
        { id: 'c', label: 'Three numbers and a meeting', scores: { data: 2 } },
        { id: 'd', label: 'A spreadsheet war', scores: { data: 3 } },
      ],
    },
    likert('data', 'Critical know-how lives in a few heads, not in writing.'),
    COPYPASTE,
    likert('systems', 'Our core systems are too old or closed to plug AI into.'),
    likert('risk', 'Security or legal has frozen one of our AI ideas for months.'),
    {
      type: 'single',
      prompt: 'Trying a new AI tool here takes…',
      help: "From 'I want to try this' to actually trying it.",
      options: [
        { id: 'a', label: 'A credit card and an afternoon', scores: {} },
        { id: 'b', label: 'A few weeks of forms', scores: { risk: 1 } },
        { id: 'c', label: 'A contract, legal and a quarter', scores: { risk: 3 } },
        { id: 'd', label: 'Nobody asks. They just use ChatGPT.', scores: { ownership: 2, risk: 1 } },
      ],
    },
    {
      type: 'scale',
      category: 'adoption',
      highIsPain: false,
      prompt: 'Of every 10 people with AI licences, how many use it beyond search?',
      lowLabel: 'nobody',
      highLabel: 'all of them',
    },
    likert('adoption', 'Our people quietly fear AI will take their jobs.'),
    OWNER,
    likert('ownership', 'Every department builds its own AI, and nobody shares.'),
    likert('payoff', "I could show the board AI's savings in hard numbers today.", false),
    likert('payoff', 'Our AI bill surprises me more than our AI results.'),
    likert('vendors', 'Our AI contracts make changing supplier feel like a divorce.'),
    {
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
    },
    HEARD,
    IF_ONLY,
  ]),
  insights: [
    { q: 'l4', opts: ['b'], text: '{pct}% say their latest AI pilot is still a pilot. Forever.' },
    { q: 'l6', opts: ['c', 'd'], text: '{pct}% would lose everything, or find out they never had anyone, if their AI expert quit.' },
    { q: 'l8', agree: true, text: 'Only {pct}% would let AI send a customer a number unchecked.' },
    { q: 'l9', opts: ['d'], text: "Ask for last month's revenue and {pct}% of this room get a spreadsheet war." },
    { q: 'l11', mean: true, text: 'This room spends {avg} out of 10 of its week on copy-paste between systems.' },
    { q: 'l14', opts: ['c'], text: 'For {pct}%, trying a new AI tool takes a contract, legal and a quarter.' },
    { q: 'l14', opts: ['d'], text: "{pct}% admit: nobody asks, they just use ChatGPT." },
    { q: 'l15', mean: true, text: 'By this room’s count, {avg} in 10 licence holders use AI beyond search.' },
    { q: 'l17', opts: ['c'], text: "{pct}% say AI here is owned by 'everyone, so no one'." },
    { q: 'l19', agree: true, text: 'Only {pct}% could show the board AI savings in hard numbers today.' },
    { q: 'l20', agree: true, text: '{pct}% say the AI bill surprises them more than the AI results.' },
    { q: 'l23', opts: ['h'], text: "{pct}% heard 'the vendor said it was ready' this quarter." },
  ],
};

export const QUIZZES = { short, medium, large };
