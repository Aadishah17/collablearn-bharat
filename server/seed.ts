import { randomUUID, randomBytes } from 'node:crypto'
import { register } from './accounts.ts'
import type { Hub } from './hub.ts'

// Store only permits this path for a fresh, in-memory, loopback demo.
export function seed(h: Hub) {
  function role(key: 'owner' | 'instructor' | 'learner', name: string, bio: string) {
    const owner = randomBytes(32).toString('hex')
    h.run(
      'INSERT INTO guests VALUES (?,?,?)',
      owner,
      JSON.stringify({ skill: 'dsa', language: 'en', level: 'beginner', goal: 'practice' }),
      Date.now() + 86400000,
    )
    const id = register(h, owner, { name, email: key + '@sandbox.invalid' }, key)
    if (key !== 'owner')
      h.run(
        'UPDATE members SET listed=1,allowMessages=1,verified=?,bio=? WHERE id=?',
        Number(key === 'instructor'),
        bio,
        id,
      )
    return id
  }
  const mentor = role('instructor', 'Mira Rao', 'I teach algorithms with small counterexamples. Synthetic mentor.')
  const learner = role('learner', 'Dev Sen', 'Learning Python and visual problem solving. Synthetic learner.')
  role('owner', 'Practice owner', 'Synthetic site manager.')
  for (let day = 0; day < 7; day++) h.run('INSERT INTO weekly VALUES(?,?,?,?)', mentor, day, 600, 1080)
  const now = Date.now()
  for (const [title, desc, rate] of [
    ['DSA', 'Practise two pointers and defend every move.', 0],
    ['Python', 'Trace a loop, compare two inputs and find the boundary case.', 240],
    ['Career coaching', 'Practise explaining one project to a technical interviewer.', 0],
  ] as const) {
    h.run(
      'INSERT INTO listings VALUES(?,?,?,?,?,?,?,?,?)',
      randomUUID(),
      mentor,
      'teach',
      title,
      desc,
      title === 'Career coaching' ? 'Career' : 'Programming',
      'advanced',
      rate,
      now,
    )
  }
  h.run(
    'INSERT INTO listings VALUES(?,?,?,?,?,?,?,?,?)',
    randomUUID(),
    learner,
    'learn',
    'Python',
    'Help me understand how range() works.',
    'Programming',
    'beginner',
    0,
    now,
  )
  h.run(
    'INSERT INTO posts VALUES(?,?,?,?,?,?,?)',
    randomUUID(),
    learner,
    'Can a pointer skip the right pair?',
    'I tried [4, 1, 5, 3] with target 6. Which step loses the answer?',
    'Programming',
    JSON.stringify(['arrays', 'dsa']),
    now,
  )
  h.run(
    'INSERT INTO modules VALUES(?,?,?,?,?,?,?,?,?,?,?)',
    randomUUID(),
    mentor,
    'Reasoning about boundaries',
    'Test an empty case, a small case and a typical case.',
    'Programming',
    JSON.stringify(['testing']),
    '# Start at zero\nWhat output should a loop over `range(0)` produce? Predict, then trace it.\n# Check the edge\nNow try **one** and then three. Explain which end of the range is excluded.',
    '',
    'public',
    1,
    now,
  )
}
