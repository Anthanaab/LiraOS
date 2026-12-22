import { useEffect, useRef, useState } from 'react'
import { dictate, micLabel, prepareMic } from '../lib/dictation.js'
import { startRecording, micBusy, blobToFloat32Mono16k } from '../lib/mic.js'
import { stopSpeech } from '../lib/speech.js'
import { useT } from '../lib/i18n.js'

// Cette prise ne fait que remplir un brouillon. Elle ne passe ni par le chat,
// ni par l’autorisation des commandes vocales du jeu.
function Editor({ title, hint, primary, stt, validate, onApply, onClose, allowVariant }) {
  const t = useT()
  const ref = useRef(null)
  const job = useRef(null)
  const [text, setText] = useState('')
  const [phase, setPhase] = useState('')
  const [message, show] = useState('')
  const recording = phase === 'Écoute en cours'
  const value = text.trim()
  const problem = value && validate(value)

  function discard() {
    const current = job.current
    job.current = null
    clearTimeout(current?.timer)
    current?.rec?.stop().catch(() => {})
  }
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => {
      discard()
      dialog.close()
    }
  }, [])

  async function begin() {
    if (job.current) return
    if (micBusy()) return show(t('Le micro est déjà utilisé par Lira.'))
    const current = {}
    job.current = current
    setPhase('Préparation du micro…')
    show('')
    try {
      await prepareMic(stt)
      if (current !== job.current) return
      stopSpeech()
      const rec = await startRecording()
      if (current !== job.current) return await rec.stop()
      current.rec = rec
      setPhase('Écoute en cours')
      current.timer = setTimeout(() => {
        if (current !== job.current) return
        discard()
        setPhase('')
        show(t('Limite de 10 secondes atteinte. Prise annulée.'))
      }, 10000)
    } catch {
      if (current !== job.current) return
      discard()
      setPhase('')
      show(t('Micro indisponible. Vérifie Réglages → Micro.'))
    }
  }

  async function finish() {
    const current = job.current
    if (!current?.rec) return
    const rec = current.rec
    current.rec = null
    clearTimeout(current.timer)
    setPhase('Transcription…')
    const valid = () => current === job.current
    try {
      const audio = await blobToFloat32Mono16k(await rec.stop())
      if (!valid()) return
      if (audio.length < 4000 || audio.length > 192000 || !audio.some((v) => Math.abs(v) > 0.015))
        return show(t('Prise trop courte, trop longue ou trop faible. Réessaie.'))
      const line = await dictate(audio, stt, { prepared: true, deck: true, current: valid })
      if (!valid()) return
      const result = line.replace(/\s+/gu, ' ').trim()
      if (!result || result.length > 120)
        return show(t('Phrase vide ou trop longue. Réessaie en quelques mots.'))
      setText(result)
      show(t('Relis la transcription et corrige-la si besoin.'))
    } catch {
      if (valid()) show(t('Transcription impossible. Vérifie Réglages → Micro ou écris la phrase.'))
    } finally {
      if (valid()) {
        job.current = null
        setPhase('')
      }
    }
  }

  function apply(variant) {
    if (job.current || !value || problem) return
    onApply(value, variant)
    onClose()
  }

  return (
    <dialog
      ref={ref}
      aria-label={title}
      className="voice-entry space-y-4"
      onCancel={(e) => {
        e.preventDefault()
        discard()
        onClose()
      }}
    >
      <h3 className="text-xl font-semibold">{title}</h3>
      <p className="text-sm text-slate-300">{hint} {t('Aucun envoi au jeu.')}</p>
      <div className="voice-capture">
        <button
          type="button"
          className="persona-btn"
          disabled={!!phase && !recording}
          onClick={recording ? finish : begin}
        >
          {recording ? t('Terminer la dictée') : t('Démarrer la dictée')}
        </button>
        <span className="text-xs text-slate-300">{micLabel(stt, t)} · {t('10 s max.')}</span>
      </div>
      <input
        className="input w-full"
        aria-label={t('Texte à vérifier')}
        placeholder={t('Dicte ou écris ta phrase')}
        maxLength={120}
        value={text}
        disabled={!!phase}
        onChange={(e) => {
          setText(e.target.value)
          show('')
        }}
      />
      <p role="status" className={problem ? 'text-amber-300' : 'text-lira-muted'}>
        {t(phase) || problem || message}
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="primary"
          disabled={!!phase || !value || !!problem}
          onClick={() => apply(false)}
        >
          {primary}
        </button>
        {allowVariant && (
          <button
            type="button"
            className="persona-btn"
            disabled={!!phase || !value || !!problem}
            onClick={() => apply(true)}
          >
            {t('Ajouter une variante')}
          </button>
        )}
        <button
          type="button"
          className="persona-btn ml-auto"
          onClick={() => {
            discard()
            onClose()
          }}
        >
          {t('Annuler')}
        </button>
      </div>
    </dialog>
  )
}

export default function VoiceEntry({ label, disabled, ...props }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        className="persona-btn"
        type="button"
        aria-label={props.title}
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        {label}
      </button>
      {open && <Editor {...props} onClose={() => setOpen(false)} />}
    </>
  )
}
