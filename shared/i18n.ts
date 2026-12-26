import hi from './locales/hi.ts'
import mr from './locales/mr.ts'
import ta from './locales/ta.ts'
import te from './locales/te.ts'
import bn from './locales/bn.ts'
import gu from './locales/gu.ts'
import kn from './locales/kn.ts'
import ml from './locales/ml.ts'
import pa from './locales/pa.ts'
import or from './locales/or.ts'

export const languages = ['en', 'hi', 'mr', 'ta', 'te', 'bn', 'gu', 'kn', 'ml', 'pa', 'or'] as const
export type Lang = (typeof languages)[number]
export const names = {
  en: 'English',
  hi: 'हिन्दी',
  mr: 'मराठी',
  ta: 'தமிழ்',
  te: 'తెలుగు',
  bn: 'বাংলা',
  gu: 'ગુજરાતી',
  kn: 'ಕನ್ನಡ',
  ml: 'മലയാളം',
  pa: 'ਪੰਜਾਬੀ',
  or: 'ଓଡ଼ିଆ',
} satisfies Record<Lang, string>

type Message = keyof typeof hi
const translations = { hi, mr, ta, te, bn, gu, kn, ml, pa, or } satisfies Record<
  Exclude<Lang, 'en'>,
  Record<Message, string>
>
export const tr =
  (l: Lang) =>
  (english: Message): string =>
    l === 'en' ? english : translations[l][english]
