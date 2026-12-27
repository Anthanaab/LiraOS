import { micShortcut } from './microphone.js'
import { captureStick } from './sticks.js'
import { keyboardKey } from '../shared/micKey.js'
import { canOpenPath, voiceActionAllowed } from './commands.js'
import { app, shell, BrowserWindow, ipcMain, dialog, session, globalShortcut, Menu, protocol, net, utilityProcess } from 'electron'
import { pathToFileURL } from 'url'
import { join, extname } from 'path'
import { readFileSync, existsSync, writeFileSync } from 'fs'
import {
  getSettings,
  setSettings,
  patchSettings,
  getActivePersona,
  convList,
  convMessages,
  convSaveMessages,
  convCreate,
  convRename,
  convDelete,
  convSetActive,
  exportAllToFile,
  importAllFromFile
} from './store.js'
import { streamChat, listModels } from './llm.js'
import { listVoices, synthesize, cleanForSpeech } from './tts.js'
import { createShipVoice } from './shipVoice.js'
import { model as shipModel } from './shipModel.js'
import { buildTools } from './tools.js'
import { verifyKey } from './uex.js'
import { starFleet } from './starfleet.js'
import { generateImage, listImageModels, listSdOptions, getImageLog, clearImageLog } from './images.js'
import { transcribeCloud } from './stt-cloud.js'
import * as spotify from './spotify.js'
import * as hue from './hue.js'
import * as ha from './ha.js'
import * as gallery from './gallery.js'
import { exportPersona, importPersona } from './persona-io.js'
import { selectLore } from './lore.js'
import { applyRegex } from './regex.js'
import { setupAutoUpdate, checkForUpdatesManual } from './updater.js'

// En dev, isole les données dans un dossier distinct (`…-dev`) pour ne jamais
// partager/écraser celles de la version packagée. Windows ignore la casse, donc
// `liraos` (dev) et `LiraOS` (packagé) seraient sinon le même dossier.
if (process.env.ELECTRON_RENDERER_URL) {
  app.setPath('userData', app.getPath('userData') + '-dev')
}

// Empêche Chromium de suspendre/ralentir le renderer quand la fenêtre est en
// arrière-plan ou OCCULTÉE par un jeu plein écran. Sans ça, le raccourci micro
// global déclenche bien l'événement, mais le renderer occulté ne le traite pas
// (« marche seulement en première fenêtre »). Ces switches sont plus forts que
// `backgroundThrottling: false` (qui ne couvre pas l'occlusion).
app.commandLine.appendSwitch('disable-background-timer-throttling')
app.commandLine.appendSwitch('disable-renderer-backgrounding')
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows')
// Force l'usage du vrai GPU pour WebGL (sinon Electron peut basculer sur un rendu
// logiciel SwiftShader qui casse la compilation des shaders PIXI/Live2D).
app.commandLine.appendSwitch('ignore-gpu-blocklist')

// Schéma custom pour servir les modèles Live2D depuis le disque (contourne les
// restrictions file:// / CORS du renderer). DOIT être déclaré avant app.ready.
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'liramodel',
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true }
  }
])

let mainWindow = null
let activeStream = null // AbortController du stream LLM en cours

// Compteur de tokens/coût de la session (en mémoire, remis à zéro au
// redémarrage ou via usage:reset). Survit à la navigation dans l'UI.
let usageTotals = { prompt: 0, completion: 0, cost: 0, turns: 0, lastP: 0, lastC: 0, lastCost: 0 }
function accumulateUsage(u) {
  usageTotals.lastP = u.prompt || 0
  usageTotals.lastC = u.completion || 0
  usageTotals.lastCost = u.cost || 0
  usageTotals.prompt += u.prompt || 0
  usageTotals.completion += u.completion || 0
  usageTotals.cost += u.cost || 0
  usageTotals.turns += 1
}

function createWindow() {
  // Icône de fenêtre (en dev). En prod, l'exe utilise build/icon.ico.
  const iconPath = join(import.meta.dirname, '../../build/icon.png')

  mainWindow = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 800,
    minHeight: 560,
    show: false,
    backgroundColor: '#0a0e14',
    title: 'LiraOS',
    icon: existsSync(iconPath) ? iconPath : undefined,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.mjs'),
      sandbox: false,
      // Empêche Chromium de ralentir le renderer quand la fenêtre est en
      // arrière-plan (jeu au premier plan) : indispensable pour que le micro
      // et la transcription des commandes vocales continuent de tourner.
      backgroundThrottling: false
    }
  })

  mainWindow.on('ready-to-show', () => mainWindow.show())

  // Les liens web s'ouvrent dans le navigateur, pas dans l'app. Les autres sont ignorés.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    mainWindow.loadFile(join(import.meta.dirname, '../renderer/index.html'))
  }
}

// ---- Raccourci global du micro (bascule ou maintien) ----
let currentGlobalKey = null
let micListener
function sendToRenderer(channel, payload) {
  if (mainWindow && !mainWindow.webContents.isDestroyed()) mainWindow.webContents.send(channel, payload)
}

