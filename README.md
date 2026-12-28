# CollabLearn Bharat

**Learn together. Think deeper. Learn in your language.**

[![Windows and Ubuntu checks](https://github.com/Aadishah17/collablearn-bharat/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Aadishah17/collablearn-bharat/actions/workflows/ci.yml)

**Learn a New Skill** · [Sarvam AI Year-End Hackathon 2026](https://www.sarvam.ai/year-end-hackathon)

A student asks in Marathi when a pointer can safely move. Their notebook opens the exact lines used in the answer. Then they explain the rule, try it on a real array and solve a new problem. Another learner can challenge the explanation without seeing the student's history.

[Run the full app](#run-locally) · [2:51 judging script](DEMO_SCRIPT.md) · [Architecture and API](ARCHITECTURE.md) · [Evaluation](EVALUATION.md) · [Tests](TESTING.md) · [Language review](LANGUAGE_REVIEW.md) · [Acceptance](TASKS.md) · [Release checklist](DEPLOYMENT.md)

![Live Marathi Sarvam answer with three selected sources, passage buttons and ten ways to study](docs/screenshots/notebook-sarvam-mr.png)

*Real Sarvam 105B response to a synthetic Marathi question. The model returned four points. The server linked each one to an exact passage. [What worked and what failed in 12 requests](EVALUATION.md#notebook-diagnostics).*

## Run locally

Use Node.js 24.14 or newer with npm. From PowerShell or a POSIX shell, run the following commands. Skip the first two if you already have this directory.

```sh
git clone https://github.com/Aadishah17/collablearn-bharat.git
cd collablearn-bharat
npm ci --ignore-scripts
npm run build
npm start
```

Open [the Marathi notebook shelf](http://127.0.0.1:4173/notebooks?lang=mr) or [choose a language and a path](http://127.0.0.1:4173). Stop with Ctrl+C. For local development, `npm run dev` runs Vite and the API together. All commands serve the same origin. Use one server per port.

| After building | Where to start | What happens |
| --- | --- | --- |
| `npm start` | [Notebooks](http://127.0.0.1:4173/notebooks) | Defaults to labeled demo mode. Plans, notebooks, challenges and accounts persist in `data/bharat.sqlite`. No key needed. |
| `npm run sandbox` | [Campus](http://127.0.0.1:4173/campus) | Isolated local demo with shared synthetic learner, instructor and owner roles. Uses a separate cookie and an in-memory database. All sandbox changes disappear on shutdown. |
| `npm run live` | [Classroom or notebook](http://127.0.0.1:4173/) | Requires a server-side Sarvam key. Loopback only. Classroom lesson generation and requested AI features can consume credits. [Configuration](#enable-sarvam-on-the-server). |

**The full 11-language release runs in Node.** The [existing public classroom](https://collablearn-bharat.ankit-sharma-5649.chatgpt.site/) and [2:42 web player](https://collablearn-bharat.ankit-sharma-5649.chatgpt.site/demo) show the earlier English, Hindi and Marathi demo. The [earlier classroom recording with 11 caption tracks](https://github.com/Aadishah17/collablearn-bharat/releases/tag/classroom-language-review) also predates notebooks and campus. Use synthetic examples on public and shared demo surfaces.

## Try the feedback loop

1. Pick **मराठी → वह्या उघडा → DSA** or use the direct Marathi link. The starter contains a lesson, a correction and a worked example. Ask **एक टोक कधी वगळता येते? का?**. Open a numbered reference. The original words are highlighted.
2. Try **समजावून सांगा** (Explain) with `दोन पॉइंटर्स कोणत्याही array वर चालतात.` This says the method works on any array. Try a recall check, save a note or generate flashcards. The notebook records practice separately from classroom mastery.
3. Choose **वर्गात सराव करा** (Practice in class). Enter the claim again, or use voice input. Try [the synthetic Marathi WAV](public/spoken/mr-example.wav) with consent. Review and edit the transcript before analysis. A demo transcript is fixed for the selected lesson. In live mode Saaras transcribes the clip.
4. Run the counterexample for `[4, 1, 5, 3]` with target `6`. The two-pointer rule drops `5` too early and misses `1 + 5`. Sort the array and run it again. Listen to the correction, then attempt a **different** input. Both method and calculation must pass to advance the plan. A failed classroom check gives a worked solution and a fresh problem.
5. Create a peer challenge. Open the link in another browser profile on the same machine. Solve independently. Share reasoning only if desired and refresh the comparison.

| Open the exact passage | See the rule behind a correction |
| --- | --- |
| ![Highlighted source text from the recorded live answer](docs/screenshots/notebook-citation-mr.png) | ![Selected lesson correction and explicitly labeled local follow-up in live mode](docs/screenshots/notebook-rule-mr.png) |

## Study from your own material

- **Collect.** Paste notes, dictate a short explanation, import UTF-8 `.txt` or `.md` up to 32 KiB, or open a text PDF up to 5 MiB and 12 pages. Text and PDF extraction runs locally. One scanned PNG up to 2 MiB needs live mode and separate consent. Try the [synthetic sample](public/sample-page.png). Review the text before storing it. A notebook holds ten sources of up to 8,000 characters each.
- **Ask.** Select sources. The previous question can supply context when the selected sources and language match. The server checks source ownership, revision, quote and offsets. Empty evidence produces an explicit message. A citation gives you a way to verify the answer. It cannot prove the model's interpretation.
- **Explain.** The tutor can quote the learner's claim, show what supports or contradicts it, and ask a follow-up. For explicit denials of the order requirement in the matching curated lesson, the app cites the prerequisite and available counterexample directly. In demo mode the response says **Local demo**. In live mode a rule-based response says **Lesson rule** and names the source of the follow-up.
- **Study.** Open an audio overview, summary, mind map, flashcards, quiz, study guide, slides, data table, visual brief or FAQ. Save a response as a private note, edit it, reuse it as a source or download text. Study sheets export to Markdown and tables to CSV. Demo mode extracts passages, uses local rules and plays bundled or installed local voices where available. It makes no Sarvam requests.
- **Share.** Create a reading link for selected sources. Recipients can read the title and those sources or save their own copy. Chat, notes, attempts and identity are excluded. Change or remove a linked source to invalidate dependent study entries and links. Saved notes remain. Replacing or revoking the link, or renaming the notebook, invalidates the old URL. Copies already saved remain with their owners.

## Classroom

When the learner explicitly dismisses ordering and the model misses the error, the classroom labels the correction **Lesson rule**. The text and audio use that same correction.

The central flow covers English, हिन्दी, मराठी, தமிழ், తెలుగు, বাংলা, ગુજરાતી, ಕನ್ನಡ, മലയാളം, ਪੰਜਾਬੀ and ଓଡ଼ିଆ. Local digits work in lab input and answers. Code identifiers retain their spelling. Each path has three ordered milestones. Proficiency, study goal and evidence from the latest attempt shape the next activity.

| Path | Milestones | Practice |
| --- | --- | --- |
| DSA | Two pointers → binary search → bubble sort | Step, run, pause, restart and edit the array. Inspect comparisons, invariants, pointers and a concrete failure. |
| Python | `range()` → indexing → accumulators | Predict loop bounds and trace changing values. |
| Web development | Semantic HTML → CSS box model → click events | Try keyboard focus, width calculations and listener behavior. |

**Study notes** is a separate quick exercise. Paste or import a UTF-8 text file up to 16 KiB, or consent to a live PNG scan. Review 12–6,000 characters and make up to four passage-linked recall cards. Leaving clears this draft. **Use as source** explicitly saves the reviewed material to a notebook.

![A real execution showing the missed pair and a separate check](docs/screenshots/countermr.png)

## Campus

The broader web tools run on the Node service. The extended account, community and administration screens use English for some details. [Language scope and checks](LANGUAGE_REVIEW.md).

| Area | What you can try |
| --- | --- |
| Study studio | Set a skill, level, hours per week and duration. Save a roadmap, time a study sprint, record milestone evidence, use nine study tools or ask a mentor about the active plan. |
| Courses and modules | Read courses. Author Markdown lessons with private, link or public access. Open a supported external PreTeXt reader with consent. Track chapter completion and reuse material in a notebook. |
| Skill exchange | Offer a skill, request help, find a match, set weekly hours and calendar exceptions in India time. Request a 30, 45, 60 or 90 minute session. Accept or decline, share resources, complete and review. Prices and earnings are estimates. |
| Community | Filter discussions by topic or tag, post and reply, react, see contributors and notifications, opt into messages, block or report. Two participants can open a private WebRTC room on a compatible network. There is no relay service or recording. |
| Progress | See achievements, career projects, interview questions and local competition briefs. Membership checkout is a zero-charge simulation. The optional Google Pay path uses TEST mode. |
| Administration | Use a sandbox owner to inspect membership, reports, roles, analytics, health and policy controls. A persistent owner can also make a local database backup. |

To explore with sample members, start `npm run sandbox` and select **Enter as learner**, **Enter as instructor** or **Enter as owner** on Campus. Use distinct browser profiles for separate roles. These shared practice accounts are for synthetic data only. A regular server has no demo role switch. To bootstrap its owner, the database operator creates an account, copies its **Profile ID** from My profile and runs `npm run owner -- <profile-uuid>` against the same local database. See [operations](DEPLOYMENT.md).

![Synthetic learner dashboard in the isolated campus sandbox](docs/screenshots/campus-sandbox.png)

## Enable Sarvam on the server

The [adapter](server/sarvam.ts) calls the public API at `https://api.sarvam.ai`. Sarvam is the only live AI provider. [Recorded product checks](TESTING.md#live-sarvam-verification) cover all four integrations. The [notebook diagnostics](EVALUATION.md#notebook-diagnostics) include unsuccessful generations and a wrong verdict.

| Service | Public contract | Use in this project |
| --- | --- | --- |
| [Sarvam 105B](https://docs.sarvam.ai/api/token-factory/models/sarvam-105b) | [POST /v2/chat/completions](https://docs.sarvam.ai/api-reference/chat/chat-completions-v2) · `sarvam-105b` · strict JSON Schema · 2,048 output tokens | Lessons, rubric decisions, hints, selected-source answers, study tools, follow-ups and mentoring |
| [Saaras v4](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe) | `POST /speech-to-text` · `saaras:v4` · English `transcribe` and ten Indian languages `codemix` | Short audio becomes editable text. Technical terms can remain in English. |
| [Bulbul](https://docs.sarvam.ai/api-reference/text-to-speech/convert) | `POST /text-to-speech` · `bulbul:v3` · [Ishita](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/voices) · 16 kHz WAV | Read a lesson, correction or study point with pause, replay and a written equivalent. Odia uses `or` in the app and `od-IN` at the provider. |
| [Document AI](https://docs.sarvam.ai/api-reference/doc-ai/job/parse) | `POST /doc-ai/v1/job/parse` then status and [result](https://docs.sarvam.ai/doc-ai/parse/response-format) checks | Optional single-page PNG. Review extracted text and decide what to save. |

Set `SARVAM_API_KEY` in the server process or a private, ignored `.env` outside any synced folder. See [.env.example](.env.example). Keep client-side `VITE_` settings free of credentials. Every command in this table can use credits, including when `BHARAT_MODE` defaults to demo. Use synthetic inputs and obtain permission for the intended spend.

| Command | Scope |
| --- | --- |
| `npm run first:chat` | [Short JavaScript SDK example](scripts/first-chat.mjs). Print the Marathi two-pointer feedback, with no key or raw payload in the output. |
| `npm run live` | Start the full local app with Sarvam enabled. Check the live badge. A lesson generation error identifies the local lesson. A failed transcription produces an error and a typing option. |
| `npm run smoke:live` | Test assessment, Saaras and Bulbul. Append `-- --include-scan` for a synthetic Document AI job. |
| `npm run smoke:live -- --notebook` | Exercise selected-source Q&A, explanation review, transcription and speech with synthetic material. Fails if any required result is unusable. |
| `npm run benchmark -- --live` | Run the paired classroom benchmark, 48 live requests. Archive previous results **before** running. |

**Microphone and upload** require consent. Recording stops at 29 seconds. The server validates at most 30 seconds of nonempty mono PCM16 at 16 kHz. Supported input depends on browser decoding and includes WAV, MP3, Ogg, WebM and M4A up to 4 MiB. Browsers without Web Audio accept canonical WAV directly. Typing works without a microphone.

## Privacy and collaboration

- A private guest cookie identifies a browser profile for 30 days. Clearing the cookie loses access. **Edit plan → Delete progress** deletes a guest's notebooks, learning records, challenges and responses. A member's progress reset removes classroom progress, course completion and challenges while preserving notebooks and the account. To delete one notebook, open it and choose **Edit notebook → Delete notebook**. Regular members can delete their account in Settings.
- Creating an account keeps the current guest's work. Signing in to an existing account switches identities. Use separate browser profiles for separate people. Trust the server operator and protect the SQLite file and backups. They can contain saved text, messages and evidence.
- The app keeps raw recordings out of the database. Quick notes and classroom explanations are transient. Notebook sources, saved notes, questions, generated entries and recall attempts persist on the server. Live operations send the relevant text, audio or scan to Sarvam. [Document AI retains files and results for 45 days by default](https://docs.sarvam.ai/doc-ai/resources/data-retention). A temporary audio link for native players grants access to its holder for up to two minutes.
- A challenge link grants access to an independent attempt. The browser omits private reasoning from the request. Only a learner who opts in shares their text and answer with other respondents, after they have attempted the problem. Withdraw an attempt or revoke an owned invitation at any time. Local links work on the host machine. The earlier public classroom supports cross-device challenges.

## Screens from the working app

| Choosing a language | Checking progress |
| --- | --- |
| ![Setup with 11 languages and three paths](docs/screenshots/first-screen.png) | ![Mastery and progress at night](docs/screenshots/progressnight.png) |

| Mobile notebook | Algorithm lab | Dashboard |
| --- | --- | --- |
| ![Marathi notebook on a phone](docs/screenshots/notebook-phone.png) | ![Pointers on a small screen](docs/screenshots/mobilelab.png) | ![Learning dashboard on a phone](docs/screenshots/phone-dashboard.png) |

## Verify and explore

The Windows verification run passed **103 Node tests, 69 Chromium journeys, 65 Firefox journeys and 65 WebKit journeys**. These checks use synthetic inputs and make no Sarvam requests. The audit needs registry access, and the browser installer may need a download. [Testing](TESTING.md) includes clean-room setup, more browser engines and the scope of each measurement.

```sh
npm audit --audit-level=moderate
npm run format:check
npm run lint
npm run build
npm run coverage
npx playwright install chromium
npm run e2e
node scripts/check-layout.ts
npm run benchmark
```

The [paired evaluation](EVALUATION.md) used 24 synthetic development cases. The first live rubric matched 3 labels and rejected 14 replies. After the schema change, all 48 responses in the rerun validated. The revised rubric matched **14/24** labels and the one-shot baseline matched **10/24**. A later ordering check matched **16/24** on an offline replay. The same cases guided development, so these results cannot establish learning outcomes. Only the independent method-and-value check changes classroom mastery.

## Origin and credits

Aadi Shah supplied the product direction, requirements and judging scenario. The public [CollabLearn README](https://github.com/Aadishah17/CollabLearn) inspired the roadmaps, peer learning and campus features. Google NotebookLM inspired the selected-source study workflow. This project has its own implementation, artwork and Git history. No code was copied from those projects. Codex assisted with implementation, examples, illustration, testing, evaluation and documentation.

The application uses React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Lucide, Express, Zod, PDF.js and Node’s SQLite module. Fontsource supplies Fraunces, Plus Jakarta Sans and Noto Sans families. See [font licenses](public/font-licenses.txt) and the [locked packages](package-lock.json). Original SVG artwork depicts a book and a campus. Offline speech clips use eSpeak NG and FFmpeg. All example learners, notes and attempts are synthetic.
