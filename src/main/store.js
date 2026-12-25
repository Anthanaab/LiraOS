import { cleanSettings } from './commands.js'
import { applySettingsPatch } from '../shared/settingsPatch.js'
import { onlineStt } from '../shared/stt.js'
import { app, safeStorage } from 'electron'
import { join } from 'path'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'

// Persistance simple en JSON dans le dossier userData de l'app.
// Pas de SQLite pour le MVP : un fichier par type de donnée, lisible et portable.

// --- Chiffrement des secrets (clés API) au repos ---------------------------
// safeStorage chiffre via le compte Windows (DPAPI) : pas de mot de passe à
// retenir, illisible si le settings.json est copié sur une autre machine/compte.
// On préfixe les valeurs chiffrées pour les distinguer du clair (migration douce).
const ENC_PREFIX = 'enc:v1:'

function canEncrypt() {
  try {
    return safeStorage.isEncryptionAvailable()
  } catch {
    return false
  }
}

function encryptStr(plain) {
  if (!plain || typeof plain !== 'string') return plain
  if (plain.startsWith(ENC_PREFIX)) return plain // déjà chiffré
  if (!canEncrypt()) return plain
  try {
    return ENC_PREFIX + safeStorage.encryptString(plain).toString('base64')
  } catch {
    return plain
  }
}

function decryptStr(val) {
  if (!val || typeof val !== 'string' || !val.startsWith(ENC_PREFIX)) return val
  if (!canEncrypt()) return '' // impossible de déchiffrer (autre compte) : on masque
  try {
    return safeStorage.decryptString(Buffer.from(val.slice(ENC_PREFIX.length), 'base64'))
  } catch {
    return ''
  }
}

// Applique fn à chaque champ secret connu (mute l'objet passé : cloner avant).
function transformSecrets(s, fn) {
  if (!s || typeof s !== 'object') return s
  if (s.apiKeys && typeof s.apiKeys === 'object') {
    for (const k of Object.keys(s.apiKeys)) s.apiKeys[k] = fn(s.apiKeys[k])
  }
  if (s.uex && typeof s.uex === 'object') s.uex.apiKey = fn(s.uex.apiKey)
  if (s.starFleet && typeof s.starFleet === 'object') {
    s.starFleet.accessToken = fn(s.starFleet.accessToken)
    s.starFleet.refreshToken = fn(s.starFleet.refreshToken)
  }
  if (s.webSearch && typeof s.webSearch === 'object') s.webSearch.apiKey = fn(s.webSearch.apiKey)
  if (s.image && typeof s.image === 'object') {
    s.image.customKey = fn(s.image.customKey)
    s.image.sdAuth = fn(s.image.sdAuth)
  }
  if (s.stt && typeof s.stt === 'object') {
    s.stt.groqKey = fn(s.stt.groqKey)
    s.stt.customKey = fn(s.stt.customKey)
  }
  if (s.spotify && typeof s.spotify === 'object') {
    // clientId reste en clair (public pour une app PKCE) ; on chiffre les tokens.
    s.spotify.accessToken = fn(s.spotify.accessToken)
    s.spotify.refreshToken = fn(s.spotify.refreshToken)
  }
  if (s.hue && typeof s.hue === 'object') {
    s.hue.username = fn(s.hue.username) // clé d'app du pont Hue
  }
  if (s.homeAssistant && typeof s.homeAssistant === 'object') {
    s.homeAssistant.token = fn(s.homeAssistant.token) // jeton longue durée HA
  }
  return s
}

function dataDir() {
  const dir = join(app.getPath('userData'), 'data')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  return dir
}

function filePath(name) {
  return join(dataDir(), `${name}.json`)
}

function read(name, fallback) {
  try {
    const p = filePath(name)
    if (!existsSync(p)) return fallback
    return JSON.parse(readFileSync(p, 'utf-8'))
  } catch (err) {
    console.error(`[store] lecture ${name} échouée :`, err)
    return fallback
  }
}

function write(name, value) {
  try {
    writeFileSync(filePath(name), JSON.stringify(value, null, 2), 'utf-8')
    return true
  } catch (err) {
    console.error(`[store] écriture ${name} échouée :`, err)
    return false
  }
}