// Statut renvoyé à l'UI : échec (conflit avec une autre appli) ou joystick débranché.
let globalStatus = { key: '', ok: true, plugged: true }
function tellGlobalStatus(status) {
  globalStatus = { plugged: true, ...status }
  sendToRenderer('stt:globalStatus', globalStatus)
}

function registerGlobalPTT() {
  micListener?.dispose()
  micListener = null
  if (currentGlobalKey) {
    globalShortcut.unregister(currentGlobalKey)
    currentGlobalKey = null
  }
  const key = getSettings().stt?.globalKey
  if (!key) {
    tellGlobalStatus({ key: '', ok: true })
    return
  }
  let ok = false
  try {
    micListener = micShortcut(
      key,
      getSettings().stt?.hold,
      (edge) => sendToRenderer('stt:toggle', edge),
      undefined,
      undefined,
      undefined,
      { onPlugged: (plugged) => micListener && tellGlobalStatus({ key, ok: true, plugged }) }
    )
    if (keyboardKey(key)) ok = globalShortcut.register(key, micListener.press)
  } catch {
    ok = false // accélérateur invalide
  }
  if (ok) currentGlobalKey = key
  // La lecture directe suffit, même si une autre appli a déjà pris le raccourci.
  ok ||= !!micListener?.direct
  tellGlobalStatus({ key, ok, plugged: micListener?.plugged() ?? true })
}

// Résilience (jeux plein écran type Star Citizen) : la registration du raccourci
// global peut être silencieusement perdue. On vérifie régulièrement et on
// ré-enregistre si besoin. Les jeux qui coupent les raccourcis de Windows sont
// couverts par la lecture directe de la touche (voir microphone.js).
function ensureGlobalKeyRegistered() {
  const key = getSettings().stt?.globalKey
  if (!key || !keyboardKey(key)) return
  try {
    if (micListener && !globalShortcut.isRegistered(key)) {
      const ok = globalShortcut.register(key, micListener.press)
      if (ok) {
        currentGlobalKey = key
        tellGlobalStatus({ key, ok: true })
      }
    }
  } catch {
    /* ignore */
  }
}
let globalKeyHeartbeat = null

ipcMain.handle('stt:globalStatus', () => globalStatus)
// Choix d'un bouton de joystick dans les réglages : les appareils ne sont lus que pendant ce choix.
let stopStickCapture = null
function endStickCapture() {
  stopStickCapture?.()
  stopStickCapture = null
}
ipcMain.on('stt:captureStick', (_e, active) => {
  endStickCapture()
  if (!active) return
  try {
    stopStickCapture = captureStick((key) => {
      stopStickCapture = null
      sendToRenderer('stt:stick', key)
    })
  } catch (err) {
    console.error('[micro] joysticks illisibles :', err.message)
  }
})

// ---- IPC : réglages & historique ----
ipcMain.handle('settings:get', () => getSettings())
ipcMain.handle('settings:set', (_e, next) => {
  const merged = setSettings(next)
  registerGlobalPTT() // ré-enregistre si le raccourci global a changé
  return merged
})
// Enregistrement automatique : appelé après chaque pause de saisie, il ne touche
// au raccourci micro que si ses réglages ont changé.
ipcMain.handle('settings:patch', (_e, patch) => {
  const merged = patchSettings(patch)
  if (patch.stt) registerGlobalPTT()
  return merged
})

// Export / import de toute la config (transfert vers une autre machine).
ipcMain.handle('settings:export', async () => {
  try {
    const stamp = new Date().toISOString().slice(0, 10)
    const res = await dialog.showSaveDialog(mainWindow, {
      title: 'Exporter la configuration LiraOS',
      defaultPath: `liraos-config-${stamp}.json`,
      filters: [{ name: 'JSON', extensions: ['json'] }]
    })
    if (res.canceled || !res.filePath) return { ok: false, canceled: true }
    exportAllToFile(res.filePath)
    return { ok: true, path: res.filePath }
  } catch (err) {
    return { ok: false, error: err.message || String(err) }
  }
})
ipcMain.handle('settings:import', async () => {
  try {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: 'Importer une configuration LiraOS',
      filters: [{ name: 'JSON', extensions: ['json'] }],
      properties: ['openFile']
    })
    if (res.canceled || !res.filePaths?.[0]) return { ok: false, canceled: true }
    importAllFromFile(res.filePaths[0])
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err.message || String(err) }
  }
})

ipcMain.handle('conv:list', (_e, personaId) => convList(personaId))
ipcMain.handle('conv:messages', (_e, personaId, cid) => convMessages(personaId, cid))
ipcMain.handle('conv:saveMessages', (_e, personaId, cid, messages) =>
  convSaveMessages(personaId, cid, messages)
)
ipcMain.handle('conv:create', (_e, personaId) => convCreate(personaId))
ipcMain.handle('conv:rename', (_e, personaId, cid, title) => convRename(personaId, cid, title))
ipcMain.handle('conv:delete', (_e, personaId, cid) => convDelete(personaId, cid))
ipcMain.handle('conv:setActive', (_e, personaId, cid) => convSetActive(personaId, cid))

