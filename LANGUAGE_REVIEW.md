# Language review · 27 December 2026

The GitHub and local builds offer eleven languages. The [hosted classroom](https://collablearn-bharat.ankit-sharma-5649.chatgpt.site/) retains English, Hindi and Marathi. Both demo builds identify their fixed transcripts, synthetic playback and rule-based feedback. Sarvam calls require a separately configured server.

## Notebook and classroom scope

The central teaching flow and notebook use eleven languages. We counted 356 messages per classroom catalog and 115 rows of [notebook labels](shared/notebookLabels.ts), each with eleven fields. The [campus labels](src/campus/labels.ts) include navigation, consent and notices. Some extended account, community, scheduling and administration details remain in English. The underlying source, code and quoted learner claim keep their original language.

- [Starter checks](tests/notebook.test.ts) open all 33 combinations of three skills and eleven languages, use each localized prompt and compare quoted passages with the original source. [Browser tests](e2e/notebook-languages.spec.ts) exercise every language at phone and desktop widths, including a citation, quiz and language change.
- The [copy checks](tests/notebook-copy.test.ts) cover native scripts, technical terms, cancellation and the distinction between a guest and a shared sandbox account. [Browser](e2e/notebook.spec.ts) and [service](tests/notebook.test.ts) tests cover reading links and revocation. On a 320 × 740 viewport the shared notebook warning and source consent were also checked in all eleven languages. The longest Tamil and Malayalam notices wrapped within the screen.
- [Regression cases](e2e/notebook-recovery.spec.ts) cover the language used after a failure and the subject of a demo transcript. The [Marathi journey](e2e/notebook-journey.spec.ts) returns to the same notebook after a classroom check and a second guest's private attempt.
- [Live observations](EVALUATION.md#notebook-diagnostics) include both a four-point Marathi response and a wrong model judgment. Native-script checks and mock responses in other languages do not establish equivalent live quality. The newer local notebook recording has English captions. The 11 caption tracks described below belong to the earlier classroom recording.

A [retrieval test](tests/notebook.test.ts) asks for India’s capital in all eleven languages. Across all 33 programming starters the demo returns no sources. When a note in that language contains the answer, it returns the exact sentence. This checks a specific false match caused by grammatical particles and fragments of longer words.

## What changed

- The lab now labels the custom list in the selected language. A failed binary search shows the missed index and value, such as `A[0] = 9`. The pair-sum lab still identifies both numbers, such as `1 + 5 = 6`.
- Roadmap prerequisites, hints and missed matches have movable placeholders. The language of the page follows the learner during setup and a peer's temporary choice, then returns to the learner's language on exit.
- The Hindi and Marathi lessons explain which numbers can safely be discarded. The pointer rule assumes ascending order. Without it the rule **can** skip a valid pair. Some unordered inputs will still yield a match.
- A recall card now keeps combining marks and joiners with the word. Its source link selects `योग्य क्रम` even if `अयोग्य क्रम` appears first. A provider response that splits a word or adds an unanswerable space to the gap is rejected.
- We refreshed 32 synthetic clips, including spoken operators in English, Hindi and Marathi. We revised 35 translated captions to clarify the arithmetic, what is shared after an attempt and the difference between a possible and a guaranteed failure. The underlying walkthrough still shows the original three-language interface.

## What was checked

| Material | Observed result | Limit |
| --- | --- | --- |
| [Catalogs](shared/locales) | 356 English messages and 356 entries in each of ten translations. All keys and tracked placeholders, programming tokens, limits and array examples match. | The source scanner also flagged the unchanged CollabLearn brand, the Sarvam 105B name, a translated button and the lab's math expression. Each was inspected. Key parity cannot establish idiomatic phrasing. |
| [Offline tutor](tests/languages.test.ts) | All 99 reference lesson texts were classified as correct and all 99 scripted misconceptions as incorrect. Additional paraphrases exercise the new languages. | The examples come from the same lessons and rules. Results on independent students are unknown. |
| [Audio](public/spoken) | 198 MP3s and the synthetic Marathi WAV decoded to non-silent PCM. Spot checks included Marathi pair sum, Hindi and Marathi binary search, and English event listeners. | Checking duration and playback cannot establish naturalness or comprehension. |
| [Captions](public/walkthrough) | Eleven timed tracks with 44 cues each. WebVTT, SRT and extracted MP4 captions agree on cue timing and content. The original and revised video and audio stream hashes match. | The narration is English with a Marathi example. Caption languages do not represent eleven dubbed soundtracks. |
| [Browser checks](e2e/languages.spec.ts) | Each language has a phone-to-desktop journey covering an edited transcript, lab, speech playback, a native-digit answer, challenge language switching and a return to the original profile. See [the test record](TESTING.md). | Simulated devices and controlled transports cannot verify a physical microphone or pronunciation. |
| [Sarvam language options](tests/languages.test.ts) | Mock transports verified the requested parameters for all eleven languages. The app uses `or` for Odia and sends `od-IN` on speech and document requests. | The [live benchmark](EVALUATION.md) covers English, Hindi, Marathi and code-mixed text only. |

## Checking what the learner actually said

A learner can say “I use this rule on any array **after sorting it**.” The earlier guard sometimes read “any array” as an unconditional claim. That assigned the wrong follow-up even when the model credited the prerequisite. The [server guard](server/checks.ts) now checks for conditions and negations. It also looks for direct denials of sorting, such as “क्रमाची गरज नाही.” These are bounded language rules. A quotation or unusual phrasing can still fool them.

The next [regressions](tests/languages.test.ts) pair a denial of sorting with a conditional pointer instruction in English, Hindi and Marathi. A condition on the sum no longer automatically excuses a denial in a different clause. Stating that the input is already sorted still qualifies the claim. Paired examples also reverse left and right for the same sum comparison. The tests include the English forms `sum < target` and `sum > target`.

We compared the [previous revision](https://github.com/Aadishah17/collablearn-bharat/tree/10761f0939d0336242e5e5a79d7f6389fc7bd460) and the updated **offline** tutor on 36 newly written pair-sum statements. Each group includes eleven languages and one additional mixed-language example. Cases and intended labels are in [the regression suite](tests/languages.test.ts).

| Meaning | Intended assessment | Earlier matches | Updated matches |
| --- | --- | --- | --- |
| Apply the rule after sorting | Partial, since movement is still unexplained | 2/12 | 12/12 |
| Reject the idea that any array works and name the prerequisite | Partial | 10/12 | 12/12 |
| Say sorting is optional | Incorrect | 2/12 | 12/12 |

These examples were used to develop the fix. They measure regression behavior on known strings. We also tested both pair sum and binary search against a synthetic transport that credited the order criterion on every input. The guard preserves valid credit and overrides explicit denials on these examples. No additional provider requests were made. The [24-case evaluation](EVALUATION.md) remains separate.

## Fluent-speaker review is open

Independent review remains pending for each language. Keep the distinction between an engineering check and a speaker's assessment. Use synthetic input and keep reviewer names and contact details private.

| Language | Local start | Pair-sum answer digit | Independent review |
| --- | --- | --- | --- |
| English | `/?lang=en` | 1 | Pending |
| हिन्दी · Hindi | `/?lang=hi` | १ | Pending |
| मराठी · Marathi | `/?lang=mr` | १ | Pending |
| தமிழ் · Tamil | `/?lang=ta` | ௧ | Pending |
| తెలుగు · Telugu | `/?lang=te` | ౧ | Pending |
| বাংলা · Bengali | `/?lang=bn` | ১ | Pending |
| ગુજરાતી · Gujarati | `/?lang=gu` | ૧ | Pending |
| ಕನ್ನಡ · Kannada | `/?lang=kn` | ೧ | Pending |
| മലയാളം · Malayalam | `/?lang=ml` | ൧ | Pending |
| ਪੰਜਾਬੀ · Punjabi | `/?lang=pa` | ੧ | Pending |
| ଓଡ଼ିଆ · Odia | `/?lang=or` | ୧ | Pending |

For each language, have a fluent reviewer try the following on a phone and a desktop.

1. Explain why moving the left pointer is safe when even the largest remaining partner gives too small a sum. Check that sorting is described as a prerequisite for this elimination rule, without implying every unsorted example must fail.
2. Listen to the nine lesson and nine feedback clips. Check the direction of L and R, comparison signs, `mid + 1` and `mid − 1`, a negative index and the contrast between `increment` and `increment()`.
3. Check the difference between optional sharing and private progress. Verify wording for audio consent, document processing, deletion, retry and revocation in both themes.
4. Check the 44 captions against the walkthrough and flag wording that takes longer to read than the cue permits. Record the language, message or cue, issue, proposed revision and a second reading after changes.

Run `npm test` and `npm run e2e` after an edit. Recheck any matching speech files and caption tracks before redistributing the kit.
