import { createRequire } from 'node:module'
import { stickKey } from '../shared/micKey.js'

// Joysticks, manettes et palonniers par DirectInput : jusqu’à 128 boutons et 4 chapeaux,
// lus aussi quand le jeu est au premier plan. Lecture partagée, le jeu garde l’appareil.
const stateSize = 16 + 128

// Boutons enfoncés dans un état DirectInput : 4 chapeaux puis 128 boutons.
export function pressedButtons(state) {
  const pressed = new Set()
  for (let hat = 0; hat < 4; hat++) {
    const angle = state.readUInt32LE(hat * 4)
    if ((angle & 0xffff) === 0xffff) continue
    // Une diagonale compte pour ses deux directions.
    for (const [side, at] of [['U', 0], ['R', 9000], ['D', 18000], ['L', 27000]]) {
      const gap = Math.abs(angle - at) % 36000
      if (Math.min(gap, 36000 - gap) < 6000) pressed.add('H' + (hat + 1) + side)
    }
  }
  for (let i = 0; i < 128; i++) if (state[16 + i] & 0x80) pressed.add('B' + (i + 1))
  return pressed
}

let system
export function windowsSticks() {
  if (process.platform !== 'win32') throw Error('Joystick disponible sous Windows.')
  if (system) return system
  const koffi = createRequire(import.meta.url)('koffi')
  const kernel = koffi.load('kernel32.dll')
  const user = koffi.load('user32.dll')
  const create = koffi
    .load('dinput8.dll')
    .func('int __stdcall DirectInput8Create(void* app, uint32_t version, const void* iid, _Out_ void** input, void* outer)')
  const found = koffi.proto('int __stdcall LiraStickFound(const void* device, void* ref)')
  const field = koffi.struct({ guid: 'void*', offset: 'uint32_t', type: 'uint32_t', flags: 'uint32_t' })
  const format = koffi.struct({
    size: 'uint32_t', fieldSize: 'uint32_t', flags: 'uint32_t', dataSize: 'uint32_t', count: 'uint32_t',
    fields: koffi.pointer(field)
  })
  const self = 'void*'
  const types = {
    release: [2, koffi.proto('uint32_t', [self])],
    createDevice: [3, koffi.proto('int', [self, 'const void*', koffi.out(koffi.pointer('void*')), 'void*'])],
    enumDevices: [4, koffi.proto('int', [self, 'uint32_t', koffi.pointer(found), 'void*', 'uint32_t'])],
    acquire: [7, koffi.proto('int', [self])],
    unacquire: [8, koffi.proto('int', [self])],
    state: [9, koffi.proto('int', [self, 'uint32_t', koffi.out('void*')])],
    setFormat: [11, koffi.proto('int', [self, koffi.pointer(format)])],
    cooperate: [13, koffi.proto('int', [self, 'void*', 'uint32_t'])],
    poll: [25, koffi.proto('int', [self])]
  }
  // Appel d’une méthode COM par son rang dans la table de l’objet.
  function call(object, name, ...args) {
    const [rank, type] = types[name]
    const method = koffi.decode(koffi.decode(object, 'void*'), rank * 8, 'void*')
    return koffi.call(method, type, object, ...args)
  }
  const check = (result, step) => {
    if (result < 0) throw Error('DirectInput ' + step + ' : 0x' + (result >>> 0).toString(16))
  }

  const app = kernel.func('void* __stdcall GetModuleHandleW(void* name)')(null)
  const iid = Buffer.from('318079bf3a48a24daa995d64ed369700', 'hex') // IID_IDirectInput8W
  const out = [null]
  check(create(app, 0x0800, iid, out, null), 'ouverture')
  const input = out[0]
  // DIDFT_OPTIONAL | DIDFT_ANYINSTANCE, puis chapeau ou bouton.
  const fields = [
    ...Array.from({ length: 4 }, (_, i) => ({ guid: null, offset: i * 4, type: 0x80ffff10, flags: 0 })),
    ...Array.from({ length: 128 }, (_, i) => ({ guid: null, offset: 16 + i, type: 0x80ffff0c, flags: 0 }))
  ]
  const layout = {
    size: koffi.sizeof(format), fieldSize: koffi.sizeof(field), flags: 1, dataSize: stateSize, count: fields.length, fields
  }
  const rawDevices = user.func('uint32_t __stdcall GetRawInputDeviceList(void* list, _Inout_ uint32_t* count, uint32_t size)')

  return (system = {
    // Nombre d’appareils branchés : change au branchement, sans interroger chaque joystick.
    count() {
      const count = [0]
      rawDevices(null, count, 16)
      return count[0]
    },
    // 4 : appareils de jeu. 2 : souris, pour l’essai sans joystick de scripts/check-mic.mjs.
    list(family = 4) {
      const sticks = []
      const each = (pointer) => {
        const info = Buffer.from(koffi.decode(pointer, 'uint8_t', 1100)) // DIDEVICEINSTANCEW
        sticks.push({
          id: info.toString('hex', 4, 20),
          model: info.toString('hex', 20, 36),
          name: info.toString('utf16le', 560, 1080).split('\0')[0].trim()
        })
        return 1
      }
      // Appareils branchés uniquement.
      check(call(input, 'enumDevices', family, each, null, 1), 'liste')
      return sticks
    },
    open(id) {
      const made = [null]
      check(call(input, 'createDevice', Buffer.from(id, 'hex'), made, null), 'appareil')
      const device = made[0]
      const close = () => {
        call(device, 'unacquire')
        call(device, 'release')
      }
      try {
        check(call(device, 'setFormat', layout), 'format')
        // Arrière-plan, non exclusif.
        check(call(device, 'cooperate', null, 0x0a), 'partage')
        check(call(device, 'acquire'), 'lecture')
      } catch (error) {
        close()
        throw error
      }
      const state = Buffer.alloc(stateSize)
      return {
        close,
        // Boutons enfoncés, ou null si l’appareil ne répond plus.
        read() {
          call(device, 'poll')
          return call(device, 'state', stateSize, state) < 0 ? null : pressedButtons(state)
        }
      }
    }
  })
}