// ---- IPC : synthèse vocale (TTS) ----
ipcMain.handle('tts:voices', async () => {
  try {
    return { ok: true, voices: await listVoices() }
  } catch (err) {
    return { ok: false, error: err.message || String(err) }
  }
})

// Voix de vaisseau : calculées sur ce PC dans un processus séparé.
let shipVoice
function ship() {
  return (shipVoice ??= createShipVoice({
    root: join(app.getPath('userData'), 'voix-vaisseau'),
    model: shipModel,
    fork: () => utilityProcess.fork(join(import.meta.dirname, 'shipWorker.js'), [], { serviceName: 'Voix de vaisseau' }),
    fetcher: (url, options) => net.fetch(url, options),
    notify: (status) => mainWindow?.webContents.send('tts:ship-status', status)
  }))
}
ipcMain.handle('tts:ship-status', () => ship().status())
ipcMain.handle('tts:ship-install', async () => {
  try {
    await ship().install()
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err.message || String(err) }
  }
})
ipcMain.handle('tts:ship-remove', async () => {
  try {
    await ship().remove()
    return { ok: true }
  } catch {
    return { ok: false, error: 'Suppression des voix impossible. Ferme LiraOS, puis réessaie.' }
  }
})
ipcMain.on('tts:ship-abort', () => ship().abort())
ipcMain.on('tts:ship-warm', () => ship().warm(getSettings().language))
ipcMain.on('tts:ship-cancel', () => ship().cancel())

ipcMain.handle('tts:speak', async (_e, { text, voice }) => {
  let spoken
  try {
    // Nettoie le Markdown sauf si l'utilisateur l'a désactivé dans les réglages.
    const { voice: voiceSettings } = getSettings()
    if (voice?.engine === 'ship') {
      const sound = await ship().speak(
        voiceSettings.cleanMarkdown === false ? text : cleanForSpeech(text),
        voice.name,
        voice.language
      )
      return { ok: true, dataUrl: `data:audio/wav;base64,${sound.toString('base64')}` }
    }
    if (voiceSettings.engine !== 'edge' || typeof voice === 'object')
      return { ok: false, error: 'Voix calculée sur ce PC. Edge TTS est désactivé.' }
    spoken = voiceSettings.cleanMarkdown === false ? text : cleanForSpeech(text)
    if (!spoken || !spoken.trim()) return { ok: false, error: 'Texte vide après nettoyage.' }
    const buf = await synthesize(spoken, voice)
    return { ok: true, dataUrl: `data:audio/mp3;base64,${buf.toString('base64')}` }
  } catch (err) {
    // Le texte nettoyé revient uniquement à la fenêtre qui a demandé la lecture.
    return { ok: false, error: err.message, fallbackText: typeof spoken === 'string' ? spoken : undefined }
  }
})

// Sélection d'une image (avatar). On la convertit en data URL pour la stocker
// directement dans les réglages — pas de gestion de fichiers externes.
ipcMain.handle('dialog:pick-image', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Choisir un avatar',
    filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp'] }],
    properties: ['openFile']
  })
  if (result.canceled || !result.filePaths[0]) return { canceled: true }
  try {
    const path = result.filePaths[0]
    const buf = readFileSync(path)
    if (buf.length > 10 * 1024 * 1024) {
      return { error: 'Image trop lourde (max 10 Mo). Choisis une image plus petite.' }
    }
    const ext = extname(path).slice(1).toLowerCase()
    const mime = ext === 'jpg' ? 'jpeg' : ext
    return { dataUrl: `data:image/${mime};base64,${buf.toString('base64')}` }
  } catch (err) {
    return { error: err.message || String(err) }
  }
})

// Choisir un fichier de modèle Live2D (.model3.json ou .model.json). On renvoie
// le chemin absolu ; le renderer le charge via le protocole liramodel://.
ipcMain.handle('dialog:pick-model', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Choisir un modèle Live2D',
    filters: [
      { name: 'Modèle Live2D', extensions: ['model3.json', 'json'] },
      { name: 'Tous les fichiers', extensions: ['*'] }
    ],
    properties: ['openFile']
  })
  if (result.canceled || !result.filePaths[0]) return { canceled: true }
  return { path: result.filePaths[0] }
})

// Exporte une conversation dans un fichier (Markdown/texte) choisi par l'utilisateur.
ipcMain.handle('conv:export', async (_e, { title, content } = {}) => {
  const safe = (title || 'conversation').replace(/[\\/:*?"<>|]/g, '_').slice(0, 60)
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Exporter la conversation',
    defaultPath: `${safe}.md`,
    filters: [
      { name: 'Markdown', extensions: ['md'] },
      { name: 'Texte', extensions: ['txt'] }
    ]
  })
  if (result.canceled || !result.filePath) return { canceled: true }
  try {
    writeFileSync(result.filePath, content || '', 'utf-8')
    return { ok: true, path: result.filePath }
  } catch (err) {
    return { error: err.message || String(err) }
  }
})

