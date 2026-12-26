import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { api } from '../api'
import type { Lang } from '../../shared/course'
import type { SourceDraft } from '../../shared/notebook'

async function pdfText(data: Uint8Array, signal: AbortSignal) {
  const { GlobalWorkerOptions, getDocument } = await import('pdfjs-dist')
  signal.throwIfAborted()
  GlobalWorkerOptions.workerSrc = workerUrl
  const job = getDocument({
    data,
    useWorkerFetch: false,
    disableFontFace: true,
    stopAtErrors: true,
    isOffscreenCanvasSupported: false,
    useWasm: false,
  })
  const stop = () => {
    void job.destroy().catch(() => {})
  }
  signal.addEventListener('abort', stop, { once: true })
  try {
    const pdf = await job.promise
    if (pdf.numPages > 12) throw Error('large')
    const pages: string[] = []
    let total = 0
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i)
      const block = await page.getTextContent()
      let text = ''
      for (const item of block.items) {
        if (!('str' in item)) continue
        text += item.str + (item.hasEOL ? '\n' : '')
        if (total + text.length > 8000) throw Error('large')
      }
      if (!text.trim()) throw Error('extraction')
      pages.push(text.trim())
      total += text.length
      page.cleanup()
    }
    return pages.join('\n\n')
  } finally {
    signal.removeEventListener('abort', stop)
    await job.destroy()
  }
}
export async function extract(file: File, l: Lang, signal: AbortSignal, scan: boolean): Promise<SourceDraft> {
  const ext = file.name.split('.').pop()?.toLowerCase()
  const title = file.name.replace(/\.[^.]+$/u, '').slice(0, 96)
  if (!file.size || !ext) throw Error('extraction')
  if (ext === 'png' && scan) {
    if (file.size > 2097152) throw Error('large')
    if (file.type && file.type !== 'image/png') throw Error('extraction')
    const { text } = await api<{ text: string }>(
      'hub/scan?language=' + l,
      file.slice(0, file.size, 'image/png'),
      signal,
      'scan',
    )
    return { kind: 'png', title, text }
  }
  if (!['md', 'txt', 'pdf'].includes(ext)) throw Error('extraction')
  if (file.size > (ext === 'pdf' ? 5242880 : 32768)) throw Error('large')
  try {
    const data = new Uint8Array(await file.arrayBuffer())
    if ((new TextDecoder().decode(data.slice(0, 5)) === '%PDF-') !== (ext === 'pdf')) throw Error()
    const text = (
      ext === 'pdf'
        ? await pdfText(data, AbortSignal.any([signal, AbortSignal.timeout(20000)]))
        : new TextDecoder('utf-8', { fatal: true }).decode(data)
    )
      .trim()
      .replace(/\r\n?/g, '\n')
    if (!text || /\p{Cc}/u.test(text.replace(/[\n\t]/gu, ''))) throw Error()
    return { title, kind: ext === 'pdf' ? 'pdf' : 'text', text }
  } catch (e) {
    throw Error(e instanceof Error && e.message === 'large' ? 'large' : 'extraction')
  }
}
