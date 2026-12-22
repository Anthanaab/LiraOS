import { float32ToWav } from './mic.js'
import { loadSTT, transcribe } from './stt.js'

const providers = {
  groq: 'Groq',
  openai: 'OpenAI',
  openrouter: 'OpenRouter',
  custom: 'ton serveur personnalisé'
}

export function localMic(stt) {
  return !stt?.provider || stt.provider === 'local'
}

export function micLabel(stt, t) {
  if (localMic(stt)) return t('Whisper local')
  return t('Audio envoyé à {service}', { service: t(providers[stt.provider] || 'ton service de transcription') })
}

// Le Deck prépare le moteur local avant la prise. En ligne, aucun worker Whisper.
export async function prepareMic(stt, onProgress) {
  if (localMic(stt)) await loadSTT(stt.model, stt.acceleration || 'auto', onProgress)
}

export async function dictate(audio, stt, { prepared, onProgress, current, deck } = {}) {
  if (localMic(stt)) {
    if (!prepared) await prepareMic(stt, onProgress)
    if (current && !current()) return ''
    return transcribe(audio, {
      model: stt.model,
      language: stt.language || undefined,
      accel: stt.acceleration || 'auto'
    })
  }
  if (current && !current()) return ''
  // La clé, l’URL et le modèle proviennent des réglages enregistrés côté main.
  const result = await window.api.stt.transcribeCloud(float32ToWav(audio), {
    provider: stt.provider,
    deck: !!deck
  })
  if (!result?.ok) throw Error(result?.error || 'Transcription indisponible. Vérifie Réglages → Micro.')
  return (result.text || '').trim()
}
