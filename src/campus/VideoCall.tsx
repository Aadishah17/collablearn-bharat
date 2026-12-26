import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams, useNavigate } from 'react-router'
import { Mic, MicOff, PhoneOff, Video, VideoOff } from 'lucide-react'
import type { RoomView, Conversation } from '../../shared/social'
import { api } from '../api'
import { Share, SignIn, Title, useDesk, useLoad, useSend } from './common'
export function VideoCall() {
  const { me } = useDesk()
  const { roomID } = useParams()
  const [params] = useSearchParams()
  const peer = params.get('peer')
  const nav = useNavigate()
  const { busy, notice, send } = useSend()
  const info = useLoad<Conversation>(
    'messages/' + encodeURIComponent(peer ?? ''),
    false,
    !!peer && !roomID && !!me,
  )
  if (!me) return <SignIn action="Use the invited account to join this call." />
  if (roomID) return <Room id={roomID} />
  return (
    <>
      <Title title="Video call" back={['/messages', 'Messages']} />
      <section className="panel stack">
        {!peer ? (
          <Link to="/messages" className="link">
            Select a conversation to invite someone
          </Link>
        ) : !info.data ? (
          info.fallback
        ) : (
          <>
            <h2>Invite {info.data.peer.name}</h2>
            <p>
              Send a private invitation through their campus notifications. Only you and this member can join.
              Rooms last up to two hours. Creating a room does not start your camera.
            </p>
            {info.data.allowed ? (
              <button
                className="primary"
                disabled={busy}
                onClick={() =>
                  void send<{ id: string }>('rooms', { peer }, (room) =>
                    nav('/video-call/' + room.id, { replace: true }),
                  )
                }
              >
                Create private room
              </button>
            ) : (
              <p>Calling is unavailable for this member.</p>
            )}
            {notice}
          </>
        )}
      </section>
    </>
  )
}
function Room({ id }: { id: string }) {
  const path = 'rooms/' + encodeURIComponent(id)
  const entry = useLoad<RoomView>(path)
  const [live, join] = useState(false)
  const [ended, finish] = useState(false)
  const { send, notice, busy } = useSend()
  if (ended) return <End />
  if (!entry.data) return entry.fallback
  const room = entry.data
  return (
    <>
      <Title title={'Call with ' + room.name}>
        <Share />
      </Title>
      <p className="caution">
        Two-person WebRTC · the server exchanges temporary connection details. Your peer may learn your network
        address. No media is recorded by the app. Direct connections work best on the same network. There is no
        relay.
      </p>
      {live ? (
        <Connected path={path} room={room} finish={() => finish(true)} />
      ) : (
        <section className="panel stack">
          <h2>Ready to join?</h2>
          <p>
            Joining shares your camera and microphone with {room.name}. An HTTPS or localhost connection is
            required.
          </p>
          <div className="row wrap">
            <button className="primary" onClick={() => join(true)}>
              Join with camera and microphone
            </button>
            <button className="outline" disabled={busy} onClick={() => void send(path, null, () => finish(true))}>
              Close room
            </button>
          </div>
          {notice}
        </section>
      )}
    </>
  )
}
function End() {
  return (
    <>
      <Title title="Call ended" />
      <Link className="link" to="/messages">
        Back to messages
      </Link>
    </>
  )
}
async function gather(pc: RTCPeerConnection, signal: AbortSignal) {
  if (pc.iceGatheringState === 'complete') return
  await new Promise<void>((resolve) => {
    const timer = setTimeout(done, 4000)
    function done() {
      clearTimeout(timer)
      pc.onicegatheringstatechange = null
      signal.removeEventListener('abort', done)
      resolve()
    }
    pc.onicegatheringstatechange = () => {
      if (pc.iceGatheringState === 'complete') done()
    }
    signal.addEventListener('abort', done, { once: true })
  })
}
function Connected({ path, room, finish }: { path: string; room: RoomView; finish: () => void }) {
  const local = useRef<HTMLVideoElement>(null),
    remote = useRef<HTMLVideoElement>(null)
  const media = useRef<MediaStream | null>(null)
  const [status, change] = useState('Requesting devices')
  const [muted, mute] = useState(false),
    [hidden, hide] = useState(false)
  const [ended, end] = useState(false)
  const [error, problem] = useState('')
  const [retry, restart] = useState(0)
  const leave = useRef<() => void>(() => {})
  const [streaming, started] = useState(false)
  useEffect(() => {
    const abort = new AbortController()
    const { signal } = abort
    let pc: RTCPeerConnection | undefined, timeout: ReturnType<typeof setTimeout> | undefined
    let entered = false
    function stop(notify: boolean) {
      if (signal.aborted) return
      abort.abort()
      if (timeout) clearTimeout(timeout)
      media.current?.getTracks().forEach((t) => t.stop())
      media.current = null
      pc?.close()
      if (notify)
        void fetch('/api/hub/' + path, { method: 'DELETE', keepalive: true, headers: { 'X-Bharat': '1' } }).catch(
          () => {},
        )
    }
    leave.current = () => stop(true)
    async function send(description: RTCSessionDescriptionInit) {
      await pc!.setLocalDescription(description)
      await gather(pc!, signal)
      if (!signal.aborted) await api('hub/' + path, pc!.localDescription?.toJSON(), signal)
    }
    async function sync() {
      if (signal.aborted || !pc) return
      try {
        const data = await api<RoomView>('hub/' + path, undefined, signal)
        if (signal.aborted) return
        if (data.remote && !pc.remoteDescription) {
          await pc.setRemoteDescription(data.remote)
          if (!room.host) await send(await pc.createAnswer())
        }
        if (!signal.aborted)
          timeout = setTimeout(() => void sync(), pc.connectionState === 'connected' ? 3500 : 1400)
      } catch (e) {
        if (signal.aborted) return
        if (e instanceof Error && ['not_found', 'blocked', 'session', 'denied'].includes(e.message)) {
          stop(false)
          end(true)
        } else {
          stop(true)
          problem('Signalling failed. Start a new room from Messages.')
        }
      }
    }
    async function connect() {
      try {
        if (!window.RTCPeerConnection || !navigator.mediaDevices?.getUserMedia) throw Error()
        const capture = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
        if (signal.aborted) {
          capture.getTracks().forEach((t) => t.stop())
          return
        }
        media.current = capture
        local.current!.srcObject = capture
        pc = new RTCPeerConnection({ iceServers: [] })
        entered = true
        started(true)
        change('Waiting for the other participant')
        const visitor = new MediaStream()
        remote.current!.srcObject = visitor
        pc.ontrack = (e) => visitor.addTrack(e.track)
        pc.onconnectionstatechange = () => {
          if (signal.aborted || !pc) return
          if (pc.connectionState === 'connected') change('Connected')
          if (pc.connectionState === 'connecting') change('Connecting')
          if (pc.connectionState === 'disconnected') change('Connection interrupted')
          if (pc.connectionState === 'failed') {
            stop(true)
            problem('The direct connection failed. Try the same network and start another room.')
          }
        }
        capture.getTracks().forEach((track) => pc!.addTrack(track, capture))
        if (room.host) await send(await pc.createOffer())
        await sync()
      } catch {
        if (signal.aborted) return
        stop(entered)
        problem(
          entered
            ? 'Could not establish the call. Create a new room.'
            : 'Camera or microphone unavailable. Check permissions and retry.',
        )
      }
    }
    void connect()
    window.addEventListener('pagehide', leave.current)
    return () => {
      stop(entered)
      window.removeEventListener('pagehide', leave.current)
    }
  }, [path, room.host, retry])
  if (ended) return <End />
  return (
    <section className="panel stack">
      {error ? (
        <p className="problem" role="alert">
          {error}
        </p>
      ) : (
        <p className="chip" role="status">
          {status}
        </p>
      )}
      <div className="call-grid">
        <video ref={remote} aria-label={room.name} playsInline autoPlay controls />
        <video ref={local} aria-label="Your camera" muted playsInline autoPlay />
      </div>
      <div className="row wrap">
        {!error && streaming && (
          <>
            <button
              className="outline"
              aria-pressed={muted}
              onClick={() => {
                media.current?.getAudioTracks().forEach((t) => (t.enabled = muted))
                mute(!muted)
              }}
            >
              {muted ? <MicOff size={17} /> : <Mic size={17} />}
              {muted ? 'Unmute microphone' : 'Mute microphone'}
            </button>
            <button
              className="outline"
              aria-pressed={hidden}
              onClick={() => {
                media.current?.getVideoTracks().forEach((t) => (t.enabled = hidden))
                hide(!hidden)
              }}
            >
              {hidden ? <VideoOff size={17} /> : <Video size={17} />}
              {hidden ? 'Start camera' : 'Stop camera'}
            </button>
          </>
        )}
        {error && !streaming && (
          <button
            className="outline"
            onClick={() => {
              problem('')
              restart(retry + 1)
            }}
          >
            Retry
          </button>
        )}
        <button
          className="outline danger"
          onClick={() => {
            leave.current()
            finish()
          }}
        >
          <PhoneOff size={17} />
          Leave room
        </button>
        <Link className="link" to={'/messages/' + room.peer}>
          Return to messages
        </Link>
      </div>
    </section>
  )
}
