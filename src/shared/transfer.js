// Passage des cockpits de LiraOS à Lira Deck. LiraOS écrit un fichier sur le PC,
// Lira Deck le propose à l'ouverture. Ce module est identique dans les deux dépôts.
export const transferFolder = 'Lira Deck transfert'
export const transferFile = 'cockpits.json'
const type = 'lira-deck-transfer'

// Dispositions, affichage, phrases vocales et annonces. Rien d'autre ne passe.
const allowed = /^lira-(?:deck|display|role|studio|voice|flight)-[a-z0-9-]{1,120}$|^lira-auto-actions$/i
export const transferable = (key) => typeof key === 'string' && allowed.test(key)

// Dans LiraOS, ces réglages dépendaient du personnage actif. Lira Deck n'a que Lira.
const perPersona = ['lira-flight-persona-v1-', 'lira-voice-audio-', 'lira-voice-wake-']
export function forLira(storage, personaId) {
  const result = {}
  for (const [key, value] of Object.entries(storage)) {
    if (!transferable(key) || typeof value !== 'string') continue
    const prefix = perPersona.find((name) => key.startsWith(name))
    if (!prefix) result[key] = value
    else if (key === prefix + personaId) result[prefix + 'lira'] = value
  }
  return result
}

export function packTransfer({ storage, revisions, screens, flights, settings, version }) {
  return JSON.stringify({ type, version: 1, from: version, storage, revisions, screens, flights, settings })
}

export function readTransfer(text) {
  const data = JSON.parse(text)
  if (data?.type !== type || data.version !== 1) throw Error('Fichier de transfert non reconnu.')
  const storage = Object.fromEntries(
    Object.entries(data.storage ?? {}).filter(([key, value]) => transferable(key) && typeof value === 'string')
  )
  if (!Object.keys(storage).length) throw Error('Aucun cockpit dans le fichier de transfert.')
  const revisions = (Array.isArray(data.revisions) ? data.revisions : []).filter(
    (row) => Array.isArray(row) && /^[1-8]:\d{1,16}$/.test(row[0]) && Array.isArray(row[1]?.versions)
  )
  const { screens = null, flights = null, settings = null } = data
  return { storage, revisions, screens, flights, settings }
}

// Nombre de cockpits et de phrases, pour que le joueur sache ce qu'il importe.
export function transferSummary({ storage }) {
  let phrases = 0
  try {
    for (const profile of JSON.parse(storage['lira-voice-profiles-v2'] ?? '[]')) phrases += profile.rows.length
  } catch {}
  return {
    cockpits: Object.keys(storage).filter((key) => /^lira-deck-shared-v1-layout2-\d+-profiles$/.test(key)).length,
    phrases
  }
}