// Import / export de personas.
ipcMain.handle('persona:export', (_e, persona) => exportPersona(mainWindow, persona))
ipcMain.handle('persona:import', () => importPersona(mainWindow))

// Version de l'app (affichée dans l'UI).
ipcMain.handle('app:version', () => app.getVersion())

// Classe l'émotion d'un texte parmi une liste (pour les expressions du perso).
// Mini-appel LLM (court, déterministe) sur le provider de chat.
ipcMain.handle('expression:classify', async (_e, { text, emotions }) => {
  try {
    const settings = getSettings()
    // Accepte une liste de chaînes (ancien format) ou d'objets {key,label}.
    const list = (emotions && emotions.length ? emotions : [{ key: 'neutral', label: 'Neutre' }]).map(
      (e) => (typeof e === 'string' ? { key: e, label: e } : e)
    )
    const labels = list.map((e) => e.label).join(', ')
    const system =
      `Tu es un classifieur d'émotion. Lis le message et réponds par UN SEUL mot, ` +
      `exactement l'un de : ${labels}. Aucune ponctuation, aucun autre mot.`
    const s = { ...settings, maxTokens: 8, temperature: 0, topP: 1 }
    const out = await streamChat(
      {
        settings: s,
        system,
        messages: [{ role: 'user', content: String(text || '').slice(0, 2000) }],
        tools: [],
        signal: undefined
      },
      () => {},
      {}
    )
    const lower = (out || '').toLowerCase()
    // Remappe la réponse (label ou clé) vers la clé de l'émotion.
    const found = list.find(
      (e) => lower.includes(e.label.toLowerCase()) || lower.includes(e.key.toLowerCase())
    )
    return { ok: true, emotion: (found || list[0]).key }
  } catch (err) {
    return { ok: false, error: err.message || String(err) }
  }
})

ipcMain.handle('usage:get', () => usageTotals)
ipcMain.handle('usage:reset', () => {
  usageTotals = { prompt: 0, completion: 0, cost: 0, turns: 0, lastP: 0, lastC: 0, lastCost: 0 }
  return usageTotals
})
ipcMain.handle('update:check', () => checkForUpdatesManual())

// Vérifie la validité d'une clé API UEX.
ipcMain.handle('uex:verify', (_e, apiKey) => verifyKey(apiKey))

// --- Star Fleet ---
// Le mot de passe sert une fois, pour obtenir le jeton. Il n'est jamais enregistré.
ipcMain.handle('starfleet:login', async (_e, credentials) => {
  try {
    return { ok: true, ...(await starFleet.login(credentials || {})) }
  } catch (err) {
    return { ok: false, error: err.message || String(err) }
  }
})
ipcMain.handle('starfleet:status', async () => ({ ...(await starFleet.status()), write: getSettings().starFleet.write }))
ipcMain.handle('starfleet:logout', () => starFleet.logout())

// --- Spotify (OAuth PKCE) ---
// Lance la connexion : ouvre le navigateur, attend le retour OAuth, stocke les
// tokens (chiffrés). Le clientId vient des réglages en cours de saisie.
ipcMain.handle('spotify:authStart', async (_e, clientId) => {
  try {
    const id = clientId || getSettings().spotify?.clientId
    await spotify.startAuth(id)
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err.message || String(err) }
  }
})
// État de connexion : nom du compte + type (premium/free) si connecté.
ipcMain.handle('spotify:status', async () => {
  const sp = getSettings().spotify || {}
  if (!sp.refreshToken) return { connected: false }
  try {
    const m = await spotify.me()
    return { connected: true, name: m.display_name || m.id, product: m.product }
  } catch (err) {
    return { connected: true, error: err.message || String(err) }
  }
})
// Déconnexion : efface les tokens (garde le clientId pour reconnecter vite).
ipcMain.handle('spotify:disconnect', () => {
  const sp = getSettings().spotify || {}
  setSettings({ spotify: { ...sp, accessToken: '', refreshToken: '', expiresAt: 0 } })
  return { ok: true }
})

// --- Philips Hue ---
ipcMain.handle('hue:discover', async () => {
  try {
    return { ok: true, bridges: await hue.discoverBridges() }
  } catch (err) {
    return { ok: false, error: err.message || String(err) }
  }
})
// Liaison : nécessite que le bouton du pont vienne d'être pressé.
ipcMain.handle('hue:pair', async (_e, bridgeIp) => {
  try {
    const r = await hue.pair(bridgeIp)
    return { ok: true, ...r }
  } catch (err) {
    return { ok: false, error: err.message || String(err), needLink: !!err.needLink }
  }
})
ipcMain.handle('hue:status', async () => {
  const h = getSettings().hue || {}
  // `linked` = un pont a déjà été lié (username gardé) ; distinct de la
  // joignabilité actuelle (le pont peut être éteint/injoignable au démarrage).
  if (!h.username || !h.bridgeIp) return { linked: false, connected: false }
  try {
    const s = await hue.status()
    return { linked: true, ...s }
  } catch (err) {
    return { linked: true, connected: false, error: err.message || String(err) }
  }
})
ipcMain.handle('hue:unpair', () => {
  const h = getSettings().hue || {}
  setSettings({ hue: { ...h, username: '' } })
  return { ok: true }
})

