# Evaluating explanation feedback

**The offline rubric matched 21 of 24 reference labels. The one-shot proxy matched 15.** These are observed results from local rules on synthetic examples. No Sarvam inference, speech quality, human learning gain or model accuracy was measured. The live run stopped before its first request because `SARVAM_API_KEY` was absent.

The [raw run](docs/benchmark-demo.json) records the exact inputs, reference labels, both explanations, criterion feedback, probe choice, timings and scripted attempts. The [cases](scripts/cases.ts) and [runner](scripts/evaluate.ts) are bundled to make disagreements inspectable.

## What the comparison tests

We ask when eliminating an endpoint is safe in the ascending two-pointer pair-sum search. There are six examples in each of English, Hindi, Marathi and mixed-language input. Every group includes correct, partial, confused and incorrect reasoning. Each arm receives identical student text. The evaluation labels and trial answers stay outside both prompts.

| Arm | Offline implementation | Live implementation |
| --- | --- | --- |
| One shot | Standard lesson explanation and a simple classification using order and topic words | One `sarvam-105b` call with the lesson, prompt and four labels, returning an explanation and label |
| Guided | The app’s demo evaluator checks order, pointer choice and elimination reasoning, then proposes a targeted check | One call to the app’s real rubric evaluator on the same model. It validates exact quotes and criterion indices. Server code supplies a trusted counterexample and chooses a check. |

“Correct” requires the ordered input, appropriate moves and an elimination argument. A recognizable but incomplete explanation is partial. Unclear or unrelated answers are confused. A central false assertion is incorrect. The reference labels are author-assigned. They have no independent rater validation.

### Observed run

Captured 25 December 2026 at 17:49 UTC on Windows with Node 26.3.1. The rubric and baseline are development implementations. The cases were used while improving them, so these are regression results, with no held-out test set.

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
| Median local evaluation | 0.00040 ms | 0.00350 ms |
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

## Reproduce

```powershell
npm run benchmark
node --test tests/benchmark.test.ts tests/adaptive.test.ts
```

Results go to `output/benchmark-demo.json`. The checked-in snapshot stays fixed between runs. Review a replacement before packaging it. Compare classifications independently of timing jitter.

For a live comparison, use a server-only key with authorized credits. `npm run benchmark -- --live` can make **48 model calls** plus bounded retries, so establish the available budget first. It writes `output/benchmark-live.json` only if it can begin. Authentication, credit or throttling failures stop further pairs. Keep that result separate from demo data. Inspect failures and mixed-language examples before reporting any model result.

For a future learning study, reserve a separate multilingual test set, obtain two independent reference judgments, then use a new problem to measure transfer after feedback. That study has not been run.
