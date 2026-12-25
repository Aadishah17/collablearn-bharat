import { useEffect, useRef, useState } from 'react'
import { Mic, Pause, RotateCcw, Square, Upload, Volume2, X } from 'lucide-react'
import { encodeWav, maxBytes, maxSamples, sampleRate } from '../shared/audio'
import { tr, type Lang, type Concept } from '../shared/course'
import { sampleClaim, lesson } from '../shared/lessons'
import { api, Status, useAction } from './api'

type Props = { l: Lang; demo: boolean; id: Concept }
const canDecode = typeof OfflineAudioContext !== 'undefined'
const wavTypes = ['audio/wav', 'audio/x-wav', 'audio/wave', 'audio/vnd.wave']
const supported = canDecode
  ? [...wavTypes, 'audio/mpeg', 'audio/ogg', 'audio/webm', 'audio/mp4', 'audio/x-m4a']
  : wavTypes
async function normalize(clip: Blob) {
  if (!clip.size || !supported.includes(clip.type.split(';')[0])) throw Error('audio')
  if (clip.size > 4 * 1024 * 1024) throw Error('large')
  if (!canDecode) {
    // The server accepts only metadata-free, mono 16 kHz PCM with a valid header and non-silent samples.
    if (clip.size > maxBytes) throw Error('audio')
    return new Blob([clip], { type: 'audio/wav' })
  }
  const context = new OfflineAudioContext(1, 1, sampleRate)
  const decoded = await context.decodeAudioData(await clip.arrayBuffer()).catch(() => {
    throw Error('audio')
  })
  if (decoded.length === 0 || decoded.length > maxSamples) throw Error('audio')
  const mono = new Float32Array(decoded.length)
  for (let ch = 0; ch < decoded.numberOfChannels; ch++) {
    const samples = decoded.getChannelData(ch)
    for (let i = 0; i < mono.length; i++) mono[i] += samples[i] / decoded.numberOfChannels
  }
  return new Blob([encodeWav(mono)], { type: 'audio/wav' })
}

function pauseOthers(player?: HTMLAudioElement) {
  document.querySelectorAll('audio').forEach((a) => {
    if (a !== player) a.pause()
  })
}

