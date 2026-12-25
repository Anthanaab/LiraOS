// Processus séparé : le calcul de la voix ne bloque ni la fenêtre ni le micro.
import { createRequire } from 'node:module'
import { join } from 'node:path'
import os from 'node:os'
import { shipEffect, shipSpeed, wav } from './shipEffects.js'
import { unpack } from './shipModel.js'

// Numéros des voix dans Kokoro : ff_siwis, af_heart, bf_emma.
const speakers = {
  ordinateur: { fr: 30, en: 3 },
  intercom: { fr: 30, en: 21 },
  synthetique: { fr: 30, en: 3 },
  doux: { fr: 30, en: 21 }
}

let engine = null
function load(folder, language) {
  if (engine?.language === language) return engine.tts
  engine = null
  const { OfflineTts } = createRequire(import.meta.url)('sherpa-onnx-node')
  const tts = new OfflineTts({
    model: {
      kokoro: {
        model: join(folder, 'model.int8.onnx'),
        voices: join(folder, 'voices.bin'),
        tokens: join(folder, 'tokens.txt'),
        dataDir: join(folder, 'espeak-ng-data'),
        lang: language === 'en' ? 'en-us' : 'fr',
        lexicon: language === 'en' ? join(folder, 'lexicon-us-en.txt') : ''
      },
      // Le jeu garde au moins la moitié du processeur.
      numThreads: Math.max(1, Math.min(4, Math.floor(os.cpus().length / 2))),
      provider: 'cpu'
    },
    maxNumSentences: 1
  })
  engine = { language, tts }
  return tts
}

async function run(job) {
  if (job.type === 'unpack') return void (await unpack(job.archive, job.folder))
  const tts = load(job.folder, job.language)
  if (job.type === 'warm') return
  // Electron refuse la mémoire externe : les échantillons sont copiés.
  const sound = tts.generate({
    text: job.text,
    sid: speakers[job.voice][job.language],
    speed: shipSpeed(job.voice),
    enableExternalBuffer: false
  })
  if (!sound?.samples?.length) throw Error('Aucun son')
  return wav(shipEffect(sound.samples, sound.sampleRate, job.voice), sound.sampleRate)
}

try {
  os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL)
} catch {
  /* priorité inchangée */
}
process.parentPort.on('message', async ({ data: job }) => {
  try {
    process.parentPort.postMessage({ id: job.id, sound: await run(job) })
  } catch (error) {
    process.parentPort.postMessage({ id: job.id, error: error?.message || String(error) })
  }
})
