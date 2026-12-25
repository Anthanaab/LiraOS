import { cleanForSpeech } from '../../../shared/cleanForSpeech.js'
import { shipVoice } from '../../../shared/shipVoice.js'

export function voiceChoice(settings, persona) {
  const voice = settings.voice
  if (voice?.engine === 'windows')
    return {
      engine: 'windows',
      rate: Number.isFinite(voice.windowsRate) ? Math.max(0.75, Math.min(1.25, voice.windowsRate)) : 1,
      name: persona?.windowsVoice || voice.windowsVoice || '',
      language: settings.language === 'en' ? 'en-US' : 'fr-FR',
      clean: voice.cleanMarkdown !== false
    }
  if (voice?.engine === 'ship')
    return {
      engine: 'ship',
      name: shipVoice(persona?.shipVoice || voice.shipVoice),
      language: settings.language === 'en' ? 'en' : 'fr',
      clean: voice.cleanMarkdown !== false
    }
  return persona?.voiceName || voice?.name
}

export function systemVoices() {
  return Array.from(window.speechSynthesis?.getVoices() || []).filter((v) => v.localService === true)
}

// Gestion de la lecture vocale côté renderer.
//
// Deux modes :
//  - speak(text)        : lecture ponctuelle d'un texte complet (replay, test)
//  - startStream(voice) : lecture "au fil de l'eau". On pousse les morceaux de
//    texte au fur et à mesure ; dès qu'une phrase est complète, on lance sa
//    synthèse et on la joue, sans attendre la fin du paragraphe.

export const speechEvents = new EventTarget()
let generation = 0
let localReading = null
let currentAudio = null // lecture ponctuelle en cours
let activeStream = null // SpeechStream en cours

// --- Lip-sync : analyse de l'amplitude de la voix pour animer la bouche ------
// On route chaque audio joué dans un AnalyserNode WebAudio ; lipSyncLevel()
// renvoie le niveau courant (0..1), lu chaque frame par le modèle Live2D.
let lipCtx = null
let lipAnalyser = null
let lipData = null
let lipSmooth = 0

function ensureLipAnalyser() {
  if (lipAnalyser) return lipAnalyser
  try {
    lipCtx = new (window.AudioContext || window.webkitAudioContext)()
    lipAnalyser = lipCtx.createAnalyser()
    lipAnalyser.fftSize = 512
    lipAnalyser.smoothingTimeConstant = 0.5
    lipAnalyser.connect(lipCtx.destination)
    lipData = new Uint8Array(lipAnalyser.fftSize)
  } catch {
    lipAnalyser = null
  }
  return lipAnalyser
}

// Route un élément <audio> dans l'analyseur (et vers les haut-parleurs).
function routeForLipSync(audio) {
  const an = ensureLipAnalyser()
  if (!an) return
  try {
    if (lipCtx.state === 'suspended') lipCtx.resume()
    const src = lipCtx.createMediaElementSource(audio)
    src.connect(an)
  } catch {
    /* déjà routé, ou source non analysable : l'audio joue normalement */
  }
}

// Niveau d'amplitude courant (0..1), lissé. 0 si rien ne joue / pas d'analyseur.
export function lipSyncLevel() {
  if (!lipAnalyser) return 0
  lipAnalyser.getByteTimeDomainData(lipData)
  let sum = 0
  for (let i = 0; i < lipData.length; i++) {
    const v = (lipData[i] - 128) / 128
    sum += v * v
  }
  const rms = Math.sqrt(sum / lipData.length)
  const level = Math.min(1, rms * 3.2) // amplifie (la voix TTS est modérée)
  lipSmooth = lipSmooth * 0.45 + level * 0.55
  return lipSmooth
}

function stopCurrentAudio() {
  if (currentAudio) {
    currentAudio.pause()
    currentAudio.src = ''
    currentAudio = null
  }
}

export function stopSpeech() {
  generation++
  localReading?.cancel()
  stopCurrentAudio()
  if (activeStream) {
    activeStream.cancel()
    activeStream = null
  }
}

// Une voix système doit être explicitement locale et de la bonne langue.
// Ne jamais laisser le navigateur choisir une voix distante par défaut.
export const speaking = () => !!(localReading || currentAudio || activeStream?.draining)
export async function localVoice(voice, selected = '') {
  if (!window.SpeechSynthesisUtterance) return
  const locale = (voice || 'fr-FR').split('-').slice(0, 2).join('-').toLowerCase()
  const speech = window.speechSynthesis
  if (!speech) return
  if (!speech.getVoices().length && speech.addEventListener) {
    // Sous Windows la première lecture peut précéder le chargement des voix.
    await new Promise((resolve) => {
      const timer = setTimeout(done, 500)
      function done() {
        clearTimeout(timer)
        speech.removeEventListener('voiceschanged', done)
        resolve()
      }
      speech.addEventListener('voiceschanged', done)
    })
  }
  const voices = systemVoices()
  if (selected) return voices.find((v) => (v.voiceURI || v.name) === selected)
  return (
    voices.find((v) => v.lang.toLowerCase() === locale) ||
    voices.find((v) => v.lang.toLowerCase().split('-')[0] === locale.split('-')[0])
  )
}

