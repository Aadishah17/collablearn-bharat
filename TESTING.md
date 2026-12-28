# Verification record

**The full notebook and campus release passed all 103 Node tests on Windows.** Browser results below distinguish synthetic devices and mocked services from live product calls. The original classroom release has its own historical record.

## Reproduce the checks

Run these from the project root. Use a clean checkout and leave port 4186 free. The Playwright runner starts its own production-mode server with an in-memory database and demo credentials unset. Language journeys start isolated Express instances so that a fast test suite does not share a production IP quota. Additional scenarios run the live adapter against synthetic transports.

```sh
npm ci --ignore-scripts
npm audit --audit-level=moderate
npm run format:check
npm run lint
npm run typecheck
npm run build
npm run build:site
npm test
npm run coverage
npm run benchmark
npx playwright install chromium
npm run e2e
node scripts/check-layout.ts
```

On a fresh Linux runner use `npx playwright install --with-deps chromium` when authorized to install system prerequisites. The [CI workflow](.github/workflows/ci.yml) runs checks on Windows and Linux with read-only repository permissions. Build already runs type checking and coverage reruns the Node test suite. The [layout command](scripts/check-layout.ts) uses the built client, a fresh in-memory sandbox for each role and the route list in [the layout report](docs/layout-verification.json). It switches themes through the visible control and fails on redirects, HTTP errors, page exceptions, overflow, accessibility violations or incomplete counts.

Optional extra engines can be checked with the following commands. Three microphone tests and one two-person media test use Chromium’s synthetic devices. These four are excluded from the other engines.

```sh
npx playwright install firefox webkit
npm run e2e -- --browser firefox --grep-invert "media recorder|speech clips|two-person video"
npm run e2e -- --browser webkit --grep-invert "media recorder|speech clips|two-person video"
```

## Notebook and campus release · 27 December 2026

Measured on Windows with Node 26.3.1. The production client was built with `npm run build`, staging a separate Vite output directory while the running app served the previous version. The normal build command above is sufficient for a clean checkout. The core check and the new screen tests use an isolated in-memory database. No account credentials are required.

| Check | Observed result |
| --- | --- |
| TypeScript, ESLint, Prettier, Vite and `npm run build:site` | Passed. The Worker build covers the classroom API. The complete service requires the Node build. |
| `npm run coverage` | 103/103 passed, zero skipped. 97.47% lines, 91.56% branches and 94.56% functions for loaded `server/*.ts` and `shared/*.ts` modules. The 80% gates exclude client components. |
| Playwright | 69/69 Chromium, 65/65 Firefox, 65/65 WebKit. All included the expanded Marathi journey. Chromium included the four synthetic-device cases. |
| [Layout checks](docs/layout-verification.json) | 45 guest, learner, instructor and owner views × five widths from 320 to 1,440 pixels. Zero horizontal page overflow, browser exceptions or failed HTTP responses. 90 axe scans on 1,440 px light and 390 px dark views returned no violations under the listed tags. This is an automated sample. |
| [Shared practice](e2e/sandbox.spec.ts) | Source consent and the visible shared-account warning also fitted at 320 × 740 in all 11 languages. The synthetic account notice explicitly warns other users of that account can see the work. |
| `npm run benchmark` | The deterministic one-shot baseline matched 15/24 labels, the guided path matched 21/24. Nine check exercises passed. See [live results and diagnostic limitations](EVALUATION.md). |
| Dependencies | `npm audit --audit-level=moderate` found zero known vulnerabilities. The pinned CI file passed Actionlint 1.7.12. |
| Local notebook walkthrough | 171.20 seconds, H.264 1600 × 900 at 25 fps, 4,280 frames, 48 kHz AAC, 20 chapters, 47 English subtitle cues. FFmpeg decoded video and sound with error exit enabled. A labeled still depicts a prior live response, with demo-mode screens elsewhere. |

### Failures reproduced and corrected