const DEFAULT_SETTINGS = {
  onboarded: false, // true une fois le wizard de 1er lancement terminé
  language: 'fr', // langue de l'interface : 'fr' | 'en'
  sttNotice: false, // true si l'ancien Whisper local était utilisé : bandeau à afficher
  provider: 'openrouter', // openrouter | anthropic | openai | ollama
  apiKeys: {
    openrouter: '',
    anthropic: '',
    openai: ''
  },
  ollamaUrl: 'http://localhost:11434',
  model: '', // aucun modèle préréglé : à choisir au premier lancement
  contextLimit: 30, // nb max de messages envoyés à l'IA (0 = illimité)
  maxTokens: 0, // limite de tokens par réponse (0 = défaut du fournisseur)
  userAvatar: '', // data URL ou vide
  userName: '', // nom de l'utilisateur (remplace {{user}})
  userPersona: '', // description du personnage de l'utilisateur, injectée dans le contexte
  chatBackground: '', // image de fond du chat (data URL) ou vide
  chatBackgroundDim: 70, // voile sombre par-dessus le fond, en % (lisibilité)
  autoOpenCharPanel: true, // ouvre le panneau du perso quand une réponse arrive
  voice: {
    engine: 'edge', // edge | windows | ship
    shipVoice: 'ordinateur', // voix de vaisseau, voir shared/shipVoice.js
    windowsVoice: '',
    windowsRate: 1,
    enabled: false, // lecture auto des réponses
    streaming: true, // commence à parler dès la 1re phrase, sans attendre la fin
    cleanMarkdown: true, // ne pas lire les symboles markdown (* _ # ...) à voix haute
    name: 'fr-FR-DeniseNeural'
  },
  stt: {
    provider: '', // groq | openai | openrouter | custom ; vide = micro à configurer
    language: 'french', // nom anglais minuscule, ou '' pour détection auto
    cloudModel: '', // modèle de transcription ; vide = défaut selon le provider
    groqKey: '', // clé API Groq (Whisper turbo, rapide + niveau gratuit)
    customUrl: '', // (custom) base de l'endpoint compatible OpenAI
    customKey: '', // (custom) clé API
    pushToTalkKey: 'F2', // (déprécié) ancien Push-to-Talk fenêtre
    device: '', // micro choisi ; vide = celui de Windows
    hold: false,
    globalKey: '', // raccourci micro, marche même en jeu — ex. 'Alt+Q'
    autoSend: true, // envoyer automatiquement après la dictée
    beeps: true // bips d'activation/désactivation du micro
  },
  // Intégration UEX Corp (Star Citizen). Chacun met sa propre clé API.
  uex: {
    enabled: false,
    apiKey: ''
  },
  // Star Citizen Wiki, actus et état des serveurs : ni compte ni clé.
  starCitizenWiki: {
    enabled: false
  },
  // Star Fleet : flotte et commerce de la corporation. Les changements sont facultatifs.
  starFleet: {
    enabled: false,
    url: '', // adresse de l'API, saisie par l'utilisateur
    server: '', // adresse à laquelle appartient la session ci-dessous
    write: false, // changements autorisés à la connexion (chacun reste à confirmer)
    account: '', // pseudo et corporation, pour l'affichage
    accessToken: '', // chiffré au repos
    refreshToken: '' // chiffré au repos, change à chaque renouvellement
  },
  // Recherche web (via Tavily) : l'IA peut chercher des infos à jour.
  webSearch: {
    enabled: false,
    apiKey: '',
    maxResults: 5
  },
  // Spotify (OAuth PKCE) : l'IA peut contrôler la musique (Premium requis).
  spotify: {
    enabled: false,
    clientId: '', // Client ID de l'app Spotify de l'utilisateur (developer.spotify.com)
    accessToken: '', // token d'accès courant (chiffré au repos, rafraîchi auto)
    refreshToken: '', // token de rafraîchissement (chiffré au repos)
    expiresAt: 0 // timestamp d'expiration de l'access token
  },
  // Philips Hue : contrôle local des lumières (l'IA pilote via control_lights).
  hue: {
    enabled: false,
    bridgeIp: '', // IP du pont Hue sur le réseau local
    username: '', // clé d'app générée à la liaison (chiffrée au repos)
    scheme: 'http' // 'http' (ponts anciens) ou 'https' (Bridge Pro) — détecté à la liaison
  },
  // Home Assistant : contrôle de toute la domotique (l'IA pilote via home_assistant).
  homeAssistant: {
    enabled: false,
    url: '', // ex. http://homeassistant.local:8123 ou http://192.168.x.x:8123
    token: '' // jeton d'accès longue durée (chiffré au repos)
  },
  // Génération d'images (commande /image + outil IA).
  image: {
    enabled: true,
    provider: 'openrouter', // openrouter | openai | custom | sd
    model: 'google/gemini-2.5-flash-image',
    // Modèle LLM (du provider de chat) dédié à l'appel de l'outil generate_image.
    // Vide = laisse le modèle de chat principal gérer l'appel. Utile si le modèle
    // principal appelle mal les outils : un modèle fiable rattrape la génération.
    toolModel: '',
    size: '1024x1024',
    customUrl: '',
    customKey: '',
    // Backend Stable Diffusion (AUTOMATIC1111 / Forge)
    sdUrl: 'http://localhost:7860',
    sdSteps: 25,
    sdCfg: 7,
    sdSampler: 'Euler a',
    sdScheduler: '', // vide = scheduler par défaut du backend (Forge : Automatic)
    sdNegative: '',
    sdExtraPrompt: '', // LoRAs / tags qualité ajoutés à chaque image
    sdAuth: '' // optionnel "user:pass" si --api-auth
  },
  // Outils HTTP personnalisés définis par l'utilisateur.
  tools: [],
  // Commandes vocales : mot-clé -> action.
  commands: [],
  commandsConfirm: true, // l'IA confirme/réagit en personnage après une commande
  commandsConfirmTokens: 80, // limite de tokens de la confirmation (réponse courte)
  // Réponses rapides (boutons au-dessus de la saisie).
  quickReplies: [],
  // Règles regex : transforment l'affichage et/ou le contexte envoyé à l'IA.
  regexRules: [],
  // Bibliothèques de lore partagées : { id, name, entries:[{id,enabled,constant,keys,content}] }
  // Attachables à un ou plusieurs personas (via persona.lorebookIds).
  lorebooks: [],
  personas: [
    {
      id: 'lira',
      name: 'LIRA',
      avatar: '', // data URL ou vide
      systemPrompt: '', // aucune personnalité préréglée : à définir par l'utilisateur
      firstMessage: 'Systèmes en ligne.',
      lore: '', // lore général, toujours injecté dans le contexte
      loreEntries: [], // World Info : entrées déclenchées par mots-clés
      voiceName: '' // vide = utilise la voix globale
    }
  ],
  activePersonaId: 'lira'
}

