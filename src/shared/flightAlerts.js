import { rechargeDetector } from '../renderer/public/deck/engineering.js'
import { shieldFaces } from './flightPersona.js'

// Les événements restent sur le PC. Aucun accès aux commandes du jeu.
export const alertTypes = {
  hydrogen: ['Hydrogène', 'Hydrogène à {niveau} %.', 15],
  quantum: ['Carburant quantique', 'Carburant quantique à {niveau} %.', 15],
  shield: ['Boucliers', 'Bouclier {face} à {niveau} %.', 25],
  recharge: ['Recharge des boucliers', 'Recharge des boucliers en cours.'],
  gear: ['Train sorti', 'Train d’atterrissage déployé.'],
  link: ['Reconnexion', 'Liaison avec le vaisseau rétablie.']
}

export const contextAlerts = {
  welcome: ['Entrée à bord', 'Bienvenue à bord.'],
  reactors: ['Réacteurs allumés', 'Réacteurs opérationnels.'],
  gearUp: ['Train rentré', 'Train rentré, bonne route.'],
  hull: ['Intégrité de la coque', 'Attention, intégrité de la coque à {niveau} %.'],
  touchdown: ['Vaisseau posé', 'Atterrissage confirmé. Bienvenue à destination.']
}

export function alertSettings(saved) {
  const values = { enabled: saved?.enabled === true }
  for (const [key, [, message, limit]] of Object.entries(alertTypes)) {
    const row = saved?.[key]
    values[key] = {
      on: key === 'recharge' ? row?.on === true : row?.on !== false,
      text: typeof row?.text === 'string' ? row.text.slice(0, 120) : message,
      limit: limit && Number.isInteger(row?.limit) ? Math.min(95, Math.max(1, row.limit)) : limit
    }
  }
  for (const [key, text] of [
    ['terrain', 'Attention, terrain proche.'],
    ['sink', 'Descente rapide, vérifie la vitesse verticale.'],
    ...Object.entries(contextAlerts).map(([key, [, text]]) => [key, text])
  ]) {
    const row = saved?.[key]
    values[key] = {
      on: row?.on === true,
      ...(key === 'hull'
        ? { limit: Number.isInteger(row?.limit) ? Math.min(95, Math.max(1, row.limit)) : 50 }
        : {}),
      text: typeof row?.text === 'string' && row.text.trim() ? row.text.slice(0, 120) : text
    }
  }
  return values
}

export function flightAlerts() {
  let previous,
    ship,
    online = false,
    reconnecting = false,
    gear = null,
    count = 0
  const charging = rechargeDetector()
  const active = new Set(),
    last = new Map()
  return (data, options, now) => {
    if (!options.enabled || data.simulation || data.status !== 'Flux actif' || data.frameAge >= 2000) {
      charging(null, now)
      active.delete('recharge')
    }
    if (!options.enabled || data.simulation || data.status === 'Déconnecté') {
      ship = undefined
      online = reconnecting = false
      previous = null
      gear = null
      active.clear()
      last.clear()
      return []
    }
    if (data.status !== 'Flux actif' || data.frameAge >= 2000) {
      active.delete('terrain')
      active.delete('sink')
      if (online && data.status !== 'Sans données') reconnecting = true
      online = false
      previous = null
      gear = null
      if (data.status === 'Sans données') {
        ship = undefined
        reconnecting = false
      }
      return []
    }
    const lines = []
    const emit = (key, id = key, level = '', face = '') => {
      const row = options[key]
      if (!row?.on || now - (last.get(id) ?? -Infinity) < 30000) return
      last.set(id, now)
      lines.push({
        key,
        level,
        face,
        text: (row.text.trim() || alertSettings()[key].text)
          .replaceAll('{niveau}', String(level))
          .replaceAll('{face}', options.faces?.[face] ?? face)
      })
    }
    if (ship !== data.model) {
      active.clear()
      last.clear()
      previous = null
      gear = null
      ship = data.model
      if (ship) emit('welcome')
    }
    if (reconnecting) emit('link')
    online = true
    reconnecting = false
    const limit = (key, value, id = key, face = '') => {
      if (!Number.isFinite(value) || value < 0 || value > 1) return
      if (!options[key]) return
      const pct = Math.round(value * 100)
      if (pct >= options[key].limit + 5) active.delete(id)
      if (pct <= options[key].limit && !active.has(id)) {
        active.add(id)
        emit(key, id, pct, face)
      }
    }
    limit('hydrogen', data.hydrogen)
    limit('quantum', data.quantum)
    limit('hull', data.health)
    if (previous?.indicators?.reactors === false && data.indicators?.reactors === true) emit('reactors')
    if (previous?.approach?.landed === false && data.approach?.landed === true) emit('touchdown')
    if (gear === true && data.indicators?.gear === false) emit('gearUp')
    previous = data
    if (count !== data.faceCount) {
      for (const id of active) if (id.startsWith('shield')) active.delete(id)
      count = data.faceCount
    }
    if ([2, 4].includes(count) && data.faces?.slice(0, count).some(Number.isFinite)) {
      for (let i = 0; i < count; i++) limit('shield', data.faces[i], 'shield' + i, shieldFaces[i])
    } else limit('shield', count === 1 ? (data.faces?.[0] ?? data.shield) : data.shield, 'shield', 'global')
    if (!charging(data, now)) active.delete('recharge')
    else if (!active.has('recharge')) {
      active.add('recharge')
      if (!lines.length) emit('recharge')
    }
    if (gear === false && data.indicators?.gear === true) emit('gear')
    if (typeof data.indicators?.gear === 'boolean') gear = data.indicators.gear
    for (const [key, event] of [
      ['terrain', data.approach?.near],
      ['sink', data.approach?.rapid && data.approach?.gear === 'sorti']
    ]) {
      if (!event) active.delete(key)
      else if (!active.has(key) && options[key]?.on) {
        active.add(key)
        emit(key)
      }
    }
    return lines
  }
}
