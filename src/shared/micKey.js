// Raccourci micro : accélérateur Electron (« Alt+Q »), bouton de souris (« Mouse4 »,
// avec ou sans modificateur) ou bouton de joystick, repéré par son appareil :
// Joy:<appareil>:<modèle>:<B1 à B128, ou H1U pour un chapeau>:<nom>
export const stickKey = ({ id, model, name }, button) => ['Joy', id, model, button, encodeURIComponent(name)].join(':')

export function parseStick(key) {
  const found = /^Joy:([0-9a-f]{32}):([0-9a-f]{32}):(B\d{1,3}|H[1-4][URDL]):([^:+]*)$/.exec(key)
  if (!found) return null
  const [, id, model, button, name] = found
  try {
    return { id, model, button, name: decodeURIComponent(name) }
  } catch {
    return null
  }
}

export const mouseButton = (key) => Number(/(?:^|\+)Mouse([345])$/.exec(key)?.[1]) || null
// Electron ne connaît que le clavier : souris et joysticks sont lus directement.
export const keyboardKey = (key) => !key.startsWith('Joy:') && !mouseButton(key)
