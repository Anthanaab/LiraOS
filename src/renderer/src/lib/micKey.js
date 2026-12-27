import { mouseButton, parseStick } from '../../../shared/micKey.js'

const arrows = { U: '↑', R: '→', D: '↓', L: '←' }

// Nom affiché du raccourci micro.
export function micKeyLabel(key, t) {
  if (!key) return ''
  const stick = parseStick(key)
  if (stick) {
    const name = stick.name || t('Joystick')
    return stick.button[0] === 'B'
      ? t('{name} · bouton {number}', { name, number: stick.button.slice(1) })
      : t('{name} · chapeau {number} {arrow}', { name, number: stick.button[1], arrow: arrows[stick.button[2]] })
  }
  const button = mouseButton(key)
  if (!button) return key
  const label = button === 3 ? t('Clic molette') : t('Souris bouton {number}', { number: button })
  return key.replace(/Mouse\d$/, '') + label
}

// Bouton de souris accepté comme raccourci. Les clics gauche et droit servent partout.
export const mouseKey = (button) => ({ 1: 'Mouse3', 3: 'Mouse4', 4: 'Mouse5' })[button] || null
