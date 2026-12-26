import { Buffer } from 'node:buffer'

// Workers declares the global Buffer constructor as any. Keep narrowing identical on both runtimes.
export function isBuffer(value: unknown): value is Buffer {
  return Buffer.isBuffer(value)
}
