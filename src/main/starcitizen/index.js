import { scenes, screenView } from './scenes.js'
import { createVoice } from './voice.js'
import { createProjection } from './projection.js'
import { addresses, createLan } from './lan.js'
import { networkGate } from './network.js'
import { phraseVault } from './phrase.js'
import { nativeImage, app, safeStorage, BrowserWindow, ipcMain, screen } from 'electron'
import { join } from 'node:path'
import { flightLog } from './flightLog.js'
import { createSession } from './session.js'
const cockpitContents = new WeakSet()

export function isCockpitWindow(contents) {
  return cockpitContents.has(contents) && !contents.isDestroyed()
}

export function attachCockpit(owner) {
  const log = flightLog(join(app.getPath('userData'), 'lira-flight-log.json'))
  const session = createSession(undefined, undefined, undefined, log)
  const gate = networkGate(session)
  const vault = phraseVault(app.getPath('userData'), safeStorage)
  const decks = new Map()
  let mic = false
  function comms() {
    const voiceActive = voice.active()
    const event = feedback()
    return {
      mic,
      voiceActive,
      feedback: event,
      lastConfirmation: voiceActive ? (confirmation?.detail?.result ?? null) : null
    }
  }
  let confirmation,
    sequence = 0
  let studioSlot = 0,
    studioUntil = 0
  const editingStudio = (slot) => performance.now() < studioUntil && slot === studioSlot
  const voice = createVoice(
    () => (editingStudio(studioSlot) || [...decks.values()].some((d) => d.editing) ? null : session.remote()),
    undefined,
    (action, result) => {
      confirmation = {
        session: session.remote(),
        until: performance.now() + 1050,
        detail: { id: ++sequence, action, result }
      }
    }
  )
  function feedback() {
    if (!confirmation) return null
    if (session.remote() !== confirmation.session || !voice.active()) {
      confirmation = null
      return null
    }
    return confirmation.until > performance.now() ? confirmation.detail : null
  }
  const published = new Map()
  session.shared = (role) => published.get(['Pilote', 'Ingénieur', 'Copilote'][role] ?? role) ?? null
  const directory = process.env.ELECTRON_RENDERER_URL
    ? join(import.meta.dirname, '../../src/renderer/public/cockpit')
    : join(import.meta.dirname, '../renderer/cockpit')
  const projection = createProjection(directory, cockpitContents)
  let frame,
    pending,
    serial = 0
  // Readers share pixels only for an identical cockpit, page and aspect ratio.
  const surface = (slot, page, format) => (page ? [slot, page, format].join('/') : 0)
  const scaled = new WeakMap()
  function resize(jpeg, width, quality) {
    const image = nativeImage.createFromBuffer(jpeg)
    if (image.isEmpty()) return null
    const size = image.getSize()
    return image
      .resize({ width: Math.round(width * Math.min(1, size.width / size.height)), quality: 'good' })
      .toJPEG(quality)
  }
  const lan = createLan(
    directory,
    () => {
      if (!frame || performance.now() - frame.at > 650 || !gate.active()) return null
      return frame.jpeg
    },
    {
      signalActive: gate.active,
      remoteStatus: (slot) =>
        session.snapshot().simulation || decks.get(slot)?.view?.live === false
          ? 'simulation'
          : editingStudio(slot) || decks.get(slot)?.editing
            ? 'editing'
            : gate.remote()
              ? 'approval'
              : 'locked',
      remote: (slot) => {
        const deck = decks.get(slot)
        return editingStudio(slot) || deck?.editing || deck?.view?.live === false ? null : gate.remote()
      },
      economy: (jpeg) => {
        if (!scaled.has(jpeg)) scaled.set(jpeg, resize(jpeg, 848, 55))
        return scaled.get(jpeg)
      },
      readCockpit: (page, slot, format) =>
        gate.active() ? projection.read(surface(slot, page, format)) : null
    }
  )
  function stopScreens() {
    pending = frame = null
    projection.clear()
    lan.close()
  }
  const drawTimer = setInterval(() => {
    if (!owner.isDestroyed()) actions.scene.observe()
    const network = lan.current()
    if (!network && !frame && !pending) {
      projection.clear()
      return
    }
    if (network && (!session.snapshot().active || !gate.allowed())) return stopScreens()
    const pages = new Map()
    for (const c of network?.clients || []) {
      if (!c.approved || c.page == null) continue
      const key = surface(c.slot, c.page, c.format)
      const fps = c.limited ? Math.min(8, c.fps) : c.fps
      if (!pages.has(key) || pages.get(key).fps < fps) pages.set(key, { ...c, fps })
    }
    if (!pages.size || owner.isDestroyed()) {
      projection.clear()
      pending = frame = null
      return
    }
    const data = session.snapshot()
    const { status, simulation, hydrogen, quantum, speed, boost, heading, altitude } = data
    if (status !== 'Flux actif') {
      projection.clear()
      pending = frame = null
      return
    }
    projection.draw(pages, { ...data, ...comms(), rigActive: actions.scene.hasRig(data.model) })
    if (!pages.has(0)) {
      pending = frame = null
      return
    }
    if (pending && performance.now() - pending.at < 500) return
    pending = { model: data.model, id: ++serial, at: performance.now() }
    owner.webContents.send('sc:draw', pending.id, {
      reset: !frame || frame.model !== data.model || performance.now() - frame.at > 500,
      simulation,
      hydrogen,
      quantum,
      speed,
      boost,
      heading,
      altitude
    })
  }, 60)
  drawTimer.unref()
  function acceptImage(event, id, base64) {
    if (
      !pending ||
      event.sender !== owner.webContents ||
      event.senderFrame !== event.sender.mainFrame ||
      pending.id !== id ||
      typeof base64 !== 'string' ||
      base64.length > 500000 ||
      !base64.startsWith('/9j/')
    )
      return
    frame = { model: pending.model, jpeg: Buffer.from(base64, 'base64'), at: pending.at }
    pending = null
  }
  ipcMain.on('sc:image', acceptImage)
  let livePanel
  function openWindow(preview, slot = 1, displayId, automatic = false) {
    const target = screen.getAllDisplays().find((d) => d.id === displayId)
    if (!Number.isInteger(slot) || slot < 1 || slot > 8) return
    let panel = preview ? decks.get(slot)?.panel : livePanel
    if (panel && !panel.isDestroyed()) {
      if (target) {
        if (panel.isFullScreen()) panel.setFullScreen(false)
        panel.unmaximize()
        panel.setBounds(target.workArea)
      }
      if (automatic) panel.showInactive()
      else {
        panel.show()
        panel.focus()
      }
      return
    }
    const current = screen.getDisplayMatching(owner.getBounds())
    const other = target ?? screen.getAllDisplays().filter((d) => d.id !== current.id)[slot - 1]
    panel = new BrowserWindow({
      show: !automatic,
      ...(other ? other.workArea : { width: 1050, height: 680 }),
      title: preview ? 'Lira Deck' : 'Lira · Instruments de vol',
      backgroundColor: '#060e16',
      autoHideMenuBar: true,
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        preload: join(directory, preview ? '../deckBridge.cjs' : '../readPanel.cjs'),
        backgroundThrottling: false
      }
    })
    // Un plein écran restauré par Electron doit pouvoir se quitter sans l'API DOM.
    let inHtmlFullscreen = false
    function htmlMode(value) {
      inHtmlFullscreen = value
      if (preview && decks.has(slot)) decks.get(slot).htmlFull = value
    }
    panel.on('enter-html-full-screen', () => htmlMode(true))
    panel.on('leave-html-full-screen', () => htmlMode(false))
    panel.webContents.on('before-input-event', (event, input) => {
      if (
        input.type === 'keyDown' &&
        ['Escape', 'F11'].includes(input.key) &&
        panel.isFullScreen() &&
        !inHtmlFullscreen
      ) {
        event.preventDefault()
        panel.setFullScreen(false)
      }
    })
    cockpitContents.add(panel.webContents)
    panel.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    panel.webContents.on('will-navigate', (event) => event.preventDefault())
    if (preview) {
      decks.set(slot, { panel, slot, editing: false })
      panel.once('closed', () => {
        decks.get(slot)?.overlay?.destroy()
        decks.delete(slot)
      })
    } else livePanel = panel
    if (automatic)
      panel.once('ready-to-show', () => {
        if (!panel.isDestroyed()) panel.showInactive()
      })
    panel.loadFile(
      join(directory, preview ? '../deck/index.html' : 'index.html'),
      preview ? { query: { slot: String(slot) } } : {}
    )
  }
  const deckActions = {
    deckStudio: ({ slot }, value) => {
      if (owner.isDestroyed()) return
      const { page, index } = value || {}
      owner.webContents.send('sc:openStudio', {
        slot,
        ...(Number.isInteger(page) &&
        page >= 0 &&
        page < 24 &&
        Number.isInteger(index) &&
        index >= 0 &&
        index < 192
          ? { page, index }
          : {})
      })
      if (owner.isMinimized()) owner.restore()
      owner.show()
      owner.focus()
    },
    deckView: (entry, value) => {
      const view = screenView(value)
      if (entry.view?.live && !view?.live) voice.disable()
      entry.pendingEdit = value?.editing === true
      entry.view = view && { ...view, editing: entry.pendingEdit }
    },
    deckShared: (_, role) => session.shared(role),
    deckPublish: (_, data) => {
      if (!['Pilote', 'Ingénieur', 'Copilote'].includes(data?.role) || JSON.stringify(data).length > 524288)
        return false
      published.set(data.role, data)
      return true
    },
    deckOverlay: (entry, show) => {
      if (!show) {
        entry.overlay?.destroy()
        return false
      }
      if (entry.overlay) return true
      const overlay = new BrowserWindow({
        ...screen.getPrimaryDisplay().bounds,
        frame: false,
        transparent: true,
        focusable: false,
        skipTaskbar: true,
        resizable: false,
        show: false,
        webPreferences: {
          sandbox: true,
          contextIsolation: true,
          nodeIntegration: false,
          preload: join(directory, '../deckBridge.cjs'),
          backgroundThrottling: false
        }
      })
      cockpitContents.add(overlay.webContents)
      entry.overlay = overlay
      overlay.once('closed', () => {
        entry.overlay = null
      })
      overlay.setIgnoreMouseEvents(true)
      overlay.setAlwaysOnTop(true, 'screen-saver')
      overlay.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
      overlay.webContents.on('will-navigate', (e) => e.preventDefault())
      overlay.once('ready-to-show', () => overlay.showInactive())
      overlay.loadFile(join(directory, '../deck/index.html'), { query: { overlay: '1' } })
      return true
    },
    deckExitFull: ({ panel, htmlFull }) => {
      if (htmlFull || !panel.isFullScreen()) return false
      panel.setFullScreen(false)
      return true
    },
    deckRead: ({ slot }) => {
      const data = session.deck('desktop')
      if (editingStudio(slot))
        return {
          ...data,
          ...comms(),
          controls: null,
          studioBusy: true,
          rigActive: actions.scene.hasRig(data.model)
        }
      return { ...data, ...comms(), rigActive: actions.scene.hasRig(data.model) }
    },
    deckAuthorizeApi: () => {
      if (session.deck('owner').controls) return 'Les actions API sont déjà actives pour cette session.'
      return session.enable({ api: true })
    },
    deckLock: () => session.lock(),
    deckTap: ({ slot, editing, view }, cmd) => {
      if (!view?.live) return 'Démonstration · aucun envoi'
      if (editingStudio(slot) || editing || view.editing) return 'Édition en cours'
      return session.trigger('desktop', cmd)
    },
    deckEdit: (entry, value) => {
      entry.editing = value === true
      if (entry.editing) voice.disable()
    }
  }
  const actions = {
    ...deckActions,
    scene: scenes(join(app.getPath('userData'), 'lira-screens.json'), {
      screen,
      lan,
      decks,
      gauges: () => livePanel,
      snapshot: () => session.snapshot(),
      busy: () => editingStudio(studioSlot),
      disarm: () => voice.disable(),
      applyViews: (payload) => owner.webContents.send('sc:applyRig', payload),
      open: (slot, id, automatic) => {
        openWindow(!!slot, slot || 1, id, automatic)
        return slot ? decks.get(slot).panel : livePanel
      },
      overlay: deckActions.deckOverlay
    }),
    flightLog: log.manage,
    rigDone: (value) => actions.scene.complete(value),
    studioEdit: (slot) => {
      if (!Number.isInteger(slot) || slot < 0 || slot > 8) return
      studioSlot = slot
      studioUntil = slot ? performance.now() + 4500 : 0
      if (slot) voice.disable()
    },
    instruments: () => session.snapshot(),
    micStatus: (value) => {
      mic = value === true
    },
    voiceState: () => {
      const { model, controls, simulation, status, actionsPending, actionsError } = session.deck('owner')
      return {
        model,
        actionsPending,
        actionsError,
        controls,
        simulation,
        status,
        voiceActive: voice.active(),
        editingSlots: [...decks.entries()]
          .filter(([slot, entry]) => editingStudio(slot) || entry.editing)
          .map(([slot]) => slot)
      }
    },
    submitChatAction: (request) => {
      const current = session.deck('owner')
      if (!current.controls || current.simulation || current.status !== 'Flux actif' ||
          request?.model !== (current.model || '')) return 'Commande verrouillée'
      return voice.submitChatAction(request)
    },
    voiceArm: voice.arm,
    voiceChat: (request) => {
      const current = session.deck('owner')
      if (!current.controls || current.simulation || current.status !== 'Flux actif' ||
          request?.model !== (current.model || '')) return null
      return voice.armChat({ ...request, optionalWake: true }) ? voice.begin() : null
    },
    voiceBegin: voice.begin,
    voiceFinish: voice.finish,
    voiceSubmit: voice.submit,
    voiceOff: voice.disable,
    voiceCancel: voice.cancel,
    snapshot: () => ({
      ...session.deck('owner'),
      voiceActive: voice.active(),
      phraseState: vault.status(),
      lan: lan.current(),
      lanLive: gate.live
    }),
    screens: () => screen.getAllDisplays().map(({ id, label, size }) => ({ id, label, size })),
    lanList: addresses,
    lanStart: ({ address, slot }) =>
      gate.active() ? lan.open(address, slot) : null,
    lanApprove: lan.approve,
    lanAssign: lan.assign,
    lanConfigure: lan.configure,
    studioScreens: async () => {
      const result = []
      const network = lan.current()
      const stream = session.snapshot()
      for (const c of network?.clients || []) {
        if (!c.approved || !c.slot) continue
        const jpeg = c.page != null ? lan.previews().find(([id]) => id === c.id)?.[1] : null
        result.push({
          slot: c.slot,
          remote: true,
          name: c.name || 'Navigateur',
          viewport: c.viewport,
          status: c.page == null ? 'Déconnecté' : stream.simulation ? 'Démonstration' : 'Connecté',
          latency: c.latency,
          rate: c.rate,
          image: jpeg ? 'data:image/jpeg;base64,' + resize(jpeg, 288, 65).toString('base64') : null
        })
      }
      await Promise.all(
        [...decks.entries()].map(async ([slot, entry]) => {
          const { panel, view } = entry
          if (panel.isDestroyed() || !view) return
          const [width, height] = panel.getContentSize()
          const info = {
            slot,
            viewport: width + 'x' + height,
            name: 'PC',
            overlay: !!entry.overlay,
            status:
              !view.live || stream.simulation
                ? 'Démonstration'
                : ['Flux actif', 'À pied', 'EVA'].includes(stream.status)
                  ? 'Connecté'
                  : 'Déconnecté'
          }
          result.push(info)
          // Capture du contenu Deck seulement. Aucune capture du bureau, de la fenêtre
          // principale, des dialogues ou d'un éditeur avec ses affectations.
          if (
            view.editing ||
            entry.pendingEdit ||
            panel.isMinimized() ||
            panel.webContents.isLoadingMainFrame()
          )
            return
          try {
            const shot = await panel.webContents.capturePage()
            if (!entry.view?.editing && !entry.pendingEdit && !shot.isEmpty())
              info.image =
                'data:image/jpeg;base64,' +
                shot.resize({ width: 288, quality: 'good' }).toJPEG(65).toString('base64')
          } catch {}
        })
      )
      return result
    },
    lanPreviews: () =>
      Object.fromEntries(
        lan
          .previews()
          .map(([id, jpeg]) => [id, 'data:image/jpeg;base64,' + resize(jpeg, 224, 55).toString('base64')])
      ),
    lanActions: async ({ id, enable, activate }) => {
      if (!enable) {
        lan.authorize({ id, enable: false })
        return ''
      }
      if (!gate.live) return 'Écran réseau réservé à la simulation. Aucune commande possible.'
      const network = lan.current()
      const slot = network?.clients.find((c) => c.id === id && c.approved)?.slot
      if (!slot) return 'Écran non confirmé.'
      if (decks.get(slot)?.view?.live === false)
        return 'Choisis Jeu local dans ce cockpit avant d’autoriser cet écran.'
      if (editingStudio(slot) || decks.get(slot)?.editing)
        return 'Termine l’édition du cockpit avant d’autoriser cet écran.'
      if (!session.remote()) {
        if (!activate || session.deck('owner').controls)
          return 'Verrouille les commandes puis active les actions API.'
        const error = await session.enable({ api: true })
        if (error) return error
      }
      if (lan.current()?.clients.find((c) => c.id === id)?.slot !== slot)
        return 'Cockpit modifié. Confirme à nouveau.'
      return lan.authorize({ id, enable: true })
        ? ''
        : 'Écran indisponible. Vérifie la session et le mode Pilotage.'
    },
    forgetPhrase: vault.forget,
    lanStop: stopScreens,
    lanReset: () => {
      pending = frame = null
      projection.clear()
      lan.reset()
    },
    lanInvite: lan.invite,
    lanRevoke: lan.revoke,
    enable: session.enable,
    lock: session.lock,
    start: ({ phrase, remember, autoActions }) => {
      stopScreens()
      vault.connect(session, phrase, remember === true, autoActions === true)
    },
    disconnect: () => {
      stopScreens()
      session.disconnect()
    },
    simulate: (mode) => {
      if (!session.snapshot().simulation) stopScreens()
      session.simulate(mode)
    },
    openPanel: (displayId) => openWindow(false, 1, displayId),
    studioOverlay: ({ slot, show }) => {
      const entry = decks.get(slot)
      return entry && !entry.panel.isDestroyed() ? deckActions.deckOverlay(entry, show === true) : false
    },
    openDeck: (slot) => openWindow(true, slot)
  }
  for (const [name, handler] of Object.entries(actions)) {
    ipcMain.handle('sc:' + name, (event, value) => {
      if (event.senderFrame !== event.sender.mainFrame) return
      if (Object.hasOwn(deckActions, name)) {
        if (name === 'deckRead' && [...decks.values()].some((d) => d.overlay?.webContents === event.sender))
          return session.snapshot()
        const entry = [...decks.values()].find(
          ({ panel }) => !panel.isDestroyed() && event.sender === panel.webContents
        )
        if (!entry) return
        return handler(entry, value)
      } else if (event.sender !== owner.webContents) {
        if (
          name === 'snapshot' &&
          livePanel &&
          !livePanel.isDestroyed() &&
          event.sender === livePanel.webContents
        )
          return session.snapshot()
        return
      }
      return handler(value)
    })
  }
  function stop() {
    mic = false
    voice.disable()
    stopScreens()
    session.disconnect()
    for (const window of [livePanel, ...Array.from(decks.values(), (entry) => entry.panel)])
      if (window && !window.isDestroyed()) window.destroy()
  }
  owner.webContents.on('render-process-gone', stop)
  owner.webContents.on('did-start-navigation', (_event, _url, inPlace, main) => {
    if (main && !inPlace) stop()
  })
  owner.on('closed', () => {
    clearInterval(drawTimer)
    projection.dispose()
    ipcMain.removeListener('sc:image', acceptImage)
    stop()
    for (const name of Object.keys(actions)) ipcMain.removeHandler('sc:' + name)
  })
}
