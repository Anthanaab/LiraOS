import { useEffect, useState } from 'react'
import { contextAlerts, alertTypes, alertSettings, flightAlerts } from '../../../shared/flightAlerts.js'
import { localVoice, speaking, speechEvents } from '../lib/speech.js'
import { styles, personaOptions, pickClip, shieldFaces } from '../../../shared/flightPersona.js'
import VoiceEntry from './VoiceEntry.jsx'
import { useFlightPersona } from './useFlightPersona.js'
import { playAlert } from '../lib/flightAudio.js'
import { micBusy } from '../lib/mic.js'
import { makeT, useT } from '../lib/i18n.js'
const store = 'lira-flight-alerts-v1'
function read() {
  try {
    return alertSettings(JSON.parse(localStorage.getItem(store)))
  } catch {
    return alertSettings()
  }
}

const shipStore = store + '-ships'
function readShips() {
  try {
    const rows = JSON.parse(localStorage.getItem(shipStore))
    return new Map(
      rows.filter(([name]) => typeof name === 'string').map(([name, value]) => [name, alertSettings(value)])
    )
  } catch {
    return new Map()
  }
}

// Seuls les textes livrés avec Lira sont traduits. Ceux du joueur restent intacts
// et le stockage garde la version d’origine.
const defaultTexts = alertSettings()
function announcement(t, key, text) {
  const line = text.trim() || defaultTexts[key].text
  return line === defaultTexts[key].text ? t(line) : text
}
function localized(t, values) {
  const rows = Object.entries(values).map(([key, row]) => [
    key,
    row?.text === undefined ? row : { ...row, text: announcement(t, key, row.text) }
  ])
  return { ...Object.fromEntries(rows), faces: Object.fromEntries(shieldFaces.map((face) => [face, t(face)])) }
}