- [Multilingual cases](tests/languages.test.ts) check that a pointer instruction in the next clause does not cancel an explicit denial of sorting. They distinguish left from right for low and high sums, including comparisons written in code. A [mocked Marathi response](e2e/adapter.spec.ts) incorrectly endorses an unordered search. Both the rendered and spoken correction come from the same labeled lesson rule.
- A [320-pixel course test](e2e/library.spec.ts) previously left the next lesson title above the screen. It now checks focus and visibility after a click, keyboard selection and browser history changes. The [studio test](e2e/studio.spec.ts) opens the captioned player and goes back to a saved plan. The [account test](e2e/account.spec.ts) verifies a single theme switch on Settings and the same theme after sign-in.
- [Notebook tests](tests/notebook.test.ts) distinguish the selected lesson when a claim names a particular search technique. An unrelated request to summarize photosynthesis previously returned DSA passages. The revised demo abstains. A follow-up arriving after chat deletion now returns 409 and cannot restore the conversation. Exported study sheets quote imported markup literally.
- [Account and communication tests](tests/privacy.test.ts) reproduce a confirmed instructor unable to reply, an unlisted caller whose invitation was unusable and read receipts visible after a block. They exercise revoked assessment and speech requests, reauthentication, and selective erasure of a deleted account’s temporary audio.
- [Booking tests](tests/booking.test.ts) verify that an unaccepted request expires at its scheduled start and frees the slot. Cancelling a session closes the shared notes and downloadable resource links.
- [Notebook recovery](e2e/notebook-recovery.spec.ts) covers a Marathi failure incorrectly displayed in English and a Python demo clip given a DSA transcript. [The recording test](e2e/voice.spec.ts) first showed that a phone user could switch panels and hide an active microphone. During capture the stop and cancel controls remain available, tab changes and overlays are restricted, and cancellation sends no clip.
- [The judging sequence](e2e/notebook-journey.spec.ts) goes from Marathi setup to an exact citation, a mistaken explanation, a WAV upload and manual edit, a failed trace, sorted recovery, playback, a fresh calculation and an independent peer attempt. The other learner's private explanation stays out of the request. The original learner reopens the saved material.

The local checks did not initiate a real payment, Google login or internet-relayed video call. A successful synthetic media exchange on loopback does not establish camera availability or connectivity across two restrictive networks. No physical handset or independent native-language reviewer was available.

## Earlier classroom-only build on Windows

26 December 2026, Node 26.3.1. All browser data was synthetic. The current verification distinguishes controlled browser transports from paid inference.

| Check | Observed result |
| --- | --- |
| TypeScript, ESLint, Prettier, production and hosted builds | Passed. No TypeScript errors or lint warnings. |
| `npm run coverage` | 54/54 passed. 98.72% lines, 93.12% branches, 94.84% functions across the loaded server and shared modules. |
| Playwright | Chromium 36/36, Firefox 34/34 and WebKit 34/34 with the two microphone tests excluded. |
| New languages | [Eleven end-to-end journeys](e2e/languages.spec.ts) from a 320-pixel viewport through native-digit answers, audio and challenge creation at 1440 pixels. [Language tests](tests/languages.test.ts) exercise 11 sets of teaching content, digit conversion and mocked product codes. |
| Media | FFmpeg decoded 198 MP3s and one WAV to non-silent PCM, from 3.33 to 26.24 seconds. Eleven WebVTT tracks and corresponding SRT files each have 44 cues with identical timestamps. |
| Hosted build | 359.54 kB app JS and two locale chunks of 234.44 and 236.34 kB before compression. Worker bundle 416.60 kB gzip. Local Miniflare with D1 migrations passed two-guest checks, replay rejection, consent, deletion, cross-origin rejection, 206 seeking and 416 invalid ranges. |
| Public HTTPS, original English, Hindi and Marathi deployment | Guest isolation, persistence across releases, editable Marathi example, counterexample, audio, correct check and a Hindi peer in a separate browser. The public Worker is pinned to demo mode. The 11-language build was verified locally. |
| Security | `npm audit` reported zero known vulnerabilities. The release scan covers tracked content, built assets, walkthrough and graph, with redacted Gitleaks scans of Git history and the unpacked source. |

The [language review](LANGUAGE_REVIEW.md) added checks for all 356 strings, caption timing, 99 lesson explanations and 99 sample misconceptions. The isolated 320-pixel journeys now check the custom list label and the document language on selection, after switching the peer language and on return to the profile. A [source-link regression](e2e/notes.spec.ts) first selected position 1 instead of 13 in `अयोग्य क्रम, योग्य क्रम`. The fix selects the complete phrase at position 13. The API tests also rejected partial words and a trailing space in the answer. A separate axe rehearsal found zero violations under the selected rules on the 11-choice picker, Malayalam phone view, Marathi classroom and Hindi peer view.

