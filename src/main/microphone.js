import { createRequire } from 'node:module'
import { mouseButton, parseStick } from '../shared/micKey.js'
import { followStick } from './sticks.js'

// Star Citizen peut priver Windows de ses raccourcis globaux quand il est au premier
// plan, et Majuscule ou Ctrl tenus en vol les empêchent aussi. L’état de la touche micro
// choisie est donc lu directement : elle et ses modificateurs, aucune autre touche.
// Elle peut aussi être un bouton de souris ou de joystick.
const modifiers = { Control: [17], Alt: [18], Shift: [16], Super: [91, 92] }
export function virtualKey(shortcut) {
  const key = shortcut.split('+').at(-1)
  // Molette, puis les deux boutons latéraux.
  if (mouseButton(key)) return mouseButton(key) + 1
  if (/^[A-Z0-9]$/.test(key)) return key.charCodeAt(0)
  if (/^F([1-9]|1\d|2[0-4])$/.test(key)) return 111 + Number(key.slice(1))
  if (/^num\d$/.test(key)) return 96 + Number(key.slice(-1))
  const other = {
    Up: 38,
    Down: 40,
    Left: 37,
    Right: 39,
    Space: 32,
    Return: 13,
    Tab: 9,
    Backspace: 8,
    Delete: 46,
    Insert: 45,
    Home: 36,
    End: 35,
    PageUp: 33,
    PageDown: 34
  }
  return Object.hasOwn(other, key) ? other[key] : null
}
let keyState
function windowsReader() {
  if (process.platform !== 'win32') throw Error('Maintien global disponible sous Windows.')
  keyState ??= createRequire(import.meta.url)('koffi')
    .load('user32.dll')
    .func('short __stdcall GetAsyncKeyState(int vKey)')
  return (key) => !!(keyState(key) & 0x8000)
}

// `press` reçoit le raccourci global d’Electron, qui reste un second chemin : il répond
// encore quand Windows refuse la lecture directe (jeu lancé en administrateur).
export function micShortcut(
  key,
  hold,
  send,
  read,
  timers = globalThis,
  now = () => performance.now(),
  { follow = followStick, onPlugged } = {}
) {
  const button = parseStick(key)
  const code = button ? 0 : virtualKey(key)
  let stick = null
  try {
    if (button) {
      stick = follow(button, onPlugged)
      read = stick.read
    } else if (!code) throw Error('Touche non prise en charge.')
    read ??= windowsReader()
    read(code)
  } catch (error) {
    if (hold) throw error
    read = null
  }
  const mods = button ? [] : key.split('+').slice(0, -1).map((name) => modifiers[name] || [])
  let active = false,
    disposed = false,
    last = -Infinity
  // La touche encore enfoncée après sa capture dans les réglages n’ouvre pas le micro.
  let down = read ? read(code) : false

  function end(edge) {
    if (active) send(edge)
    active = false
  }
  function start() {
    last = now()
    if (!hold) return send('toggle')
    active = true
    send('down')
  }
  function check() {
    try {
      const pressed = read(code)
      if (pressed === down) return
      down = pressed
      if (!pressed) end('up')
      else if (mods.every((keys) => keys.some(read))) start()
    } catch {
      down = false
      end('cancel')
    }
  }
  const timer = read && timers.setInterval(check, 15)
  return {
    direct: !!read,
    plugged: () => !stick || stick.plugged(),
    press() {
      if (disposed) return
      if (read) check()
      if (down || hold) return
      // Répétition du clavier, ou appui déjà vu par la lecture directe.
      const recent = now() - last < 600
      last = now()
      if (!recent) send('toggle')
    },
    dispose() {
      disposed = true
      if (timer) timers.clearInterval(timer)
      stick?.close()
      end('cancel')
    }
  }
}
