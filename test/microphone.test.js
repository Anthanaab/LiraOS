import test from 'node:test'
import assert from 'node:assert/strict'
import { micShortcut } from '../src/main/microphone.js'

function setup(key, hold, held = []) {
  const keys = new Set(held)
  const edges = []
  let tick,
    time = 0
  const mic = micShortcut(
    key,
    hold,
    (edge) => edges.push(edge),
    (code) => keys.has(code),
    { setInterval: (fn) => ((tick = fn), 1), clearInterval: () => (tick = null) },
    () => time
  )
  const set = (...codes) => {
    keys.clear()
    codes.forEach((code) => keys.add(code))
    time += 15
    tick?.()
  }
  return { mic, edges, set, wait: (ms) => (time += ms) }
}
const F4 = 115

test('Touche micro · fonctionne sans raccourci global, même avec Majuscule tenue', () => {
  const { edges, set } = setup('F4', false)
  set(16, F4)
  set(16, F4)
  set(16)
  assert.deepEqual(edges, ['toggle'])
  set(F4)
  assert.deepEqual(edges, ['toggle', 'toggle'])
})
test('Touche micro · maintien, relâchement et arrêt', () => {
  const { mic, edges, set } = setup('F4', true)
  set(F4)
  mic.press()
  set()
  assert.deepEqual(edges, ['down', 'up'])
  set(F4)
  mic.dispose()
  mic.press()
  assert.deepEqual(edges, ['down', 'up', 'down', 'cancel'])
})
test('Touche micro · la combinaison demande son modificateur', () => {
  const { edges, set } = setup('Alt+Q', false)
  set(81)
  set()
  assert.deepEqual(edges, [])
  set(18)
  set(18, 81)
  assert.deepEqual(edges, ['toggle'])
})
test('Touche micro · la touche tenue pendant sa capture n’ouvre pas le micro', () => {
  const { mic, edges, set } = setup('F4', false, [F4])
  mic.press()
  set(F4)
  set()
  assert.deepEqual(edges, [])
  set(F4)
  assert.deepEqual(edges, ['toggle'])
})
test('Touche micro · un seul effet quand les deux chemins répondent', () => {
  const { mic, edges, set } = setup('F4', false)
  set(F4)
  mic.press()
  set()
  mic.press()
  assert.deepEqual(edges, ['toggle'])
})
test('Touche micro · raccourci global seul, répétitions du clavier ignorées', () => {
  const { mic, edges, wait } = setup('F4', false)
  mic.press()
  for (let i = 0; i < 20; i++) {
    wait(i ? 33 : 500)
    mic.press()
  }
  assert.deepEqual(edges, ['toggle'])
  wait(700)
  mic.press()
  assert.deepEqual(edges, ['toggle', 'toggle'])
})
test('Maintien micro limité à la touche choisie, répétitions ignorées et annulation', () => {
  const edges = [],
    keys = []
  let tick,
    pressed = false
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
  pressed = true
  hook.press()
  hook.press()
  tick()
  assert.deepEqual(edges, ['down'])
  pressed = false
  tick()
  assert.deepEqual(edges, ['down', 'up'])
  hook.press()
  pressed = true
  hook.press()
  hook.dispose()
  assert.equal(tick, null)
  assert.deepEqual(edges, ['down', 'up', 'down', 'cancel'])
  // F8, Ctrl et Majuscule : aucune autre touche n’est lue.
  assert.deepEqual([...new Set(keys)].sort(), [119, 16, 17])
  assert.throws(() =>
    micShortcut(
      'Unknown',
      true,
      () => {},
      () => true,
      timers
    )
  )
  // Sous Windows la vraie lecture démarre : l’arrêter, sinon les tests ne se terminent pas.
  const global = micShortcut('F8', false, (e) => edges.push(e))
  global.press()
  global.dispose()
  assert.equal(edges.at(-1), 'toggle')
})