// Suit un seul bouton. L’appareil peut être débranché puis rebranché à tout moment.
export function followStick({ id, model, button }, onPlugged = () => {}, sticks = windowsSticks(), now = () => performance.now()) {
  let device = null,
    ready = false,
    tries = 1,
    count = sticks.count(),
    checked = now()
  function open() {
    try {
      const all = sticks.list()
      const same = all.filter((stick) => stick.model === model)
      // Un autre port USB peut changer l’identifiant : un seul appareil du même modèle suffit.
      const target = all.find((stick) => stick.id === id) || (same.length === 1 && same[0])
      if (!target) return
      device = sticks.open(target.id)
      ready = false
      onPlugged(true)
    } catch {
      device = null
    }
  }
  function lose() {
    device?.close()
    device = null
    tries = 3
    onPlugged(false)
  }
  function retry() {
    const time = now()
    if (time - checked < 1000) return
    checked = time
    const current = sticks.count()
    // Windows peut mettre un instant à préparer l’appareil rebranché.
    if (current !== count) tries = 3
    count = current
    if (tries <= 0) return
    tries--
    open()
  }
  open()
  return {
    plugged: () => !!device,
    read() {
      if (!device) retry()
      const pressed = device?.read()
      if (device && !pressed) lose()
      const down = !!pressed?.has(button)
      // Bouton déjà enfoncé au branchement, ou interrupteur resté en position : ignoré.
      if (pressed && !down) ready = true
      return ready && down
    },
    close() {
      device?.close()
      device = null
    }
  }
}

// Attend le prochain bouton pressé, sur n’importe quel appareil. Renvoie de quoi arrêter.
export function captureStick(done, sticks = windowsSticks(), timers = globalThis, now = () => performance.now()) {
  const start = now()
  const open = []
  for (const stick of sticks.list()) {
    try {
      open.push({ stick, device: sticks.open(stick.id), before: null })
    } catch {
      // Appareil refusé : les autres restent utilisables.
    }
  }
  function stop() {
    timers.clearInterval(timer)
    for (const { device } of open.splice(0)) device.close()
  }
  const timer = timers.setInterval(() => {
    for (const item of open) {
      const pressed = item.device.read()
      if (!pressed) continue
      const fresh = item.before ? [...pressed].filter((button) => !item.before.has(button)) : []
      item.before = pressed
      // Les interrupteurs d’une manette des gaz arrivent ensemble, juste après l’ouverture.
      if (fresh.length !== 1 || now() - start < 200) continue
      stop()
      return done(stickKey(item.stick, fresh[0]))
    }
  }, 15)
  return stop
}
