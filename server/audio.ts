import { maxBytes, sampleRate } from '../shared/audio.ts'
import { Fault } from './fault.ts'

export function wav(data: unknown) {
  if (
    !Buffer.isBuffer(data) ||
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
