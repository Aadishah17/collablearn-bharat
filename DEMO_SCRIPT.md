# From a Marathi notebook to a verified skill

**2 minutes 51 seconds · Learn a New Skill · Full Node release**

Run [the local app](README.md#run-locally) with `npm start`. Open [setup](http://127.0.0.1:4173/) in a fresh browser profile. Prepare the [synthetic Marathi sample](public/spoken/mr-example.wav) and a second browser profile for the peer. The [public site](https://collablearn-bharat.ankit-sharma-5649.chatgpt.site/) shows the earlier classroom only.

The local kit contains `CollabLearn-Bharat-Notebook.mp4` and English subtitles. The recording uses synthetic learners, local narration and demo fixtures. It cuts to a labeled still from a real Sarvam 105B test at 0:34. In a live presentation, show the [recorded result](docs/screenshots/notebook-sarvam-mr.png) and say where it came from. For an authorized live run, follow [the setup](README.md#enable-sarvam-on-the-server), check the mode badge, grant consent and let the actual response determine the next step.

| Time | On screen | What to explain |
| --- | --- | --- |
| 0:00–0:16 | Select **मराठी → वह्या उघडा → DSA**. | “Can we safely discard a number? Let's explain the rule in Marathi and test it.” |
| 0:16–0:34 | Leave the three sources selected. Send **एक टोक कधी वगळता येते? का?**. Open **स्रोत 1 · दोन पॉइंटर्स**. | “This demo retrieves text. Select a citation to inspect the exact passage.” |
| 0:34–0:44 | Show the recorded live result. | “Sarvam returned four points in Marathi. Each citation resolves to text from one of these three sources. We can check the interpretation ourselves.” |
| 0:44–1:02 | Return to demo. Save a note, open flashcards, then choose **वर्गात सराव करा**. | “Recall the idea before turning the card over. The classroom lets us test it on a fresh problem.” |
| 1:02–1:24 | Select **आवाज वापरा**, give consent and upload the WAV. Prefix the transcript with `मला वाटते ` and submit. | “The learner says the algorithm works on any array. This is an editable sample transcript. Saaras v4 handles the same step in live mode.” |
| 1:24–1:50 | Show **गैरसमज** and select **प्रयोगशाळेत चालवा**. Run `[4, 1, 5, 3]` to the end for target `6`. | “The first two sums are 7 and 9. Dropping 5 loses a valid pair. The separate scan actually finds 1 + 5.” |
| 1:50–2:07 | Listen to the Marathi correction, then **क्रम लावून पुन्हा सुरू करा**. | “The ordered array starts at 1 and ends at 5. Now the first comparison succeeds.” |
| 2:07–2:24 | Open the check and attempt the new input. Let the server evaluate both fields. | “We need a safe method and a calculation on different data. A model response alone can't move the roadmap.” |
| 2:24–2:43 | Create a challenge. Attempt in two profiles. For a comparison, opt in separately with the two synthetic explanations below. | “Both found the pair. Only one explanation gives a safe rule for the next array.” |
| 2:43–2:51 | Return to the plan. Show the first milestone and binary search. | “Now the next skill opens. Learn together. Think deeper. Learn in your language.” |

For a shorter, single-window demo, end at the generated challenge link. Leave reasoning private by default. For an interactive Q&A, select **समजावून सांगा** in the notebook and enter `दोन पॉइंटर्स कोणत्याही array वर चालतात.`. Open both citations and try a deliberately wrong recall term before correcting it. The notebook flags this misconception against the selected lesson. In demo mode look for **स्थानिक डेमो** (Local demo). In live mode this case shows **धड्यातील नियम** (Lesson rule) and credits the follow-up to **Sarvam 105B** or **स्थानिक पूरक प्रश्न** (Local follow-up). The [diagnostic log](EVALUATION.md#notebook-diagnostics) includes the model's earlier grading error.

The [automated Marathi journey](e2e/notebook-journey.spec.ts) exercises citation, explanation, editable audio, the failing and sorted runs, a new check, private peer attempt and return to the saved notebook. The [comparison test](e2e/peer.spec.ts) checks opt-in sharing, withdrawal and revocation.

## Earlier classroom recording · A pair the algorithm missed

**2 minutes 42 seconds · Learn a New Skill · Marathi DSA**

[Open the hosted classroom in English, Hindi or Marathi](https://collablearn-bharat.ankit-sharma-5649.chatgpt.site/) · [Watch the 2:42 walkthrough](https://collablearn-bharat.ankit-sharma-5649.chatgpt.site/demo) · [Download the MP4 with 11 caption tracks](https://github.com/Aadishah17/collablearn-bharat/releases/tag/classroom-language-review)

The key moment is a learner seeing exactly which decision lost a valid pair. Keep the comparison and the student's explanation visible together.

## Before showing the demo

- Start a fresh profile at the [Marathi classroom](https://collablearn-bharat.ankit-sharma-5649.chatgpt.site/?lang=mr), or follow the [setup](README.md#run-locally) and open [the local classroom](http://127.0.0.1:4173). Prepare a second independent private window for the peer. Two tabs in one profile share a guest.
- Use the [synthetic Marathi WAV](public/spoken/mr-example.wav). Keep the browser audio audible. A desktop window around 1440 pixels wide fits both panels. Mobile stacks the tutor below the lab.
- **Demo mode** uses local rules, recorded synthetic speech and a fixed sample transcript. Say this aloud and keep the orange badge visible. The screen recording uses this mode throughout. Never attribute its output to Sarvam.
- **Live mode** requires a working key, prior smoke verification and approved credits. The badge identifies the configured mode. Use the live variant below. Expect response wording and timing to vary.

## Timed walkthrough

| Clock | Action | Suggested narration |
| --- | --- | --- |
| 0:00–0:23 | Choose **मराठी**, **DSA**, **प्रारंभिक** and **रोजचा सराव**. Select **शिकायला सुरुवात करा**, then **धडा सुरू करा**. | “Can two pointers find a pair in any array? Let's test that belief in Marathi. The plan starts with two pointers and unlocks binary search when I can use the rule.” |
| 0:23–0:39 | In **दोन पॉइंटर्स**, step with **पुढे**. Optionally expand **मूल्यमापनाचे निकष**. | “The target is 10. Even 1 plus 15 is too large, so the right pointer moves left. Each comparison is computed by code.” |
| 0:39–0:59 | Select **आवाज वापरा**. Check the audio consent box, then **ऑडिओ अपलोड करा** and choose `mr-example.wav`. Edit the transcript by adding `मला वाटते ` at the beginning. Select **स्पष्टीकरण तपासा**. | “The student says two pointers work on any array. This offline run uses a sample transcript. I can correct the wording before I submit.” |
| 0:59–1:26 | Show **गैरसमज**. Select **प्रयोगशाळेत चालवा**. Let all four frames finish. Point to the highlighted numbers at indices 1 and 2. | “The missing assumption is ascending order. For target 6 the search rejects 4 plus 3, then 4 plus 5. It has thrown away 5 before it ever tries 1 plus 5.” |
| 1:26–1:43 | Select **अभिप्राय ऐका**. Pause with **आवाज थांबवा** or replay with **पुन्हा ऐका**. Select **क्रम लावून पुन्हा सुरू करा**. | “The same input in ascending order gives 1 plus 5 immediately. It's the order that makes discarding an endpoint safe.” |
| 1:43–2:08 | Use **प्रश्नाकडे जा**. Read the new input. Give the learner a moment, then choose **चढत्या क्रमाने मांडा**, type `1` into **तुमचे उत्तर** and select **उत्तर तपासा**. | “I have to pick the preparation step and calculate the smaller member of the matching pair. The server checks both. Now the roadmap shows one of three.” |
| 2:08–2:33 | From **कौशल्य सिद्ध झाले**, select **आव्हान तयार करा** and **लिंक कॉपी करा**. Open the link in the second window. Use the prepared examples below. Refresh the first comparison with **ताजे करा**. | “Both learners found the same numbers. One method can miss the next valid pair. We can compare their reasoning, and their study histories stay private.” |
| 2:33–2:42 | Return through **मित्रांसोबत आव्हाने** to **डॅशबोर्ड**. Show **बायनरी सर्च** as the next lesson. | “The learner has found the assumption, tested it, and taught it back. Learn together. Think deeper. Learn in your language.” |

### Presenter reference

Answers accept either `1` or `१`. On the challenge page each learner can switch languages while keeping the same input and their draft. Try a Hindi question alongside the original Marathi explanation. The recording predates the challenge switcher, expanded onboarding and the language edits. The updated captions clarify the opening sum and why an unordered search can fail. The hosted classroom and its player offer English, Hindi and Marathi. For all 11 languages, run the app locally and open `/demo` or [download the captioned MP4](https://github.com/Aadishah17/collablearn-bharat/releases/download/classroom-language-review/CollabLearn-Bharat-11-languages.mp4). Each SRT is available separately on GitHub.

The first ordering check in a fresh guest session is `[8, 1, 6, 7]`, target `7`. The verified solution is `[1, 6, 7, 8] → 1 + 6 = 7`. The worked answer appears after the attempt. If the learner already mentioned sortedness, the system may ask which pointer moves instead. Follow the displayed problem. For the first movement check, `[1, 2, 4, 6, 9]` with target `13`, the first move is `L + 1` and the next sum is `11`.

The first new two-pointer challenge in a fresh session uses `[9, 2, 7, 8]` with target `9`. To keep the demo short, prepare these synthetic explanations for pasting. Submit each independently, with the sharing checkbox selected only for this demonstration.

| Learner | Choice and smaller value | Reasoning |
| --- | --- | --- |
| First | **चढत्या क्रमाने मांडा** and `2` | क्रम लावल्यावर 2 + 9 आणि 2 + 8 मोठे आहेत. R दोनदा हलवल्यावर 2 + 7 = 9 मिळते. |
| Second | **मूळ क्रम ठेवा** and `2` | मला 2 आणि 7 दिसले, म्हणून मूळ क्रम नेहमी चालेल असे वाटले. |

**तर्कांची तुलना** shows that the second answer has the right arithmetic and an unsafe general rule. The comparison uses real responses. If only one person has opted in, the other approach will remain private. For a shorter pitch, finish by copying the link and show the comparison during questions.

## Live variant and recovery

1. Verify [the public Sarvam integrations](README.md#enable-sarvam-on-the-server) before switching modes. Use a new guest. Consent to sending audio to Sarvam. Choose **रेकॉर्ड करा**, say `दोन पॉइंटर्स कोणत्याही array वर चालतात.` and press **रेकॉर्डिंग थांबवा** within 30 seconds. A synthetic upload is also supported.
2. Check that **Saaras v4** returned an editable transcript. Correct any mistakes. Submit and inspect **Sarvam 105B** feedback against the actual sortedness rule. The app quotes the learner directly. When the model misses an explicit order denial, the classroom switches to a labeled lesson correction. A live model can still misread other answers. Show what actually happened and use the lab to verify it. **Bulbul** reads the feedback on demand. The running lab and check use exactly the same code in both modes.
3. If a service fails, show the error and retry once if appropriate. Typing works without a microphone. In demo mode **नमुना मजकूर वापरा** loads the labeled example without recording. If switching back to demo, restart in demo mode and announce the change.
4. A wrong check produces worked feedback and a new variant. Recalculate for the displayed input. To repeat the first problem, use a fresh browser profile. No database edits or administrative shortcuts are needed.
