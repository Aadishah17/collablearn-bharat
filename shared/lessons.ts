import {
  pairLesson,
  tr,
  nextConcept,
  paths,
  type Attempt,
  type Concept,
  type Lang,
  type Profile,
} from './course.ts'

export type Lesson = ReturnType<typeof pairLesson>

export function movementExample(l: Lang) {
  const t = tr(l)
  return {
    counterexample: t('In [1, 3, 6] for 9, discarding 6 at 1 + 6 loses the pair 3 + 6.'),
    nextQuestion: t('Which end can you discard when the sum is too small?'),
  }
}

export function sampleClaim(id: Concept, l: Lang) {
  const t = tr(l)
  return {
    pair: t('Two pointers work on any array.'),
    binary: t('Binary search works on any array.'),
    sort: t('One pass always sorts the entire array.'),
    range: t('range includes the stop value.'),
    lists: t('The first index is 1.'),
    loops: t('Reset total inside the loop.'),
    html: t('A div gets keyboard focus by default.'),
    css: t('content-box includes padding in the width.'),
    events: t('I pass add() as the click listener.'),
  }[id]
}

export function lesson(id: Concept, l: Lang): Lesson {
  const t = tr(l)
  switch (id) {
    case 'pair':
      return pairLesson(l)
    case 'binary':
      return {
        objective: t('Find a target by halving the search interval.'),
        body: t(
          'In an ascending array, compare the middle value with the target. If it is smaller, everything to its left is too small too. Set L to mid + 1. For a larger value set R to mid − 1. Stop on a match or when L > R.',
        ),
        criteria: [t('Sorted input'), t('Middle comparison'), t('Exclude mid on a mismatch')],
        ask: t('When can you discard the entire left half, including mid?'),
        failure: t(
          'Without sorted values, comparing the middle cannot rule out a half. Move past mid on a mismatch.',
        ),
        counterexample: t('In [9, 2, 5], searching for 9 skips index 0 after comparing 2.'),
        nextQuestion: t('Which boundary changes, and which index becomes the new edge?'),
      }
    case 'sort':
      return {
        objective: t('Trace one pass of bubble sort and predict what it fixes.'),
        body: t(
          'Compare neighbours from left to right. Swap only if the left value is larger. Each pass moves the largest remaining value to the right end of the unsorted region. A full pass without swaps means the array is sorted.',
        ),
        criteria: [t('Adjacent comparison'), t('Conditional swap'), t('Fixed maximum')],
        ask: t('Why does a single pass fix the largest value but sometimes leave the rest unsorted?'),
        failure: t(
          'One adjacent swap fixes one inversion. A pass only guarantees the largest remaining value is in place.',
        ),
        counterexample: t('After one pass [3, 2, 1] becomes [2, 1, 3].'),
        nextQuestion: t('Can you predict the final position after just one pass?'),
      }
    case 'range':
      return {
        objective: t('Predict the integers Python visits in a loop.'),
        body: t(
          'range(start, stop) begins at start and takes steps of 1. It stops before stop. range(n) starts at zero. A loop visits each produced value once.',
        ),
        criteria: [t('Starting value'), t('Exclusive stop'), t('Step size')],
        ask: t('How do you know which value the loop visits last?'),
        failure: t(
          'The stop value is excluded. With a step of one, the last value in a nonempty range is stop − 1.',
        ),
        counterexample: t('range(3, 3) visits nothing, even though the bounds match.'),
        nextQuestion: t('Write down the values before counting them. Where do you stop?'),
      }
    case 'lists':
      return {
        objective: t('Read a list from either end using Python indices.'),
        body: t(
          'For a list of length n, forward indices run from 0 to n − 1. A negative index counts backward from the end. Add n to it once to get its forward position, then check bounds.',
        ),
        criteria: [t('Zero-based start'), t('Count from the end'), t('Bounds check')],
        ask: t('How can you express a negative index as a nonnegative index?'),
        failure: t('The last valid forward index is one less than the length. Index −1 selects the final item.'),
        counterexample: t('For a = [4, 9], a[2] raises IndexError while a[-1] is 9.'),
        nextQuestion: t('Which item is two places from the end?'),
      }
    case 'loops':
      return {
        objective: t('Track an accumulator as it processes a list.'),
        body: t(
          'Set total = 0 once before the loop. For each x, total += x keeps the previous sum and adds x. After k iterations, total is the sum of the first k items.',
        ),
        criteria: [t('Initialize once'), t('Add each item'), t('Running sum')],
        ask: t('What goes wrong if you reset total inside the loop?'),
        failure: t('Resetting inside the loop discards previous additions. Initialize once outside.'),
        counterexample: t('With [2, 7], a reset each time leaves 7 instead of 9.'),
        nextQuestion: t('Where should initialization happen to keep every contribution?'),
      }
    case 'html':
      return {
        objective: t('Choose HTML that supports keyboard users by default.'),
        body: t(
          'Use <button type="button"> for an action. An enabled button receives focus with Tab and works with Enter or Space. A plain <div> has no built-in button behavior.',
        ),
        criteria: [t('Native control'), t('Keyboard focus'), t('Key activation')],
        ask: t('Why choose a button over a clickable div?'),
        failure: t('Styling a div like a button does not add keyboard behavior. Use a real button for an action.'),
        counterexample: t('Tab skips a plain div even if it has a click listener.'),
        nextQuestion: t('How many actions can you reach using Tab alone?'),
      }
    case 'css':
      return {
        objective: t('Predict a box’s rendered width before adding margin.'),
        body: t(
          'With content-box, width covers content alone. Add padding and border on both sides to get the outer width. With border-box, width already includes padding and border when they fit.',
        ),
        criteria: [t('Width model'), t('Two paddings'), t('Two borders')],
        ask: t('Which edges count toward the width of a content-box element?'),
        failure: t('For content-box, count the left and right padding and both borders. Margin is outside.'),
        counterexample: t('A 40px content width with 5px padding and no border occupies 50px.'),
        nextQuestion: t('What width would a ruler measure from border to border?'),
      }
    case 'events':
      return {
        objective: t('Predict how a click listener updates a counter.'),
        body: t(
          'addEventListener("click", increment) registers a function. The browser calls it on each click. Passing increment() would run the function immediately and pass its return value.',
        ),
        criteria: [t('Function reference'), t('Click dispatch'), t('Counter update')],
        ask: t('Why do we pass a function without calling it?'),
        failure: t(
          'A listener must be callable when the event arrives. Pass the function itself, without parentheses.',
        ),
        counterexample: t('If increment returns undefined, registering increment() adds no working handler.'),
        nextQuestion: t('How many times does a handler registered once run per click?'),
      }
  }
}