// --- Home Assistant ---
// Teste la connexion (URL + token déjà enregistrés).
ipcMain.handle('ha:status', async () => {
  const h = getSettings().homeAssistant || {}
  if (!h.url || !h.token) return { connected: false }
  try {
    return await ha.status()
  } catch (err) {
    return { connected: false, error: err.message || String(err) }
  }
})

// Liste des modèles d'image (OpenRouter).
ipcMain.handle('image:models', async () => {
  try {
    return { ok: true, models: await listImageModels() }
  } catch (err) {
    return { ok: false, error: err.message || String(err) }
  }
})

// Génère une image (commande /image).
ipcMain.handle('image:generate', async (_e, prompt) => {
  try {
    const dataUrl = await generateImage(prompt, getSettings())
    gallery.saveImage(dataUrl, { prompt }) // ajoute à la galerie
    return { ok: true, dataUrl }
  } catch (err) {
    return { ok: false, error: err.message || String(err) }
  }
})

// Galerie des images générées.
ipcMain.handle('gallery:list', () => gallery.listImages())
ipcMain.handle('gallery:delete', (_e, id) => gallery.deleteImage(id))
ipcMain.handle('gallery:clear', () => gallery.clearImages())

// Transcription via un moteur cloud (Groq/OpenAI/OpenRouter/custom). Reçoit un
// WAV (ArrayBuffer) ; renvoie le texte. La clé reste côté main (jamais exposée).
ipcMain.handle('stt:windowsMicrophone', () => shell.openExternal('ms-settings:privacy-microphone'))
ipcMain.handle('stt:transcribeCloud', async (_e, wavBuffer, options) => {
  try {
    const settings = getSettings()
    if (options?.provider !== settings.stt.provider)
      return { ok: false, error: 'Le service de transcription vient de changer. Réessaie.' }
    return { ok: true, text: await transcribeCloud(wavBuffer, settings) }
  } catch (err) {
    return { ok: false, error: err.message || String(err) }
  }
})

// Journal des prompts envoyés à la génération d'images.
ipcMain.handle('image:log', () => getImageLog())
ipcMain.handle('image:clearLog', () => {
  clearImageLog()
  return true
})

// Charge la liste des samplers/schedulers depuis le backend Stable Diffusion.
// Reçoit les réglages brouillon pour utiliser l'URL en cours de saisie.
ipcMain.handle('image:sdOptions', async (_e, draftSettings) => {
  try {
    return { ok: true, ...(await listSdOptions(draftSettings || getSettings())) }
  } catch (err) {
    return { ok: false, error: err.message || String(err) }
  }
})

ipcMain.handle('command:run', async (_e, action) => {
  try {
    if (!voiceActionAllowed(action)) return { ok: false, error: 'Action vocale non autorisée.' }
    // Commande « outil » : déclenche un outil IA avec des arguments fixes, sans LLM.
    // Ex. « alerte rouge » -> control_lights {action:set, color:rouge, effect:flash}.
    if (action.type === 'tool') {
      if (!action.tool) return { ok: false, error: 'Aucun outil choisi.' }
      let args = action.args
      if (typeof args === 'string') {
        try {
          args = args.trim() ? JSON.parse(args) : {}
        } catch {
          return { ok: false, error: 'Arguments JSON invalides.' }
        }
      }
      const { dispatch } = buildTools(getSettings())
      const result = await dispatch(action.tool, args || {})
      if (result && result.error) return { ok: false, error: result.error }
      return {
        ok: true,
        output: typeof result === 'string' ? result : JSON.stringify(result).slice(0, 300)
      }
    }
    if (!action.value) return { ok: false, error: 'Action vide.' }
    if (action.type === 'url') {
      const url = /^https?:\/\//i.test(action.value) ? action.value : `https://${action.value}`
      await shell.openExternal(url)
      return { ok: true }
    }
    if (action.type === 'app') {
      if (!canOpenPath(action.value)) return { ok: false, error: 'Type de fichier non autorisé.' }
      const err = await shell.openPath(action.value)
      return err ? { ok: false, error: err } : { ok: true }
    }
    return { ok: false, error: `Type d'action inconnu : ${action.type}` }
  } catch (err) {
    return { ok: false, error: err.message || String(err) }
  }
})

// Exécute un outil par son nom (pour le bouton "Tester" des réglages).
ipcMain.handle('tools:run', async (_e, { name, args }) => {
  try {
    const { dispatch } = buildTools(getSettings())
    return { ok: true, result: await dispatch(name, args || {}) }
  } catch (err) {
    return { ok: false, error: err.message || String(err) }
  }
})

// Liste des modèles. Reçoit les réglages "brouillon" (non sauvegardés) pour
// que le provider/clé en cours de saisie soient pris en compte.
ipcMain.handle('models:list', async (_e, draftSettings) => {
  try {
    const { models, pricing } = await listModels(draftSettings)
    return { ok: true, models, pricing }
  } catch (err) {
    return { ok: false, error: err.message || String(err) }
  }
})

