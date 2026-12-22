import { float32ToWav } from './mic.js'
import { micReady, sttServices } from '../../../shared/stt.js'

export { micReady }
export const noService = 'Choisis un service de transcription dans Réglages → Micro.'

export function micLabel(stt, t) {
  if (!micReady(stt)) return t('Aucun service de transcription choisi')
  return t('Audio envoyé à {service}', { service: t(sttServices[stt.provider]) })
}

export async function dictate(audio, stt, { current } = {}) {
  if (current && !current()) return ''
  if (!micReady(stt)) throw Error(noService)
  // La clé, l’URL et le modèle proviennent des réglages enregistrés côté main.
  const result = await window.api.stt.transcribeCloud(float32ToWav(audio), {
    provider: stt.provider
  })
  if (!result?.ok) throw Error(result?.error || 'Transcription indisponible. Vérifie Réglages → Micro.')
  return (result.text || '').trim()
}