// Une seule sortie dans la fenêtre principale, même avec plusieurs cockpits.
export function useFlightAlerts(settings) {
  // Appelé par App, au-dessus du fournisseur de langue.
  const t = makeT(settings?.language)
  const [defaults, set] = useState(read)
  const [ships, updateShips] = useState(readShips)
  const withRecharge = defaults.recharge.on || [...ships.values()].some((row) => row.recharge.on)
  const pilot = useFlightPersona(settings, withRecharge)
  const { options, pack, persona, voice, windows, script } = pilot
  const [model, selectModel] = useState('')
  const custom = ships.has(model)
  const values = ships.get(model) ?? defaults
  function saveShips(next) {
    try {
      localStorage.setItem(shipStore, JSON.stringify([...next]))
    } catch {
      show(t('Stockage indisponible · choix temporaire'))
    }
    updateShips(next)
  }
  const [status, show] = useState('')
  const [engine] = useState(() => ({ process: flightAlerts(), current: null }))
  useEffect(() => {
    engine.positions = new Map()
  }, [persona?.id, script])
  function cancel() {
    engine.current?.abort()
    engine.current = null
  }
  function occupied() {
    return micBusy() || speaking() || window.speechSynthesis?.speaking
  }
  async function say(notices, test = false) {
    if (engine.current || occupied()) {
      if (test) show(t('Micro ou voix occupé. Réessaie après la prise.'))
      return
    }
    const job = new AbortController()
    const { signal } = job
    engine.current = job
    engine.manual = test
    engine.approach = null
    async function local(text) {
      const selected = windows ? voice.name : ''
      const speaker = await localVoice(windows ? voice.language : t.locale, selected)
      signal.throwIfAborted()
      if (!speaker) throw Error(t('Voix Windows indisponible. Vérifie Réglages → Voix.'))
      if (occupied()) return
      const line = new SpeechSynthesisUtterance(text)
      line.voice = speaker
      line.lang = speaker.lang
      line.rate = windows ? voice.rate : 1
      await playAlert(line, signal)
      return speaker.name
    }
    const choose = (notice) => pickClip(options, engine.positions, notice, test ? notice.index : undefined)
    try {
      const approach = notices.filter((n) => n.key === 'terrain' || n.key === 'sink')
      if (approach.length) {
        engine.approach = approach.map((n) => n.key)
        notices = notices.filter((n) => !approach.includes(n))
        const name = await local(approach.map((n) => n.text).join(' '))
        if (engine.current === job) engine.approach = null
        if (name) show(t('Approche · Windows · {name}', { name }))
        if (!notices.length || signal.aborted) return
      }
      const contextual = notices.filter((n) => Object.hasOwn(contextAlerts, n.key))
      if (contextual.length) {
        notices = notices.filter((n) => !contextual.includes(n))
        const name = await local(contextual.map((n) => n.text).join(' '))
        if (name && !signal.aborted) show(t('Vaisseau · Windows · {name}', { name }))
        if (!notices.length || signal.aborted) return
      }
      if (windows && options.usePersona && script) {
        const lines = notices.map((n) => {
          const level = options.includeLevel && Number.isFinite(n.level) ? ' ' + n.level + ' %.' : ''
          return script[choose(n)] + level
        })
        const name = await local(lines.join(' '))
        if (!signal.aborted && name) show(persona.name + ' · Windows · ' + name)
        return
      }
      if (!pack) {
        const name = await local(notices.map((n) => n.text).join(' '))
        if (!signal.aborted && name) show(t('Voix locale · {name}', { name }))
        return
      }
      let warning = ''
      for (const notice of notices) {
        if (signal.aborted || occupied()) return
        const url = pack.clips[choose(notice)]
        try {
          await playAlert(new Audio(url), signal)
        } catch {
          if (signal.aborted) return
          try {
            await local(notice.text)
            warning = t('Extrait illisible. Voix locale utilisée.')
          } catch {
            warning = t('Extrait et voix locale indisponibles.')
          }
          continue
        }
        if (!signal.aborted && options.includeLevel && Number.isFinite(notice.level))
          try {
            await local(notice.level + ' %.')
          } catch {
            warning = t('Voix locale indisponible pour les pourcentages.')
          }
      }
      if (!signal.aborted) show(warning || t('Voix de {name} · lecture sur ce PC', { name: persona.name }))
    } catch (error) {
      if (!signal.aborted) show(error.message || t('Lecture locale indisponible.'))
    } finally {
      if (engine.current === job) engine.current = null
    }
  }
  useEffect(() => {
    window.addEventListener('lira-mic-start', cancel)
    speechEvents.addEventListener('start', cancel)
    return () => {
      window.removeEventListener('lira-mic-start', cancel)
      speechEvents.removeEventListener('start', cancel)
      cancel()
    }
  }, [])
  useEffect(() => {
    show('')
    if (!persona) {
      cancel()
      engine.process = flightAlerts()
      return
    }
    let disposed = false,
      timer
    async function tick() {
      try {
        const data = await window.api.starCitizen.instruments()
        if (disposed || !data) return
        const ship = (data.status === 'Flux actif' && !data.simulation && data.model) || ''
        if (ship !== engine.model) {
          if (!engine.manual) cancel()
          engine.model = ship
          selectModel(ship)
        }
        const notices = engine.process(data, localized(t, ships.get(ship) ?? defaults), performance.now())
        if (
          !engine.manual &&
          engine.approach?.some((key) =>
            key === 'terrain'
              ? !data.approach?.near
              : !data.approach?.rapid || data.approach?.gear !== 'sorti'
          )
        )
          cancel()
        if (data.status !== 'Flux actif' || data.simulation || data.frameAge >= 2000) {
          if (!engine.manual) cancel()
        } else if (notices.length) void say(notices)
      } catch {
        if (!disposed) cancel()
      } finally {
        if (!disposed) timer = setTimeout(tick, 400)
      }
    }
    tick()
    return () => {
      disposed = true
      clearTimeout(timer)
      cancel()
    }
  }, [defaults, ships, persona?.id, voice, options, pack, t.lang])
  return {
    values,
    status,
    model,
    custom,
    toggleShip() {
      if (!model) return
      const next = new Map(ships)
      if (custom) next.delete(model)
      else next.set(model, defaults)
      saveShips(next)
    },
    change(next) {
      if (custom) return saveShips(new Map(ships).set(model, next))
      try {
        localStorage.setItem(store, JSON.stringify(next))
        show('')
      } catch {
        show(t('Stockage indisponible · choix temporaire'))
      }
      set(next)
    },
    pilot,
    stt: settings?.stt,
    test: (key = 'hydrogen', index = 0) => {
      const row = values[key]
      const text = announcement(t, key, row.text)
        .replaceAll('{niveau}', String(row.limit))
        .replaceAll('{face}', t('avant'))
      return say([{ key, index, level: row.limit, face: 'avant', text }], true)
    }
  }
}

