import { app } from 'electron'
import { join } from 'path'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'fs'
import { getSettings, getActivePersona } from './store.js'
import { forLira, packTransfer, transferFile, transferFolder } from '../shared/transfer.js'

function saved(name) {
  try {
    return JSON.parse(readFileSync(join(app.getPath('userData'), name), 'utf8'))
  } catch {
    return null // jamais utilisé ou illisible : rien à envoyer
  }
}

// Copie locale lue par Lira Deck. Les clés API n’en font jamais partie et
// rien n’est supprimé dans LiraOS.
export function saveTransfer({ storage, revisions }) {
  const { language, voice, stt: micSettings, activePersonaId } = getSettings()
  const { groqKey, customKey, ...stt } = micSettings
  const { windowsVoice, voiceName } = getActivePersona() ?? {}
  const folder = join(app.getPath('appData'), transferFolder)
  const path = join(folder, transferFile)
  const text = packTransfer({
    version: app.getVersion(),
    storage: forLira(storage, activePersonaId),
    revisions,
    screens: saved('lira-screens.json'),
    flights: saved('lira-flight-log.json'),
    settings: {
      language,
      voice: { ...voice, windowsVoice: windowsVoice || voice.windowsVoice, name: voiceName || voice.name },
      stt
    }
  })
  mkdirSync(folder, { recursive: true })
  writeFileSync(path + '.new', text, { mode: 0o600 })
  renameSync(path + '.new', path)
}
