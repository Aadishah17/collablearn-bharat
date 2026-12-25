# Release and submission checklist

**Local build ready for review.** Publication, deployment and submission are separate decisions. This repository contains no hosted project ID or stored service credentials.

## Organizer review

Public rules checked 25 December 2026 against [Sarvam’s event page](https://www.sarvam.ai/year-end-hackathon) and [official FAQ](https://www.sarvam.ai/year-end-hackathon/faq). Recheck them and the organizer’s Discord before release.

- [x] Select **Learn a New Skill**, Resolution 04. A tutor and a practice environment fit the [published track](https://www.sarvam.ai/year-end-hackathon).
- [x] The [event page](https://www.sarvam.ai/year-end-hackathon) requires at least one Sarvam product. Source includes three core adapters and an optional document workflow. Live success is pending. Present any offline evidence as such.
- [x] The [FAQ](https://www.sarvam.ai/year-end-hackathon/faq) places the sprint from **25 December 00:00 IST** to **30 December 00:00 IST**. The cutoff is **29 December 18:30 UTC**. Target a feature freeze by **29 December 18:00 IST** to reserve six hours.
- [ ] Confirm individual Luma registration and the final team list. Registration is closed. Solo work or up to four people is allowed, and each teammate needs prior registration. See the [registration and teams FAQ](https://www.sarvam.ai/year-end-hackathon/faq).
- [ ] Read the latest Discord `#rules` and the organizer’s final instructions. Check any conditions about prior ideas, AI-assisted work, licensing or team eligibility. Private-channel instructions and registration were unavailable for this review.
- [ ] Record actual contributions and any required disclosures. The original CollabLearn supplied conceptual inspiration. This is a separate implementation. Leave its old repository and history untouched.

## Before creating a public repository

- [ ] Obtain explicit permission for the new public repository and its initial push. Suggested name is `Aadishah17/collablearn-bharat`. Verify ownership and availability first. If occupied, pause and choose another name. Never replace an existing repository.
- [ ] From a fresh copy, repeat [TESTING.md](TESTING.md). Check `git status --short --branch`, `git remote -v`, `git log --oneline --all`, `git diff --check` and `git diff --cached --check`. For a first push, inspect the full tracked tree. For subsequent pushes, review the change from the last published commit.
- [ ] Run a redacted secret scan on all Git history and an unpacked `git archive` of the chosen commit. Review screenshots, media, authorship and generated evaluation data. Ensure no keys, private participant information, databases, recordings from real people, browser state, temporary URLs or beta documents appear.
- [ ] Confirm the owner’s licensing choice and rights to public assets. Keep dependency and font notices with redistributed builds. Review the provenance section of [the README](README.md).
- [ ] Create an **empty new** repository only with approval. Confirm the remote owner, slug and URL before sending `main`. Preserve the actual commit timestamps. No force push, rebasing for points, backdating or empty activity.
- [ ] Watch the two GitHub Actions jobs. Confirm a clean clone reproduces the build and all relative README links work. The [organizer](https://www.sarvam.ai/year-end-hackathon) inspects public code and genuine build days. A local commit alone does not establish leaderboard credit.

## Running on one host

A hosted demo is optional when the organizer accepts a video. The app is designed for a single persistent Node service. Static hosting alone cannot serve its API or SQLite state.

| Setting | Local demo | Approved HTTPS deployment |
| --- | --- | --- |
| Runtime | Node 24.24.0 or 26.3.1 as tested | Pin one tested version |
| Build | `npm ci --ignore-scripts` then `npm run build` | Same, with dev dependencies during build |
| Start | `npm start` | Same, from the project root with `dist`, `server`, `shared` and runtime dependencies |
| `PORT` | `4173` | Host-provided integer |
| `PUBLIC_ORIGIN` | Leave unset to bind loopback | Exact `https://` origin, no path or trailing slash. This enables listening on all interfaces. |
| `DATABASE_PATH` | `data/bharat.sqlite` | Absolute path on a private writable persistent volume, outside the web root and cloud-sync folders |
| `BHARAT_MODE` | `demo` | Start with `demo`. Select `live` only after verification and spend controls. |
| `SARVAM_API_KEY` | Unset | Use only the host’s server secret store in live mode |

**Before exposing the service**

1. Obtain separate deployment and credit-use approval. Keep ordinary development on loopback. Never expose the Vite development server.
2. Terminate TLS at a trusted proxy, preserve the original Host and route both pages and `/api` to the same service. Block direct public access to the upstream port. Limit request sizes. Configure timeouts long enough for the 48-second document workflow.
3. Rate-limit at the edge. Express uses the observed client address and does not trust forwarded IP headers. Behind a proxy all clients may share its quota. Avoid turning on blanket proxy trust.
4. Suppress request bodies, auth headers, cookies, challenge IDs and playback URLs in logs. Use synthetic public material only. Isolate storage, set retention and protect backups. Delete test guests through the app after verification.
5. Keep public demos in demo mode unless a spending cap and suitable access restrictions are in place. Guest cookies are bearer access, with no account authentication. A publicly reachable live tutor can consume credits.
6. Check `GET /api/health` for the intended mode. Verify a fresh guest, one Marathi lesson, feedback, audio, a failed and a passed check, restart persistence, a peer in another browser, revocation and guest deletion. Check deep links after reload. The health endpoint does not verify Sarvam.
7. For rollback, stop incoming traffic, preserve a consistent private copy of the SQLite file while the process is stopped, restore the last verified build and compatible database, then repeat the readiness checks. Never overwrite live progress with a demo database.

## Service verification

- [ ] With authorized existing credits, run `npm run smoke:live` on the server. The optional `npm run smoke:live -- --include-scan` also submits one synthetic PNG as a potentially billable job. Choose the relevant command once. Never purchase credits for verification.
- [ ] Save only redacted product status, latency, usage when available and error codes. Require an actual successful response from each claimed product. Review the Marathi transcription, direct quotes, feedback correctness and speech intelligibility yourself.
- [ ] If a live paired evaluation is approved, reserve budget for 48 model requests plus possible transient retries. Follow [EVALUATION.md](EVALUATION.md). Report the new results separately from local fixture measurements.
- [ ] If access fails, keep the demo label, retain the actual error and avoid implying the live demonstration succeeded.

## Final handoff for the participant

- [ ] Confirm a public GitHub URL and a working link or accessible walkthrough video, plus the setup README. The [organizer’s stage definitions](https://www.sarvam.ai/year-end-hackathon) also require final submission before marking the project shipped.
- [ ] Verify that judges can open the approved links while signed out. Check captions and sound. Use the [2:42 script](DEMO_SCRIPT.md) for a fresh recording if switching to live mode.
- [ ] Recheck team, track, deadline and final fields in the [organizer’s Discord instructions linked from the FAQ](https://www.sarvam.ai/year-end-hackathon/faq). Record any changed conditions. A leaderboard progress update is separate from the entry.
- [ ] **The participant submits the final entry personally** before the cutoff and retains confirmation. No submission, social posting or progress updates are automated.

### Short project description

CollabLearn Bharat helps learners explain programming concepts in English, Hindi, Marathi or mixed language. A student tests a claim against an interactive algorithm trace, hears why it fails and solves a new problem. Verified method and calculation determine progress. A peer can solve a related challenge and compare reasoning without sharing either learner’s study history.
