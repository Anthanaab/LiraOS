// Session Star Fleet unique, enregistrée (chiffrée) dans les réglages.
import { BrowserWindow, dialog } from 'electron'
import { getSettings, patchSettings } from './store.js'
import { createStarFleet } from './starfleet-client.js'
import { confirmText } from './starfleet-confirm.js'

// Fenêtre de Windows, hors de portée de l'IA : rien ne part sans un clic sur « Envoyer ».
async function confirm(change) {
  const window = BrowserWindow.getAllWindows()[0]
  if (!window) return false
  if (!window.isFocused()) window.flashFrame(true)
  const { response } = await dialog.showMessageBox(window, {
    type: 'question',
    title: 'Star Fleet',
    ...confirmText(change, getSettings().language),
    defaultId: 0,
    cancelId: 0,
    noLink: true
  })
  return response === 1
}

export const starFleet = createStarFleet({
  load: () => getSettings().starFleet,
  save: (session) => patchSettings({ starFleet: session }),
  confirm
})
