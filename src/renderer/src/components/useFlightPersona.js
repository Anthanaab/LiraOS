import { useState, useRef, useEffect, useMemo } from 'react'
import { personaOptions, scriptFor, matchingPack, makePack, styles } from '../../../shared/flightPersona.js'
import { flightCache } from '../lib/flightAudio.js'
import { personaVoice } from '../lib/copilot.js'
import { makeT } from '../lib/i18n.js'

// Les répliques livrées suivent la langue. Celles du joueur restent intactes.
function localized(t, options) {
  const lines = Object.entries(options.lines).map(([key, line]) => {
    const standard = styles[options.style][key]
    return [key, !line.trim() || line === standard ? t(standard) : line]
  })
  return { ...options, lines: Object.fromEntries(lines) }
}

function load(key) {
  try {
    return personaOptions(JSON.parse(localStorage.getItem(key)))
  } catch {
    return personaOptions()
  }
}

export function useFlightPersona(settings, withRecharge) {
  const persona = settings?.personas?.find((p) => p.id === settings.activePersonaId)
  const id = persona?.id
  const voice = useMemo(() => (id ? personaVoice(settings) : ''), [id, settings])
  const windows = voice?.engine === 'windows'
  const clean = settings?.voice?.cleanMarkdown !== false
  const key = 'lira-flight-persona-v1-' + id
  const saved = useMemo(() => load(key), [key])
  const [draft, setDraft] = useState(null)
  const options = draft?.key === key ? draft.options : saved
  const language = settings?.language
  const t = useMemo(() => makeT(language), [language])
  const script = useMemo(
    () => scriptFor(localized(t, options), windows || withRecharge, t),
    [t, options, windows, withRecharge]
  )
  const [cached, setCached] = useState(null)
  const [notice, show] = useState('')
  const [busy, progress] = useState('')
  const task = useRef(null)
  const available = cached?.id === id ? cached?.pack : null
  const pack =
    !windows && options.usePersona && matchingPack(available, voice, script, clean) ? available : null

  useEffect(() => {
    let current = true
    setCached(null)
    show('')
    progress('')
    if (id)
      flightCache(id)
        .then((pack) => {
          if (current) setCached({ id, pack })
        })
        .catch(() => {
          if (current) setCached({ id })
        })
    return () => {
      current = false
      task.current?.abort()
      task.current = null
    }
  }, [id, voice, clean])

  function update(patch) {
    const value = { ...options, ...patch }
    task.current?.abort()
    progress('')
    show('')
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      show(t('Stockage indisponible. Réglage temporaire.'))
    }
    setDraft({ key, options: value })
  }
  async function prepare() {
    if (windows || !options.usePersona || !id || !script || !voice || busy || cached?.id !== id) return
    const request = new AbortController()
    task.current = request
    const { signal } = request
    progress(t('Préparation…'))
    show('')
    try {
      const data = await makePack(
        { voice, script, clean, previous: available },
        window.api.tts.speak,
        signal,
        (n, total) => progress(t('Préparation · {n} / {total}', { n, total }))
      )
      signal.throwIfAborted()
      try {
        await flightCache(id, data)
      } catch {
        if (!signal.aborted) show(t('Stockage indisponible. Voix prête pour cette session seulement.'))
      }
      if (!signal.aborted) setCached({ id, pack: data })
    } catch (error) {
      if (!signal.aborted) show(error.message || t('Préparation impossible.'))
    } finally {
      if (task.current === request) {
        task.current = null
        progress('')
      }
    }
  }
  async function forget() {
    if (busy) return
    try {
      await flightCache(id, null)
      setCached((current) => (current?.id === id ? { id } : current))
      show(t('Extraits supprimés de ce PC.'))
    } catch {
      show(t('Impossible de supprimer les extraits.'))
    }
  }
  return {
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
    loading: cached?.id !== id,
    canForget: !!available,
    abort: () => task.current?.abort()
  }
}