// Champs garantis sur chaque persona (complète les anciennes données).
const PERSONA_DEFAULTS = {
  id: '',
  name: 'Assistant',
  avatar: '',
  systemPrompt: '',
  firstMessage: '',
  lore: '',
  loreEntries: [],
  lorebookIds: [], // bibliothèques de lore partagées attachées à ce perso
  expressions: {}, // { emotionKey: dataUrl } — images d'expression du perso
  emotions: [], // liste d'émotions custom [{key,label}] ; vide = liste par défaut
  live2dModel: '', // chemin absolu d'un modèle Live2D (.model3.json) — prioritaire sur l'image
  live2dScale: 1, // facteur d'échelle d'affichage du modèle Live2D
  voiceName: '',
  shipVoice: '', // vide = voix de vaisseau globale
  imagePositive: '', // ajout au prompt SD pour ce perso (ex. <lora:perso:0.8>, traits)
  imageNegative: '', // ajout au prompt négatif SD pour ce perso
  // Paramètres de génération PROPRES à ce perso (curseurs). Neutres par défaut.
  temperature: 1, // 0 = déterministe, ↑ = créatif (Anthropic plafonné à 1)
  topP: 1, // nucleus sampling (1 = désactivé)
  frequencyPenalty: 0, // réduit les répétitions (OpenAI-compat)
  presencePenalty: 0 // pousse vers de nouveaux sujets (OpenAI-compat)
}

