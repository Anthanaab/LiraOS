import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { existsSync, mkdirSync, mkdtempSync, rmSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createShipVoice } from '../src/main/shipVoice.js'
import { shipEffect, shipSpeed, wav } from '../src/main/shipEffects.js'
import { shipVoices, shipVoice } from '../src/shared/shipVoice.js'
import { EN } from '../src/renderer/src/lib/i18n.js'
import { speak, startStream, stopSpeech, voiceChoice } from '../src/renderer/src/lib/speech.js'

const RATE = 24000
const tone = (hz, seconds, size = 0.3) =>
  Float32Array.from({ length: seconds * RATE }, (_, i) => size * Math.sin((2 * Math.PI * hz * i) / RATE))
// Fréquence d’un son pur, d’après ses passages par zéro.
const pitch = (x) => {
  const part = x.slice(4800, 14400)
  let up = 0
  for (let i = 1; i < part.length; i++) if (part[i - 1] < 0 && part[i] >= 0) up++
  return up / (part.length / RATE)
}

test('Chaque voix de vaisseau a son effet, sans saturer ni modifier le son reçu', () => {
  const source = tone(440, 1)
  const before = source.slice()
  for (const id of Object.keys(shipVoices)) {
    const out = shipEffect(source, RATE, id)
    assert(out.every((v) => Number.isFinite(v) && Math.abs(v) <= 0.8401), id)
    assert(out.some((v) => Math.abs(v) > 0.1), id)
    assert(Math.abs(pitch(out) - 440 / shipSpeed(id)) < 6, id)
    for (const text of shipVoices[id]) assert(Object.hasOwn(EN, text), text)
  }
  assert.deepEqual(source, before)
  assert.equal(shipEffect(new Float32Array(2400), RATE, 'doux').some(Boolean), false)
  const file = wav(Float32Array.of(0, 2, -2), RATE)
  assert.equal(file.length, 50)
  assert.deepEqual([file.readInt16LE(46), file.readInt16LE(48)], [32767, -32767])
  assert.equal(shipVoice('constructor'), 'ordinateur')
})

function setup(t, { body = Buffer.from('archive'), idleMs } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'lira-voix-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const workers = []
  const fork = () => {
    const child = new EventEmitter()
    child.jobs = []
    child.postMessage = (job) => {
      child.jobs.push(job)
      if (job.type === 'unpack') {
        mkdirSync(job.folder)
        queueMicrotask(() => child.emit('message', { id: job.id }))
      }
    }
    child.kill = () => (child.killed = true)
    child.reply = (sound = Uint8Array.of(1)) => child.emit('message', { id: child.jobs.at(-1).id, sound })
    workers.push(child)
    return child
  }
  const model = { url: 'x', size: 7, sha256: createHash('sha256').update('archive').digest('hex') }
  const seen = []
  const ship = createShipVoice({
    root, model, fork, idleMs,
    fetcher: async (_url, { signal }) => {
      signal.throwIfAborted()
      return new Response(body)
    },
    notify: (status) => seen.push(status)
  })
  return { ship, root, workers, seen }
}

test('Téléchargement vérifié avant installation, puis suppression', async (t) => {
  const { ship, root, seen } = setup(t)
  await assert.rejects(ship.speak('Bonjour', 'doux', 'fr'), /Télécharge d’abord/)
  await Promise.all([ship.install(), ship.install()])
  assert.deepEqual(readdirSync(root), ['kokoro-v1'])
  assert.deepEqual(seen.map((s) => s.phase), ['download', 'download', 'unpack', ''])
  assert(seen.at(-1).installed)
  await ship.remove()
  assert(!ship.status().installed)

  const altered = setup(t, { body: Buffer.from('autre') })
  await assert.rejects(altered.ship.install(), /incomplet ou modifié/)
  assert.deepEqual(readdirSync(altered.root), [])
  assert.equal(altered.workers.length, 0)

  const stopped = setup(t)
  const install = stopped.ship.install()
  stopped.ship.abort()
  await assert.rejects(install, /Téléchargement annulé/)
  assert(!existsSync(join(stopped.root, 'kokoro-v1')))
})

test('Une phrase à la fois, file annulable, processus relancé et mémoire rendue', async (t) => {
  const { ship, workers } = setup(t, { idleMs: 20 })
  await ship.install()
  const [worker] = workers
  const first = ship.speak('Bonjour 🙂', 'inconnue', 'fr')
  const second = ship.speak('Suite', 'doux', 'en')
  second.catch(() => {})
  await new Promise(setImmediate)
  assert.equal(worker.jobs.length, 2)
  assert.deepEqual([worker.jobs[1].text, worker.jobs[1].voice, worker.jobs[1].language], ['Bonjour', 'ordinateur', 'fr'])
  ship.cancel()
  await assert.rejects(second, /annulée/)
  worker.reply()
  assert.deepEqual(await first, Buffer.of(1))
  await assert.rejects(ship.speak('🙂 …', 'doux', 'fr'), /Texte vide/)

  const crashed = ship.speak('Encore', 'doux', 'fr')
  await new Promise(setImmediate)
  worker.emit('exit')
  await assert.rejects(crashed, /s’est arrêtée/)
  const retry = ship.speak('Encore', 'doux', 'fr')
  await new Promise(setImmediate)
  assert.equal(workers.length, 2)
  workers[1].reply()
  await retry
  await new Promise((resolve) => setTimeout(resolve, 60))
  assert(workers[1].killed)
})

test('Le chat lit la voix de vaisseau phrase par phrase, sans Edge ni voix Windows', async (t) => {
  const previous = [globalThis.window, globalThis.Audio]
  const asked = [],
    calls = []
  let fail = false
  globalThis.window = {
    api: {
      tts: {
        speak: async (text, voice) => {
          asked.push([text, voice.name, voice.language])
          return fail ? { ok: false, error: 'Voix absente', fallbackText: text } : { ok: true, dataUrl: 'data:,' }
        },
        ship: { warm: () => calls.push('warm'), cancel: () => calls.push('cancel') }
      }
    }
  }
  globalThis.Audio = class {
    play() {
      queueMicrotask(() => this.onended?.())
      return Promise.resolve()
    }
    pause() {}
  }
  t.after(() => {
    stopSpeech()
    ;[globalThis.window, globalThis.Audio] = previous
  })
  const settings = { language: 'en', voice: { engine: 'ship', shipVoice: 'intercom' } }
  const voice = voiceChoice(settings, { shipVoice: 'doux', voiceName: 'fr-FR-DeniseNeural' })
  assert.equal(voiceChoice(settings, { shipVoice: '' }).name, 'intercom')
  assert.equal(await speak('**Un.** Deux.\nFin', voice), 'Lecture sur ce PC.')
  assert.deepEqual(asked, [['Un.', 'doux', 'en'], ['Deux.', 'doux', 'en'], ['Fin', 'doux', 'en']])
  await assert.rejects(speak('**', voice), /Texte vide/)
  fail = true
  await assert.rejects(speak('Un. Deux.', voice), /^Error: Voix absente$/)
  calls.length = 0
  startStream(voice)
  stopSpeech()
  assert.deepEqual(calls, ['cancel', 'warm', 'cancel'])
})
