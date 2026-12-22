import test from 'node:test'
import assert from 'node:assert/strict'
import { forLira, packTransfer, readTransfer, transferSummary } from '../src/shared/transfer.js'

const book = 'lira-deck-shared-v1-layout2-2-profiles'
const storage = {
  [book]: '{"entries":[]}',
  'lira-voice-profiles-v2': JSON.stringify([{ slot: 0, model: '', rows: [{}, {}] }]),
  'lira-voice-wake-nova': 'Nova',
  'lira-voice-wake-lira': 'Lira',
  'lira-flight-persona-v1-nova': '{}',
  'lira-auto-actions': 'off',
  'lira-pause-chat-actions': 'true',
  conversation: 'privé'
}

test('Seules les données du cockpit partent, avec les réglages du personnage actif', () => {
  const sent = forLira(storage, 'nova')
  assert.equal(sent['lira-voice-wake-lira'], 'Nova')
  assert.equal(sent['lira-flight-persona-v1-lira'], '{}')
  assert.equal(sent[book], storage[book])
  assert.equal(sent['lira-auto-actions'], 'off')
  for (const key of ['lira-voice-wake-nova', 'lira-pause-chat-actions', 'conversation']) assert(!(key in sent), key)
})

test('Le fichier est relu à l’identique et résumé pour le joueur', () => {
  const revisions = [['2:7', { versions: [{ page: 1 }] }]]
  const sent = { storage: forLira(storage, 'lira'), revisions, screens: [], flights: null, settings: { language: 'en' } }
  const read = readTransfer(packTransfer({ ...sent, version: '0.1.68' }))
  assert.deepEqual(read, sent)
  assert.deepEqual(transferSummary(read), { cockpits: 1, phrases: 2 })
})

test('Un fichier étranger, vide ou modifié n’apporte aucune autre donnée', () => {
  assert.throws(() => readTransfer('{}'))
  assert.throws(() => readTransfer('pas du JSON'))
  const make = (change) => JSON.stringify({ type: 'lira-deck-transfer', version: 1, ...change })
  assert.throws(() => readTransfer(make({ storage: { conversation: 'x' } })))
  const read = readTransfer(
    make({ storage: { [book]: '{}', autre: 'x', 'lira-display-1': 4 }, revisions: [['autre', { versions: [] }], ['1:2', {}]] })
  )
  assert.deepEqual(read.storage, { [book]: '{}' })
  assert.deepEqual(read.revisions, [])
})
