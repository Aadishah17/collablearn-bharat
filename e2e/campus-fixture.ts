import { test as base } from '@playwright/test'
import { withClassroom } from './server'
export { expect, type Page } from '@playwright/test'
// Multi-member tests use separate SQLite databases and IP quotas without increasing production limits.
export const test = base.extend({
  baseURL: async ({}, use) => {
    await withClassroom('demo', use)
  },
})
