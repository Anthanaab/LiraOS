import { useEffect, useRef, useState } from 'react'
import MicMeter from './MicMeter.jsx'
import { Field } from './settingsUI.jsx'
import { useT } from '../lib/i18n.js'
import { micKeyLabel } from '../lib/micKey.js'
import { beep, blobToFloat32Mono16k, claimMicKey, dataUrlToBlob, micBusy, startRecording, voiceLevel } from '../lib/mic.js'
import { dictate, micReady, noService } from '../lib/dictation.js'

const idle = { phase: '', status: '', result: '', error: '', mic: '' }
const blocked = 'Windows refuse l’accès au micro. Autorise les applications de bureau à l’utiliser.'

// Choix du micro : l’identifiant est propre à LiraOS, le nom vient de Windows.
export function MicChoice({ value, onChange }) {
  const t = useT()
  const [devices, setDevices] = useState(null)
  useEffect(() => {
    let active = true
    async function list() {
      const all = await navigator.mediaDevices.enumerateDevices().catch(() => [])
      if (active) setDevices(all.filter((d) => d.kind === 'audioinput'))
    }
    void list()
    navigator.mediaDevices.addEventListener('devicechange', list)
    return () => {
      active = false
      navigator.mediaDevices.removeEventListener('devicechange', list)
    }
  }, [])
  const real = (devices || []).filter((d) => !['', 'default', 'communications'].includes(d.deviceId))
  const usual = devices?.find((d) => d.deviceId === 'default')?.label.replace(/^[^-]+ - /, '')
  return (
    <Field label={t('Micro utilisé')}>
      <select className="input h-11" aria-label={t('Micro utilisé')} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{t('Micro par défaut de Windows') + (usual ? ' · ' + usual : '')}</option>
        {real.map((d) => (
          <option key={d.deviceId} value={d.deviceId}>{d.label || t('Micro sans nom')}</option>
        ))}
        {value && devices && !real.some((d) => d.deviceId === value) && (
          <option value={value}>{t('Micro débranché · celui de Windows le remplace')}</option>
        )}
      </select>
      {devices && !devices.length && (
        <p role="alert" className="mt-1 text-xs text-red-400">{t('Windows ne signale aucun micro branché.')}</p>
      )}
    </Field>
  )
}

