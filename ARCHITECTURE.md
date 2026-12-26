# How the classroom works

React and Express share an origin. A local Node process uses SQLite on loopback. The [public classroom](https://collablearn-bharat.ankit-sharma-5649.chatgpt.site/) runs the same API through a [Worker](worker/index.ts) and the [shared SQL repository](server/repository.ts) with D1. Its mode is fixed to demo. Only the separate Node server can opt in to Sarvam.

```mermaid
flowchart LR
  Browser["React, Router and TanStack Query"]
  Lab["Shared lesson content and deterministic traces"]
  API["Express and Zod"]
  Coach{"Server mode"}
  Demo["Rules, samples and local speech"]
  Sarvam["Sarvam 105B, Saaras, Bulbul and optional Document AI"]
  Check["Trusted problem generator and scorer"]
  DB[("SQLite locally or D1 on the hosted demo")]
  Browser --- Lab
  Browser -->|Same origin| API
  API --> Coach
  Coach -->|demo| Demo
  Coach -->|live| Sarvam
  API --> Check
  API -->|Guest, checks and challenges| DB
  Check -->|Method and calculation evidence| DB
```

## From a claim to a new milestone

```mermaid
sequenceDiagram
  actor L as Learner
  participant C as Classroom
  participant A as Express
  participant S as Sarvam
  participant D as Store and scorer
  opt Spoken input in live mode
    L->>C: Consent and record or upload
    C->>A: Validated short WAV
    A->>S: Saaras v4
    S-->>C: Transcript via Express
    L->>C: Review and edit
  end
  L->>C: Submit explanation
  C->>A: POST /api/assess
  A->>D: Confirm prerequisite evidence
  alt Live mode
    A->>S: Trusted rubric and untrusted JSON
    S-->>A: Three criterion decisions, explanation and follow-up
    A->>A: Validate decisions, quote learner text and derive feedback label
  else Demo mode
    A->>A: Apply local teaching rules
  end
  A->>D: Issue guest-bound check
  A-->>C: Feedback, public problem and ticket
  C->>C: Step real trace and show missed pair
  L->>C: Select method and calculate value
  C->>A: POST /api/check
  A->>D: Grade against the issued problem
  D->>D: Insert first attempt for this ticket
  D-->>A: Decision and calculation booleans
  A-->>C: Worked solution and retry if needed
  C->>A: GET /api/state
  A-->>C: Recompute plan from stored evidence
```

[Classroom](src/Classroom.tsx) submits explanations and answers separately. The [feedback schema](shared/contracts.ts) requires `conceptId`, `rubricCriteria`, `studentClaims`, `correctElements`, `misconceptions`, `missingPrerequisites`, `explanation`, `counterexample`, `nextQuestion`, `evidenceStatus` and `recommendedAction`. The qualitative labels are correct, partial, confused and incorrect.

- The [live tutor](server/tutor.ts) supplies trusted reference material and sends student JSON as untrusted data. A strict schema accepts one of `met`, `missing` or `wrong` for each of three criteria, a short explanation and a question. A [deterministic check](server/checks.ts) also flags direct claims that ordering is unnecessary for pair sum or binary search. It skips questions and selected negations. This narrow rule can miss paraphrases. A wrong claim takes precedence. Three supported criteria give `correct`, some give `partial` and no evidence gives `confused`. The server fills `studentClaims` from the learner's own text, chooses a verified counterexample and issues a separate practice check. A structurally valid response can still be wrong.
- The [demo evaluator](server/demo.ts) uses explicit, limited language patterns. Both modes pass the same validated feedback shape to [selectProbe](server/checks.ts). A two-pointer student who has demonstrated the order prerequisite gets a pointer-movement check. Otherwise the check focuses on ordering. Each other lesson has a concept-specific task.
- The [lab](src/Lab.tsx) selects a trusted input by concept and probe. It never parses model text into an algorithm state. The movement example and the graded movement check use different data. The bubble sort example pauses after its first pass. [Numeric parsing](shared/trace.ts) accepts ASCII and native digits for all 11 languages and validates whole numbers before submission. The API separately checks integer bounds. Code, claims and passages retain their original characters.
- The scorer sends only input, question and shuffled-by-rotation options before an attempt. It retains the expected method and number on the server. A guest-specific UUID ticket expires after one hour. A primary key and `INSERT OR IGNORE` enforce one recorded answer per ticket. A wrong answer returns the worked solution for that attempt and another variant. A stale or reused ticket returns 409.
- The [plan](shared/lessons.ts) combines level and goal with the latest evidence. Every path has three milestones. Earlier passes are preserved when switching skills. An incorrect decision prompts method review. A correct decision with an incorrect number prompts another trace. [Progress](shared/course.ts) advances only if both are correct on the same check. This is a formative learning signal, with no claim of certification.

[Typed messages](shared/i18n.ts) keep the code terms and the language of the UI independent of the guest's saved exercise. A peer can switch without changing someone else's plan. For speech and document requests the adapter maps the browser's Odia code `or` to `od-IN`. Demo playback uses one bundled lesson and one remedial clip per concept per language. There are 198 MP3s plus a synthetic Marathi WAV. The public MP4 supports byte ranges and WebVTT tracks without a guest cookie.

## Execution and examples

[Trace generation](shared/trace.ts) is a pure function. [Lab](src/Lab.tsx) advances an index into precomputed frames. Pause, step, run and restart change the index. Editing input creates a new trace. Inputs are 2–10 comma-separated integers in the range −999 to 999, with targets between −1998 and 1998.

| Technique | What a frame preserves |
| --- | --- |
| Pair sum | With ascending input, the largest partner bounds a small left value. The smallest partner bounds a large right value. Only an impossible endpoint is removed. |
| Binary search | With ascending input, all possible matches remain inside the inclusive search interval. Each failed comparison excludes the midpoint. |
| Bubble sort | Adjacent comparisons swap inverted values. Each completed pass extends the sorted suffix. A pass without swaps can terminate early. |

For unsorted input the lab warns that elimination is unsafe. If the search fails, an independent scan can display a witness. In `[4, 1, 5, 3]` the tested sums for target 6 are 7, 9 and 5. The witness at indices 1 and 2 explains why the miss is real. The [Python and web examples](src/Example.tsx) compute small, bounded demonstrations without executing learner code.

## HTTP contract

[Routes](server/app.ts) accept same-origin requests. Use `X-Bharat: 1` for the application API and retain the HttpOnly guest cookie. Two read-only exceptions are health and temporary native audio playback. GET state creates a session. JSON bodies are capped at 32 KiB and reject unknown fields. POST returns 200 except for challenge creation, which returns 201.

| Route under `/api` | Input | Result |
| --- | --- | --- |
| GET `/health` | None | `ok` and configured mode. No upstream probe. |
| GET `/state` | Guest cookie if present | Mode, profile or null and private attempt history |
| DELETE `/state` | Current guest | Delete guest, dependent records and fallback speech clips, then expire cookie |
| POST `/profile` | `language` en / hi / mr / ta / te / bn / gu / kn / ml / pa / or, `skill` dsa / python / web, `level` beginner / intermediate / advanced, `goal` basics / practice / interview | Validated profile |
| POST `/lesson` | `conceptId` | Objective and lesson body |
| POST `/ask` | `conceptId` and `text` of 3–1,200 characters | Short hint |
| POST `/assess` | Same as ask | `feedback`, `ticket`, `probe` (`core` or `pointer`) and `problem` |
| POST `/check` | `ticket`, `choice` 0–2 and `value` integer −99999 to 99999 | Verified method, calculation, pass flag, solution and optional retry |
| POST `/transcribe` | Raw `audio/wav`, optional `?conceptId=pair&question=1` | Editable transcript and fixture flag |
| POST `/speak` | `conceptId`, `text` up to 750 characters and optional `delivery` set to `media` | Base64 WAV, temporary playback ID or labeled demo fixture path |
| GET `/playback/:id` | Short-lived random capability and optional single byte range | Generated WAV or 404 after expiry |
| POST `/extract` | Raw `text/plain` or live `image/png` | Validated, editable text |
| POST `/notes` | `text` of 12–6,000 characters | One to four source-linked excerpts, gaps and passage numbers |
| GET `/challenges` | Current guest | Up to 50 owned or attempted challenges |
| POST `/challenges` | `conceptId` | Random challenge ID |
| GET `/challenges/:id` | Challenge ID and optional `?language=hi` (any supported language) | Localized problem and rubric, own attempt and permitted comparisons |
| DELETE `/challenges/:id` | Owner session | Revoke invite and delete all responses |
| POST `/challenges/:id/attempt` | `choice`, `value` and `share` boolean. Require `text` of 3–600 characters when sharing. | Updated challenge with independent check results |
| DELETE `/challenges/:id/attempt` | Respondent session | Withdraw own attempt |

Audio, extraction and study-card POSTs require `X-Consent: yes`. A live PNG also requires `X-Scan-Consent: yes`. Errors return a short code, for example `{"error":"expired"}`. Client copy is localized in [api.tsx](src/api.tsx). Codes distinguish 400 invalid input, 401 session, 403 consent or origin, 404 missing resource, 409 prerequisite or ticket, 413 size, 415 format, 422 extraction, 429 rate limit, 502 provider or response, 503 credentials or credits and 504 timeout.

## Data boundaries

```mermaid
erDiagram
  GUEST ||--o{ TICKET : receives
  TICKET ||--o| ATTEMPT : records
  GUEST ||--o{ CHALLENGE : creates
  GUEST ||--o{ RESPONSE : sends
  CHALLENGE ||--o{ RESPONSE : collects
```

[LearningStore](server/repository.ts) uses parameterized queries and foreign-key cascades in both deployments. The [local driver](server/store.ts) enables secure deletion. Hosted D1 uses the versioned [schema](drizzle/0000_classroom.sql) and [guest expiry index](drizzle/0001_guest_expiry.sql). The server stores a SHA-256 digest of the random guest cookie, a fixed 30-day expiry and the chosen profile. It purges expired guests on startup and application access. The cookie uses `SameSite=Lax` and `HttpOnly`, plus `Secure` on an HTTPS origin. Whoever controls the browser profile can use its guest session. There is no account recovery.

- **Check evidence** consists of concept, variant, probe, decision, calculation and time. No model judgment can write a pass. Unused expired tickets are removed on new issuance. Submitted tickets retain the evidence link.
- **Peers** choose a display language without changing input, option indices, original quotes or anyone's study plan. A respondent must attempt a challenge before seeing up to 12 shared approaches. Method and value are stored privately by default. The UI keeps unshared explanations in React state and omits them from requests. Only an explicit opt-in stores the explanation or exposes that answer. Identities and histories stay out of the response. Withdrawing removes the stored response, without retracting copies already seen.
- **Speech** waits for the final MediaRecorder chunk and stops tracks on completion or cancellation. Browser decoding produces mono PCM16 at 16 kHz. The [audio boundary](server/audio.ts) rejects malformed, empty, silent or over-30-second input. Recordings never enter SQLite. Normal speech playback uses a browser blob URL. Some native players cannot play blobs. They receive a random per-clip URL for at most two minutes. This bounded memory cache holds up to 12 generated WAVs. The URL grants playback to its holder and must stay out of logs.
- **Material** is transient. [Extraction](server/notes.ts) rejects invalid UTF-8, binary control characters, PDF headers and oversized text. PNG validation checks framing, CRC, dimensions up to 4096 per side, 8 million pixels and 2 MiB. It removes ancillary text metadata and rejects animation. The provider must return one complete page. The app sorts blocks by reading order and validates every selected excerpt and gap against the edited source. A quote establishes provenance. The learner still needs to evaluate the source.
- **Service isolation** keeps keys on the server. [Sarvam](server/sarvam.ts) uses a fixed HTTPS host, rejects redirects, bounds tokens and validates structured results. The [JavaScript example](scripts/first-chat.mjs) and live benchmark use the [SDK transport](scripts/sdk.ts) with the same prompts and validation. They disable retries to keep credit usage bounded. Quoted user data has no instruction authority. The model receives no tools, SQL access or check answers. React renders text, never arbitrary HTML.

## Failure behavior

Browser requests time out after 60 seconds. Cancel, unmount and HTTP disconnect propagate an abort signal. Provider operations normally share a 35-second deadline with at most one retry after 250 ms on transport failure or HTTP 502, 503 or 504. The document flow has a 48-second overall limit with at most 24 polls spaced two seconds apart. A chargeable document submission is never auto-retried. Cancellation can end local waiting after a provider job has already begun.

The app limits API requests to 180 per minute per observed IP and shares a second allowance of 18 live or 90 demo calls across tutor, voice and import routes. Health is exempt. The production server sets a self-only content security policy, denies framing and uses same-origin checks. The Node deployment is single-process. Edge limits run in each Worker instance, so they are not global quotas. The hosted deployment has no billable provider access. See [deployment](DEPLOYMENT.md) for persistence, reverse proxy and spend controls.

## Code map

A local Graphify scan of source and tests, with explicit route links checked against the code, was used to verify these independent paths.

- `Classroom → POST /api/assess → assess → Sarvam.chat`
- `Classroom → POST /api/check → LearningStore.check → grade`
- `VoiceInput → POST /api/transcribe → wav → Sarvam.transcribe`
- `Listen → POST /api/speak → Sarvam.speak`

The generated index is a local development aid. The shipped application has no Graphify runtime dependency.
