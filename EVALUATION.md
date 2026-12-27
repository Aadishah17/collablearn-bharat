# Evaluating explanation feedback

**The revised live rubric matched 14 of 24 reference labels. One-shot feedback matched 10.** Both accepted all 24 replies on the second run. The first rubric rejected 14 responses. Each run used the same development cases. These results describe classification on those cases, with no evidence of learning gains or performance on unseen students.

## Live rerun on 26 December 2026

The [revised observations](docs/benchmark-live.json) were captured at 08:26 UTC. Both arms used the [JavaScript SDK](scripts/sdk.ts), the same public Sarvam 105B endpoint, temperature 0.15 and a 2,048-token output limit. Across 48 requests there were 48 HTTP 200 completions, all with finish reason `stop`. Both arms used strict JSON Schema with retries disabled. The inputs, author labels and scripted answers were unchanged from the first run.

| Input group | One shot matched | Revised rubric matched |
| --- | ---: | ---: |
| English | 2/6 | 4/6 |
| Hindi | 2/6 | 4/6 |
| Marathi | 2/6 | 2/6 |
| Code-mixed | 4/6 | 4/6 |
| **Total** | **10/24** | **14/24** |

| Metric | One shot | Revised rubric |
| --- | ---: | ---: |
| Median elapsed time | 526 ms | 1,009 ms |
| False “correct” labels | 7 | 0 |
| Rejected responses | 0 | 0 |
| Reported tokens | 6,584 | 12,233 |

The revised rubric used 12,233 of the 18,817 reported tokens. It selected ten ordering checks and fourteen pointer checks. It marked just one of five correct explanations as correct, calling the other four partial. The one-shot baseline changed from 8 to 10 matches across runs. Model variation, a new transport and a revised prompt make the change between runs hard to attribute to any single factor.

**Marathi case 14 illustrates a failure.** The model explained why ascending order matters but credited the learner for understanding it, even though the learner had claimed any array would work. It also described failure on an unordered array as certain. This elimination rule can miss a pair without order, even though it can still succeed on some unordered inputs. The trusted trace shows a concrete failure.

### Offline replay after the rerun

A [server rule](server/checks.ts) now marks the order criterion wrong for explicit claims that the search works on any array. We [replayed the 24 stored decisions](tests/benchmark.test.ts) through that rule. Only cases 4 and 14 changed labels, both from partial to incorrect. That yields **16/24 on replay**. The stored live results still show 14 matches.

On 27 December we also checked the feedback a learner sees when the model overlooks the order error. On replay, cases 4, 14 and 15 use the labeled lesson correction and follow-up. Case 15 already had an incorrect label. The other 21 explanations and questions matched the saved text. A [mocked browser check](e2e/adapter.spec.ts) verifies that the correction on screen is also the text sent for speech. Neither check used new model calls. This was developed against known examples. Quotation, negation and novel phrasing can still cause mistakes.

The later [language review](LANGUAGE_REVIEW.md) changed the trusted lesson text used in some prompts. The two live observations remain historical snapshots. The refreshed demo run below uses the reviewed lesson text. All 48 offline classifications matched the prior demo run.

## Initial live run on 26 December 2026

The [initial provider observations](docs/benchmark-live-initial.json) were captured at 07:50 UTC. Each arm made one call per case to `sarvam-105b` on `/v2/chat/completions` with temperature 0.15, a 2,048-token ceiling, strict JSON Schema and no retries. Cases alternate which arm runs first. Both arms receive the same student response. The references and scripted check answers remain outside the API requests.

| Input group | One shot matched | Guided matched | Guided responses rejected |
| --- | ---: | ---: | ---: |
| English | 2/6 | 1/6 | 2 |
| Hindi | 2/6 | 1/6 | 5 |
| Marathi | 3/6 | 0/6 | 3 |
| Code-mixed | 1/6 | 1/6 | 4 |
| **Total** | **8/24** | **3/24** | **14** |

| Metric | One shot | Initial guided |
| --- | ---: | ---: |
| Median elapsed time, including errors | 528 ms | 1,261 ms |
| False “correct” labels | 11 | 0 |
| Rejected responses | 0 | 14 |
| Reported tokens captured | 6,637 across 24 replies | 6,397 across 10 replies |

Usage for rejected responses was unavailable to this version of the evaluator. The totals cannot be compared as cost estimates. The error code `response` grouped structure and evidence validation failures. We did not retain unvalidated provider payloads, so the precise cause of each rejection is unknown.