export function focus(p: Profile) {
  const t = tr(p.language)
  const style = {
    beginner: t('Trace each step.'),
    intermediate: t('Predict the next step before running.'),
    advanced: t('Find a boundary case.'),
  }
  const goal = {
    basics: t('Explain why it works.'),
    practice: t('Practice with different inputs.'),
    interview: t('Defend your reasoning aloud.'),
  }
  return style[p.level] + ' ' + goal[p.goal]
}

export function plan(p: Profile, history: Attempt[]) {
  const t = tr(p.language)
  const next = nextConcept(p.skill, history)
  const path = paths[p.skill]
  const practice = {
    basics: t('Explain the rule'),
    practice: t('Try another input'),
    interview: t('Think aloud'),
  }[p.goal]
  return path.map((id, i) => {
    const unit = lesson(id, p.language)
    const attempts = history.filter((a) => a.conceptId === id)
    const status = attempts.some((a) => a.passed) ? 'done' : next === id ? 'current' : 'locked'
    const task =
      p.level === 'beginner' ? unit.objective : p.level === 'intermediate' ? unit.ask : unit.nextQuestion
    const retry = attempts.length > 0 && status === 'current'
    let activity = practice + ' · ' + task
    if (retry) {
      const a = attempts[0]
      activity = a.decision
        ? t('Your method worked. Trace the values again.')
        : t('Review the method') + ' · ' + (a.probe === 'pointer' ? unit.criteria[1] : unit.ask)
    }
    return { id, after: path[i - 1], status, activity, retry }
  })
}