export async function prepareSpeech(text, voice) {
  if (voice?.engine === 'windows') {
    const local = await localVoice(voice.language, voice.name)
    if (!local) throw Error('Voix Windows indisponible. Choisis une voix installée sur ce PC.')
    const line = voice.clean ? cleanForSpeech(text) : text.trim()
    if (!line) throw Error('Texte vide après nettoyage.')
    return { text: line, voice: local, rate: voice.rate }
  }
  const res = await window.api.tts.speak(text, voice)
  if (res?.ok && res.dataUrl) return res.dataUrl
  if (res?.fallbackText && voice?.engine !== 'ship') {
    const local = await localVoice(voice)
    if (local) return { text: res.fallbackText, voice: local, reason: res.error }
  }
  throw Error(
    (res?.error || 'Lecture indisponible.') + (res?.fallbackText && voice?.engine !== 'ship' ? ' Aucune voix locale compatible.' : '')
  )
}

function playLocal(clip) {
  speechEvents.dispatchEvent(new Event('start'))
  return new Promise((resolve, reject) => {
    localReading?.cancel()
    const speech = window.speechSynthesis
    const utterance = new window.SpeechSynthesisUtterance(clip.text)
    utterance.voice = clip.voice
    utterance.lang = clip.voice.lang
    utterance.rate = clip.rate || 1
    const reading = {
      cancel() {
        finish()
        speech.cancel()
      }
    }
    function finish(error) {
      if (localReading !== reading) return
      localReading = null
      utterance.onend = utterance.onerror = null
      if (error) reject(new Error('Lecture avec la voix locale impossible.'))
      else resolve()
    }
    localReading = reading
    utterance.onend = () => finish()
    utterance.onerror = () => finish(true)
    try {
      speech.speak(utterance)
    } catch {
      finish(true)
    }
  })
}

// Lecture ponctuelle d'un texte complet.
export async function speak(text, voice) {
  if (voice?.engine === 'ship') return speakShip(text, voice)
  stopSpeech()
  const id = generation
  const clip = await prepareSpeech(text, voice)
  if (id !== generation) return
  await playPrepared(clip)
  if (id === generation)
    return typeof clip === 'string'
      ? 'Lecture avec Edge TTS.'
      : (clip.reason ? clip.reason + ' ' : '') + 'Lecture locale avec ' + clip.voice.name + '.'
}

// Voix de vaisseau : phrase par phrase, pour ne pas attendre le calcul du texte entier.
async function speakShip(text, voice) {
  const stream = startStream(voice)
  stream.push(voice.clean ? cleanForSpeech(text) : text)
  stream.flush()
  await stream.reading
  if (stream.cancelled) return
  if (!stream.played) throw stream.failure || Error('Texte vide après nettoyage.')
  return 'Lecture sur ce PC.'
}

export function playPrepared(dataUrl) {
  if (typeof dataUrl === 'object') return playLocal(dataUrl)
  speechEvents.dispatchEvent(new Event('start'))
  const audio = new Audio(dataUrl)
  currentAudio = audio
  routeForLipSync(audio)
  return new Promise((resolve, reject) => {
    audio.onended = () => {
      if (currentAudio === audio) currentAudio = null
      resolve()
    }
    audio.onerror = () => {
      if (currentAudio === audio) currentAudio = null
      reject(new Error('Lecture audio impossible.'))
    }
    audio.play().catch(reject)
  })
}

// File de lecture phrase par phrase. La synthèse de chaque phrase démarre
// immédiatement (en parallèle), mais la lecture respecte l'ordre d'arrivée.
class SpeechStream {
  constructor(voice) {
    this.voice = voice
    this.buffer = ''
    this.queue = [] // promesses de synthèse, dans l'ordre
    this.draining = false
    this.cancelled = false
    this.current = null
    this.played = 0
    this.failure = null // première erreur, si aucune phrase n’a pu être lue
    this.reading = null
    if (voice?.engine === 'ship') window.api.tts.ship.warm()
  }

  push(textDelta) {
    if (this.cancelled) return
    this.buffer += textDelta
    // Extrait toutes les phrases complètes du buffer.
    const regex = /[^.!?…\n]*[.!?…\n]+/g
    let match
    let lastIndex = 0
    while ((match = regex.exec(this.buffer))) {
      const sentence = match[0].trim()
      lastIndex = regex.lastIndex
      if (sentence) this._enqueue(sentence)
    }
    this.buffer = this.buffer.slice(lastIndex)
  }

  // À appeler à la fin du stream : envoie le reste non terminé par une ponctuation.
  flush() {
    const rest = this.buffer.trim()
    this.buffer = ''
    if (rest) this._enqueue(rest)
  }

  _enqueue(text) {
    if (this.cancelled) return
    this.queue.push(
      prepareSpeech(text, this.voice).catch((error) => {
        this.failure ??= error
        return null
      })
    )
    if (!this.draining) this.reading = this._drain()
  }

  async _drain() {
    this.draining = true
    while (this.queue.length) {
      const res = await this.queue.shift()
      if (this.cancelled) break
      if (res) this.played++
      if (typeof res === 'string') await this._play(res)
      else if (res) await playLocal(res).catch(() => {})
    }
    this.draining = false
  }

  _play(dataUrl) {
    speechEvents.dispatchEvent(new Event('start'))
    return new Promise((resolve) => {
      const audio = new Audio(dataUrl)
      this.current = audio
      routeForLipSync(audio)
      const done = () => {
        if (this.current === audio) this.current = null
        resolve()
      }
      audio.onended = done
      audio.onerror = done
      audio.play().catch(done)
    })
  }

  cancel() {
    this.cancelled = true
    if (this.voice?.engine === 'ship') window.api.tts.ship.cancel()
    if (this === activeStream) localReading?.cancel()
    this.queue = []
    if (this.current) {
      this.current.pause()
      this.current.src = ''
      this.current = null
    }
  }
}

export function startStream(voice) {
  stopSpeech()
  activeStream = new SpeechStream(voice)
  return activeStream
}
