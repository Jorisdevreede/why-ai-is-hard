# Why is AI hard at your company?

A live audience quiz for executive events. The speaker opens the big screen, the room scans a QR code,
answers on their phones (with a name, a handle, or anonymously), and the combined results build up on the
screen while the speaker talks.

**Live:** https://jorisdevreede.github.io/why-ai-is-hard/

## The ten reasons

The quiz rests on ten categories that merge two public analyses of enterprise AI sales and discovery calls
(103 pain points with call counts, and the top 16 themes of 1,689 calls) with a practitioner's account from a
non-tech company. Every source item sits in exactly one category.

| # | Category | What it means | Call mentions |
|---|----------|---------------|--------------:|
| 1 | No builders, no time | Too few people who can build AI, hard to hire, and the day job eats the rest | 123 |
| 2 | Stuck in pilot | Demos come fast; accuracy, trust, testing and release keep AI from going live | 174 |
| 3 | Data isn't ready | Scattered, inconsistent data, no trusted source, know-how in people's heads | 88 |
| 4 | Old systems, manual work | Core systems AI can't plug into, so people re-key and copy-paste by hand | 205 |
| 5 | Security and legal brakes | Security, privacy, legal and contract reviews that slow or block AI | 86 |
| 6 | Not one click away | No approved AI one click away, no governed platform where teams build and share agents | 68 |
| 7 | People don't use it | AI used as a search box, thin skills, resistance, fear for jobs | 66 |
| 8 | No owner, no plan | Mandates without direction, idea lists without choices, pilots without a home | 72 |
| 9 | Can't prove the payoff | No before-numbers, unpredictable bills, investors wanting results | 94 |
| 10 | Vendor hype and lock-in | AI-washing, demos that never ship, hourly billing, lock-in | 134 |

Three AI models (Claude Opus, OpenAI GPT and xAI Grok) drafted taxonomies and quizzes independently from the
same sources and converged on nine categories; the quizzes combine the strongest questions of each. The tenth,
"Not one click away", was added after review: platform and one-click-access items (everyone building their own
agents, shadow AI, no control plane, governance in the way of power users) had been spread over three others.

## Single player, multiplayer