// Remplace les placeholders {{user}} / {{char}} dans un texte (compat SillyTavern).
function applyVars(text, userName, charName) {
  if (!text) return text
  return text
    .replace(/\{\{user\}\}/gi, userName || 'User')
    .replace(/\{\{char\}\}/gi, charName || 'Assistant')
}

// Heuristique : le texte évoque-t-il une demande de génération d'image ?
// Sert à ne déclencher l'agent image de secours que quand c'est plausible
// (évite un appel LLM supplémentaire à chaque message).
function hasImageIntent(text) {
  if (!text) return false
  return /\b(image|images|photo|photos|portrait|selfie|avatar|visuel|dessin|dessine|dessiner|illustration|render|rendu|picture|draw|drawing|génère.{0,15}(image|photo|visuel)|montre|montrer|montre-moi|fais.{0,15}(image|photo|dessin))\b/i.test(
    text
  )
}

// Intention "lumières" : allumer/éteindre/colorer/ambiance/alerte.
function hasLightIntent(text) {
  if (!text) return false
  return /\b(lumi[èe]re?s?|lampe?s?|allume|allumer|[ée]teins|[ée]teindre|[ée]teint|tamise|tamiser|luminosit[ée]|ambiance|alerte|clignote|clignoter|spot|spots|plafonnier|veilleuse|hue|light|lights)\b/i.test(
    text
  )
}

// Intention "musique" : mettre/changer/contrôler la musique.
function hasMusicIntent(text) {
  if (!text) return false
  return /\b(musique|chanson|chansons|morceau|titre|playlist|spotify|[ée]coute|[ée]couter|joue|jouer|mets.{0,15}(musique|son|chanson)|pause|reprends|suivante|pr[ée]c[ée]dente|volume|son|track|song|play|pause)\b/i.test(
    text
  )
}

// Intention "domotique" (Home Assistant) : appareils, scènes, prises, etc.
function hasHomeIntent(text) {
  if (!text) return false
  return /\b(prise?s?|interrupteur|volet?s?|store?s?|chauffage|thermostat|temp[ée]rature|ventilateur|ventilo|sc[èe]ne|sc[ée]nario|mode|aspirateur|serrure|verrou|porte|t[ée]l[ée]|tv|cin[ée]ma|domotique|appareil|allume|[ée]teins|active|d[ée]marre|lance)\b/i.test(
    text
  )
}

