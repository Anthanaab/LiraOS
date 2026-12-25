import { createHash } from 'node:crypto'
import { createWriteStream, existsSync } from 'node:fs'
import { mkdir, rename, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { shipVoice } from '../shared/shipVoice.js'

const cancelled = 'Lecture annulée.'
const missing = 'Télécharge d’abord les voix de vaisseau dans Réglages → Voix.'

// Voix de vaisseau : téléchargement à la demande, puis lecture sur ce PC.
// `fork` lance shipWorker.js, `fetcher` télécharge, `notify` prévient la fenêtre.
export function createShipVoice({ root, model, fork, fetcher, notify = () => {}, idleMs = 5 * 60000 }) {
  const folder = join(root, 'kokoro-v1')
  const archive = join(root, 'kokoro.tar.bz2')
  const partial = join(root, 'kokoro-v1.tmp')
  let install = null // { control, phase, percent, done }
  let worker = null
  let running = null
  let idle = null
  let nextId = 1
  const queue = []

  const installed = () => existsSync(folder)
  const status = () => ({ installed: installed(), phase: install?.phase || '', percent: install?.percent || 0 })

  function start() {
    const child = fork()
    child.on('message', ({ id, error, sound }) => {
      if (running?.job.id !== id) return
      const { resolve, reject } = running
      running = null
      if (error) reject(Error(error))
      else resolve(sound && Buffer.from(sound))
      pump()
    })
    child.on('exit', () => {
      if (worker !== child) return
      worker = null
      running?.reject(Error('La voix de vaisseau s’est arrêtée. Réessaie.'))
      running = null
      pump()
    })
    return child
  }
  function pump() {
    clearTimeout(idle)
    if (running) return
    running = queue.shift() || null
    if (running) {
      worker ??= start()
      worker.postMessage(running.job)
    } else if (worker) {
      // Rend la mémoire du modèle (environ 400 Mo) après quelques minutes sans lecture.
      idle = setTimeout(stop, idleMs)
      idle.unref?.()
    }
  }
  function stop() {
    clearTimeout(idle)
    const child = worker
    worker = null
    running?.reject(Error(cancelled))
    running = null
    cancel()
    child?.kill()
  }
  function ask(job) {
    return new Promise((resolve, reject) => {
      queue.push({ job: { ...job, folder: job.folder || folder, id: nextId++ }, resolve, reject })
      pump()
    })
  }
  // Oublie les phrases en attente. Celle en cours de calcul se termine sans être lue.
  function cancel() {
    for (const { reject } of queue.splice(0)) reject(Error(cancelled))
  }

  async function download(signal) {
    const response = await fetcher(model.url, { signal })
    if (!response.ok || !response.body) throw Error(`Téléchargement refusé (${response.status}).`)
    const hash = createHash('sha256')
    const file = createWriteStream(archive)
    let failure = null
    file.on('error', (error) => (failure = error))
    let received = 0
    try {
      for await (const chunk of response.body) {
        if (failure) throw failure
        hash.update(chunk)
        received += chunk.length
        if (!file.write(chunk))
          await new Promise((resolve) => {
            file.once('drain', resolve)
            file.once('error', resolve)
          })
        const percent = Math.min(100, Math.floor((100 * received) / model.size))
        if (percent !== install.percent) {
          install.percent = percent
          notify(status())
        }
      }
    } finally {
      await new Promise((resolve) => {
        file.once('close', resolve)
        if (failure) file.destroy()
        else file.end()
        if (file.closed) resolve()
      })
    }
    if (failure) throw failure
    if (hash.digest('hex') !== model.sha256) throw Error('Fichier reçu incomplet ou modifié. Réessaie.')
  }

  async function runInstall() {
    const { signal } = install.control
    try {
      await mkdir(root, { recursive: true })
      await download(signal)
      install.phase = 'unpack'
      notify(status())
      await ask({ type: 'unpack', archive, folder: partial })
      signal.throwIfAborted()
      await rename(partial, folder)
    } catch (error) {
      if (signal.aborted) throw Error('Téléchargement annulé.')
      if (error.code === 'ENOSPC') throw Error('Place insuffisante sur le disque.')
      throw /^(Téléchargement|Fichier reçu)/.test(error.message)
        ? error
        : Error('Installation des voix impossible. Vérifie la connexion, puis réessaie.')
    } finally {
      install = null
      await rm(archive, { force: true }).catch(() => {})
      await rm(partial, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {})
      notify(status())
    }
  }

  return {
    status,
    cancel,
    stop,
    install() {
      if (installed()) return Promise.resolve()
      if (!install) {
        install = { control: new AbortController(), phase: 'download', percent: 0 }
        install.done = runInstall()
        notify(status())
      }
      return install.done
    },
    abort() {
      if (!install) return
      install.control.abort()
      if (install.phase === 'unpack') stop()
    },
    async remove() {
      if (install) return
      stop()
      // Windows libère les fichiers du modèle un instant après l’arrêt du processus.
      await rm(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
      notify(status())
    },
    warm(language) {
      if (installed()) ask({ type: 'warm', language: language === 'en' ? 'en' : 'fr' }).catch(() => {})
    },
    async speak(text, voice, language) {
      if (!installed()) throw Error(missing)
      const line = (text || '').replace(/\p{Extended_Pictographic}|\u200d|\ufe0f/gu, ' ').trim()
      if (!/[\p{L}\p{N}]/u.test(line)) throw Error('Texte vide.')
      return ask({ type: 'speak', text: line, voice: shipVoice(voice), language: language === 'en' ? 'en' : 'fr' })
    }
  }
}
