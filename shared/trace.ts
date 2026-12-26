export type Algorithm = 'pair' | 'binary' | 'sort'
export interface Frame {
  values: number[]
  left: number
  right: number
  mid?: number
  sortedFrom?: number
  action: 'left' | 'right' | 'found' | 'miss' | 'swap' | 'keep' | 'done'
  witness?: number[]
}

export const example = {
  pair: { values: [1, 2, 4, 6, 8, 11, 15], target: 10 },
  binary: { values: [2, 5, 7, 11, 16, 21, 30], target: 16 },
  sort: { values: [6, 2, 8, 3, 5, 1], target: 0 },
}
export const counter = {
  pair: { values: [4, 1, 5, 3], target: 6 },
  pointer: { values: [1, 3, 6], target: 9 },
  binary: { values: [9, 2, 5], target: 9 },
  sort: { values: [3, 2, 1], target: 0 },
}

// Normalize only numeric fields. Keep explanations, program text and source quotes verbatim.
export function parseInteger(raw: string, limit: number) {
  const digits = raw
    .trim()
    .replace(/^−/, '-')
    // All supported Indic decimal blocks run from U+xx66 to U+xx6F or U+xxE6 to U+xxEF.
    .replace(/[०-९০-৯੦-੯૦-૯୦-୯௦-௯౦-౯೦-೯൦-൯]/g, (d) => String((d.charCodeAt(0) & 15) - 6))
  if (!/^-?\d+$/.test(digits) || digits.replace(/^-/, '').length > String(limit).length) return null
  const n = Number(digits)
  return Math.abs(n) <= limit ? n : null
}

export function parseArray(raw: string) {
  const parts = raw.split(',')
  if (parts.length < 2 || parts.length > 10) return null
  const numbers = parts.map((part) => parseInteger(part, 999))
  return numbers.every((n) => n !== null) ? numbers : null
}

export function trace(algorithm: Algorithm, input: number[], target: number) {
  const values = [...input]
  const frames: Frame[] = []
  if (algorithm === 'sort') {
    for (let end = values.length - 1; end > 0; end--) {
      let changed = false
      for (let i = 0; i < end; i++) {
        const swap = values[i] > values[i + 1]
        frames.push({
          values: [...values],
          left: i,
          right: i + 1,
          sortedFrom: end + 1,
          action: swap ? 'swap' : 'keep',
        })
        if (swap) {
          changed = true
          ;[values[i], values[i + 1]] = [values[i + 1], values[i]]
        }
      }
      if (!changed) break
    }
    frames.push({ values, left: -1, right: -1, sortedFrom: 0, action: 'done' })
    return frames
  }
  let left = 0,
    right = values.length - 1
  const binary = algorithm === 'binary'
  while (binary ? left <= right : left < right) {
    const mid = Math.floor((left + right) / 2)
    const value = binary ? values[mid] : values[left] + values[right]
    const action = value === target ? 'found' : value < target ? 'left' : 'right'
    frames.push({ values, left, right, mid: binary ? mid : undefined, action })
    if (action === 'found') return frames
    if (action === 'left') left = (binary ? mid : left) + 1
    else right = (binary ? mid : right) - 1
  }
  // A linear scan supplies an independent witness when an unsorted input broke elimination.
  let witness: number[] | undefined
  if (binary) {
    const i = values.indexOf(target)
    if (i !== -1) witness = [i]
  } else {
    const seen = new Map<number, number>()
    for (const [i, n] of values.entries()) {
      const j = seen.get(target - n)
      if (j !== undefined) {
        witness = [j, i]
        break
      }
      seen.set(n, i)
    }
  }
  frames.push({ values, left, right, action: 'miss', witness })
  return frames
}
