# Release and submission checklist

[Open the hosted classroom in English, Hindi or Marathi](https://collablearn-bharat.ankit-sharma-5649.chatgpt.site/) · [Watch the 2:42 walkthrough](https://collablearn-bharat.ankit-sharma-5649.chatgpt.site/demo) · [Download the MP4 with 11 caption tracks](https://github.com/Aadishah17/collablearn-bharat/releases/tag/classroom-language-review)

[Public source](https://github.com/Aadishah17/collablearn-bharat) and hosting are approved. The 11-language version ships through GitHub and the local kit. The original English, Hindi and Marathi site stays in place. Its service is locked to demo mode and contains no live credentials. The participant retains control of submission.

## Organizer review

Public rules checked again on 27 December 2026 against [Sarvam’s event page](https://www.sarvam.ai/year-end-hackathon) and [official FAQ](https://www.sarvam.ai/year-end-hackathon/faq). Recheck them and the organizer’s Discord before final submission.

- [x] Select **Learn a New Skill**, Resolution 04. A tutor and a practice environment fit the [published track](https://www.sarvam.ai/year-end-hackathon).
- [x] The [event page](https://www.sarvam.ai/year-end-hackathon) requires at least one Sarvam product. Source includes three core adapters and an optional document workflow. All four products returned usable results in [live verification](TESTING.md). The hosted demo is synthetic.
- [x] The [FAQ](https://www.sarvam.ai/year-end-hackathon/faq) places the sprint from **25 December 00:00 IST** to **30 December 00:00 IST**. The cutoff is **29 December 18:30 UTC**. Target a feature freeze by **29 December 18:00 IST** to reserve six hours.
- [ ] Check the final list against each teammate’s Luma registration. Registration is closed. Solo work or up to four people is allowed, and each teammate needs prior registration. See the [registration and teams FAQ](https://www.sarvam.ai/year-end-hackathon/faq).
- [ ] Read the latest Discord `#rules` and the organizer’s final instructions. Check any conditions about prior ideas, AI-assisted work, licensing or team eligibility. The public FAQ directs participants to Discord for the final procedure.
- [x] Record current contributions and [conceptual inspiration](README.md#origin-and-credits). Only the earlier project's README was consulted for the reference. Recheck disclosures if the team or organizer requirements change.

### Final submission and leaderboard updates

The [FAQ](https://www.sarvam.ai/year-end-hackathon/faq) says the final entry names **all teammates**, the **problem statement** and **one track**. It says a team form is expected one or two days before the end. Use one consistent team name for any progress updates. The [registration listing](https://luma.com/b6qvpfh5) and FAQ should be rechecked if the schedule changes.

The [organizer's progress form](https://www.sarvam.ai/year-end-hackathon) asks for the Luma email, a public GitHub URL and at least one product. It gives leaderboard credit only. The leaderboard accounts for 10% of the score. Judges review every entry for the other 90%. A build checkpoint, a progress update and the final project are separate.

The final destination, exact fields, length limits, video rules, file specifications and any required rights declarations await the organizer's instructions. The public materials reviewed on 27 December do not establish those details. Use only the official announcement from the server linked in the FAQ. Keep registration details, reviewer identities and access credentials private.

## Public repository

- [x] Confirm approval, owner and availability for `Aadishah17/collablearn-bharat`. Do not change the earlier repository.
- [x] From a fresh copy, repeat [TESTING.md](TESTING.md). Check `git status --short --branch`, `git remote -v`, `git log --oneline --all`, `git diff --check` and `git diff --cached --check`. For a first push, inspect the full tracked tree. For subsequent pushes, review the change from the last published commit.
- [x] Run a redacted secret scan on all Git history and an unpacked `git archive` of the chosen commit. Review screenshots, media, authorship and generated evaluation data. Repeat before every release.
- [ ] Confirm the owner’s licensing choice and rights to public assets. Keep dependency and font notices with redistributed builds. Review the provenance section of [the README](README.md).
- [x] Create a new public repository under `Aadishah17` and push only `main` with its original timestamps and independent history. The original CollabLearn repository is unchanged.
- [x] Verify [both GitHub Actions jobs](https://github.com/Aadishah17/collablearn-bharat/actions/runs/51908185180), a fresh anonymous clone, local document links and the original eight published screenshots. The [organizer](https://www.sarvam.ai/year-end-hackathon) inspects public code and genuine build days. A public commit alone does not establish leaderboard credit.

## Public classroom

The [public app](https://collablearn-bharat.ankit-sharma-5649.chatgpt.site/) uses a Worker with a persistent D1 binding named `DB`. [The Worker entry](worker/index.ts) fixes the mode to `demo`. It serves the classroom routes without the Node-only campus and notebooks, sends HTML with a content security policy and supports byte ranges for audio and video. The public deployment has no provider key. Deploy only reviewed source, migrations and built assets. Exclude local data, credentials and generated test output.

1. Build both targets with `npm run build` and `npm run build:site`. Without hosting metadata the latter stages `output/site/client` and `output/site/server/index.js`. The hosted workspace builds to its own `dist`.
2. Use a Node-compatible Worker runtime, the `ASSETS` binding and the existing D1 database. Apply the [classroom migration](drizzle/0000_classroom.sql) and [expiry index](drizzle/0001_guest_expiry.sql) in order. Avoid resetting a populated database.
3. Verify `/api/health`, media seeking, captions, secure guest cookies, a peer link across two browsers and deletion. Verify persistence across versions. Keep spending features disabled in this deployment.
4. For a rollback, select the preceding compatible app version and retain the current database. Restore data from a verified backup only when authorized.

## Running a separate Node service

The local service uses one persistent SQLite file. Static hosting alone cannot serve the API.

| Setting | Local demo | Approved HTTPS deployment |
| --- | --- | --- |
| Runtime | Node 24.24.0 or 26.3.1 as tested | Pin one tested version |
| Build | `npm ci --ignore-scripts` then `npm run build` | Same, with dev dependencies during build |
| Start | `npm start` | Same, from the project root with `dist`, `server`, `shared`, `drizzle`, `package.json` and runtime dependencies |
| `PORT` | `4173` | Host-provided integer |
| `PUBLIC_ORIGIN` | Leave unset to bind loopback | Exact `https://` origin, no path or trailing slash. This enables listening on all interfaces. |
| `DATABASE_PATH` | `data/bharat.sqlite` | Absolute path on a private writable persistent volume, outside the web root and cloud-sync folders |
| `BHARAT_MODE` | `demo` | Start with `demo`. Select `live` only after verification and spend controls. |
| `SARVAM_API_KEY` | Unset | Use only the host’s server secret store in live mode |

### Storage, owner and sandbox

Node initializes [the classroom schema](drizzle/0000_classroom.sql), [expiry index](drizzle/0001_guest_expiry.sql) and [campus tables](server/campus.sql) on startup. Put the database outside the public directory and cloud-sync roots. Only the Node deployment supports `/api/hub`. A generic static host or the demo Worker cannot serve the full release.

- Use `npm run sandbox` for local multi-role demonstrations with synthetic material. A separate sandbox session cookie prevents accidental use of a regular account. Practice accounts are shared and changes vanish when the process stops. Never expose this mode publicly.
- For a persistent installation, register the intended operator, verify their public profile ID and run `npm run owner -- <profile-uuid>` in the same trusted server environment. This command changes privileges. Never use a guessed ID. Reload the profile and verify the administration menu. A current owner can appoint a successor before relinquishing the role.
- Owner backups use the SQLite backup API. The service writes to a `backups` directory next to the permanent database and returns a status. Keep access restricted, encrypt the volume and set an independent retention policy. Erasure in the active database does not erase previous backups. Rehearse recovery with a separate test path.
- Google sign-in is optional. Configure `GOOGLE_CLIENT_ID` only for an approved web client and origin. Password sign-in and guest mode need no Google setup. The optional Google Pay button uses TEST. Membership and teaching estimates have no charge or payout. No real Google sign-in or payment authorization was exercised.
- Call signaling is in process. WebRTC media needs a compatible peer network, microphone and camera permission. There is no TURN relay. Keep to one process and do not rely on a room surviving a restart.

**Before exposing the service**

1. Obtain approval for any additional public deployment or hosted credit use. Keep ordinary development on loopback. Never expose the Vite development server.
2. Terminate TLS at a trusted proxy, preserve the original Host and route both pages and `/api` to the same service. Block direct public access to the upstream port. Limit request sizes. Configure timeouts long enough for the 48-second document workflow.
3. Rate-limit at the edge. Express uses the observed client address and does not trust forwarded IP headers. Behind a proxy all clients may share its quota. Avoid turning on blanket proxy trust.
4. Suppress request bodies, auth headers, cookies, challenge IDs, reading links, call IDs and playback URLs in logs. Use synthetic public material only. Isolate storage, set retention and protect backups. Delete test guests through the app after verification.
5. Keep public demos in demo mode unless a spending cap and suitable access restrictions are in place. Guest cookies grant access to their owner record. Optional member accounts alone do not limit all guest routes. A publicly reachable live tutor can consume credits.
6. Check `GET /api/health` for the intended mode. Verify a fresh guest, one Marathi lesson, feedback, audio, a failed and a passed check, restart persistence, a peer in another browser, revocation and guest deletion. Check deep links after reload. The health endpoint does not verify Sarvam.
7. For rollback, stop incoming traffic, preserve a consistent private copy of the SQLite file while the process is stopped, restore the last verified build and compatible database, then repeat the readiness checks. Never overwrite live progress with a demo database.

## Service verification

- [x] Run `npm run first:chat` and `npm run smoke:live -- --include-scan` with authorized existing credits. The first structured response was rejected. The isolated retry succeeded. Record redacted timings and counts in [TESTING.md](TESTING.md).
- [x] Complete the 48-request [live comparison](EVALUATION.md) with retries disabled. No credits were purchased.
- [x] Record the eight diagnostics and the 48-request rerun separately from the initial run and subsequent offline replay. The revised rubric matched 14/24 labels, with no rejected responses. See [Evaluation](EVALUATION.md).
- [x] Verify the [12 notebook requests](docs/notebook-verification.json) independently of classroom grading. The live evidence includes real failures. The local 2:51 video contains a labeled still of a verified Marathi answer. All other demonstration scenes use synthetic demo data.
- [x] Verify the 11-language video and standalone captions against all 484 source cues. Keep the hosted classroom and hosted player on their original three languages.
- [ ] Verify voice quality and multilingual content with fluent speakers using the [review checklist](LANGUAGE_REVIEW.md).
- [ ] Before any public live configuration, rotate any credential shared in a conversation, set billing limits and require protected access. Leave the public demo in demo mode.

## Final handoff for the participant

- [x] Verify the public GitHub URL and setup README from a signed-out session.
- [x] Supply the approved demo URL and walkthrough video above. The [organizer’s stage definitions](https://www.sarvam.ai/year-end-hackathon) also require final submission before marking the project shipped.
- [x] Verify that judges can open the approved links while signed out. Check captions and sound. Use the [2:51 notebook script or 2:42 classroom script](DEMO_SCRIPT.md) as appropriate. The new MP4 is in the local kit. It has no public video URL.
- [ ] Recheck team, track, deadline and final fields in the [organizer’s Discord instructions linked from the FAQ](https://www.sarvam.ai/year-end-hackathon/faq). Record any changed conditions. A leaderboard progress update is separate from the entry.
- [ ] **The participant submits the final entry personally** before the cutoff and retains confirmation. No submission, social posting or progress updates are automated.

### Short project description

CollabLearn Bharat helps students learn programming in 11 languages. A learner picks passages from their own notes, asks a question in Marathi and checks the cited text. They explain an idea aloud, see an actual algorithm fail on a counterexample and solve a new problem. Sarvam supplies reasoning, transcription and narration. A separate method and calculation check unlocks the next skill. A peer can compare explanations without access to either learner’s study history.
