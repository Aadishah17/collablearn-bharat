import assert from 'node:assert/strict'
import test from 'node:test'
import { languages, tr } from '../shared/i18n.ts'
import { notebookLabels, phrase } from '../shared/notebookLabels.ts'
import { label, sandboxNotice } from '../src/campus/labels.ts'

const scripts = {
  en: /[a-z]/i,
  hi: /\p{Script=Devanagari}/u,
  mr: /\p{Script=Devanagari}/u,
  ta: /\p{Script=Tamil}/u,
  te: /\p{Script=Telugu}/u,
  bn: /\p{Script=Bengali}/u,
  gu: /\p{Script=Gujarati}/u,
  kn: /\p{Script=Kannada}/u,
  ml: /\p{Script=Malayalam}/u,
  pa: /\p{Script=Gurmukhi}/u,
  or: /\p{Script=Oriya}/u,
}

test('notebook labels preserve local scripts, limits, provider names and placeholders', () => {
  const terms = (s: string) => s.match(/Sarvam|Document AI|Bulbul|PNG|AI|\d+(?:–\d+)?|\{\w+\}/gu)?.sort() ?? []
  for (const l of languages) {
    for (const key of notebookLabels.keys()) {
      const value = phrase(l, key)!
      const context = l + ' ' + key
      assert.match(value, scripts[l], context)
      assert.equal(value.trim(), value, context)
      assert.doesNotMatch(value.replace(/\{\w+\}/gu, ''), /[{}�]/u, context)
      assert.deepEqual(terms(value), terms(key), context)
    }
  }
})

test('shared accounts disclose visibility and both sandbox modes explain data use and reset', () => {
  for (const l of languages) {
    const visibility = label(l, 'Anyone using this account can see your work.')
    const retention = label(l, 'Synthetic data only. Work clears when the server stops.')
    assert.match(visibility, scripts[l], l)
    assert.match(retention, scripts[l], l)
    assert.ok(sandboxNotice(l, true).includes(visibility), l)
    assert.ok(!sandboxNotice(l, false).includes(visibility), l)
    for (const shared of [true, false]) assert.ok(sandboxNotice(l, shared).includes(retention), l)
  }
})

test('Hindi and Marathi scan notices name the cancellation control and explain what it stops', () => {
  for (const l of ['hi', 'mr'] as const) {
    const t = tr(l)
    const notice = t(
      'One page in your study language. Document AI retains files and results for 45 days by default. Cancel stops waiting, but a submitted job may still run.',
    )
    assert.ok(notice.includes(t('Cancel')), l)
    assert.match(notice, l === 'hi' ? /इंतज़ार करना बंद/ : /वाट पाहणे थांबवते/, l)
    assert.match(notice, l === 'hi' ? /जारी रह सकता है/ : /सुरू राहू शकते/, l)
  }
})
