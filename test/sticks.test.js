import test from 'node:test'
import assert from 'node:assert/strict'
import { captureStick, followStick, pressedButtons } from '../src/main/sticks.js'
import { micShortcut, virtualKey } from '../src/main/microphone.js'
import { keyboardKey, parseStick, stickKey } from '../src/shared/micKey.js'
import { micKeyLabel, mouseKey } from '../src/renderer/src/lib/micKey.js'
import { makeT } from '../src/renderer/src/lib/i18n.js'

const left = { id: 'a'.repeat(32), model: 'c'.repeat(32), name: 'VKB + Gladiator: EVO' }
const right = { ...left, id: 'b'.repeat(32) }

function setup(plugged = [left]) {
  const world = { plugged, down: {}, opened: 0, time: 0, ticks: new Set() }
  world.sticks = {
    count: () => 5 + world.plugged.length,
    list: () => world.plugged,
    open(id) {
      world.opened++
      return {
        close: () => world.opened--,
        read: () => (world.plugged.some((s) => s.id === id) ? new Set(world.down[id]) : null)
      }
    }
  }
  world.timers = { setInterval: (fn) => (world.ticks.add(fn), fn), clearInterval: (fn) => world.ticks.delete(fn) }
  world.now = () => world.time
  world.tick = (ms = 15) => {
    world.time += ms
    for (const fn of [...world.ticks]) fn()
  }
  return world
}

test('Joystick · le raccourci garde l’appareil, le bouton et un nom avec « + » ou « : »', () => {
  const key = stickKey(left, 'B70')
  assert.deepEqual(parseStick(key), { ...left, button: 'B70' })
  assert.equal(keyboardKey(key), false)
  assert.equal(key.split('+').length, 1)
  assert.equal(parseStick('Joy:x'), null)
  assert.equal(parseStick('F4'), null)
  const t = makeT('en')
  assert.equal(micKeyLabel(key, t), left.name + ' · button 70')
  assert.equal(micKeyLabel(stickKey(left, 'H1U'), t), left.name + ' · hat 1 ↑')
})
test('Souris · molette et boutons latéraux, jamais les clics gauche et droit', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(mouseKey), [null, 'Mouse3', null, 'Mouse4', 'Mouse5'])
  assert.deepEqual(['Mouse3', 'Mouse4', 'Alt+Mouse5'].map(virtualKey), [4, 5, 6])
  assert.equal(virtualKey('Mouse1'), null)
  assert(!keyboardKey('Alt+Mouse5') && keyboardKey('Alt+Q'))
  assert.equal(micKeyLabel('Alt+Mouse5', makeT('en')), 'Alt+Mouse button 5')
})
test('Joystick · 128 boutons et chapeaux lus dans l’état', () => {
  const state = Buffer.alloc(144)
  state.fill(0xff, 0, 16)
  assert.equal(pressedButtons(state).size, 0)
  state[16] = state[143] = 0x80
  state.writeUInt32LE(31500, 0)
  assert.deepEqual([...pressedButtons(state)], ['H1U', 'H1L', 'B1', 'B128'])
})
test('Joystick · maintien, débranchement puis rebranchement', () => {
  const w = setup()
  const edges = [],
    plugs = []
  const mic = micShortcut(stickKey(left, 'B3'), true, (e) => edges.push(e), undefined, w.timers, w.now, {
    follow: (button, told) => followStick(button, told, w.sticks, w.now),
    onPlugged: (on) => plugs.push(on)
  })
  w.tick()
  w.down[left.id] = ['B3']
  w.tick()
  w.down[left.id] = []
  w.tick()
  assert.deepEqual(edges, ['down', 'up'])
  w.plugged = []
  for (let i = 0; i < 10; i++) w.tick(1000)
  assert.equal(mic.plugged(), false)
  // Rebranché avec le bouton déjà tenu : attendre qu’il soit relâché.
  w.plugged = [{ ...left, id: 'd'.repeat(32) }]
  w.down['d'.repeat(32)] = ['B3']
  w.tick(1000)
  assert.equal(mic.plugged(), true)
  w.tick()
  assert.deepEqual(edges, ['down', 'up'])
  w.down['d'.repeat(32)] = []
  w.tick()
  w.down['d'.repeat(32)] = ['B3']
  w.tick()
  mic.dispose()
  assert.deepEqual(edges, ['down', 'up', 'down', 'cancel'])
  assert.deepEqual(plugs, [true, false, true])
  assert.equal(w.opened, 0)
})
test('Joystick · deux manches identiques restent distincts', () => {
  const w = setup([left, right])
  const stick = followStick({ ...right, button: 'B1' }, undefined, w.sticks, w.now)
  stick.read()
  w.down[left.id] = ['B1']
  assert.equal(stick.read(), false)
  w.down[right.id] = ['B1']
  assert.equal(stick.read(), true)
})
test('Joystick · la capture ignore les interrupteurs déjà en position', () => {
  const w = setup([left, right])
  const keys = []
  w.down[left.id] = ['B10']
  captureStick((key) => keys.push(key), w.sticks, w.timers, w.now)
  w.tick()
  w.down[left.id] = ['B10', 'B11', 'B12']
  w.tick(300)
  assert.deepEqual(keys, [])
  w.down[right.id] = ['B2']
  w.tick()
  assert.deepEqual(keys, [stickKey(right, 'B2')])
  assert.equal(w.opened, 0)
  assert.equal(w.ticks.size, 0)
})
