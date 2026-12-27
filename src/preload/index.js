import { contextBridge, ipcRenderer } from 'electron'

// Pont sécurisé entre le renderer (React) et le main process (Node).
// Le renderer n'a jamais accès direct à Node : tout passe par cette API.
const api = {
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    set: (next) => ipcRenderer.invoke('settings:set', next),
    patch: (patch) => ipcRenderer.invoke('settings:patch', patch),
    export: () => ipcRenderer.invoke('settings:export'),
    import: () => ipcRenderer.invoke('settings:import')
  },
  conv: {
    list: (personaId) => ipcRenderer.invoke('conv:list', personaId),
    messages: (personaId, cid) => ipcRenderer.invoke('conv:messages', personaId, cid),
    saveMessages: (personaId, cid, messages) =>
      ipcRenderer.invoke('conv:saveMessages', personaId, cid, messages),
    create: (personaId) => ipcRenderer.invoke('conv:create', personaId),
    rename: (personaId, cid, title) => ipcRenderer.invoke('conv:rename', personaId, cid, title),
    delete: (personaId, cid) => ipcRenderer.invoke('conv:delete', personaId, cid),
    setActive: (personaId, cid) => ipcRenderer.invoke('conv:setActive', personaId, cid),
    export: (payload) => ipcRenderer.invoke('conv:export', payload)
  },
  models: {
    list: (draftSettings) => ipcRenderer.invoke('models:list', draftSettings)
  },
  dialog: {
    pickImage: () => ipcRenderer.invoke('dialog:pick-image'),
    pickModel: () => ipcRenderer.invoke('dialog:pick-model')
  },
  persona: {
    export: (persona) => ipcRenderer.invoke('persona:export', persona),
    import: () => ipcRenderer.invoke('persona:import')
  },
  tools: {
    run: (name, args) => ipcRenderer.invoke('tools:run', { name, args })
  },
  uex: {
    verify: (apiKey) => ipcRenderer.invoke('uex:verify', apiKey)
  },
  starFleet: {
    login: (credentials) => ipcRenderer.invoke('starfleet:login', credentials),
    status: () => ipcRenderer.invoke('starfleet:status'),
    logout: () => ipcRenderer.invoke('starfleet:logout')
  },
  spotify: {
    authStart: (clientId) => ipcRenderer.invoke('spotify:authStart', clientId),
    status: () => ipcRenderer.invoke('spotify:status'),
    disconnect: () => ipcRenderer.invoke('spotify:disconnect')
  },
  hue: {
    discover: () => ipcRenderer.invoke('hue:discover'),
    pair: (bridgeIp) => ipcRenderer.invoke('hue:pair', bridgeIp),
    status: () => ipcRenderer.invoke('hue:status'),
    unpair: () => ipcRenderer.invoke('hue:unpair')
  },
  ha: {
    status: () => ipcRenderer.invoke('ha:status')
  },
  command: {
    run: (action) => ipcRenderer.invoke('command:run', action)
  },
  image: {
    generate: (prompt) => ipcRenderer.invoke('image:generate', prompt),
    models: () => ipcRenderer.invoke('image:models'),
    sdOptions: (draftSettings) => ipcRenderer.invoke('image:sdOptions', draftSettings),
    log: () => ipcRenderer.invoke('image:log'),
    clearLog: () => ipcRenderer.invoke('image:clearLog')
  },
  app: {
    version: () => ipcRenderer.invoke('app:version')
  },
  gallery: {
    list: () => ipcRenderer.invoke('gallery:list'),
    delete: (id) => ipcRenderer.invoke('gallery:delete', id),
    clear: () => ipcRenderer.invoke('gallery:clear')
  },
  expression: {
    classify: (text, emotions) => ipcRenderer.invoke('expression:classify', { text, emotions })
  },
  stt: {
    onToggle: (cb) => {
      const fn = (_e, edge = 'toggle') => cb(edge)
      ipcRenderer.on('stt:toggle', fn)
      return () => ipcRenderer.removeListener('stt:toggle', fn)
    },
    onGlobalStatus: (cb) => {
      const fn = (_e, status) => cb(status)
      ipcRenderer.on('stt:globalStatus', fn)
      ipcRenderer.invoke('stt:globalStatus').then(cb)
      return () => ipcRenderer.removeListener('stt:globalStatus', fn)
    },
    // Prochain bouton de joystick pressé, jusqu'à l'arrêt renvoyé.
    captureStick: (cb) => {
      const fn = (_e, key) => cb(key)
      ipcRenderer.on('stt:stick', fn)
      ipcRenderer.send('stt:captureStick', true)
      return () => {
        ipcRenderer.removeListener('stt:stick', fn)
        ipcRenderer.send('stt:captureStick', false)
      }
    },
    windowsMicrophone: () => ipcRenderer.invoke('stt:windowsMicrophone'),
    transcribeCloud: (wavBuffer, options) => ipcRenderer.invoke('stt:transcribeCloud', wavBuffer, options)
  },
  usage: {
    get: () => ipcRenderer.invoke('usage:get'),
    reset: () => ipcRenderer.invoke('usage:reset')
  },
  update: {
    install: () => ipcRenderer.invoke('update:install'),
    check: () => ipcRenderer.invoke('update:check'),
    onAvailable: (cb) => {
      const fn = (_e, info) => cb(info)
      ipcRenderer.on('update:available', fn)
      return () => ipcRenderer.removeListener('update:available', fn)
    },
    onNone: (cb) => {
      const fn = () => cb()
      ipcRenderer.on('update:none', fn)
      return () => ipcRenderer.removeListener('update:none', fn)
    },
    onProgress: (cb) => {
      const fn = (_e, info) => cb(info)
      ipcRenderer.on('update:progress', fn)
      return () => ipcRenderer.removeListener('update:progress', fn)
    },
    onReady: (cb) => {
      const fn = (_e, info) => cb(info)
      ipcRenderer.on('update:ready', fn)
      return () => ipcRenderer.removeListener('update:ready', fn)
    },
    onError: (cb) => {
      const fn = (_e, msg) => cb(msg)
      ipcRenderer.on('update:error', fn)
      return () => ipcRenderer.removeListener('update:error', fn)
    }
  },
  tts: {
    voices: () => ipcRenderer.invoke('tts:voices'),
    speak: (text, voice) => ipcRenderer.invoke('tts:speak', { text, voice }),
    ship: {
      status: () => ipcRenderer.invoke('tts:ship-status'),
      install: () => ipcRenderer.invoke('tts:ship-install'),
      remove: () => ipcRenderer.invoke('tts:ship-remove'),
      abort: () => ipcRenderer.send('tts:ship-abort'),
      warm: () => ipcRenderer.send('tts:ship-warm'),
      cancel: () => ipcRenderer.send('tts:ship-cancel'),
      onStatus: (cb) => {
        const fn = (_e, status) => cb(status)
        ipcRenderer.on('tts:ship-status', fn)
        return () => ipcRenderer.removeListener('tts:ship-status', fn)
      }
    }
  },
  chat: {
    send: (messages, opts) => ipcRenderer.send('chat:send', messages, opts),
    abort: () => ipcRenderer.send('chat:abort'),
    onChunk: (cb) => {
      const fn = (_e, chunk) => cb(chunk)
      ipcRenderer.on('chat:chunk', fn)
      return () => ipcRenderer.removeListener('chat:chunk', fn)
    },
    onDone: (cb) => {
      const fn = (_e, full) => cb(full)
      ipcRenderer.on('chat:done', fn)
      return () => ipcRenderer.removeListener('chat:done', fn)
    },
    onError: (cb) => {
      const fn = (_e, msg) => cb(msg)
      ipcRenderer.on('chat:error', fn)
      return () => ipcRenderer.removeListener('chat:error', fn)
    },
    onTool: (cb) => {
      const fn = (_e, evt) => cb(evt)
      ipcRenderer.on('chat:tool', fn)
      return () => ipcRenderer.removeListener('chat:tool', fn)
    },
    onUsage: (cb) => {
      const fn = (_e, u) => cb(u)
      ipcRenderer.on('chat:usage', fn)
      return () => ipcRenderer.removeListener('chat:usage', fn)
    },
    onImage: (cb) => {
      const fn = (_e, payload) => cb(payload)
      ipcRenderer.on('chat:image', fn)
      return () => ipcRenderer.removeListener('chat:image', fn)
    }
  }
}

contextBridge.exposeInMainWorld('api', api)