Every quiz asks how AI works at the company, on John Hurley's four levels as analysed in John Cutler's
[AI action plan](https://github.com/johnpcutler/ai-action-plan): thought partner and assistant (single player),
teammates and system (multiplayer). The big screen shows the split and what each group blames; each participant
gets the next move for their level.

## Four quizzes

| Quiz | Time | Questions | Best for |
|------|------|-----------|----------|
| What holds back AI ROI? | 1 min | 4 | **The default, for keynotes**: role, clicks and approvals to capable AI, how AI is used, top three ROI brakes. The big screen opens on one view with every answer |
| The 60-second AI confession | 1 min | 5 | An opener: one headline chart of the room's top blockers |
| The AI reality check | 2 min | 7 | Conferences: role, level, top three, pilot, clicks, sharing, ownership |
| The full AI diagnosis | 7 min | 25 | Workshops: a full diagnosis with a slide per question |

The ROI quiz names its own ten reasons, in the words used on stage (`categories` on the quiz in `js/quizzes.js`).
Talent, BAU and AI output are its own; the other seven map onto the site's reasons and reuse their first moves.
On the phone, your own first pick is your biggest blocker.

The other three share the site's ten reasons and the same "top three blockers" question, so rooms can be compared across versions. Each participant
ends with a profile against the room, their biggest blocker, a concrete first move, and their company's level
with the next move for it.

**How the scores work.** Each answer adds pain to one or more reasons. Questions differ in how directly they ask
about a reason ("how many clicks" carries platform pain in most answers; "top three of ten" leaves most reasons
unpicked), so every reason is put on one scale: 0 = no pain, **50 = where random answers land**, 100 = all pain.
A room of random answers therefore comes out flat at 50 instead of spiking on whatever the quiz asks about most;
`test/check.mjs` holds that line. The pain profile draws 50 as a dashed line, and the role heatmap only colours
pain above it.

## Running it at an event

1. Open the site, pick a quiz under **Run it at your event** and click **Open the big screen**. This creates
   a room code and shows a QR code. Put that window on the projector and press **F** for full screen.
2. The audience scans and answers. Results appear after three answers, so nobody's answers stand alone.
3. Step through the views with **→** or a presentation clicker: all answers in one view (ROI quiz), top blockers,
   single vs multiplayer, pain profile, question by question, by role, and the free-text answers.

| Key | Action |
|-----|--------|
| → / Space / clicker | next view or question |
| ← | previous |
| 1–6 | jump to a view |
| P | pause updates while you talk |
| V | reveal the free-text answers (hidden by default) |
| N | names in the ticker on or off |
| Q | hide or show the QR panel |
| A | auto-rotate views |
| L | light screen for washed-out projectors |
| E | download all answers as CSV |
| H | show the keys |

### Rehearsing with simulated executives

Open a rehearsal room from the landing page (or add `&sim` to any big-screen address) and press **S**: 50
simulated executives (on the ROI quiz: CEOs, CFOs, CIOs, C(P)TOs and AI transformation leads) answer over 45 seconds through the live database, exactly like phones.
They are coherent rather than random: each has a role and a company level, single-player companies struggle more
with access and permission, multiplayer ones with ownership, pilots and team skills, CEOs lean to payoff and
vendors, CIOs to systems, data and security. The status line says how many answers are simulated.

- `&simn=80` changes the number, `&simsec=10` the duration (0 = all at once).
- From a terminal, e.g. with the screen open on another machine:
  `node tools/simulate.mjs <ROOM> --n 50 --seconds 45 [--quiz roi] [--mix ceo:14,cfo:6,cio:14,cpto:8,ai:8]`
- Remove a rehearsal room afterwards: `npx firebase-tools database:remove /rooms/<ROOM> --project why-ai-is-hard-live --force`
- Offline: `screen.html?r=TEST&q=medium&demo` keeps everything in your browser.

## How it works

Plain HTML, CSS and JavaScript modules, no build step, hosted on GitHub Pages. Answers go to a Firebase
Realtime Database over its REST API; the big screen follows the room over Server-Sent Events, so no SDK is
loaded. Phones only write once and read once, which keeps the free plan's 100-connection limit for the
screen. Answers that fail to send on bad conference wifi stay on the phone and are retried.

- `index.html`: landing page, join with a code, host a room, the ten categories
- `play.html`: the phone quiz and the personal result
- `screen.html`: the big screen
- `js/quizzes.js`: categories, quizzes and insight lines (edit content here)
- `js/score.js`: scoring and room aggregation
- `js/store.js`: the database layer and demo mode
- `database.rules.json`: write-once answers, size limits, no listing of rooms

## Local development

```sh
python3 test/serve.py 8765   # http://127.0.0.1:8765/?demo
node test/check.mjs          # checks quiz definitions and scoring
PW_CORE=<path>/playwright-core node test/shots.mjs http://127.0.0.1:8765 /tmp/wah-shots
                             # screenshots of every surface, light and dark; fails on console errors
```

## Design

An editorial briefing: warm paper, one serif voice (Iowan Old Style), ink as the primary colour and coral only
where it means something. The landing page opens dark with the real big screen as proof. Surfaces are finished
at the edge (a rim of light, a hairline, a narrow warm shadow), after the
[Solid Glass](https://github.com/deeplethe/solid-glass) design system (MIT), without its blur. Motion follows
Emil Kowalski's design-engineering rules: 160 ms presses at `scale(0.97)`, transform and clip-path only, one
entrance on the result screen, and nothing animated that the presenter triggers from the keyboard.
`assets/big-screen.jpg` is rendered by `test/shots.mjs` from the real screen with sample answers.

With `DB_URL` empty in `js/config.js`, or `?demo` in the URL, the app runs in demo mode.

## Your own database

1. Create a Firebase project and a Realtime Database (`firebase database:instances:create`).
2. Deploy the rules: `firebase deploy --only database --project <id>`.
3. Put the database URL in `js/config.js`.
