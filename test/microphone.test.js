import test from 'node:test'
import assert from 'node:assert/strict'
import { micShortcut } from '../src/main/microphone.js'

test('Maintien micro limité à la touche choisie, répétitions ignorées et annulation', () => {
  const edges = [],
    keys = []
  let tick,
    pressed = true
  const timers = {
    setInterval: (fn) => {
      tick = fn
      return 1
    },
    clearInterval: () => (tick = null)
  }
  const hook = micShortcut(
    'Control+Shift+F8',
    true,
    (edge) => edges.push(edge),
    (key) => {
      keys.push(key)
      return pressed
    },
    timers
  )
  hook.press()
  hook.press()
  tick()
  assert.deepEqual(edges, ['down'])
  pressed = false
  tick()
  assert.deepEqual(edges, ['down', 'up'])
  assert.equal(tick, null)
  hook.press()
  pressed = true
  hook.press()
  hook.dispose()
  assert.equal(tick, null)
  assert.deepEqual(edges, ['down', 'up', 'down', 'cancel'])
  assert(keys.every((key) => key === 119))
  assert.throws(() =>
    micShortcut(
      'Unknown',
      true,
      () => {},
      () => true,
      timers
    )
  )
  micShortcut('F8', false, (e) => edges.push(e)).press()
  assert.equal(edges.at(-1), 'toggle')
})