// ---- IPC : chat en streaming ----
// Le renderer envoie l'historique ; on streame les morceaux via 'chat:chunk',
// puis 'chat:done' ou 'chat:error'.
ipcMain.on('chat:send', async (event, messages, opts = {}) => {
  const settings = getSettings()
  const controller = new AbortController()
  activeStream = controller
  const send = (channel, payload) => {
    if (!event.sender.isDestroyed()) event.sender.send(channel, payload)
  }

  try {
    const persona = getActivePersona(settings)
    // On ignore les messages "système" (sorties de commandes slash, etc.) :
    // ils s'affichent mais ne font pas partie du contexte envoyé à l'IA.
    const chatMessages = messages.filter((m) => m.role === 'user' || m.role === 'assistant')
    // System prompt = personnalité + lore général + entrées World Info déclenchées
    // par les mots-clés présents dans les messages récents. On fusionne les entrées
    // du perso ET des bibliothèques de lore partagées qui lui sont attachées.
    const bookEntries = (persona.lorebookIds || []).flatMap(
      (id) => (settings.lorebooks || []).find((b) => b.id === id)?.entries || []
    )
    const triggered = selectLore([...(persona.loreEntries || []), ...bookEntries], chatMessages)
    // Instruction technique pour fiabiliser l'usage de l'outil image quand il
    // est ACTIF (les personas "roleplay" narrent au lieu d'appeler l'outil).
    // Désactivé : aucune instruction -> la persona reste libre de "faire
    // semblant" / décrire en restant dans son personnage.
    const imageGuide = settings.image?.enabled
      ? "[Système] Tu disposes de l'outil generate_image. Dès que l'utilisateur demande de voir, montrer, générer, dessiner ou faire une image, une photo, un portrait ou un visuel, tu DOIS appeler generate_image avec une description détaillée (en anglais). N'affirme jamais avoir affiché une image sans l'avoir réellement générée via cet outil."
      : ''
    // Consigne d'ACTION RÉELLE pour les outils qui agissent sur le monde
    // (musique, lumières, recherche). Sans ça, les personas "roleplay" narrent
    // l'action (« *je mets de la musique* ») au lieu d'appeler l'outil.
    const actionLines = []
    if (settings.spotify?.enabled) {
      actionLines.push(
        "spotify_control pour TOUTE action musicale (mettre/changer une musique, pause, reprendre, suivante, précédente, régler le volume)"
      )
    }
    if (settings.hue?.enabled && settings.hue?.username) {
      actionLines.push(
        "control_lights pour TOUTE action sur les lumières (allumer, éteindre, couleur, ambiance, luminosité, alerte/clignotement)"
      )
    }
    if (
      settings.homeAssistant?.enabled &&
      settings.homeAssistant?.url &&
      settings.homeAssistant?.token
    ) {
      actionLines.push(
        "home_assistant pour TOUTE action domotique (appareils, prises, scènes, volets, chauffage, médias, lumières)"
      )
    }
    if (settings.webSearch?.enabled) {
      actionLines.push("web_search pour toute information récente ou factuelle à vérifier")
    }
    const actionGuide = actionLines.length
      ? '[Système] Tu peux AGIR pour de vrai via des outils. Quand on te demande une action concrète, tu DOIS appeler l\'outil correspondant — ne te contente JAMAIS de la décrire ou de faire semblant. Outils : ' +
        actionLines.join(' ; ') +
        ". Tu peux rester dans ton personnage dans le texte, mais l'action elle-même passe TOUJOURS par un vrai appel d'outil."
      : ''
    // Description du personnage de l'utilisateur (à la SillyTavern), injectée
    // pour que l'IA sache à qui elle parle.
    const userBlock =
      settings.userName || settings.userPersona
        ? `[Utilisateur] Tu parles avec ${settings.userName || "l'utilisateur"}.` +
          (settings.userPersona ? ` ${settings.userPersona}` : '')
        : ''
    const systemRaw = [persona.systemPrompt, persona.lore, triggered, userBlock, imageGuide, actionGuide]
      .filter((s) => s && s.trim())
      .join('\n\n')
    // Remplace les placeholders {{user}} / {{char}} (compat cartes SillyTavern).
    const system = applyVars(systemRaw, settings.userName, persona.name)
    let imageGenerated = false
    const { schemas, dispatch } = buildTools(settings, {
      onImage: (dataUrl, prompt) => {
        imageGenerated = true
        gallery.saveImage(dataUrl, { prompt, personaId: persona.id })
        send('chat:image', { dataUrl, prompt })
      }
    })
    // Applique les regex "contexte" : le texte envoyé à l'IA peut différer de
    // ce qui est stocké/affiché.
    // Limite le contexte aux N derniers messages (0 = illimité) pour maîtriser
    // le coût et éviter de dépasser la fenêtre de contexte.
    const limit = Number(settings.contextLimit) || 0
    const limited = limit > 0 ? chatMessages.slice(-limit) : chatMessages
    const applyText = (content, role) =>
      applyVars(applyRegex(content, role, 'prompt', settings.regexRules), settings.userName, persona.name)
    const promptMessages = limited.map((m) => ({
      ...m,
      content: applyText(m.content, m.role)
    }))
    // Paramètres de génération propres au perso actif (curseurs température, etc.).
    const genSettings = {
      ...settings,
      temperature: persona.temperature,
      topP: persona.topP,
      frequencyPenalty: persona.frequencyPenalty,
      presencePenalty: persona.presencePenalty
    }
    // Override ponctuel (ex. confirmation de commande : réponse courte).
    if (opts && Number(opts.maxTokens) > 0) genSettings.maxTokens = Number(opts.maxTokens)
    // Suit si un outil d'action a réellement été appelé (pour l'agent de secours).
    const ACTION_TOOLS = ['control_lights', 'spotify_control', 'home_assistant']
    let actionToolFired = false
    const trackTool = (evt) => {
      if (evt.phase === 'call' && ACTION_TOOLS.includes(evt.name)) actionToolFired = true
      send('chat:tool', evt)
    }
    const full = await streamChat(
      {
        settings: genSettings,
        system,
        messages: promptMessages,
        tools: schemas,
        signal: controller.signal
      },
      (chunk) => send('chat:chunk', chunk),
      {
        dispatch,
        onToolEvent: trackTool,
        onUsage: (u) => {
          accumulateUsage(u)
          send('chat:usage', usageTotals)
        }
      }
    )

    // Agent image de secours : si un modèle dédié est configuré et que le modèle
    // principal n'a PAS généré d'image alors que l'utilisateur semble en demander
    // une, on relance une passe avec le modèle fiable (qui n'a que l'outil image).
    const toolModel = settings.image?.enabled && settings.image?.toolModel
    const lastUser = [...chatMessages].reverse().find((m) => m.role === 'user')?.content || ''
    if (toolModel && !imageGenerated && (hasImageIntent(lastUser) || hasImageIntent(full))) {
      try {
        const imageSchemas = schemas.filter((s) => s.name === 'generate_image')
        if (imageSchemas.length) {
          const agentSettings = { ...settings, model: settings.image.toolModel }
          const agentSystem =
            "Tu es un module technique dont l'UNIQUE rôle est de générer des images via l'outil generate_image. " +
            "Analyse le dernier message de l'utilisateur et la réponse de l'assistant ci-dessous. " +
            "Si l'utilisateur demande de créer, voir, montrer, dessiner ou générer une image / photo / portrait / visuel, " +
            'appelle generate_image avec une description détaillée en anglais (inspire-toi du contexte). ' +
            "Sinon, n'appelle aucun outil et réponds uniquement « NONE ». N'écris jamais d'autre texte."
          const agentMessages = [
            ...promptMessages,
            ...(full && full.trim() ? [{ role: 'assistant', content: full }] : [])
          ]
          await streamChat(
            {
              settings: agentSettings,
              system: agentSystem,
              messages: agentMessages,
              tools: imageSchemas,
              signal: controller.signal
            },
            () => {}, // on n'affiche pas le texte de l'agent dans le chat
            {
              dispatch,
              onToolEvent: (evt) => send('chat:tool', evt),
              onUsage: (u) => {
                accumulateUsage(u)
                send('chat:usage', usageTotals)
              }
            }
          )
        }
      } catch (err) {
        console.error('[image-agent] échec :', err.message || err)
      }
    }

    // Agent d'action de secours : l'utilisateur demande une action concrète
    // (lumières / musique) mais le modèle a NARRÉ sans appeler l'outil. On relance
    // une passe "exécuteur" SANS personnage, avec seulement le(s) outil(s)
    // concerné(s) — un cadrage que même un modèle faible en function-calling suit.
    if (!actionToolFired) {
      const execTools = []
      if (settings.hue?.enabled && settings.hue?.username && hasLightIntent(lastUser)) {
        execTools.push('control_lights')
      }
      if (settings.spotify?.enabled && hasMusicIntent(lastUser)) {
        execTools.push('spotify_control')
      }
      if (
        settings.homeAssistant?.enabled &&
        settings.homeAssistant?.url &&
        settings.homeAssistant?.token &&
        (hasHomeIntent(lastUser) || hasLightIntent(lastUser))
      ) {
        execTools.push('home_assistant')
      }
      if (execTools.length) {
        try {
          const execSchemas = schemas.filter((s) => execTools.includes(s.name))
          // Réutilise le modèle-outil fiable s'il est configuré, sinon le modèle de chat.
          const execSettings = { ...settings, model: settings.image?.toolModel || settings.model }
          const execSystem =
            "Tu es un module d'exécution d'actions. À partir du dernier message de l'utilisateur, " +
            'appelle le ou les outils nécessaires pour réaliser concrètement la demande (lumières, musique, domotique). ' +
            "Appelle TOUJOURS l'outil au lieu de décrire l'action. Si vraiment aucune action concrète n'est demandée, réponds uniquement « NONE ». N'écris aucun autre texte."
          await streamChat(
            {
              settings: execSettings,
              system: execSystem,
              messages: promptMessages,
              tools: execSchemas,
              signal: controller.signal
            },
            () => {}, // texte de l'exécuteur non affiché
            {
              dispatch,
              onToolEvent: (evt) => send('chat:tool', evt),
              onUsage: (u) => {
                accumulateUsage(u)
                send('chat:usage', usageTotals)
              }
            }
          )
        } catch (err) {
          console.error('[action-agent] échec :', err.message || err)
        }
      }
    }

    send('chat:done', full)
  } catch (err) {
    if (controller.signal.aborted) {
      send('chat:done', null) // annulation volontaire, pas une erreur
    } else {
      send('chat:error', err.message || String(err))
    }
  } finally {
    if (activeStream === controller) activeStream = null
  }
})

