# Verification record

**37 of 37 Node tests and 23 of 23 Chromium tests passed on both Windows and Ubuntu.** A further 21 browser tests passed on each of Firefox and WebKit on Windows. These are local runs with synthetic inputs. There is no successful upstream Sarvam call in this record.

## Reproduce the checks

Run these from the project root. Use a clean checkout and leave port 4186 free. The Playwright runner starts its own production-mode server with an in-memory database and demo credentials unset. Two browser scenarios also start isolated Express instances on ephemeral loopback ports and inject a synthetic transport into the live adapter.

```sh
npm ci --ignore-scripts
npm audit --audit-level=moderate
npm run format:check
npm run lint
npm run typecheck
npm run build
npm test
npm run coverage
npm run benchmark
npx playwright install chromium
npm run e2e
```

On a fresh Linux runner use `npx playwright install --with-deps chromium` when authorized to install system prerequisites. The [CI workflow](.github/workflows/ci.yml) runs checks on Windows and Linux with read-only repository permissions. Build already runs type checking and coverage reruns the Node test suite.

Optional extra engines can be checked with the following commands. The two microphone-dependent scenarios use Chromium’s synthetic media device and are excluded from these additional runs.

```sh
npx playwright install firefox webkit
npm run e2e -- --browser firefox --grep-invert "media recorder|speech clips"
npm run e2e -- --browser webkit --grep-invert "media recorder|speech clips" --trace retain-on-failure
```

## Observed results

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
| Live-mode branches | [Controlled transports](e2e/adapter.spec.ts) exercise generated lesson rendering, Marathi upload and editing, 429 recovery, exact model quotes, synthesized WAV playback, mastery, separate PNG consent and revised text grounding. Only provider HTTP is substituted. |
| Breadth and recovery | [Track journeys](e2e/tracks.spec.ts) complete all nine lessons and exercise custom input, pause, restart and deletion. [Failure recovery](e2e/recovery.spec.ts) checks preserved drafts, cancellation, escaped markup and repeat imports. |
| Accessibility | [Keyboard and axe checks](e2e/accessibility.spec.ts) include 320, 375, 390, 768, 1024 and 1440 pixel viewports, reduced motion, focus, contrast, scroll containment and both themes. Selected states passed the configured axe rules. This is not an accessibility certification. |
| Evaluation | [Benchmark tests](tests/benchmark.test.ts) verify paired inputs, classifications, usage accounting and isolation of reference labels. The [raw snapshot](docs/benchmark-demo.json) contains per-case observations. |

### Issues found and retested

- The browser originally showed the entire answer when the tutor cited a shorter claim. The live-path test failed, then passed after the UI rendered the validated quotes.
- Windows Playwright WebKit had no `OfflineAudioContext` and rejected audio blob URLs. A canonical WAVE upload path and a two-minute in-memory URL for generated audio restored upload, playback, pause and replay. Tests verify byte ranges, expiry, revoked access after deletion and cross-origin rejection.
- A WebKit trace showed the lab test editing the previous lesson’s array before the next lesson had mounted. After the test waited for the destination heading, all six isolated repeats and the full 21-test WebKit run passed.
- Numeric fields rejected Devanagari digits on the original browser controls. The new tests submit `१` for mastery, `२` in a peer challenge and `−३, ०, २, ५` in the Hindi lab. The check rejects exponents, fractions, blanks and out-of-range values.
- A separate Chromium rehearsal used the synthetic Marathi WAV, edited its transcript, replayed feedback, sorted the failed example, earned mastery and opened the resulting link in Hindi on a 375-pixel viewport. The instructor and peer views passed the selected axe checks. A timed simulated microphone test produced 28.98 seconds of PCM audio, stopped the track and received HTTP 200 in demo mode. All 55 bundled audio files decoded.
- In development, the Vite file boundary returned 403 for selected server, environment and output paths. The production build serves only `dist`. The production server and both Windows development commands were exercised locally.

### Release hygiene

- `actionlint 1.7.12 .github/workflows/ci.yml` passed locally. The workflow references fixed checkout and setup-node commit IDs.
- `git diff --cached --check`, `git fsck --full` and `gitleaks 8.30.1` redacted history checks passed on the implementation. Recheck each release using the commands below. Scan the unpacked archive before installing dependencies into it.
- The local offline walkthrough was decoded end to end with FFmpeg. FFprobe reported H.264, 1664 × 936 at 25 fps and AAC at 48 kHz, duration 161.9 s. Audio was present in all 20 segments. It uses synthetic speech and carries an offline label throughout. Each embedded English, Hindi and Marathi subtitle track has 44 cues. All 132 cues were checked against their source files.

```sh
git diff --cached --check
git fsck --full
actionlint .github/workflows/ci.yml
gitleaks git --no-banner --redact=100 --log-opts="--all" .
gitleaks dir --no-banner --redact=100 path-to-unpacked-release
```

## Unavailable checks

Both `npm run smoke:live -- --include-scan` and `npm run benchmark -- --live` were executed with no server key present. Each exited **2** before any provider request, reporting `BLOCKED · SARVAM_API_KEY is missing. No requests were sent.` No credits were purchased.

Real Sarvam response schemas, quality, latency, token usage and credit availability remain unverified. Physical microphones, real iOS and Android devices, a screen reader audit and public HTTPS deployment remain outside the measured results. Follow [DEPLOYMENT.md](DEPLOYMENT.md) before reporting any of them as successful.
