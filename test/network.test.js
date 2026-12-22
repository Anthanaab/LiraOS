import test from 'node:test'
import assert from 'node:assert/strict'
import { NETWORK_LIVE, networkGate } from '../src/main/starcitizen/network.js'
import { createSession } from '../src/main/starcitizen/session.js'

const frame = (sequence) => ({
  header: { sequence },
  vehicle: { model: 'Test', flight: { instruments: { hydrogen_fuel: 0.5, speed: 100 } } }
})

function game() {
  let push
  const session = createSession((_, data) => {
    push = data
    return Object.assign(() => {}, { list: async () => ['v_lights'], trigger: async () => 1 })
  })
  return { session, push: (n) => push(frame(n)) }
}

// À modifier en même temps que NETWORK_LIVE, avec l’accord de CIG.
test('Le blocage réseau est actif dans la version livrée', () => {
  assert.equal(NETWORK_LIVE, false)
  assert.equal(networkGate(game().session).live, false)
})

test('Mesures du jeu refusées, simulation acceptée, retour au jeu refusé', (t) => {
  const { session, push } = game()
  t.after(session.disconnect)
  const gate = networkGate(session)
  assert.equal(gate.active(), false)
  session.start('phrase', undefined, false)
  push(1)
  assert.equal(session.snapshot().status, 'Flux actif')
  assert.equal(gate.allowed(), false)
  assert.equal(gate.active(), false)
  session.simulate('En vol')
  assert.equal(gate.active(), true)
  session.simulate('EVA')
  assert.equal(gate.allowed(), true)
  assert.equal(gate.active(), false)
  session.start('phrase', undefined, false)
  push(1)
  assert.equal(gate.allowed(), false)
  assert.equal(gate.active(), false)
})

test('Aucune autorisation de commande réseau, même quand le PC en possède une', () => {
  const access = { allows: () => true, send: () => 'OK' }
  for (const simulation of [true, false]) {
    const session = { snapshot: () => ({ simulation, status: 'Flux actif' }), remote: () => access }
    assert.equal(networkGate(session).remote(), null)
    // Levée du blocage : une seule valeur suffit.
    const open = networkGate(session, true)
    assert.equal(open.remote(), access)
    assert.equal(open.active(), true)
  }
})
