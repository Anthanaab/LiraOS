// Session Star Fleet unique, enregistrée (chiffrée) dans les réglages.
import { getSettings, patchSettings } from './store.js'
import { createStarFleet } from './starfleet-client.js'

export const starFleet = createStarFleet({
  load: () => getSettings().starFleet,
  save: (session) => patchSettings({ starFleet: session })
})
