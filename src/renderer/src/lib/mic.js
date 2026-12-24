// Capture micro et conversion de l'audio en Float32 mono 16 kHz pour Whisper.

let captures = 0
export const micBusy = () => captures > 0
// En dessous de ce niveau, la prise ne contient pas de voix.
export const voiceLevel = 0.015

// L’essai des réglages prend la touche micro tant qu’il est au premier plan.
let keyOwner = null
export const micKeyClaimed = () => !!keyOwner?.()
export function claimMicKey(owner) {
  keyOwner = owner
  return () => {
    if (keyOwner === owner) keyOwner = null
  }
}

// Le micro choisi peut être débranché : celui de Windows prend alors le relais.
async function openMic(device) {
  const { mediaDevices } = navigator
  if (device) {
    try {
      return await mediaDevices.getUserMedia({ audio: { deviceId: { exact: device } } })
    } catch (error) {
      if (!['OverconstrainedError', 'NotFoundError'].includes(error.name)) throw error
    }
  }
  return mediaDevices.getUserMedia({ audio: true })
}

// Niveau du micro en direct, de 0 à 1. L’analyse ne démarre que si une barre l’affiche.
function meter(stream) {
  let context, analyser, samples
  return {
    level() {
      if (!context) {
        context = new AudioContext()
        analyser = context.createAnalyser()
        analyser.fftSize = 1024
        samples = new Float32Array(analyser.fftSize)
        context.createMediaStreamSource(stream).connect(analyser)
      }
      analyser.getFloatTimeDomainData(samples)
      return samples.reduce((peak, v) => Math.max(peak, Math.abs(v)), 0)
    },
    close: () => context?.close().catch(() => {})
  }
}

export async function startRecording(device) {
  captures++
  window.dispatchEvent(new Event('lira-mic-start'))
  let stream, sound
  let finished = false
  function release() {
    if (finished) return
    finished = true
    captures--
    sound?.close()
    stream?.getTracks().forEach((t) => t.stop())
  }
  try {
    stream = await openMic(device)
    sound = meter(stream)
    const recorder = new MediaRecorder(stream)
    const chunks = []
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data)
    }
    recorder.addEventListener('stop', release, { once: true })
    recorder.start()
    return {
      name: stream.getAudioTracks()[0]?.label || '',
      level: () => (finished ? 0 : sound.level()),
      stop: () =>
        new Promise((resolve, reject) => {
          recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }))
          try {
            recorder.stop()
          } catch (error) {
            release()
            reject(error)
          }
        })
    }
  } catch (error) {
    release()
    throw error
  }
}

// Convertit une data URL (ex. audio TTS) en Blob, sans fetch (évite la CSP).
export function dataUrlToBlob(dataUrl) {
  const [head, b64] = dataUrl.split(',')
  const mime = head.match(/data:(.*?);base64/)?.[1] || 'application/octet-stream'
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

// Décode un Blob audio en Float32Array mono ré-échantillonné à 16 kHz.
export async function blobToFloat32Mono16k(blob) {
  const arrayBuf = await blob.arrayBuffer()
  const decodeCtx = new AudioContext()
  const decoded = await decodeCtx.decodeAudioData(arrayBuf)
  await decodeCtx.close()

  const targetRate = 16000
  const length = Math.ceil(decoded.duration * targetRate)
  const offline = new OfflineAudioContext(1, length, targetRate)
  const src = offline.createBufferSource()
  src.buffer = decoded
  src.connect(offline.destination)
  src.start()
  const rendered = await offline.startRendering()
  return rendered.getChannelData(0)
}

// Encode un Float32Array mono en fichier WAV PCM 16 bits. Renvoie un ArrayBuffer.
// Format universel accepté par toutes les API de transcription (OpenAI/Groq…).
export function float32ToWav(samples, sampleRate = 16000) {
  const buffer = new ArrayBuffer(44 + samples.length * 2)
  const view = new DataView(buffer)
  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i))
  }
  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + samples.length * 2, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true) // taille du sous-bloc fmt
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, 1, true) // mono
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true) // byte rate
  view.setUint16(32, 2, true) // block align
  view.setUint16(34, 16, true) // bits par échantillon
  writeStr(36, 'data')
  view.setUint32(40, samples.length * 2, true)
  let offset = 44
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true)
    offset += 2
  }
  return buffer
}

// AudioContext PARTAGÉ pour les bips. Un nouveau contexte peut démarrer
// "suspended" en arrière-plan (politique autoplay) et rester muet → l'utilisateur
// n'a plus de repère start/stop quand un jeu est au premier plan. On réutilise un
// seul contexte et on le réveille (resume) avant chaque bip.
let _beepCtx = null
function beepCtx() {
  try {
    if (!_beepCtx) _beepCtx = new (window.AudioContext || window.webkitAudioContext)()
    if (_beepCtx.state === 'suspended') _beepCtx.resume().catch(() => {})
    return _beepCtx
  } catch {
    return null
  }
}

// À appeler sur un vrai geste utilisateur (clic/touche) pour réveiller le
// contexte audio : il reste ensuite actif, y compris quand l'app passe en
// arrière-plan, donc les bips se déclencheront de façon fiable en jeu.
export function warmAudio() {
  beepCtx()
}

// Petit bip synthétisé (pas de fichier audio). 'start' = aigu, 'stop' = grave.
export function beep(kind = 'start') {
  const ctx = beepCtx()
  if (!ctx) return
  try {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = kind === 'start' ? 880 : 440
    const t = ctx.currentTime
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.25, t + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(t)
    osc.stop(t + 0.2)
    // on NE ferme PAS le contexte : on le réutilise (sinon il faut le recréer)
  } catch {
    // audio indisponible : on ignore
  }
}