ipcMain.on('chat:abort', () => {
  if (activeStream) activeStream.abort()
})

app.whenReady().then(() => {
  // Pas de barre de menu : sinon la touche Alt l'active et avale la 2e touche
  // des raccourcis combinés (ex. Alt+1) du Push-to-Talk.
  Menu.setApplicationMenu(null)

  // Sert les fichiers de modèles Live2D depuis le disque via liramodel://local/<chemin>.
  // pixi-live2d-display résout les fichiers liés (textures, moc3…) relativement.
  protocol.handle('liramodel', (request) => {
    try {
      const url = new URL(request.url)
      let p = decodeURIComponent(url.pathname)
      if (process.platform === 'win32' && /^\/[A-Za-z]:/.test(p)) p = p.slice(1)
      return net.fetch(pathToFileURL(p).toString())
    } catch (err) {
      return new Response('Erreur modèle : ' + (err.message || err), { status: 404 })
    }
  })

  const allowed = (_contents, permission) => permission === 'media' || permission === 'microphone'
  session.defaultSession.setPermissionRequestHandler((contents, permission, callback) => {
    callback(allowed(contents, permission))
  })
  session.defaultSession.setPermissionCheckHandler(allowed)

  createWindow()
  registerGlobalPTT()
  // Heartbeat anti-perte du raccourci global (toutes les 5 s).
  globalKeyHeartbeat = setInterval(ensureGlobalKeyRegistered, 5000)
  setupAutoUpdate(() => mainWindow)
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('will-quit', () => {
  shipVoice?.abort()
  shipVoice?.stop()
  micListener?.dispose()
  endStickCapture()
  if (globalKeyHeartbeat) clearInterval(globalKeyHeartbeat)
  globalShortcut.unregisterAll()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
