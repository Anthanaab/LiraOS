// Ce catalogue ne reçoit aucune mesure. Les cinq variantes du bouclier
// sont toujours préparées ensemble, y compris si aucun vaisseau n'est connecté.
export const styles = {
  friendly: {
    name: 'Complice · familier',
    recharge: 'Nos boucliers reprennent des forces.',
    hydrogen: 'On commence à manquer d’hydrogène. Je te conseille une escale.',
    quantum: 'Il nous reste peu de carburant quantique. On fait le plein avant le prochain saut ?',
    shield: 'Attention, le bouclier {face} faiblit !',
    gear: 'Train sorti. À toi de poser ce bel oiseau.',
    link: 'Je te retrouve ! La liaison est rétablie.'
  },
  officer: {
    name: 'Officier de bord · militaire',
    recharge: 'Commandant, recharge des boucliers engagée.',
    hydrogen: 'Commandant, la réserve d’hydrogène est faible.',
    quantum: 'Commandant, je recommande un ravitaillement en carburant quantique.',
    shield: 'Alerte, bouclier {face} sous le seuil de sécurité.',
    gear: 'Train d’atterrissage déployé, Commandant.',
    link: 'Télémétrie rétablie, Commandant.'
  },
  calm: {
    name: 'Calme',
    hydrogen: 'Notre réserve d’hydrogène baisse. Prévoyons une escale.',
    quantum: 'Pensons au carburant quantique avant le prochain saut.',
    shield: 'Le bouclier {face} est faible.',
    recharge: 'Les boucliers se rechargent.',
    gear: 'Le train est sorti. Approche en douceur.',
    link: 'Nous avons retrouvé la liaison.'
  },
  technical: {
    name: 'Technique',
    hydrogen: 'Hydrogène sous le seuil de réserve.',
    quantum: 'Carburant quantique sous le seuil de réserve.',
    shield: 'Bouclier {face}. Seuil bas atteint.',
    recharge: 'Charge globale des boucliers en hausse.',
    gear: 'Train déployé. Position confirmée.',
    link: 'Flux de télémétrie rétabli.'
  },
  brief: {
    name: 'Concise',
    recharge: 'Boucliers en recharge.',
    hydrogen: 'Hydrogène faible.',
    quantum: 'Réserve quantique faible.',
    shield: 'Bouclier {face} faible.',
    gear: 'Train sorti.',
    link: 'Liaison rétablie.'
  }
}

export const shieldFaces = ['avant', 'arrière', 'gauche', 'droit', 'global']
const keys = ['hydrogen', 'quantum', 'shield', 'gear', 'link', 'recharge']

export function personaOptions(saved) {
  const style = Object.hasOwn(styles, saved?.style) ? saved.style : 'friendly'
  const lines = Object.fromEntries(
    keys.map((key) => [
      key,
      typeof saved?.lines?.[key] === 'string' ? saved.lines[key].slice(0, 120) : styles[style][key]
    ])
  )
  const variants = Object.fromEntries(
    keys.map((key) => {
      const savedLines = saved?.variants?.[key]
      return [
        key,
        Array.isArray(savedLines)
          ? savedLines
              .filter((v) => typeof v === 'string')
              .slice(0, 5)
              .map((v) => v.slice(0, 120))
          : []
      ]
    })
  )
  return {
    usePersona: saved?.usePersona === true,
    includeLevel: saved?.includeLevel === true,
    style,
    lines,
    variants
  }
}

export function clipKey(key, face, index = 0) {
  const name = key === 'shield' ? 'shield-' + face : key
  return index ? name + '-v' + index : name
}

// Chaque type d'alerte avance indépendamment. Les essais ne touchent pas au compteur.
export function pickClip(options, positions, notice, preview) {
  const { key, face } = notice
  const index = preview ?? positions.get(key) ?? 0
  if (preview == null) positions.set(key, (index + 1) % (1 + options.variants[key].length))
  return clipKey(key, face, index)
}

// Les packs Edge existants restent utilisables tant que la nouvelle annonce est désactivée.
export function scriptFor(options, withRecharge = false, faceName = (face) => face) {
  const lines = {}
  for (const key of keys) {
    if (!withRecharge && key === 'recharge') continue
    const primary = options.lines[key].trim() || styles[options.style][key]
    const phrases = [primary, ...options.variants[key].map((v) => v.trim())]
    const unique = new Set(phrases.map((v) => v.normalize('NFC').toLowerCase()))
    if (unique.has('') || unique.size !== phrases.length) return null
    for (const [index, text] of phrases.entries()) {
      for (const face of key === 'shield' ? shieldFaces : ['']) {
        const line = key === 'shield' ? text.replaceAll('{face}', faceName(face)) : text
        if (/[{}]/.test(line)) return null
        lines[clipKey(key, face, index)] = line
      }
    }
  }
  return lines
}
const validAudio = (url) =>
  typeof url === 'string' && /^data:audio\/(?:mp3|mpeg|wav);base64,[a-z0-9+/]+=*$/i.test(url)
export function matchingPack(pack, voice, script, clean) {
  if (!script || !pack || pack.voice !== voice || pack.clean !== clean) return false
  if (Object.keys(pack.script || {}).length !== Object.keys(script).length) return false
  return Object.entries(script).every(
    ([key, text]) => pack.script?.[key] === text && validAudio(pack.clips?.[key])
  )
}

// Uniquement à la demande depuis le bouton de préparation. Aucune synthèse en vol.
export async function makePack({ voice, script, clean, previous }, speak, signal, progress) {
  if (typeof voice !== 'string' || !voice || !script) throw Error('Préparation Edge indisponible.')
  const clips = {}
  const audio = new Map()
  // Un changement de réplique ne renvoie pas les textes déjà enregistrés.
  if (previous?.voice === voice && previous.clean === clean) {
    const requested = new Set(Object.values(script))
    for (const [key, text] of Object.entries(previous.script || {})) {
      if (requested.has(text) && validAudio(previous.clips?.[key])) audio.set(text, previous.clips[key])
    }
  }
  const total = new Set(Object.values(script)).size
  for (const [key, text] of Object.entries(script)) {
    signal.throwIfAborted()
    if (!audio.has(text)) {
      const result = await speak(text, voice)
      signal.throwIfAborted()
      if (!result?.ok || !validAudio(result.dataUrl)) {
        throw Error(
          result?.error?.includes('403')
            ? 'Edge TTS a refusé la connexion (403). Réessaie dans une minute.'
            : 'Préparation impossible. Vérifie la voix et la connexion.'
        )
      }
      audio.set(text, result.dataUrl)
      progress(audio.size, total)
    }
    clips[key] = audio.get(text)
  }
  return { voice, script, clean, clips }
}
