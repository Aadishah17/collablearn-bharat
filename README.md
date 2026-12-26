# CollabLearn Bharat

**Learn together. Think deeper. Learn in your language.**

Built for **Learn a New Skill** at the [Sarvam AI Year-End Hackathon 2026](https://www.sarvam.ai/year-end-hackathon).

[![Windows and Ubuntu classroom tests](https://github.com/Aadishah17/collablearn-bharat/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Aadishah17/collablearn-bharat/actions/workflows/ci.yml)

[Open the hosted classroom in English, Hindi or Marathi](https://collablearn-bharat.ankit-sharma-5649.chatgpt.site/) · [Watch the 2:42 walkthrough](https://collablearn-bharat.ankit-sharma-5649.chatgpt.site/demo) · [Download the MP4 with 11 caption tracks](https://github.com/Aadishah17/collablearn-bharat/releases/tag/classroom-language-review)

**For all 11 languages, [run this release locally](#run-locally).** The hosted classroom retains its three original languages. The [downloadable video](https://github.com/Aadishah17/collablearn-bharat/releases/download/classroom-language-review/CollabLearn-Bharat-11-languages.mp4) has captions in all 11. [Independent review by fluent speakers](LANGUAGE_REVIEW.md) remains open.

The hosted classroom and video use **labeled demo mode**. Teacher feedback and speech use synthetic examples or local rules. The algorithms, check scoring, progress and cross-device peer challenges run on the server or in the browser. Use synthetic content only. For live inference, follow the [local setup](#enable-sarvam-on-the-server).

A learner says, “दोन पॉइंटर्स कोणत्याही array वर चालतात.” They believe this pair-sum rule works on any array. The classroom runs it on `[4, 1, 5, 3]` with target `6`. It discards `5` too soon, missing `1 + 5`. The learner can restart and step through the comparisons, sort the input and try a different problem. Only a correct method **and** a correct calculation advance the roadmap.

![Marathi classroom showing the missed pair, the learner's claim, feedback and a separate check](docs/screenshots/countermr.png)

[Run the judging demo](DEMO_SCRIPT.md) · [Architecture and API](ARCHITECTURE.md) · [Evaluation](EVALUATION.md) · [Test evidence](TESTING.md) · [Language review](LANGUAGE_REVIEW.md) · [Acceptance ledger](TASKS.md) · [Release checklist](DEPLOYMENT.md)

## Run locally

Use Node.js 24.14 or newer with npm. The verified versions are 24.24.0 and 26.3.1. In PowerShell or a POSIX shell, run the following commands. Skip the first two lines if you are already in the repository.

```sh
git clone https://github.com/Aadishah17/collablearn-bharat.git
cd collablearn-bharat
npm ci --ignore-scripts
npm run build
npm start
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173). Express serves the production build and API together. The server creates `data/bharat.sqlite` on first use. Use `npm run dev` instead of the last two commands for local Vite development. Stop with Ctrl+C. Use one server per port.

**Demo mode is the default.** No sign-up, database service or API key is required. The local server runs the real labs, checks, progress, notes and peer storage. The tutor uses deterministic rules. Audio input returns a labeled sample transcript for the lesson and playback uses bundled synthetic clips. You can run the built app without internet access.

### Try the feedback loop

1. Choose **मराठी**, **DSA**, beginner and daily practice. Start the first lesson.
2. Type `दोन पॉइंटर्स कोणत्याही array वर चालतात.` or open voice input. To exercise upload, consent and choose [the synthetic Marathi recording](public/spoken/mr-example.wav). Edit the transcript before sending.
3. Check the explanation. Run the counterexample, listen to feedback and solve the new method-and-value check. A failed attempt yields a worked solution and a fresh problem.
4. Create a challenge. Open its link in a second browser profile on the same machine. Switch the second learner to Hindi or English. Both learners attempt the same problem. Opt in to sharing reasoning, then refresh the comparison.

For the complete 2–3 minute sequence, including the Marathi button labels and expected numbers, use [DEMO_SCRIPT.md](DEMO_SCRIPT.md).

## What you can study

| Path | Three milestones | Practice |
| --- | --- | --- |
| Data structures and algorithms | Two pointers → binary search → bubble sort | Run, pause, step, restart and change data. Watch the pointers and the invariant at each comparison. |
| Python | `range()` → list indexing → accumulators | Change inputs, predict bounds and trace variable values. |
| Web development | Semantic HTML → CSS box model → click events | Explore keyboard focus, width calculations and listener behavior. |

Choose from **11 languages** across onboarding, the classroom, progress, notes, challenges and video captions. English, हिन्दी, मराठी, தமிழ், తెలుగు, বাংলা, ગુજરાતી, ಕನ್ನಡ, മലയാളം, ਪੰਜਾਬੀ and ଓଡ଼ିଆ have native-script instructions and spoken lesson examples. Lab inputs and answers accept local digits, such as `१२३`, `௧௨௩` and `১২৩`, as well as `123`. Each learner’s level and goal shape the lesson guidance. Each path has a stable prerequisite order. The next activity reflects whether the latest mistake involved the method or the value.

**Run in lab** replays the exact example in DSA feedback. For two pointers, the lab tests either the ordering assumption or the choice of endpoint. Binary search shows the index it missed. Bubble sort pauses after one pass so the learner can check which values are still out of order.

**Study notes** accepts pasted text or a UTF-8 `.txt` file up to 16 KiB. Review the extracted text, then turn 12–6,000 characters into up to four short lessons and fill-in questions. A passage button selects the exact source. Live mode also accepts a single PNG page with additional consent. Try the [synthetic sample page](public/sample-page.png) in English. Leaving notes clears the draft.

## Enable Sarvam on the server

The [server adapter](server/sarvam.ts) uses public endpoints at `https://api.sarvam.ai`. All four products returned successful responses in [live smoke tests](TESTING.md). The public classroom has no API credentials. The first live benchmark exposed grading errors, documented in [Evaluation](EVALUATION.md).

| Product | Use and public contract |
| --- | --- |
| [Sarvam 105B](https://docs.sarvam.ai/api/token-factory/models/sarvam-105b) | [POST /v2/chat/completions](https://docs.sarvam.ai/api-reference/chat/chat-completions-v2) with `sarvam-105b`, strict JSON Schema and a 2,048-token output budget. Generates lessons, hints, rubric feedback, follow-ups and source selections. |
| [Saaras v4](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe) | `POST /speech-to-text` with `saaras:v4`. Short English clips use `transcribe`. The ten Indian languages use `codemix` to preserve technical terms. |
| [Bulbul](https://docs.sarvam.ai/api-reference/text-to-speech/convert) | `POST /text-to-speech` with `bulbul:v3`, [voice](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/voices) `ishita`, WAV at 16 kHz and one of 11 language codes. Odia uses `od-IN` on the provider and `or` in the UI. The written text is always available. |
| [Document AI](https://docs.sarvam.ai/api-reference/doc-ai/job/parse) | Optional PNG submission to `POST /doc-ai/v1/job/parse`, followed by status and [results](https://docs.sarvam.ai/doc-ai/parse/response-format) checks. The editor opens on validated text. |

1. Set `SARVAM_API_KEY` in the **server process** using a secret manager or a private, unsynced environment. Set `BHARAT_MODE` to `live`. [The example](.env.example) lists optional settings. The startup scripts also read an ignored `.env` if present. Never use a `VITE_` variable for a key.
2. For one Marathi two-pointer explanation, run `npm run first:chat`. The [short JavaScript example](scripts/first-chat.mjs) uses the official `sarvamai` SDK installed by `npm ci`. It reads the same server key, prints only the final answer and exits on a missing key or unusable response. It contacts Sarvam even in demo mode and uses account credits.
3. With permission to use existing credits, run `npm run smoke:live`. Add `-- --include-scan` only when authorized for the optional document job. These commands contact Sarvam independently of the app mode. They report status, timing and counts without dumping student data or credentials.
4. Start the server in live mode. In PowerShell, set `$env:BHARAT_MODE="live"` in the current terminal and run `npm start`. Verify the live badge and try the classroom. If generation fails, a message identifies the local lesson. Failed analysis and speech requests display errors. The live API never substitutes demo judgments or transcripts.

**Audio** requires explicit consent. Allow the microphone on loopback or HTTPS or choose a file. Capture stops at 29 seconds. The REST limit is 30 seconds. Supported source formats depend on browser decoders and include WAV, MP3, Ogg, WebM and M4A, up to 4 MiB. Browsers without Web Audio accept canonical mono 16 kHz PCM16 WAV. Typing is always available.

## Privacy and collaboration

- An HttpOnly guest cookie identifies the current browser profile. The server stores a hashed identifier, plan, check evidence and challenge records in local SQLite or hosted D1. Guests expire after 30 days. **Edit plan → Delete progress → Delete permanently** removes the guest, owned challenges and their responses. Clearing a cookie alone loses access to that guest.
- The app does not persist raw recordings, tutor submissions, generated responses or imported notes. Live processing sends the requested content to Sarvam. [Document AI retains files and results for 45 days by default](https://docs.sarvam.ai/doc-ai/resources/data-retention). Use synthetic material only in demonstrations.
- Browsers without Web Audio play synthesized speech through a random link that expires within two minutes. Anyone with that URL could hear the clip while it is active. Keep it private. The app holds only this generated audio in memory for playback.
- Each challenge has a random link. Any holder can attempt it in their own language. The browser keeps unshared reasoning in the current tab. Only opted-in reasoning and the associated answer appear to other respondents after their attempt. The app preserves the author's exact wording. Withdraw an attempt or revoke an owned link at any time. A local link works on the host device. A link created on the [public app](https://collablearn-bharat.ankit-sharma-5649.chatgpt.site/) works across devices.

## Screens from the working app

| Starting a plan | Stepping through the lab |
| --- | --- |
| ![Language and skill choices](docs/screenshots/first-screen.png) | ![English two-pointer step with controls](docs/screenshots/room-step.png) |
| **Mastery and timeline in dark mode** | **Source-linked practice** |
| ![Verified progress and next lesson](docs/screenshots/progressnight.png) | ![An imported study passage and question](docs/screenshots/study.png) |

<p>
  <img src="docs/screenshots/malayalam.png" width="220" alt="Malayalam setup with eleven language choices">
  <img src="docs/screenshots/phone-dashboard.png" width="220" alt="Mobile dashboard and roadmap">
  <img src="docs/screenshots/mobilelab.png" width="220" alt="Mobile array lab">
</p>

![Two guests arrive at the same value through different reasoning](docs/screenshots/peers.png)

## Verify and explore

```sh
npm run format:check
npm run lint
npm run build
npm run build:site
npm run coverage
npx playwright install chromium
npm run e2e
npm run benchmark
npm audit
```

The [paired evaluation](EVALUATION.md) compares 24 synthetic development cases. The initial live rubric matched 3 labels and rejected 14 responses. After simplifying the schema, all 48 requests in the rerun passed validation. The revised rubric matched **14/24** labels and the one-shot baseline matched **10/24**. The rubric still missed four complete explanations. A subsequent check for explicit denials of sortedness matched **16/24** on an offline replay. These are development results. Only the independent method-and-value check changes mastery.

## Origin and credits

Aadi Shah supplied the product direction, requirements and judging scenario. [CollabLearn](https://github.com/Aadishah17/CollabLearn) inspired the personalized roadmaps and peer-learning concept. Its README served as a reference. CollabLearn Bharat is a fresh implementation with independent code, artwork and Git history. Codex assisted with implementation, educational examples, illustration, evaluation, verification and documentation.

The app uses React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Lucide, Express, Zod and Node’s SQLite module. Fontsource supplies Fraunces, Plus Jakarta Sans and Noto Sans fonts for each script. See [font licenses](public/font-licenses.txt). The book and campus artwork is original SVG. Offline clips were synthesized with eSpeak NG and encoded with FFmpeg. All sample learners, notes and attempts are synthetic.