type Dictation = Props & {
  asking: boolean
  draft: string
  onText: (s: string) => void
  onBusy: (busy: boolean) => void
}
export function VoiceInput({ l, demo, id, asking, draft, onText, onBusy }: Dictation) {
  const t = tr(l)
  const [open, setOpen] = useState(false)
  const [allowed, setAllowed] = useState(false)
  const [elapsed, setElapsed] = useState<number>()
  const [source, setSource] = useState<'fixture' | 'saaras'>()
  const task = useAction()
  useEffect(() => {
    onBusy(task.busy)
  }, [task.busy, onBusy])
  function insert(s: string, from: 'fixture' | 'saaras') {
    const combined = draft.trim() ? draft.trimEnd() + ' ' + s : s
    if (combined.length > 1200) throw Error('length')
    onText(combined)
    setSource(from)
    setOpen(false)
  }
  const recorder = useRef<MediaRecorder | null>(null)
  const recording = elapsed !== undefined
  const canRecord = canDecode && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined'
  const read = async (file: Blob, signal: AbortSignal) => {
    const audio = await normalize(file)
    const route = 'transcribe?conceptId=' + id + (asking ? '&question=1' : '')
    const result = await api<{ transcript: string; fixture: boolean }>(route, audio, signal, true)
    if (signal.aborted) return
    insert(result.transcript, result.fixture ? 'fixture' : 'saaras')
  }
  function start() {
    void task.run(async (signal) => {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => {
        throw Error('microphone')
      })
      try {
        if (signal.aborted) return
        const r = (recorder.current = new MediaRecorder(stream))
        const chunks: Blob[] = []
        const stop = () => {
          if (r.state !== 'inactive') r.stop()
        }
        signal.addEventListener('abort', stop, { once: true })
        const timer = window.setTimeout(stop, 29000)
        const clock = window.setInterval(() => setElapsed((n) => (n ?? 0) + 1), 1000)
        try {
          const clip = await new Promise<Blob>((resolve, reject) => {
            r.ondataavailable = (e) => {
              if (e.data.size) chunks.push(e.data)
            }
            r.onerror = () => reject(Error('microphone'))
            // stop fires after the final dataavailable event.
            r.onstop = () => resolve(new Blob(chunks, { type: r.mimeType || chunks[0]?.type }))
            pauseOthers()
            r.start()
            setElapsed(0)
          })
          stream.getTracks().forEach((track) => track.stop())
          setElapsed(undefined)
          clearInterval(clock)
          if (!signal.aborted) await read(clip, signal)
        } finally {
          clearInterval(clock)
          clearTimeout(timer)
          signal.removeEventListener('abort', stop)
          recorder.current = null
          setElapsed(undefined)
        }
      } finally {
        stream.getTracks().forEach((track) => track.stop())
      }
    })
  }
  const voice = t('Use voice', 'बोलकर लिखें', 'आवाज वापरा')
  return (
    <div className="voice">
      <div className="row spread">
        <button
          type="button"
          className="link"
          aria-expanded={open}
          onClick={() => {
            if (open) task.cancel()
            setOpen(!open)
          }}
        >
          {open ? <X size={16} /> : <Mic size={17} />}
          {open ? t('Close voice', 'बंद करें', 'आवाज बंद करा') : voice}
        </button>
        <small>{t('Up to 30 sec', 'अधिकतम 30 सेकंड', 'कमाल 30 सेकंद')}</small>
      </div>
      {open && (
        <div className="voice-body">
          <p>
            {demo
              ? t(
                  'Demo uses a fixed sample transcript regardless of the recording. No upload to Sarvam.',
                  'डेमो में हर रिकॉर्डिंग के लिए एक ही नमूना पाठ दिखेगा। Sarvam को ऑडियो नहीं भेजा जाएगा।',
                  'डेमोमध्ये प्रत्येक ध्वनिमुद्रणासाठी ठरलेला नमुना मजकूर दिसेल. आवाज Sarvam ला पाठवला जात नाही.',
                )
              : t(
                  'Saaras transcribes this clip. The app does not save your recording.',
                  'Saaras ऑडियो को लिखता है। ऐप रिकॉर्डिंग नहीं रखता।',
                  'Saaras आवाजाचे लिप्यंतरण करते. ॲप रेकॉर्डिंग जतन करत नाही.',
                )}
          </p>
          <label className="row consent">
            <input
              type="checkbox"
              checked={allowed}
              disabled={task.busy}
              onChange={(e) => setAllowed(e.target.checked)}
            />
            {demo
              ? t(
                  'Allow local audio processing',
                  'स्थानीय ऑडियो प्रोसेसिंग की अनुमति दें',
                  'आवाजावर स्थानिक प्रक्रिया करण्यास परवानगी द्या',
                )
              : t(
                  'Send this audio to Sarvam for transcription',
                  'लिप्यंतरण के लिए ऑडियो Sarvam को भेजें',
                  'लिप्यंतरणासाठी आवाज Sarvam ला पाठवा',
                )}
          </label>
          <div className="row flex-wrap">
            {recording ? (
              <>
                <button type="button" className="secondary" onClick={() => recorder.current?.stop()}>
                  <Square size={15} />
                  {t('Stop recording', 'रिकॉर्डिंग रोकें', 'रेकॉर्डिंग थांबवा')}
                </button>
                <span>0:{String(elapsed).padStart(2, '0')}</span>
              </>
            ) : (
              <>
                {canRecord && (
                  <button type="button" className="secondary" disabled={!allowed || task.busy} onClick={start}>
                    <Mic size={17} />
                    {t('Record', 'रिकॉर्ड करें', 'रेकॉर्ड करा')}
                  </button>
                )}
                <label className="secondary file">
                  <Upload size={17} />
                  {t('Upload audio', 'ऑडियो अपलोड करें', 'ऑडिओ अपलोड करा')}
                  <input
                    type="file"
                    disabled={!allowed || task.busy}
                    accept={supported.join(',')}
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      e.target.value = ''
                      if (file) void task.run((signal) => read(file, signal))
                    }}
                  />
                </label>
              </>
            )}
          </div>
          {!canRecord && (
            <p>
              {t(
                'Microphone unavailable here. Use a file or type.',
                'माइक उपलब्ध नहीं है। फ़ाइल दें या लिखें।',
                'माइक उपलब्ध नाही. फाईल निवडा किंवा लिहा.',
              )}
            </p>
          )}
          <small>{canDecode ? 'WAV, MP3, WebM, Ogg, M4A · ≤ 4 MB' : 'WAV · 16 kHz · mono · PCM 16-bit'}</small>
          {demo && !task.busy && (
            <button
              type="button"
              className="link"
              onClick={() =>
                void task.run(async () => {
                  insert(asking ? lesson(id, l).ask : sampleClaim(id, l), 'fixture')
                })
              }
            >
              {t('Load sample transcript', 'नमूना पाठ भरें', 'नमुना मजकूर वापरा')}
            </button>
          )}
          {!recording && <Status l={l} task={task} />}
        </div>
      )}
      {source && !open && (
        <p role="status" className="transcript">
          {source === 'fixture' ? t('Sample transcript', 'नमूना पाठ', 'नमुना मजकूर') : 'Saaras v4'} ·{' '}
          {t('Edit above before sending.', 'भेजने से पहले ऊपर बदलाव करें।', 'पाठवण्यापूर्वी वर दुरुस्ती करा.')}
        </p>
      )}
    </div>
  )
}

