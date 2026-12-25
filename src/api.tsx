import { useEffect, useRef, useState } from 'react'
import { AlertCircle, LoaderCircle } from 'lucide-react'
import { tr, type Lang } from '../shared/course'

export async function api<T>(
  path: string,
  body?: unknown,
  signal?: AbortSignal,
  consent: boolean | 'scan' = false,
): Promise<T> {
  const raw = body instanceof Blob
  const response = await fetch('/api/' + path, {
    method: body === undefined ? 'GET' : body === null ? 'DELETE' : 'POST',
    headers: {
      'X-Bharat': '1',
      ...(consent ? { 'X-Consent': 'yes' } : {}),
      ...(consent === 'scan' ? { 'X-Scan-Consent': 'yes' } : {}),
      ...(!raw && body ? { 'Content-Type': 'application/json' } : {}),
    },
    signal: AbortSignal.any([AbortSignal.timeout(60000), ...(signal ? [signal] : [])]),
    body: raw ? body : body ? JSON.stringify(body) : undefined,
  })
  if (!response.ok) throw Error((await response.json().catch(() => null))?.error ?? 'network')
  return response.json()
}

export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  async function run(action: (signal: AbortSignal) => Promise<void>) {
    controller.current?.abort()
    const request = (controller.current = new AbortController())
    setError('')
    setBusy(true)
    try {
      await action(request.signal)
    } catch (e) {
      if (!request.signal.aborted) setError(e instanceof Error ? e.message : 'network')
    } finally {
      if (controller.current === request) setBusy(false)
    }
  }
  function cancel() {
    controller.current?.abort()
    controller.current = null
    setBusy(false)
  }
  return { run, busy, error, cancel }
}
export function Status({ l, task }: { l: Lang; task: ReturnType<typeof useAction> }) {
  const t = tr(l)
  if (task.busy)
    return (
      <div className="status" role="status">
        <LoaderCircle className="spin" size={18} />
        {t('Working…', 'काम जारी है…', 'काम सुरू आहे…')}{' '}
        <button type="button" className="link" onClick={task.cancel}>
          {t('Cancel', 'रद्द करें', 'रद्द करा')}
        </button>
      </div>
    )
  if (!task.error) return null
  const messages: Record<string, string> = {
    length: t(
      'The draft and transcript exceed 1,200 characters. Shorten your answer.',
      'उत्तर और लिप्यंतरण 1,200 अक्षरों से बड़े हैं। उत्तर छोटा करें।',
      'उत्तर व लिप्यंतरण 1,200 अक्षरांपेक्षा मोठे आहे. उत्तर लहान करा.',
    ),
    session: t(
      'This guest session has expired. Reload to start again.',
      'अतिथि सत्र समाप्त हुआ। पेज फिर खोलें।',
      'अतिथी सत्र संपले. पान पुन्हा उघडा.',
    ),
    provider: t(
      'Sarvam is unavailable. Your input is still here. Try again.',
      'Sarvam उपलब्ध नहीं है। इनपुट यहीं है। फिर कोशिश करें।',
      'Sarvam उपलब्ध नाही. इनपुट इथेच आहे. पुन्हा प्रयत्न करा.',
    ),
    rate: t(
      'Too many requests. Wait a minute and try again.',
      'बहुत से अनुरोध हैं। एक मिनट बाद फिर कोशिश करें।',
      'एक मिनिट थांबून पुन्हा प्रयत्न करा.',
    ),
    credentials: t(
      'Live mode needs a server API key.',
      'लाइव मोड के लिए सर्वर पर API key चाहिए।',
      'लाइव्ह मोडसाठी सर्व्हरवर API key हवी.',
    ),
    expired: t(
      'This check expired or was used. Submit your explanation again.',
      'यह अभ्यास खत्म हुआ। अपना स्पष्टीकरण फिर भेजें।',
      'हा सराव संपला. तुमचे स्पष्टीकरण पुन्हा पाठवा.',
    ),
    invalid: t('Check your input and retry.', 'अपनी जानकारी जाँचकर फिर भेजें।', 'माहिती तपासून पुन्हा पाठवा.'),
    extraction: t(
      'Could not extract usable text. Check the format and length, or paste a short passage.',
      'पाठ नहीं मिला। प्रारूप और लंबाई जाँचें या छोटा अंश चिपकाएँ।',
      'मजकूर मिळाला नाही. स्वरूप आणि लांबी तपासा किंवा छोटा उतारा पेस्ट करा.',
    ),
    audio: t(
      'Choose a non-silent, supported clip up to 30 seconds.',
      'बिना खामोशी वाली 30 सेकंड तक की समर्थित क्लिप चुनें।',
      'आवाज असलेली समर्थित क्लिप निवडा. मर्यादा 30 सेकंद.',
    ),
    large: t(
      'The file is too large. Try a shorter clip or note.',
      'फ़ाइल बड़ी है। छोटी क्लिप या नोट चुनें।',
      'फाईल मोठी आहे. छोटी क्लिप किंवा नोंद वापरा.',
    ),
    microphone: t(
      'Microphone unavailable. Upload audio or type instead.',
      'माइक उपलब्ध नहीं है। ऑडियो अपलोड करें या लिखें।',
      'माइक उपलब्ध नाही. आवाजाची फाईल द्या किंवा लिहा.',
    ),
    transcript: t(
      'No usable speech found. Record again or type.',
      'आवाज़ समझ नहीं आई। फिर बोलें या लिखें।',
      'आवाज समजला नाही. पुन्हा बोला किंवा लिहा.',
    ),
    speech: t(
      'Playback failed. Retry or read the text.',
      'आवाज़ नहीं चली। फिर कोशिश करें या पढ़ें।',
      'आवाज ऐकता आला नाही. पुन्हा प्रयत्न करा किंवा वाचा.',
    ),
    timeout: t('The tutor timed out. Please retry.', 'समय समाप्त हुआ। फिर कोशिश करें।', 'वेळ संपली. पुन्हा प्रयत्न करा.'),
    response: t(
      'The tutor returned an invalid response. Please retry.',
      'जवाब सही प्रारूप में नहीं मिला। फिर कोशिश करें।',
      'उत्तर योग्य स्वरूपात आले नाही. पुन्हा प्रयत्न करा.',
    ),
    credits: t('Sarvam credits unavailable.', 'Sarvam क्रेडिट उपलब्ध नहीं हैं।', 'Sarvam क्रेडिट उपलब्ध नाहीत.'),
  }
  return (
    <p role="alert" className="status error">
      <AlertCircle size={17} />
      {messages[task.error] ??
        t('Could not finish. Please try again.', 'पूरा नहीं हुआ। फिर कोशिश करें।', 'पूर्ण झाले नाही. पुन्हा प्रयत्न करा.')}
    </p>
  )
}
