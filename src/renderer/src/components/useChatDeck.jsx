import { useEffect, useMemo, useRef, useState } from 'react'
import { chatIntent, chatPhrase, dictionary, phraseKey, wakeKey } from '../../../shared/deckVoice.js'
import { localMic, micLabel } from '../lib/dictation.js'
import { displayIntent, reportIntent, flightReport, questions } from '../../../shared/flightReports.js'
import { speak, stopSpeech } from '../lib/speech.js'
import { useT } from '../lib/i18n.js'
import { effective } from '../../../shared/copilot.js'
import {
  audioPreference,
  saveAudio,
  phrasesOnly,
  prepareReplies,
  readSlot,
  slotKey,
  readWake,
  wakeStorage,
  readProfiles
} from '../lib/copilot.js'

const api = window.api.starCitizen

// Une seule phrase enregistrée sert dans les deux sens. Une variante
// qui contient déjà le mot d’appel ne peut pas servir dans le chat.
function chatRows(rows, actions, wake) {
  return rows.flatMap((row) => {
    if (!actions.has(row.action)) return []
    const [phrase, ...aliases] = [row.phrase, ...row.aliases].filter((text) => chatPhrase(text, wake))
    return phrase ? [{ ...row, phrase, aliases }] : []
  })
}

export function useChatDeck({ draft, persona, voiceName, stt, busy, abortMic, onCommands, onCockpit }) {
  const t = useT()
  const [wake, setWake] = useState(() => readWake(persona))
  const useAudio = () =>
    voiceName?.engine === 'windows'
      ? audioPreference(persona)
      : localStorage.getItem('lira-voice-audio-' + persona) === 'on'
  const [audioEnabled, setAudioEnabled] = useState(useAudio)
  useEffect(() => {
    setWake(readWake(persona))
    setAudioEnabled(useAudio())
    setDiagnosis(null)
  }, [persona])
  const [slot, setSlot] = useState(readSlot)
  const [profiles] = useState(readProfiles)
  const [game, setGame] = useState(null)
  const model = game?.model || ''
  const rows = useMemo(() => effective(profiles, slot, model), [profiles, slot, model])
  const [diagnosis, setDiagnosis] = useState(null)
  const [opened, setOpened] = useState(false)
  const [paused, setPaused] = useState(() => localStorage.getItem('lira-pause-chat-actions') === 'true')
  const [notice, setNotice] = useState('')
  const [reports, setReports] = useState(() => localStorage.getItem('lira-flight-questions') === 'true')
  const reading = useRef(null)
  useEffect(() => {
    function stopReport() {
      if (reading.current) stopSpeech()
      reading.current = null
    }
    window.addEventListener('lira-mic-start', stopReport)
    return () => {
      window.removeEventListener('lira-mic-start', stopReport)
      stopReport()
    }
  }, [persona, reports])
  async function report(text, current) {
    if (!reports) return false
    const target = displayIntent(wake, text)
    const kind = reportIntent(wake, text)
    if (!kind && !target) return false
    const data = target ? null : await api.instruments().catch(() => null)
    if (!current()) return true
    if (target) {
      const bus = new BroadcastChannel('lira-atelier-v1')
      bus.postMessage({ type: 'engineering', slot: target })
      bus.close()
    }
    const line = target
      ? 'Affichage de l’ingénierie demandé au cockpit ' + target + ' pour trente secondes.'
      : flightReport(kind, data)
    setDiagnosis(null)
    setNotice(line)
    const token = {}
    reading.current = token
    // Sortie séparée de la conversation et des commandes, même avec Edge sélectionné.
    const voice =
      voiceName?.engine === 'windows' ? voiceName : { engine: 'windows', language: 'fr-FR', rate: 1 }
    void speak(line, voice)
      .catch(() => {
        if (reading.current === token) setNotice(line + ' · ' + t('Audio Windows indisponible'))
      })
      .finally(() => {
        if (reading.current === token) reading.current = null
      })
    return true
  }

  const session = useRef(null)
  const eligible = useMemo(() => chatRows(rows, new Set(game?.actions), wake), [rows, game, wake])
  const hasProfiles = profiles.some((profile) => profile.rows.length > 0)

  function off(message = '') {
    const previous = session.current
    session.current = null
    if (previous) {
      previous.speaker?.dispose()
      setDiagnosis(null)
      abortMic()
      api.voiceOff()
      stopSpeech()
    }
    setNotice(message)
  }
  useEffect(
    () => () => {
      off()
    },
    [persona]
  )
  useEffect(() => {
    if (!hasProfiles && !opened) return
    let mounted = true
    let timer, lastState
    async function refresh() {
      const before = session.current
      const state = await api.voiceState().catch(() => null)
      if (!mounted) return
      const next = {
        model: state?.model || '',
        connected: state?.status === 'Flux actif' && !state.simulation,
        editing: !!state?.editingSlots?.length,
        pending: !!state?.actionsPending,
        error: state?.actionsError || '',
        actions: state?.controls?.actions?.map((a) => a.name) || []
      }
      const signature = JSON.stringify(next)
      if (lastState !== signature) {
        lastState = signature
        setGame(next)
      }
      if (
        before &&
        before === session.current &&
        (before.model !== next.model ||
          !next.connected ||
          next.editing ||
          next.pending ||
          !next.actions.length ||
          (before.ready && !state?.voiceActive))
      )
        off(t('Autorisation interrompue.'))
      timer = setTimeout(refresh, session.current ? 400 : 800)
    }
    refresh()
    return () => {
      mounted = false
      clearTimeout(timer)
    }
  }, [hasProfiles, opened])

  function togglePause() {
    off()
    localStorage.setItem('lira-pause-chat-actions', String(!paused))
    setPaused(!paused)
    setOpened(false)
  }

  function prepareGrant() {
    setNotice('')
    setDiagnosis(null)
    if (!armed) return null
    const grant = session.current ?? {
      wake,
      model,
      words: dictionary(rows),
      allowed: new Set(eligible.map((r) => r.action))
    }
    session.current = grant
    grant.speaker?.stop()
    stopSpeech()
    return grant
  }

  const words = useMemo(() => dictionary(rows), [rows])
  const typed = useMemo(() => {
    const text = draft.trim()
    if (paused || !text || text.startsWith('/') || !words.size) return null
    return chatIntent(words, wake, text, true)
  }, [draft, paused, words, wake])

  function submitTyped() {
    const text = draft.trim()
    if (!typed || busy) return
    if (!armed || !typed.action) {
      setNotice(hint || t('Commande ambiguë · aucun envoi.'))
      return
    }
    const grant = prepareGrant()
    return consume({ grant, typed: true, accepted: true }, text, 0)
  }

  function begin() {
    const grant = prepareGrant()
    if (!grant) return null
    // Le même geste micro ouvre la prise et valide le catalogue auprès de l’hôte.
    const id = api.voiceChat(phrasesOnly(eligible), wake, model).then((value) => {
      if (value && session.current === grant) {
        grant.ready = true
        if (audioEnabled && !grant.speaker) grant.speaker = prepareReplies(eligible, voiceName)
      }
      return value
    })
    return { grant, id }
  }

  async function consume(take, text, ms) {
    const { grant, id } = take || {}
    if (take && session.current !== grant) return true
    if (!text || (!grant && !rows.length)) return false
    const words = grant?.words || dictionary(rows)
    const exact = words.get(phraseKey(text))
    const intent = chatIntent(words, wake, text, true)
    if (!exact && (!intent || (!grant && !intent.action))) return false
    const feedback = (message) => {
      setDiagnosis({ text, ms: Math.round(ms) })
      setNotice(message)
      return true
    }
    if (!grant)
      return feedback(
        paused ? t('Commandes vocales en pause.') : hint || t('Cockpit indisponible. Répète la commande.')
      )
    if (!intent) return feedback(t('Commande non reconnue.'))
    if (intent.action && !grant.allowed.has(intent.action))
      return feedback(t('Action indisponible pour ce vaisseau · aucun envoi.'))
    setDiagnosis({ text, typed: take.typed, action: intent.action, ms: Math.round(ms) })
    if (take.typed && audioEnabled && !grant.speaker) grant.speaker = prepareReplies(eligible, voiceName)
    const result =
      take.accepted && grant.allowed.has(intent.action)
        ? await (
            take.typed
              ? api.submitChatAction({
                  rows: phrasesOnly(eligible),
                  model,
                  wake,
                  text,
                  action: intent.action
                })
              : api.voiceSubmit(id, text)
          ).catch(() => 'Résultat inconnu')
        : 'Commande non envoyée'
    if (session.current !== grant) return true
    setNotice(result)
    await grant.speaker?.say(
      intent.action,
      result,
      () => setNotice(result + ' · ' + t('audio indisponible')),
      !!intent.remainder
    )
    if (session.current !== grant) return true
    return intent.remainder ? { remainder: intent.remainder } : true
  }

  function nextStep() {
    if (!wakeKey(wake))
      return [t('Choisis un seul mot, sans ponctuation.'), t('Choisir le mot'), () => setOpened(true)]
    if (!hasProfiles) return [t('Associe une phrase à une action du jeu.'), t('Gérer les phrases'), onCommands]
    if (!game) return [t('Vérification du cockpit…')]
    if (!game.connected)
      return [t('Connecte Star Citizen pour utiliser tes phrases.'), t('Ouvrir le cockpit'), onCockpit]
    if (game.editing) return [t('Termine le test ou la modification dans le Studio.')]
    if (game.pending) return [t('Vérification des actions du jeu…')]
    if (!game.actions.length)
      return [t.message(game.error) || t('Active les commandes dans le cockpit.'), t('Ouvrir le cockpit'), onCockpit]
    if (!rows.length)
      return [
        t('Aucune phrase pour ce poste. Choisis un autre cockpit dans les options.'),
        t('Gérer les phrases'),
        onCommands
      ]
    if (!eligible.length) {
      const configured = rows.some((r) => game.actions.includes(r.action))
      return [
        configured
          ? t('Enregistre tes phrases sans « {wake} ».', { wake })
          : t('Le jeu ne propose aucune des actions associées.'),
        t('Gérer les phrases'),
        onCommands
      ]
    }
    return []
  }
  const [hint, label, navigate] = nextStep()
  const armed = !paused && !hint
  const example = eligible[0]?.phrase.replace(/[.!?…]+$/u, '').trim()
  const windows = voiceName?.engine === 'windows'
  const audioOption = (
    <label
      className="deck-chat-audio"
      title={
        windows
          ? t('Lecture locale sur ce PC.')
          : t('Au premier appui micro ou à la première commande écrite, Edge TTS reçoit les textes de confirmation du personnage.')
      }
    >
      <input
        type="checkbox"
        checked={audioEnabled}
        onChange={(e) => {
          off()
          saveAudio(persona, e.target.checked)
          setAudioEnabled(e.target.checked)
        }}
      />
      {t('Réponses vocales via')} {windows ? 'Windows' : 'Edge TTS'}
    </label>
  )
  const panel = (
    <section className="deck-chat-bar" aria-label={t('Deck vocal')} data-active={armed}>
      <div className="deck-chat-row">
        <div className="deck-chat-info">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <div className="deck-chat-title" role="status">
              <svg
                width="20"
                height="20"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M2 9v2M6 5v10M10 2v16M14 6v8M18 9v2" />
              </svg>
              {t('Commandes du jeu')}
              <strong>{armed ? t('Activé') : t('Désactivé')}</strong>
            </div>
          </div>
          <p>
            {paused
              ? t('Commandes en pause')
              : hint || (
                  <>
                    {t('Écris ou dis')} <b>{t('« {text} »', { text: example })}</b> {t('dans le chat.')}
                  </>
                )}
          </p>
          {typed && armed && (
            <p role="status">
              {typed.action && eligible.some((r) => r.action === typed.action)
                ? t('À l’envoi · action du jeu · {phrase}', { phrase: eligible.find((r) => r.action === typed.action).phrase })
                : t('Commande ambiguë ou indisponible · aucun envoi')}
            </p>
          )}
          {armed && !opened && !audioEnabled && audioOption}
          {reports && <p>{t('Copilote · « {wake}, rapport de situation » · lecture Windows', { wake })}</p>}
          {!localMic(stt) && <p className="text-xs">{micLabel(stt, t)} · {t('Réglages → Micro')}</p>}
        </div>
        <div className="deck-chat-actions">
          {paused || !hint ? (
            <button type="button" onClick={togglePause}>
              {paused ? t('Reprendre') : 'Pause'}
            </button>
          ) : (
            label && (
              <button type="button" onClick={navigate}>
                {label}
              </button>
            )
          )}
          <button
            type="button"
            aria-label={t('Options du Deck vocal')}
            title={t('Options du Deck vocal')}
            aria-expanded={opened}
            onClick={() => setOpened(!opened)}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M2 6h3m5 0h8M2 14h8m5 0h3" />
              <circle cx="7.5" cy="6" r="2.5" />
              <circle cx="12.5" cy="14" r="2.5" />
            </svg>
          </button>
        </div>
      </div>
      <div role="status" className="deck-chat-feedback">
        {notice && <strong data-accepted={notice.startsWith('Action acceptée')}>{t.message(notice)}</strong>}
        {diagnosis && (
          <span>
            {t(diagnosis.typed ? 'Écrit « {text} »' : 'Entendu « {text} »', { text: diagnosis.text })}
          </span>
        )}
      </div>
      {opened && (
        <div className="deck-chat-options space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong>
              {model || t('Tous vaisseaux')} · {t.plural(eligible.length, '{count} action disponible', '{count} actions disponibles')}
            </strong>
            <button type="button" className="phrase-link" onClick={onCommands}>
              {t('Gérer les phrases')} →
            </button>
          </div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={reports}
              disabled={busy}
              onChange={(e) => {
                setReports(e.target.checked)
                localStorage.setItem('lira-flight-questions', String(e.target.checked))
                setNotice('')
              }}
            /> {t('Questions au copilote · même si les commandes sont désactivées')}
          </label>
          {reports && (
            <p>
              {t('Au micro, avec « {wake} » au début ou à la fin.', { wake })} {Object.values(questions)
                .map((v) => v[0])
                .join(' · ')}. {t('« {wake}, affiche l’ingénierie sur l’écran deux » agrandit temporairement ce panneau sur le cockpit ouvert. Réponses sur ce PC uniquement.', { wake })}
            </p>
          )}
          {diagnosis && (
            <p>
              {diagnosis.action || t('Sans correspondance')} · {diagnosis.ms} ms
            </p>
          )}
          <fieldset disabled={busy} className="flex flex-wrap items-center gap-3">
            <label>
              {t('Poste vocal')}
              <select
                className="ml-1 rounded bg-lira-bg p-1"
                value={slot}
                onChange={(e) => {
                  localStorage.setItem(slotKey, e.target.value)
                  off()
                  setSlot(Number(e.target.value))
                }}
              >
                {Array.from({ length: 8 }, (_, i) => (
                  <option key={i} value={i + 1}>
                    Cockpit {i + 1}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('Mot d’appel facultatif')}{' '}
              <input
                className="ml-1 rounded border border-lira-border bg-lira-bg px-2 py-1"
                maxLength={32}
                value={wake}
                onChange={(e) => {
                  const value = e.target.value
                  off()
                  setWake(value)
                  if (wakeKey(value)) localStorage.setItem(wakeStorage(persona), value)
                }}
              />
            </label>
            {audioOption}
          </fieldset>
          <p>
            {t('Si tu utilises le mot d’appel, place-le une seule fois au début ou à la fin. Il est mémorisé pour ce personnage.')}
          </p>
          {eligible.length > 0 && (
            <ul className="space-y-1">
              {eligible.map((r) => (
                <li key={r.action}>
                  {[r.phrase, ...r.aliases].join(' / ')} → {r.action}
                </li>
              ))}
            </ul>
          )}
          <p className="text-lira-muted">
            {micLabel(stt, t)} · {t('10 s maximum par prise. Les conversations suivent les réglages du chat.')} {windows
              ? t('Les confirmations sont lues par Windows sur ce PC.')
              : t('Si les réponses vocales sont cochées, Edge TTS reçoit les textes de confirmation au premier appui micro ou à la première commande écrite, même si la lecture automatique est coupée.')}
          </p>
        </div>
      )}
    </section>
  )
  return { panel, begin, consume, report, typed, submitTyped }
}