In case 14, the Marathi statement that the algorithm works on any array earned “correct” from the baseline and “confused” from the first rubric. The expected label is “incorrect”. In case 3, the rubric identified an unrelated question about threads. The baseline labeled it correct. The guided arm's zero false positives are uninformative because it never returned “correct”.

**What changed after measurement.** The original strict object asked for verbatim quote arrays, unique criterion indices, misconceptions, explanation, a next question and an overall label. The [revised tutor](server/tutor.ts) asks for three fixed decisions, a short explanation and a question. The server supplies the student's exact input and derives the label. The [runner](scripts/evaluate.ts) now retains validated usage on rejected completions when the service reports it. Mock tests cover all four derived labels and truncated output. Between the paired runs, four diagnostic calls tested the smaller schema and four tested standalone Marathi prompts. All four structured replies were usable. Three standalone replies reached their token ceiling and one was too terse. These eight calls are excluded from both tables. The first-call example now shares the structured prompt.

## Local regression benchmark

**Local rules matched 21 of 24 reference labels. The simple one-shot proxy matched 15.** These measurements use synthetic examples and make no external requests.

The [raw demo run](docs/benchmark-demo.json) records the exact inputs, reference labels, both explanations, criterion feedback, probe choice, timings and scripted attempts. The [cases](scripts/cases.ts) and [runner](scripts/evaluate.ts) are bundled to make disagreements inspectable.

## What the comparison tests

We ask when eliminating an endpoint is safe in the ascending two-pointer pair-sum search. There are six examples in each of English, Hindi, Marathi and mixed-language input. Every group includes correct, partial, confused and incorrect reasoning. Each arm receives identical student text. The evaluation labels and trial answers stay outside both prompts.

| Arm | Offline implementation | Live implementation |
| --- | --- | --- |
| One shot | Standard lesson explanation and a simple classification using order and topic words | One `sarvam-105b` call with the lesson, prompt and four labels, returning an explanation and label |
| Guided | The app’s demo evaluator checks order, pointer choice and elimination reasoning, then proposes a targeted check | One call to the app’s real rubric evaluator on the same model. The current code validates three criterion decisions and quotes the submitted text directly. Server code supplies a trusted counterexample and chooses a check. |

“Correct” requires the ordered input, appropriate moves and an elimination argument. A recognizable but incomplete explanation is partial. Unclear or unrelated answers are confused. A central false assertion is incorrect. The reference labels are author-assigned. They have no independent rater validation.

### Observed demo run

Captured 26 December 2026 at 11:36 UTC on Windows with Node 26.3.1. The rubric and baseline are development implementations. The cases were used while improving them, so these are regression results, with no held-out test set.

| Input group | Cases | One shot matched | Guided matched |
| --- | ---: | ---: | ---: |
| English | 6 | 3 | 5 |
| Hindi | 6 | 4 | 5 |
| Marathi | 6 | 4 | 5 |
| Code-mixed | 6 | 4 | 6 |
| **All** | **24** | **15 (62.5%)** | **21 (87.5%)** |

| Measurement | One shot | Guided |
| --- | ---: | ---: |
| False “correct” labels | 7 | 0 |
| Execution errors | 0 | 0 |
| Median local evaluation | 0.00125 ms | 0.01105 ms |
| Tokens | N/A | N/A |

The script alternates the order of the two arms. For offline timing, each case runs 51 times per arm and the table reports the median of those per-case medians. This is a local microbenchmark with timer and runtime noise. It excludes HTTP, UI, rendering and speech. Live mode uses one observation per arm per example, records elapsed wall time and saves provider-reported usage when present. Missing usage stays `null`. Failed calls receive a separate error label and count against agreement.

### What the grades missed

- **5, English.** The student cites a sorted array and moves the right pointer for a small sum. The one-shot rule marks it correct. The rubric rejects the reversed move and gives a smaller counterexample.
- **14, Marathi.** Both detect the claim that any array works. The guided response also names missing evidence and shows how [4, 1, 5, 3] loses 1 + 5.
- **21, English.** A valid explanation uses “nondecreasing” and “deficit”. The guided rules miss this paraphrase and label it confused.
- **22, Hindi.** A question about whether ordered means equal earns undue partial credit for a keyword. It triggers a movement check too early.
- **23, Marathi.** A student describes the final value in everyday language. The rules miss that partial reasoning.

