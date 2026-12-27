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
        {t('Working…')}{' '}
        <button type="button" className="link" onClick={task.cancel}>
          {t('Cancel')}
        </button>
      </div>
    )
  if (!task.error) return null
  return (
    <p role="alert" className="status error">
      <AlertCircle size={17} />
      {serviceMessage(l, task.error) ?? t('Could not finish. Please try again.')}
    </p>
  )
}

export function serviceMessage(l: Lang, code: string) {
  const t = tr(l)
  const messages: Record<string, string> = {
    length: t('The draft and transcript exceed 1,200 characters. Shorten your answer.'),
    session: t('This guest session has expired. Reload to start again.'),
    provider: t('Sarvam is unavailable. Your input is still here. Try again.'),
    rate: t('Too many requests. Wait a minute and try again.'),
    credentials: t('Live mode needs a server API key.'),
    expired: t('This check expired or was used. Submit your explanation again.'),
    invalid: t('Check your input and retry.'),
    extraction: t('Could not extract usable text. Check the format and length, or paste a short passage.'),
    audio: t('Choose a non-silent, supported clip up to 30 seconds.'),
    large: t('The file is too large. Try a shorter clip or note.'),
    microphone: t('Microphone unavailable. Upload audio or type instead.'),
    transcript: t('No usable speech found. Record again or type.'),
    speech: t('Playback failed. Retry or read the text.'),
    timeout: t('The tutor timed out. Please retry.'),
    response: t('The tutor returned an invalid response. Please retry.'),
    credits: t('Sarvam credits unavailable.'),
  }
  return Object.hasOwn(messages, code) ? messages[code] : undefined
}