export function Listen({ l, demo, id, text, feedback = false }: Props & { text: string; feedback?: boolean }) {
  const t = tr(l)
  const task = useAction()
  const [playing, setPlaying] = useState(false)
  const [ready, setReady] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const audio = useRef<HTMLAudioElement>(null)
  useEffect(() => {
    const player = audio.current!
    return () => {
      player.pause()
      if (player.src.startsWith('blob:')) URL.revokeObjectURL(player.src)
      player.removeAttribute('src')
    }
  }, [text])
  function play(replay = false) {
    const player = audio.current!
    if (!replay && !player.paused) {
      player.pause()
      return
    }
    void task.run(async (signal) => {
      setBlocked(false)
      if (!player.hasAttribute('src')) {
        const data = await api<{ audio: string } | { fixture: string } | { playback: string }>(
          'speak',
          { conceptId: id, text, delivery: canDecode || demo ? undefined : 'media' },
          signal,
          true,
        )
        if (signal.aborted) return
        player.src =
          'audio' in data
            ? URL.createObjectURL(
                new Blob([Uint8Array.from(atob(data.audio), (c) => c.charCodeAt(0))], { type: 'audio/wav' }),
              )
            : 'playback' in data
              ? '/api/playback/' + data.playback
              : data.fixture
        setReady(true)
      }
      if (replay) player.currentTime = 0
      await player.play().catch(() => {
        throw Error('speech')
      })
    })
  }
  const listen = feedback
    ? t('Listen to feedback', 'सुझाव सुनें', 'अभिप्राय ऐका')
    : t('Listen to lesson', 'पाठ सुनें', 'धडा ऐका')
  return (
    <div className="listen">
      <audio
        ref={audio}
        onPlay={(e) => pauseOthers(e.currentTarget)}
        onPlaying={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={() => {
          setPlaying(false)
          setReady(false)
          setBlocked(true)
          if (audio.current?.src.startsWith('blob:')) URL.revokeObjectURL(audio.current.src)
          audio.current?.removeAttribute('src')
        }}
      />
      <div className="row flex-wrap">
        <button className="link" disabled={task.busy} type="button" onClick={() => play()}>
          {playing ? (
            <>
              <Pause size={17} />
              {t('Pause audio', 'ऑडियो रोकें', 'आवाज थांबवा')}
            </>
          ) : (
            <>
              <Volume2 size={18} />
              {listen}
            </>
          )}
        </button>
        {ready && (
          <button type="button" className="link" onClick={() => play(true)}>
            <RotateCcw size={15} />
            {t('Replay', 'फिर सुनें', 'पुन्हा ऐका')}
          </button>
        )}
        <small>
          {demo
            ? t('Demo voice', 'डेमो आवाज़', 'नमुना आवाज')
            : canDecode
              ? t('Sends text to Bulbul', 'पाठ Bulbul को भेजता है', 'मजकूर Bulbul ला पाठवतो')
              : t(
                  'Sends text to Bulbul · Audio link lasts 2 minutes',
                  'पाठ Bulbul को भेजता है · ऑडियो लिंक 2 मिनट के लिए',
                  'मजकूर Bulbul ला पाठवतो · आवाजाची लिंक 2 मिनिटांसाठी',
                )}
        </small>
      </div>
      {blocked && !task.error && (
        <p role="alert">
          {t(
            'Audio unavailable. Retry or read the text.',
            'ऑडियो उपलब्ध नहीं है। फिर कोशिश करें या पढ़ें।',
            'आवाज उपलब्ध नाही. पुन्हा प्रयत्न करा किंवा वाचा.',
          )}
        </p>
      )}
      <Status l={l} task={task} />
    </div>
  )
}
