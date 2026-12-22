// Transcription en ligne, seul moteur de reconnaissance vocale de Lira. Reçoit un WAV 16 kHz mono déjà décodé côté renderer, l'envoie au service
// choisi, renvoie le texte. WAV = format accepté partout.

const DEFAULT_MODELS = {
  groq: 'whisper-large-v3-turbo',
  openai: 'whisper-1',
  openrouter: 'google/gemini-2.0-flash-001'
}

// Les API Whisper attendent un code langue ISO-639-1 ; nos langues sont stockées
// en nom anglais minuscule. Map des plus courantes (sinon : détection auto).
const ISO = {
  french: 'fr',
  english: 'en',
  spanish: 'es',
  german: 'de',
  italian: 'it',
  portuguese: 'pt'
}

// Endpoint compatible OpenAI /audio/transcriptions (OpenAI, Groq, custom).
async function viaWhisperApi(wavBuffer, { url, key, model, language, signal }) {
  const form = new FormData()
  form.append('file', new Blob([wavBuffer], { type: 'audio/wav' }), 'audio.wav')
  form.append('model', model)
  if (language && ISO[language]) form.append('language', ISO[language])
  form.append('response_format', 'json')
  const res = await fetch(url, {
    method: 'POST',
    signal,
    headers: { Authorization: `Bearer ${key}` },
    body: form
  })
  if (!res.ok) throw new Error(`Transcription refusée (HTTP ${res.status}). Vérifie Réglages → Micro.`)
  const json = await res.json()
  return (json.text || '').trim()
}

// OpenRouter : pas d'endpoint de transcription dédié → on envoie l'audio à un
// modèle multimodal (Gemini…) via chat/completions et on lui demande de transcrire.
async function viaOpenRouter(wavBuffer, { key, model, language, signal }) {
  const b64 = Buffer.from(wavBuffer).toString('base64')
  const langHint = language ? ` La langue parlée est : ${language}.` : ''
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`,
      'HTTP-Referer': 'https://liraos.local',
      'X-Title': 'LiraOS'
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: `Transcris cet audio mot pour mot. Réponds UNIQUEMENT avec la transcription, sans aucun commentaire ni guillemets.${langHint}`
            },
            { type: 'input_audio', input_audio: { data: b64, format: 'wav' } }
          ]
        }
      ]
    })
  })
  if (!res.ok) throw new Error(`Transcription refusée (HTTP ${res.status}). Vérifie Réglages → Micro.`)
  const json = await res.json()
  return (json?.choices?.[0]?.message?.content || '').trim()
}

export async function transcribeCloud(wavBuffer, settings) {
  try {
    return await requestTranscript(wavBuffer, settings, AbortSignal.timeout(60000))
  } catch (error) {
    if (error.name === 'TimeoutError') throw Error('Transcription trop lente. Réessaie au micro.')
    if (error instanceof TypeError || error instanceof SyntaxError)
      throw Error('Transcription indisponible. Vérifie Réglages → Micro.')
    throw error
  }
}

async function requestTranscript(wavBuffer, settings, signal) {
  const stt = settings.stt || {}
  const model = stt.cloudModel || DEFAULT_MODELS[stt.provider] || ''
  const language = stt.language || ''
  switch (stt.provider) {
    case 'groq':
      if (!stt.groqKey) throw new Error('Clé API Groq manquante.')
      return viaWhisperApi(wavBuffer, {
        url: 'https://api.groq.com/openai/v1/audio/transcriptions',
        key: stt.groqKey,
        model,
        language,
        signal
      })
    case 'openai':
      if (!settings.apiKeys?.openai) throw new Error('Clé API OpenAI manquante.')
      return viaWhisperApi(wavBuffer, {
        url: 'https://api.openai.com/v1/audio/transcriptions',
        key: settings.apiKeys.openai,
        model,
        language,
        signal
      })
    case 'openrouter':
      if (!settings.apiKeys?.openrouter) throw new Error('Clé API OpenRouter manquante.')
      return viaOpenRouter(wavBuffer, { key: settings.apiKeys.openrouter, model, language, signal })
    case 'custom': {
      const base = (stt.customUrl || '').replace(/\/$/, '')
      if (!base) throw new Error("URL de l'endpoint personnalisé manquante.")
      if (!stt.customKey) throw new Error('Clé API personnalisée manquante.')
      return viaWhisperApi(wavBuffer, {
        url: `${base}/audio/transcriptions`,
        key: stt.customKey,
        model: model || 'whisper-1',
        language,
        signal
      })
    }
    default:
      throw new Error(`Moteur STT cloud inconnu : ${stt.provider}`)
  }
}