export function getSettings() {
  const stored = read('settings', {})
  const merged = {
    ...DEFAULT_SETTINGS,
    ...stored,
    apiKeys: { ...DEFAULT_SETTINGS.apiKeys, ...(stored.apiKeys || {}) },
    voice: { ...DEFAULT_SETTINGS.voice, ...(stored.voice || {}) },
    stt: { ...DEFAULT_SETTINGS.stt, ...(stored.stt || {}) },
    uex: { ...DEFAULT_SETTINGS.uex, ...(stored.uex || {}) },
    starCitizenWiki: { ...DEFAULT_SETTINGS.starCitizenWiki, ...(stored.starCitizenWiki || {}) },
    starFleet: { ...DEFAULT_SETTINGS.starFleet, ...(stored.starFleet || {}) },
    webSearch: { ...DEFAULT_SETTINGS.webSearch, ...(stored.webSearch || {}) },
    spotify: { ...DEFAULT_SETTINGS.spotify, ...(stored.spotify || {}) },
    hue: { ...DEFAULT_SETTINGS.hue, ...(stored.hue || {}) },
    homeAssistant: { ...DEFAULT_SETTINGS.homeAssistant, ...(stored.homeAssistant || {}) },
    image: { ...DEFAULT_SETTINGS.image, ...(stored.image || {}) },
    tools: Array.isArray(stored.tools) ? stored.tools : [],
    commands: Array.isArray(stored.commands) ? stored.commands : [],
    quickReplies: Array.isArray(stored.quickReplies) ? stored.quickReplies : [],
    regexRules: Array.isArray(stored.regexRules) ? stored.regexRules : [],
    lorebooks: Array.isArray(stored.lorebooks) ? stored.lorebooks : []
  }

  // Migration : ancien persona unique -> tableau de personas.
  if (!Array.isArray(merged.personas) || merged.personas.length === 0) {
    merged.personas = stored.persona
      ? [{ ...PERSONA_DEFAULTS, id: 'lira', ...stored.persona }]
      : DEFAULT_SETTINGS.personas.map((p) => ({ ...p }))
  }
  // Complète chaque persona et garantit un id.
  merged.personas = merged.personas.map((p, i) => ({
    ...PERSONA_DEFAULTS,
    ...p,
    id: p.id || `persona-${i}`
  }))
  // Active valide.
  if (!merged.activePersonaId || !merged.personas.some((p) => p.id === merged.activePersonaId)) {
    merged.activePersonaId = merged.personas[0].id
  }
  delete merged.persona // on ne garde plus l'ancien format
  // Déchiffre les secrets pour usage en mémoire (le fichier reste chiffré).
  transformSecrets(merged, decryptStr)
  // Migration : un utilisateur déjà configuré (clé ou modèle) ne revoit pas le wizard.
  if (stored.onboarded === undefined) {
    const hasKey = Object.values(merged.apiKeys).some(Boolean) || merged.provider === 'ollama'
    merged.onboarded = !!(hasKey || merged.model)
  }
  return onlineStt(cleanSettings(merged))
}

function store(settings) {
  const merged = onlineStt(cleanSettings(settings))
  // Clone + chiffre les secrets uniquement pour l'écriture sur disque.
  const onDisk = structuredClone(merged)
  transformSecrets(onDisk, encryptStr)
  if (!write('settings', onDisk)) throw new Error('Enregistrement des réglages impossible sur ce PC.')
  return merged // renvoie le clair pour l'UI
}

export function setSettings(next) {
  return store({ ...getSettings(), ...next })
}

// Fusionne les seules valeurs changées par un écran (voir settingsPatch.js).
export function patchSettings(patch) {
  return store(applySettingsPatch(getSettings(), patch))
}

// --- Export / import de toute la config (transfert vers une autre machine) ---
// On exporte les réglages EN CLAIR (secrets déchiffrés) : les clés API sont
// chiffrées par machine (DPAPI), donc incopiables telles quelles. À l'import,
// setSettings les re-chiffre pour la machine cible. ⚠️ Le fichier contient donc
// les clés API en clair — à garder en lieu sûr.
export function exportAllToFile(filePath) {
  const settings = getSettings() // déchiffré
  const payload = {
    app: 'LiraOS',
    type: 'settings-export',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings,
    conversations: readConvMap()
  }
  writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf-8')
}