Thirty-five translated cues were revised after the first video release. The playback timestamps and both audio and video streams are unchanged. The browser loads the WebVTT files, while the release MP4 contains the matching subtitles. A signed-out check of the existing three-language site returned HTTP 200 for the classroom, player, demo health and three caption files, and 206 for byte ranges on the walkthrough and sample WAV.

After the ordering fix, a further 375-pixel Chromium check submitted all 36 new statements through the running classroom. Each returned the expected label, showed the learner's exact text and selected an ordering or pointer-movement check as intended. Revisions alone awarded no mastery. The [comparison with the previous revision](LANGUAGE_REVIEW.md#checking-what-the-learner-actually-said) uses offline fixtures. These 36 inputs are separate from the 36 Chromium test scenarios.

During expansion, a stale browser mock still supplied the old assessment envelope. Its failure led to a stricter check that the quoted explanation matches the exact edited text. A Chromium run also missed a progress refresh while multiple simulated learners shared one IP quota. That failure was intermittent. After isolating the language journeys, a traced run completed 32 tests with zero HTTP 429 responses from the shared server. Production quotas stayed unchanged.

## Earlier three-language baseline

Recorded 26 December 2026 UTC. Both clean runs used Git archives of `6f8f3ed`. The application code is at `aeb5343`. The subsequent test change waits for each lesson to open before using its controls.

| Check | Windows | Ubuntu 24.04 under WSL |
| --- | --- | --- |
| Node / npm | 26.3.1 / 11.17.0 | 24.24.0 / 11.21.3 |
| Clean `npm ci --ignore-scripts` | 223 installed | 222 installed |
| `npm audit --audit-level=moderate` | 0 known vulnerabilities | 0 known vulnerabilities |
| Prettier and ESLint with zero warning allowance | Passed | Passed |
| Strict TypeScript and Vite production build | Passed | Passed |
| Node unit and HTTP integration suite | 37 passed, 0 failed | 37 passed, 0 failed |
| Loaded server and shared modules | 98.08% lines, 91.78% branches, 93.43% functions | 98.08% lines, 91.78% branches, 93.43% functions |
| Playwright Chromium | 23 passed in 39.0 s | 23 passed in 36.9 s |
| Offline benchmark | 15/24 one-shot, 21/24 guided | Same classifications |
| Extra Playwright engines | Firefox 21/21 in 44.8 s, WebKit 21/21 in 53.2 s | Not run |

The built JavaScript was 410.01 kB (127.01 kB gzip) and CSS 28.99 kB (8.28 kB gzip) on both systems. The tests used Playwright 1.66.1 with one worker. The Ubuntu run unpacked the verified Node distribution and browser runtime dependencies into a temporary directory without modifying the system installation. Coverage is measured by Node’s test runner over loaded `server/*.ts` and `shared/*.ts` modules. The bootstrap entry point, scripts and browser code are outside that percentage. The test command enforces 80% each for lines, branches and functions.

### Public repository verification

