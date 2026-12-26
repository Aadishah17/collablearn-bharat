import type { Role } from './campus.ts'
import type { Session } from './market.ts'
export type SiteSettings = { platform: string; maintenance: boolean; passwordLength: number }
export type Account = {
  id: string
  name: string
  email: string
  role: Role
  blocked: boolean
  verified: boolean
  created: number
  proUntil: number
}
export type Report = { id: string; post: string; title: string; reason: string; created: number }
export type Analytics = {
  members: number
  active: number
  reports: number
  blocked: number
  posts: number
  completed: number
  mentors: number
  verified: number
  roles: { role: string; n: number }[]
  months: { month: string; n: number }[]
}
export type Health = {
  mode: 'demo' | 'live'
  ai: 'demo' | 'configured' | 'missing'
  database: 'ready'
  storage: 'persistent' | 'memory'
  uptime: number
  maintenance: boolean
}
export type Overview = {
  notebooks: number
  recent?: { id: string; title: string }
  learners: number
  read: number
  completed: number
  posts: number
  mentored: number
  offers: number
  goals: number
  replies: number
  published: number
  challenges: number
  plans: number
  progress: number
  next?: Session
  pending: number
  unread: number
  alerts: number
}
export type Receipt = {
  id: string
  cycle: 'monthly' | 'annual'
  channel: 'practice' | 'google-test'
  charged: 0
  created: number
  until: number
}
export const prices = { monthly: 250, annual: 2400 }
export type Achievement = {
  xp: number
  rank: string
  streak: number
  badges: { title: string; unit: string; count: number; goal: number }[]
}
export function milestones(data: Overview, mastered: number, streak: number): Achievement {
  const badges = [
    { title: 'First proof', unit: 'mastered concepts', count: mastered, goal: 1 },
    { title: 'Across the week', unit: 'consecutive study days', count: streak, goal: 3 },
    { title: 'Practice partner', unit: 'challenges created', count: data.challenges, goal: 1 },
    { title: 'Teacher', unit: 'sessions taught', count: data.mentored, goal: 1 },
    { title: 'Open notebook', unit: 'public modules', count: data.published, goal: 1 },
    { title: 'Conversation starter', unit: 'discussions', count: data.posts, goal: 1 },
    { title: 'Helpful peer', unit: 'replies', count: data.replies, goal: 3 },
    { title: 'Curious reader', unit: 'chapters read', count: data.read, goal: 3 },
  ]
  const xp =
    mastered * 60 +
    data.read * 5 +
    data.completed * 30 +
    data.published * 20 +
    Math.min(data.challenges, 10) * 10 +
    Math.min(data.posts + data.replies, 10) * 5
  return {
    xp,
    rank: xp >= 500 ? 'Guide' : xp >= 180 ? 'Builder' : xp >= 60 ? 'Practitioner' : 'Explorer',
    streak,
    badges,
  }
}