function PersonaSetup({ pilot }) {
  const t = useT()
  const {
    persona,
    voice,
    windows,
    options,
    update,
    script,
    pack,
    prepare,
    notice,
    busy,
    forget,
    loading,
    canForget,
    abort
  } = pilot
  return (
    <div className="space-y-3">
      <label className="flex flex-wrap gap-3 items-center">
        {t('Voix des annonces')}
        <select
          className="input flex-1"
          value={options.usePersona ? 'persona' : 'local'}
          onChange={(e) => update({ usePersona: e.target.value === 'persona' })}
        >
          <option value="local">{t('Windows · annonces simples')}</option>
          <option value="persona">{t('Persona actif · {name}', { name: persona?.name })}</option>
        </select>
      </label>
      {options.usePersona && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 whitespace-nowrap">
              {t('Style de {name}', { name: persona?.name })}
              <select
                className="input w-auto"
                disabled={!!busy}
                value={options.style}
                onChange={(e) =>
                  update(personaOptions({ ...options, style: e.target.value, lines: undefined }))
                }
              >
                {Object.entries(styles).map(([id, item]) => (
                  <option key={id} value={id}>
                    {t(item.name)}
                  </option>
                ))}
              </select>
            </label>
            <span className="text-slate-300">
              {windows ? 'Windows · ' + (voice.name || t('automatique')) : voice}
              {!(windows ? persona?.windowsVoice : persona?.voiceName) ? ' · ' + t('voix globale') : ''}
            </span>
          </div>
          <p className="text-xs text-slate-300">
            {t('Changer de style remplace les répliques principales et conserve tes variantes. Lira alterne les répliques de chaque alerte. Utilise {face} pour le côté du bouclier.')}
          </p>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              disabled={!!busy}
              checked={options.includeLevel}
              onChange={(e) => update({ includeLevel: e.target.checked })}
            />
            {t('Ajouter le pourcentage exact avec la voix locale Windows')}
          </label>
          {!script && (
            <p role="alert" className="text-amber-300">
              {t('Vérifie les variantes vides ou identiques et les accolades. Seul {face} est accepté pour les boucliers. Les annonces simples prennent le relais.')}
            </p>
          )}
          {windows ? (
            <div className="space-y-2">
              <p>
                {t('Lecture immédiate sur ce PC, sans préparation. Choisis la voix et le débit dans Réglages → Voix.')}
              </p>
              {canForget && (
                <button className="persona-btn" onClick={forget}>
                  {t('Supprimer les extraits Edge enregistrés')}
                </button>
              )}
            </div>
          ) : (
            <div className="rounded-lg border border-slate-700 p-3 space-y-2">
              <p>
                {t('La préparation envoie à Microsoft Edge TTS le nom de la voix et les répliques à enregistrer. Les extraits restent sur ce PC. Aucune mesure, conversation ou fiche de persona n’est transmise.')}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                {busy ? (
                  <button className="persona-btn" onClick={abort}>
                    {t('Annuler la préparation')}
                  </button>
                ) : (
                  !pack && (
                    <button className="persona-btn" disabled={loading || !script || !voice} onClick={prepare}>
                      {t('Préparer la voix')}
                    </button>
                  )
                )}
                {canForget && !busy && (
                  <button className="persona-btn" onClick={forget}>
                    {t('Supprimer les extraits')}
                  </button>
                )}
                <span role="status" className={pack ? 'text-lira-accent' : 'text-amber-300'}>
                  {t.message(busy) ||
                    (loading
                      ? t('Chargement…')
                      : pack
                        ? t('Voix prête · {name}', { name: persona.name })
                        : script
                          ? t('Voix à préparer · annonces Windows en attendant')
                          : '')}
                </span>
              </div>
            </div>
          )}
        </>
      )}
      {notice && (
        <p role="status" className="text-amber-300">
          {t.message(notice)}
        </p>
      )}
    </div>
  )
}
export function FlightAlerts({
  alerts: { values, change, status, test, pilot, stt, model, custom, toggleShip }
}) {
  const t = useT()
  const { options, update, busy, pack, script, windows } = pilot
  const ready = windows ? !!script : !!pack
  return (
    <details className="module space-y-3 text-sm flight-announcements">
      <summary className="cursor-pointer font-semibold">
        {t('Annonces de vol')} · {values.enabled ? t('Activées') : t('Désactivées')}
      </summary>
      <p className="text-slate-300">
        {t('Les annonces sont lues sur ce PC et se taisent pendant la prise micro. Aucun envoi au jeu.')}
      </p>
      <PersonaSetup pilot={pilot} />
      <div className="flex items-center flex-wrap gap-3 border-y border-lira-border py-3">
        <b>{custom ? t('Annonces de {model}', { model }) : t('Réglages communs')}</b>
        {model ? (
          <button
            className="persona-btn"
            onClick={() => {
              if (!custom || window.confirm(t('Supprimer les réglages propres à {model} ?', { model }))) toggleShip()
            }}
          >
            {custom ? t('Revenir aux réglages communs') : t('Personnaliser pour {model}', { model })}
          </button>
        ) : (
          <span>{t('Connecte ton vaisseau pour lui associer des annonces.')}</span>
        )}
        <p className="text-xs text-slate-400">
          {t('Le modèle peut mémoriser les alertes activées, les seuils et les textes Windows. La voix et les répliques du persona restent communes.')}
        </p>
      </div>
      <div className="flex flex-wrap gap-3 items-center">
        <label>
          <input
            type="checkbox"
            checked={values.enabled}
            onChange={(e) => change({ ...values, enabled: e.target.checked })}
          /> {t('Activer les annonces de vol')}
        </label>
        {!options.usePersona && (
          <button className="persona-btn" onClick={() => test()}>
            {t('Essayer la voix locale')}
          </button>
        )}
        <span role="status">{t.message(status)}</span>
      </div>
      <fieldset className="flight-replies space-y-2">
        <legend>{t('Approche et vie à bord · lecture Windows locale')}</legend>
        {Object.entries({
          terrain: 'Terrain à 30 m ou moins en descente',
          sink: 'Descente rapide · train sorti',
          ...Object.fromEntries(Object.entries(contextAlerts).map(([key, [label]]) => [key, label]))
        }).map(([key, source]) => {
          const title = t(source)
          const row = values[key]
          const edit = (patch) => change({ ...values, [key]: { ...row, ...patch } })
          return (
            <div key={key} className="flex gap-2 items-center flex-wrap">
              <label>
                <input type="checkbox" checked={row.on} onChange={(e) => edit({ on: e.target.checked })} />{' '}
                {title}
              </label>
              {key === 'hull' && (
                <label>
                  {t('Seuil')}{' '}
                  <input
                    type="range"
                    min="1"
                    max="95"
                    aria-label={t('Seuil de coque')}
                    value={row.limit}
                    onChange={(e) => edit({ limit: Number(e.target.value) })}
                  />{' '}
                  {t('{percent} %', { percent: row.limit })}
                </label>
              )}
              <input
                className="input flex-1 min-w-48"
                maxLength={120}
                aria-label={t('Annonce · {title}', { title })}
                value={row.text === defaultTexts[key].text ? t(row.text) : row.text}
                onChange={(e) => edit({ text: e.target.value })}
              />
              <button className="persona-btn" disabled={!row.text.trim()} onClick={() => test(key)}>
                {t('Écouter')}
              </button>
            </div>
          )
        })}
      </fieldset>
      {Object.entries(alertTypes).map(([key, [source, sample, limit]]) => {
        const row = values[key]
        const name = t(source)
        const styleLine = styles[options.style][key]
        const line = options.usePersona ? options.lines[key] : row.text
        const shown = line === (options.usePersona ? styleLine : sample) ? t(line) : line
        const edit = (patch) => change({ ...values, [key]: { ...row, ...patch } })
        const canPreview = ready && !!pilot.script?.[key === 'shield' ? 'shield-avant' : key]
        const variants = options.variants[key]
        const saveVariants = (lines) => update({ variants: { ...options.variants, [key]: lines } })
        const setLine = (value) =>
          options.usePersona ? update({ lines: { ...options.lines, [key]: value } }) : edit({ text: value })
        return (
          <div key={pilot.persona?.id + key} className="flight-replies space-y-2">
            <div className="flex flex-wrap gap-2 items-center">
              <label className="w-48">
                <input type="checkbox" checked={row.on} onChange={(e) => edit({ on: e.target.checked })} />{' '}
                {name}
              </label>
              {key === 'recharge' && (
                <span className="text-xs text-slate-300">
                  {t('Lira attend une hausse durable de la charge globale.')}{options.usePersona && !windows && ' ' + t('Active cette annonce avant de préparer la voix Edge.')}
                </span>
              )}
              {limit && (
                <label className="flex items-center gap-1">
                  <input
                    aria-label={t('Seuil · {name}', { name })}
                    type="range"
                    min="1"
                    max="95"
                    value={row.limit}
                    onChange={(e) => edit({ limit: Number(e.target.value) })}
                  />
                  <span className="w-12">{t('{percent} %', { percent: row.limit })}</span>
                </label>
              )}
            </div>
            <div className="flex gap-2 items-center flex-wrap">
              <input
                aria-label={(options.usePersona ? t('Réplique') : t('Annonce')) + ' · ' + name}
                className="input min-w-48 flex-1"
                maxLength={120}
                value={shown}
                disabled={!!busy}
                placeholder={t(options.usePersona ? styleLine : sample)}
                onChange={(e) => setLine(e.target.value)}
              />
              <VoiceEntry
                stt={stt}
                label={options.usePersona && variants.length < 5 ? t('Dicter / ajouter') : t('Dicter')}
                title={t('Personnaliser · {name}', { name })}
                disabled={!!busy}
                hint={
                  options.usePersona
                    ? t('Écris ou dicte ce que dira {name}. Jusqu’à cinq variantes par alerte.', { name: pilot.persona.name })
                    : t('Écris ou dicte ton annonce Windows.')
                }
                primary={options.usePersona ? t('Remplacer la réplique') : t('Remplacer l’annonce')}
                allowVariant={options.usePersona && variants.length < 5}
                validate={(value) => {
                  if (!options.usePersona) return
                  const plain = key === 'shield' ? value.replaceAll('{face}', '') : value
                  if (/[{}]/.test(plain)) return t('Seul {face} est accepté pour les boucliers.')
                  if (
                    [shown.trim() || t(styleLine), ...variants].some(
                      (known) => known.trim().toLowerCase() === value.toLowerCase()
                    )
                  )
                    return t('Cette réplique existe déjà.')
                }}
                onApply={(value, variant) => (variant ? saveVariants([...variants, value]) : setLine(value))}
              />
              <button
                type="button"
                className="persona-btn"
                aria-label={t('Écouter · {name}', { name })}
                disabled={options.usePersona && !canPreview}
                onClick={() => test(key)}
              >
                {t('Écouter')}
              </button>
            </div>
            {options.usePersona &&
              variants.map((line, i) => (
                <div key={i} className="flex items-center gap-2 flex-wrap">
                  <label className="text-slate-300 text-xs">{t('Variante {n}', { n: i + 1 })}</label>
                  <input
                    aria-label={t('Variante {n} · {name}', { n: i + 1, name })}
                    maxLength={120}
                    value={line}
                    disabled={!!busy}
                    className="input min-w-48 flex-1"
                    onChange={(e) => saveVariants(variants.map((v, j) => (i === j ? e.target.value : v)))}
                  />
                  <button
                    className="persona-btn"
                    aria-label={t('Retirer la variante {n} · {name}', { n: i + 1, name })}
                    disabled={!!busy}
                    onClick={() => saveVariants(variants.filter((_, j) => i !== j))}
                  >
                    {t('Retirer')}
                  </button>
                  <button
                    className="persona-btn"
                    aria-label={t('Écouter la variante {n} · {name}', { n: i + 1, name })}
                    disabled={!canPreview}
                    onClick={() => test(key, i + 1)}
                  >
                    {t('Écouter')}
                  </button>
                </div>
              ))}
          </div>
        )
      })}
      <p className="text-xs text-slate-400">
        {!options.usePersona && (
          <>
            {t('Utilise {niveau} pour le pourcentage et {face} pour le côté du bouclier.')}{' '}
          </>
        )}{t('Un seuil se réarme après une remontée de 5 points. Délai minimal de 30 secondes entre deux alertes identiques.')}
      </p>
      {options.usePersona ? (
        <button
          className="persona-btn"
          disabled={!!busy}
          onClick={() => update(personaOptions({ ...options, lines: undefined }))}
        >
          {t('Rétablir les répliques principales de ce style')}
        </button>
      ) : (
        <button
          className="persona-btn"
          onClick={() => change({ ...alertSettings(), enabled: values.enabled })}
        >
          {t('Rétablir les annonces par défaut')}
        </button>
      )}
    </details>
  )
}
