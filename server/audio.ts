import { Buffer } from 'node:buffer'
import { randomUUID } from 'node:crypto'
import { maxBytes, sampleRate } from '../shared/audio.ts'
import { Fault } from './fault.ts'
import { isBuffer } from './binary.ts'

export function wav(data: unknown) {
  if (
    !isBuffer(data) ||
    data.length <= 44 ||
    data.length > maxBytes ||
    data.length % 2 ||
    data.toString('latin1', 0, 4) !== 'RIFF' ||
    data.readUInt32LE(4) !== data.length - 8 ||
    data.toString('latin1', 8, 16) !== 'WAVEfmt ' ||
    data.readUInt32LE(16) !== 16 ||
    data.readUInt16LE(20) !== 1 ||
    data.readUInt16LE(22) !== 1 ||
    data.readUInt32LE(24) !== sampleRate ||
    data.readUInt32LE(28) !== sampleRate * 2 ||
    data.readUInt16LE(32) !== 2 ||
    data.readUInt16LE(34) !== 16 ||
    data.toString('latin1', 36, 40) !== 'data' ||
    data.readUInt32LE(40) !== data.length - 44 ||
    !data.subarray(44).some((byte) => byte !== 0)
  )
    throw new Fault(415, 'audio')
  return new Blob([new Uint8Array(data)], { type: 'audio/wav' })
}

// Some native media players cannot read blob URLs or attach session cookies.
// A random capability serves only a synthesized clip, never a microphone upload.
export class Playback {
  private clips = new Map<string, { owner: string; bytes: Buffer; expires: number }>()

  put(owner: string, audio: string) {
    const id = randomUUID()
    if (this.clips.size >= 12) this.clips.delete(this.clips.keys().next().value!)
    const ttl = 120000
    this.clips.set(id, { owner, bytes: Buffer.from(audio, 'base64'), expires: Date.now() + ttl })
    setTimeout(() => this.clips.delete(id), ttl).unref()
    return id
  }

  get(id: string) {
    const clip = this.clips.get(id)
    if (!clip || clip.expires <= Date.now()) throw new Fault(404, 'not_found')
    return clip.bytes
  }

  clear() {
    const count = this.clips.size
    this.clips.clear()
    return count
  }

  remove(owner: string) {
    for (const [id, clip] of this.clips) if (clip.owner === owner) this.clips.delete(id)
  }
}