The development run caught a switched arm label on alternating rows, a reversed pointer move and an over-broad baseline match on “add” inside “addresses”. The last correction raised the baseline from 14 to 15. The recorded run includes all three fixes.

### Evidence is independent

Guided feedback selected 13 ordering checks and 11 pointer-movement checks. It awarded no mastery by itself. To exercise the scorer independently, each case also contains a scripted method and value for the **same fixed ordering check** on [8, 1, 6, 7] with target 7. Nine of those 24 pairs passed both parts. Those are supplied test inputs, separate from the adaptive choice. They do not estimate student success. The API and browser suites separately submit actual ordering and pointer-movement checks, verify retries and inspect durable progress.

### Separate language regression set

The [ordering review](LANGUAGE_REVIEW.md#checking-what-the-learner-actually-said) covers 36 additional hand-written statements. Results there describe the offline tutor on cases used during the fix. Rerunning the 24 original cases offline after this change reproduced every stored classification and guided feedback object. No fresh model calls were made and the live totals are unchanged.

## Reproduce

```powershell
npm run benchmark
node --test tests/benchmark.test.ts tests/adaptive.test.ts
```

Results go to `output/benchmark-demo.json`. The checked-in snapshot stays fixed between runs. Review a replacement before packaging it. Compare classifications independently of timing jitter.

For a live comparison, use a server-only key with authorized credits. `npm run benchmark -- --live` can make up to **48 model calls** with retries disabled, so establish the available budget first. It writes `output/benchmark-live.json` only if it can begin. Authentication, credit or throttling failures stop further pairs. The current code includes the order check introduced after the recorded rerun. Preserve both historical snapshots. Keep new results separate from demo data. Inspect failures and mixed-language examples before reporting any model result.

For a future learning study, reserve a separate multilingual test set, obtain two independent reference judgments, then use a new problem to measure transfer after feedback. That study has not been run.

## Notebook diagnostics

On 26 December, the local CLI and a browser used **12 live Sarvam HTTP requests** with synthetic study material and speech. [Per-request measurements](docs/notebook-verification.json) include failures. The prompts and validation changed during the exercise. These are development diagnostics, separate from the paired 24-case classroom evaluation.

| Product | Requests | Observed result |
| --- | ---: | --- |
| Sarvam 105B | 8 | HTTP 200 on all eight. Median HTTP time 589.5 ms, range 394–3,767 ms. The service reported 3,500 prompt tokens and 3,203 completion tokens, including the truncated reply. |
| Saaras v4 | 2 | 278 and 392 ms. Both returned 38 transcript characters. The browser populated the editable field. No word error rate was measured. |
| Bulbul v3 | 2 | 2,955 and 3,965 ms. Valid WAV files of 406,914 and 581,676 bytes. The browser played and paused the second clip, which lasted 18.176 seconds. |

The first four calls were a smoke test. A short Marathi question with an implicit subject produced zero points. That command failed even though the conflict assessment, transcript and audio were usable. Further prompts exposed English template text, an output that hit 2,048 tokens and a reply without Devanagari. The application now rejects template fragments and checks the requested script. Script presence alone cannot distinguish Marathi from Hindi or establish fluency.

**Request 9** produced [four points in Marathi](docs/screenshots/notebook-sarvam-mr.png) in 1,090 ms with 456 prompt and 377 completion tokens. Each source ID, revision and quoted substring matched one of the three selected documents. Opening a citation [highlighted the original text](docs/screenshots/notebook-citation-mr.png). This checks where the text came from. A learner must still decide whether a claim follows from it.

**Request 10** incorrectly endorsed the assertion that two pointers work on any array. The model also inserted structured text into its follow-up. For an explicit denial with a matching curated lesson and correction, the app now takes the relevant prerequisite from the selected lesson. It can ask Sarvam for a follow-up. **Request 12** returned HTTP 200, but the question failed validation. The [displayed correction and local prompt](docs/screenshots/notebook-rule-mr.png) were labeled separately. A wrong recall attempt, a successful retry and the saved result after refresh were verified. Only the separate classroom method and calculation can change mastery.

The later [offline tests](tests/notebook.test.ts) exercise mixed subjects, a topic absent from the selected sources and a chat cleared during a follow-up. They did not consume more live calls. Keyword retrieval can miss paraphrases, and general-purpose feedback outside the narrow prerequisite rule can still be wrong.
