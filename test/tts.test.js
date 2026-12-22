import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { createSynthesizer } from '../src/main/tts.js'
import { voiceChoice, prepareSpeech, speak, startStream, stopSpeech } from '../src/renderer/src/lib/speech.js'

test('Une erreur Edge 403 suspend les requêtes une minute et libère la connexion', async () => {
  let time = 0,
    opened = 0,
    closed = 0
  const synth = createSynthesizer(
    () => ({
      async setMetadata() {
        if (++opened === 1) throw Error('WebSocket error: Unexpected server response: 403')
      },
      toStream() {
        return { audioStream: Readable.from([Buffer.from('abc')]) }
      },
      close() {
        closed++
      }
    }),
    () => time
  )
  await assert.rejects(synth('Bonjour'), /403/)
  time = 59999
  await assert.rejects(synth('Autre phrase'), /403/)
  assert.equal(opened, 1)
  assert.equal(closed, 1)
  time = 60000
  assert.deepEqual(await synth('Bonjour'), Buffer.from('abc'))
  assert.equal(closed, 2)
})

test('Un flux audio vide est un échec et ne laisse pas de socket ouverte', async () => {
  let closed = false
  const synth = createSynthesizer(() => ({
    async setMetadata() {},
    toStream() {
      return { audioStream: Readable.from([]) }
    },
    close() {
      closed = true
    }
  }))
  await assert.rejects(synth('Bonjour'), /indisponible/)
  assert(closed)
})

function mockSpeech(t) {
  const previous = globalThis.window
  const lines = [],
    voices = [
      { name: 'Cloud', localService: false, lang: 'fr-FR' },
      { name: 'Local EN', localService: true, lang: 'en-US' }
    ]
  globalThis.window = {
    api: { tts: { speak: async (text) => ({ ok: false, error: 'Edge 403', fallbackText: text }) } },
    speechSynthesis: {
      getVoices: () => voices,
      speak(utterance) {
        lines.push([utterance.voice.name, utterance.text])
        queueMicrotask(() => utterance.onend?.())
      },
      cancel() {}
    },
    SpeechSynthesisUtterance: class {
      constructor(text) {
        this.text = text
      }
    }
  }
  t.after(() => {
    stopSpeech()
    globalThis.window = previous
  })
  return { lines, voices }
}
test('Voix de secours locale uniquement, même langue et lecture dans l’ordre', async (t) => {
  const { lines, voices } = mockSpeech(t)
  const name = 'fr-FR-DeniseNeural'
  await assert.rejects(prepareSpeech('Test', name), /403.*Aucune voix locale/)
  voices.push({ localService: true, lang: 'fr-FR', name: 'Local FR' })
  assert.match(await speak('Bonjour.', name), /403.*Local FR/)
  const stream = startStream(name)
  stream.push('Un. Deux.')
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(lines, [
    ['Local FR', 'Bonjour.'],
    ['Local FR', 'Un.'],
    ['Local FR', 'Deux.']
  ])
  const delayed = speak('Trop tard', name)
  stopSpeech()
  await delayed
  assert.equal(lines.length, 3)
})
test('Windows reste local pour le chat, même si la voix choisie disparaît', async (t) => {
  const { lines, voices } = mockSpeech(t)
  const settings = { voice: { engine: 'windows', windowsVoice: 'Locale', windowsRate: 0.9 } }
  const persona = { voiceName: 'fr-FR-DeniseNeural', windowsVoice: 'uri-persona' }
  let requests = 0
  window.api.tts.speak = () => {
    requests++
    throw Error('appel distant')
  }
  voices.push(
    { localService: true, lang: 'fr-FR', name: 'Locale' },
    { localService: true, lang: 'fr-CA', name: 'Persona', voiceURI: 'uri-persona' }
  )
  assert.equal(voiceChoice({ voice: { name: 'global' } }, persona), persona.voiceName)
  const voice = voiceChoice(settings, persona)
  assert.equal((await prepareSpeech('Texte', voice)).rate, 0.9)
  await speak('**Lecture** locale.', voiceChoice(settings))
  const stream = startStream(voice)
  stream.push('Salut. Bravo !')
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(lines, [
    ['Locale', 'Lecture locale.'],
    ['Persona', 'Salut.'],
    ['Persona', 'Bravo !']
  ])
  voices.pop()
  await assert.rejects(speak('Privé.', voice), /Windows indisponible/)
  await assert.rejects(speak('Privé.', { ...voice, name: 'Cloud' }), /Windows indisponible/)
  assert.equal(requests, 0)
})