[GitHub Actions run 51908185180](https://github.com/Aadishah17/collablearn-bharat/actions/runs/51908185180) verified the first public revision `891ebb0` on 26 December 2026. Both jobs passed the pinned install, dependency audit, formatting, lint, type check, production build, coverage, benchmark and Chromium suite. Both recorded 37 passing Node tests, 0 failures, 98.08% line coverage and the same 15 and 21 label matches. The [Ubuntu job](https://github.com/Aadishah17/collablearn-bharat/actions/runs/51908185180/job/160487085047) ran all 23 browser tests in 36.6 seconds. The [Windows job](https://github.com/Aadishah17/collablearn-bharat/actions/runs/51908185180/job/160487085315) took 46.4 seconds for the same suite.

A clean public clone with credential helpers disabled matched `891ebb0`, rebuilt on Windows and passed all 37 Node and 23 Chromium tests. The public README rendered while signed out. All eight screenshots, the example WAV, README, demo script and evaluation snapshot matched the corresponding Git blobs when fetched anonymously. See the [latest workflow runs](https://github.com/Aadishah17/collablearn-bharat/actions/workflows/ci.yml) for later revisions.

## What passed

| Scope | Evidence |
| --- | --- |
| Algorithms and grading | [Learning](tests/learning.test.ts) and [curriculum](tests/curriculum.test.ts) compare all 256 four-value arrays from −2 through 1 with reference sorting, then test both searches on ordered copies for ten targets. They verify repeatability, duplicates, the unsorted witness, malformed input and unique check answers. |
| Mastery | [Adaptive checks](tests/adaptive.test.ts) cover the separate ordering and movement tasks, prerequisites, retries, worked solutions, a real SQLite close and reopen, ticket expiry and deletion. [API tests](tests/api.test.ts) exercise the initial vertical slice. |
| Service boundaries | [Sarvam tests](tests/sarvam.test.ts) cover exact request shapes, structured feedback, invented quotes, malformed JSON, oversized or unsupported audio, silence, missing credentials, consent, cancellation, timeouts, transient retries, throttling and expiry of temporary generated speech. [Origin tests](tests/boundaries.test.ts) cover hostile hosts, secure cookies and expiry. |
| Peer privacy | [API tests](tests/peer.test.ts) and [two independent browser contexts](e2e/peer.spec.ts) verify switching languages with a draft, omission of private reasoning from requests, comparison gating, opt-in sharing, withdrawal and owner-only revocation. |
| Source grounding | [Notes tests](tests/notes.test.ts) and [browser import](e2e/notes.spec.ts) reject invalid input, failed or incomplete scans and mismatched quotations. They verify editing and passage selection. |
| Marathi judging flow | [Typed](e2e/slice.spec.ts) and [voice](e2e/voice.spec.ts) flows exercise the failed pair, editable transcript, pause and replay, a new check, updated mastery and a real challenge link. The microphone test waits for the native recorder’s final normalized chunk using a simulated device. |
| Live-mode branches | [Controlled transports](e2e/adapter.spec.ts) exercise generated lesson rendering, Marathi upload and editing, 429 recovery, exact student text, synthesized WAV playback, mastery, separate PNG consent and revised text grounding. Only provider HTTP is substituted. |
| Breadth and recovery | [Track journeys](e2e/tracks.spec.ts) complete all nine lessons and exercise custom input, pause, restart and deletion. [Failure recovery](e2e/recovery.spec.ts) checks preserved drafts, cancellation, escaped markup and repeat imports. |
| Accessibility | [Keyboard and axe checks](e2e/accessibility.spec.ts) include 320, 375, 390, 768, 1024 and 1440 pixel viewports, reduced motion, focus, contrast, scroll containment and both themes. Selected states passed the configured axe rules. This is not an accessibility certification. |
| Evaluation | [Benchmark tests](tests/benchmark.test.ts) verify paired inputs, classifications, usage accounting and isolation of reference labels. The [raw snapshot](docs/benchmark-demo.json) contains per-case observations. |

### Issues found and retested

- A check for “any array” initially rejected qualified answers such as “after you sort it”. Regression tests now cover negations, questions and conditional claims. The live-mode browser test verifies that a direct denial displays the specific mistaken claim in Marathi alongside the missing rubric item.
- The browser now shows the full edited explanation verbatim. The live schema rejects unexpected fields such as invented quotations, grades or confidence scores.
- Windows Playwright WebKit had no `OfflineAudioContext` and rejected audio blob URLs. A canonical WAVE upload path and a two-minute in-memory URL for generated audio restored upload, playback, pause and replay. Tests verify byte ranges, expiry, revoked access after deletion and cross-origin rejection.
- A WebKit trace showed the lab test editing the previous lesson’s array before the next lesson had mounted. After the test waited for the destination heading, all six isolated repeats and the full 21-test WebKit run passed.
- Numeric fields rejected Devanagari digits on the original browser controls. The new tests submit `१` for mastery, `२` in a peer challenge and `−३, ०, २, ५` in the Hindi lab. The check rejects exponents, fractions, blanks and out-of-range values.
- A separate Chromium rehearsal used the synthetic Marathi WAV, edited its transcript, replayed feedback, sorted the failed example, earned mastery and opened the resulting link in Hindi on a 375-pixel viewport. The instructor and peer views passed the selected axe checks. A timed simulated microphone test produced 28.98 seconds of PCM audio, stopped the track and received HTTP 200 in demo mode. All 55 original audio files decoded before the expansion.
- In development, the Vite file boundary returned 403 for selected server, environment and output paths. The production build serves only `dist`. The production server and both Windows development commands were exercised locally.

### Release hygiene

- `actionlint 1.7.12 .github/workflows/ci.yml` passed locally. The workflow references fixed checkout and setup-node commit IDs.
- `git diff --cached --check`, `git fsck --full` and `gitleaks 8.30.1` redacted history checks passed on the implementation. Recheck each release using the commands below. Scan the unpacked archive before installing dependencies into it.
- The local offline walkthrough was decoded end to end with FFmpeg. FFprobe reported H.264, 1664 × 936 at 25 fps and AAC at 48 kHz, duration 161.9 s. Audio was present in all 20 segments. It uses synthetic speech and carries an offline label throughout. Each embedded English, Hindi and Marathi subtitle track has 44 cues. All 132 cues were checked against their source files. The [expanded download](https://github.com/Aadishah17/collablearn-bharat/releases/download/demo-2026-12-26/CollabLearn-Bharat-11-languages.mp4) preserves both media streams and has 484 checked cues across 11 embedded tracks. All 13 release files matched their local copies when fetched anonymously.

```sh
git diff --cached --check
git fsck --full
actionlint .github/workflows/ci.yml
gitleaks git --no-banner --redact=100 --log-opts="--all" .
gitleaks dir --no-banner --redact=100 path-to-unpacked-release
```

## Live Sarvam verification

26 December 2026, synthetic data only. A missing-key run of both service commands exited 2 before sending any requests. With the key in the local server environment, the following checks used existing credits. The first JavaScript attempt returned no usable reply at a 400-token budget. The next SDK call with a 1,600-token limit returned Marathi text. It overstated strict increase when adjacent values are equal. We clarified the prompt and tutor context and checked the edited SDK request with a local transport. The original reply is not a reference solution.

| Product | Live result | Elapsed |
| --- | --- | ---: |
| Sarvam 105B via `npm run first:chat` | Marathi explanation and follow-up through the public v2 chat API | 11.0 s including npm startup |
| Sarvam 105B assessment | First result rejected as `response` after 5,353 ms. An isolated repeat using the original rubric accepted `incorrect`, with 425 prompt and 105 completion tokens. | 1,652 ms on repeat |
| Saaras v4 | 41 transcript characters from the synthetic Marathi WAV | 483 ms |
| Bulbul v3 | 213,036 decoded bytes with a valid RIFF/WAVE header | 2,020 ms |
| Document AI | 125 extracted characters containing the expected term from the synthetic English PNG | 1,930 ms |

`npm run smoke:live -- --include-scan` exited 1 because its initial assessment failed. Only that assessment was repeated. `npm run benchmark -- --live` completed 48 requests and exited 1 for 14 rejected assessments. See [the actual per-case results](docs/benchmark-live-initial.json) and [interpretation](EVALUATION.md).

Eight subsequent diagnostic requests tested four shorter structured assessments and four standalone chat prompts. The structured replies validated. Three standalone prompts reached the length limit and one gave too little detail. The [CLI](scripts/first-chat.mjs) now uses the classroom rubric via the [SDK](scripts/sdk.ts).

The authorized [48-request rerun](docs/benchmark-live.json) used the same cases through the JavaScript SDK with retries disabled. Instrumentation counted 48 HTTP 200 responses, all finishing with `stop`. One-shot feedback matched 10 labels. The rubric matched 14. Case 14 used the CLI's Marathi prompt and returned a response in 881 ms with 386 input and 115 output tokens. At revision `b1405fc`, we verified the CLI by comparing the request body digest and replaying that measured reply through a local transport. The replay made no external call. The subsequent language review changed the lesson context in the prompt. Those recorded timings and token counts apply to the earlier wording.

[Regression tests](tests/benchmark.test.ts) also replay the saved decisions through a new order check. This changed two cases, bringing offline agreement to 16/24. That check was added after the live rerun. No additional live requests were made to evaluate it. No credits were purchased.

The runs do not validate speech intelligibility, transcription accuracy, native fluency, physical phone microphones, screen reader interaction or human learning outcomes. The public hosted classroom and earlier 2:42 video demonstrate the labeled deterministic path.

### Live notebook checks

The [redacted HTTP record](docs/notebook-verification.json) covers all 12 notebook requests, including eight chat requests, two synthetic transcriptions and two synthesized WAVs. The command `npm run smoke:live -- --notebook` failed on its first question. The later browser session returned a usable four-point answer, opened a citation and played speech. It also caught a wrong verdict and a rejected follow-up. See [the detailed interpretation](EVALUATION.md#notebook-diagnostics). No additional live requests were used for the subsequent regression checks.
