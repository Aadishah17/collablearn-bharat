export type Role = 'learner' | 'instructor' | 'admin' | 'owner'
export interface Person {
  id: string
  name: string
  bio: string
  photo: string | null
  role: Role
  verified: boolean
  allowMessages: boolean
}
export interface Member extends Person {
  email: string
  listed: boolean
  google: boolean
  proUntil: number
  created: number
}
export interface CampusInfo {
  me: Member | null
  sandbox: boolean
  googleClient: string
  platform: string
  maintenance: boolean
  passwordLength: number
}
export function canManage(role?: Role) {
  return role === 'admin' || role === 'owner'
}