// Essai complet du micro, au bouton ou avec la touche choisie. Rien ne part dans le chat.
export default function MicTest({ stt, voice, edge, capturing }) {
  const t = useT()
  const [test, setTest] = useState(idle)
  const job = useRef(null)
  const recording = test.phase === 'recording'
  const busy = !!test.phase

  function discard() {
    const current = job.current
    job.current = null
    clearTimeout(current?.timer)
    current?.rec?.stop().catch(() => {})
  }

  async function start(held = false) {
    if (job.current || micBusy()) return
    if (!micReady(stt)) return setTest({ ...idle, error: noService })
    const current = (job.current = { held })
    setTest({ ...idle, phase: 'recording', status: t('Ouverture du micro…') })
    try {
      const rec = await startRecording(stt.device)
      if (job.current !== current) return void rec.stop().catch(() => {})
      current.rec = rec
      if (stt.beeps) beep('start')
      setTest({ ...idle, phase: 'recording', mic: rec.name, status: t('Parle maintenant, la barre doit bouger.') })
      current.timer = setTimeout(() => void stop(), 10000)
    } catch (err) {
      if (job.current !== current) return
      job.current = null
      const error =
        err.name === 'NotAllowedError'
          ? blocked
          : err.name === 'NotFoundError'
            ? 'Windows ne signale aucun micro branché.'
            : t('Micro inaccessible : ') + (err.message || String(err))
      setTest({ ...idle, error })
    }
  }

  async function stop() {
    const current = job.current
    if (!current?.rec) {
      // Touche relâchée avant l’ouverture du micro.
      if (current && !current.done) {
        discard()
        setTest(idle)
      }
      return
    }
    const { rec } = current
    current.rec = null
    current.done = true
    clearTimeout(current.timer)
    if (stt.beeps) beep('stop')
    setTest((s) => ({ ...s, phase: 'reading', status: t('Transcription…') }))
    let result = '',
      error = ''
    try {
      const audio = await blobToFloat32Mono16k(await rec.stop())
      if (!audio.some((v) => Math.abs(v) > voiceLevel))
        error = t('« {mic} » n’a capté aucune voix. Choisis un autre micro dans la liste, ou vérifie son volume dans Windows.', { mic: rec.name })
      else {
        result = await dictate(audio, stt)
        if (!result) error = 'Ta voix est bien captée, mais le service n’a reconnu aucun mot.'
      }
    } catch (err) {
      error = err.message || String(err)
    }
    if (job.current !== current) return
    job.current = null
    setTest({ ...idle, mic: rec.name, result, error })
  }

  // Essai synthétique, sans micro : ne teste pas la voix réelle.
  async function testSynthetic() {
    if (!micReady(stt)) return setTest({ ...idle, error: noService })
    const current = (job.current = { done: true })
    setTest({ ...idle, phase: 'reading', status: t('Génération de la voix…') })
    let result = '',
      error = ''
    try {
      const tts = await window.api.tts.speak(t('Bonjour, ceci est un test de reconnaissance vocale.'), voice)
      if (!tts.ok) throw new Error(tts.error || t('TTS indisponible'))
      const audio = await blobToFloat32Mono16k(dataUrlToBlob(tts.dataUrl))
      result = (await dictate(audio, stt)) || t('(rien reconnu)')
    } catch (err) {
      error = err.message || String(err)
    }
    if (job.current !== current) return
    job.current = null
    setTest({ ...idle, result, error })
  }

  const onKey = useRef()
  onKey.current = (edge) => {
    if (edge === 'cancel') {
      if (!job.current?.held) return
      discard()
      setTest(idle)
    } else if (edge === 'up') {
      if (job.current?.held) void stop()
    } else if (job.current) {
      if (edge === 'toggle') void stop()
    } else if (!capturing && document.hasFocus()) void start(edge === 'down')
  }
  // La touche sert à cet essai tant que cette page est au premier plan, pas au chat.
  useEffect(() => {
    const release = claimMicKey(() => document.hasFocus() || !!job.current)
    const off = window.api.stt.onToggle((edge) => onKey.current(edge))
    return () => {
      off()
      release()
      discard()
    }
  }, [])

  return (
    <Field label={t('Tester le micro et sa touche')} group>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => (recording ? stop() : start())}
          disabled={busy && !recording}
          className={
            'rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-40 ' +
            (recording
              ? 'bg-red-500/20 text-red-300 hover:bg-red-500/30'
              : 'bg-lira-accent/20 text-lira-accent hover:bg-lira-accent/30')
          }
        >
          {recording ? t('⏹ Arrêter et transcrire') : t('🎤 Parler')}
        </button>
        <button
          type="button"
          onClick={testSynthetic}
          disabled={busy || !edge}
          className="rounded-lg bg-lira-accent/20 px-4 py-2 text-sm font-medium text-lira-accent hover:bg-lira-accent/30 disabled:opacity-40"
          title={t('Voix de synthèse → reconnaissance (ne teste pas ta voix réelle)')}
        >
          {edge ? t('Test sans micro') : t('Test sans micro · Edge TTS requis')}
        </button>
      </div>
      <MicMeter level={() => job.current?.rec?.level()} />
      <div role="status" className="mic-test text-xs">
        {test.mic && <p className="text-lira-muted">{t('Micro : {mic}', { mic: test.mic })}</p>}
        {test.status && <p className="text-lira-text">{test.status}</p>}
        {test.result && (
          <p className="text-emerald-400">{t('✓ Voix captée et reconnue : « {text} »', { text: test.result })}</p>
        )}
        {test.error && <p className="text-red-400">{t.message(test.error)}</p>}
        {test.error === blocked && (
          <button type="button" className="persona-btn mt-2" onClick={() => window.api.stt.windowsMicrophone()}>
            {t('Ouvrir l’accès au micro dans Windows')}
          </button>
        )}
      </div>
      <p className="mt-1 text-xs text-lira-muted">
        {!stt.globalKey
          ? t('Clique sur « Parler » et dis une phrase. Choisis une touche micro ci-dessous pour l’essayer aussi.')
          : stt.hold
            ? t('Maintiens « {key} » ou clique sur « Parler », dis une phrase, puis relâche. Rien n’est envoyé à l’IA.', { key: micKeyLabel(stt.globalKey, t) })
            : t('Appuie sur « {key} » ou clique sur « Parler », dis une phrase, puis appuie de nouveau. Rien n’est envoyé à l’IA.', { key: micKeyLabel(stt.globalKey, t) })}
      </p>
    </Field>
  )
}