export function importAllFromFile(filePath) {
  const data = JSON.parse(readFileSync(filePath, 'utf-8'))
  if (!data || data.app !== 'LiraOS' || data.type !== 'settings-export') {
    throw new Error('Fichier de configuration LiraOS non reconnu.')
  }
  if (data.settings && typeof data.settings === 'object') {
    const s = { ...data.settings }
    setSettings(s) // re-chiffre les secrets pour cette machine
  }
  if (data.conversations && typeof data.conversations === 'object' && !Array.isArray(data.conversations)) {
    write('history', data.conversations)
  }
}

export function getActivePersona(settings = getSettings()) {
  return (
    settings.personas.find((p) => p.id === settings.activePersonaId) || settings.personas[0]
  )
}

// Historique multi-conversations :
// { [personaId]: { activeId, conversations: [{ id, title, messages, updatedAt }] } }
function convId() {
  return 'conv-' + Date.now().toString(36) + Math.floor(Math.random() * 1000)
}

function readConvMap() {
  let all = read('history', {})
  if (Array.isArray(all)) all = {} // très ancien format global : on repart proprement
  if (!all || typeof all !== 'object') return {}
  // Migration de l'ancien format { personaId: messages[] } -> multi-conversations.
  let changed = false
  for (const [pid, val] of Object.entries(all)) {
    if (Array.isArray(val)) {
      const id = 'conv-default'
      all[pid] = {
        activeId: id,
        conversations: [{ id, title: 'Conversation', messages: val, updatedAt: 0 }]
      }
      changed = true
    }
  }
  if (changed) write('history', all)
  return all
}

function ensurePersona(all, personaId) {
  const rec = all[personaId]
  if (!rec || !Array.isArray(rec.conversations) || rec.conversations.length === 0) {
    const id = convId()
    all[personaId] = {
      activeId: id,
      conversations: [{ id, title: 'Nouvelle conversation', messages: [], updatedAt: Date.now() }]
    }
  } else if (!rec.conversations.some((c) => c.id === rec.activeId)) {
    rec.activeId = rec.conversations[0].id
  }
  return all[personaId]
}

function metaList(rec) {
  return {
    activeId: rec.activeId,
    list: rec.conversations.map((c) => ({ id: c.id, title: c.title, updatedAt: c.updatedAt }))
  }
}

export function convList(personaId) {
  const all = readConvMap()
  const rec = ensurePersona(all, personaId)
  write('history', all)
  return metaList(rec)
}

export function convMessages(personaId, cid) {
  const all = readConvMap()
  const conv = all[personaId]?.conversations.find((c) => c.id === cid)
  return conv ? conv.messages : []
}

export function convSaveMessages(personaId, cid, messages) {
  const all = readConvMap()
  const rec = ensurePersona(all, personaId)
  const conv = rec.conversations.find((c) => c.id === cid)
  if (conv) {
    conv.messages = messages
    conv.updatedAt = Date.now()
    if (!conv.title || conv.title === 'Nouvelle conversation') {
      const firstUser = messages.find((m) => m.role === 'user')
      if (firstUser) conv.title = firstUser.content.slice(0, 40)
    }
    write('history', all)
  }
  return messages
}

export function convCreate(personaId) {
  const all = readConvMap()
  ensurePersona(all, personaId)
  const id = convId()
  all[personaId].conversations.unshift({
    id,
    title: 'Nouvelle conversation',
    messages: [],
    updatedAt: Date.now()
  })
  all[personaId].activeId = id
  write('history', all)
  return metaList(all[personaId])
}

export function convRename(personaId, cid, title) {
  const all = readConvMap()
  const conv = all[personaId]?.conversations.find((c) => c.id === cid)
  if (conv) {
    conv.title = title
    write('history', all)
  }
  return true
}

export function convDelete(personaId, cid) {
  const all = readConvMap()
  const rec = ensurePersona(all, personaId)
  rec.conversations = rec.conversations.filter((c) => c.id !== cid)
  if (rec.conversations.length === 0) {
    const id = convId()
    rec.conversations.push({ id, title: 'Nouvelle conversation', messages: [], updatedAt: Date.now() })
    rec.activeId = id
  } else if (rec.activeId === cid) {
    rec.activeId = rec.conversations[0].id
  }
  write('history', all)
  return metaList(rec)
}

export function convSetActive(personaId, cid) {
  const all = readConvMap()
  const rec = all[personaId]
  if (rec?.conversations.some((c) => c.id === cid)) {
    rec.activeId = cid
    write('history', all)
  }
  return true
}
