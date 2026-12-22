import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanSettings, canOpenPath, voiceActionAllowed } from '../src/main/commands.js'

test('migration et réimport des profils', () => {
  const commands = ['text', 'app', 'tool', 'url'].map((type) => ({ action: { type } }))
  const profile = {
    license: '',
    licensed: true,
    localApi: { enabled: true, port: 8123 },
    commands: [
      ...commands,
      { action: { type: 'key', value: 'N' } },
      { action: { type: 'sc:deckTap' } },
      { action: { type: 'script', detached: true } }
    ]
  }
  assert.deepEqual(cleanSettings(profile), { commands })
  assert.deepEqual(cleanSettings(profile), { commands })
})
test('Le module vocal général refuse les touches et les commandes de jeu', () => {
  for (const type of ['key', 'script', 'game', 'sc:deckTap', 'api', undefined])
    assert.equal(voiceActionAllowed({ type }), false)
  for (const type of ['text', 'app', 'url', 'tool']) assert.equal(voiceActionAllowed({ type }), true)
})
test('refus des fichiers de scripts et des raccourcis indirects', () => {
  for (const ext of ['ps1', 'BAT', 'cmd', 'js', 'vbs', 'lnk', 'py']) assert.ok(!canOpenPath('a.' + ext))
  for (const ext of ['exe', 'PDF', 'txt']) assert.ok(canOpenPath('a.' + ext))
})
