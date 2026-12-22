import { Children, useState, useEffect, useRef } from 'react'
import { useDraft, SharedStyles, SaveBar, Field, AvatarRow } from './settingsUI.jsx'
import WindowsVoice from './WindowsVoice.jsx'
import { speak, stopSpeech, voiceChoice } from '../lib/speech.js'
import { useT } from '../lib/i18n.js'
import { blobToFloat32Mono16k, dataUrlToBlob, startRecording, beep } from '../lib/mic.js'
import { loadSTT, getActiveDevice } from '../lib/stt.js'
import { dictate } from '../lib/dictation.js'

const PROVIDERS = [
  { id: 'openrouter', label: 'OpenRouter', needsKey: true },
  { id: 'anthropic', label: 'Anthropic (direct)', needsKey: true },
  { id: 'openai', label: 'OpenAI', needsKey: true },
  { id: 'ollama', label: 'Ollama (local)', needsKey: false }
]

// Convertit un e.code (touche physique) en token d'accélérateur Electron valide.
// Indépendant des modificateurs : Digit1 -> "1", KeyA -> "A", F2 -> "F2"…
function codeToAccel(code, key) {
  let m
  if ((m = /^Key([A-Z])$/.exec(code))) return m[1]
  if ((m = /^Digit([0-9])$/.exec(code))) return m[1]
  if ((m = /^Numpad([0-9])$/.exec(code))) return 'num' + m[1]
  if (/^F([1-9]|1[0-9]|2[0-4])$/.test(code)) return code
  const map = {
    ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
    Space: 'Space', Enter: 'Return', Tab: 'Tab', Backspace: 'Backspace',
    Delete: 'Delete', Insert: 'Insert', Home: 'Home', End: 'End',
    PageUp: 'PageUp', PageDown: 'PageDown'
  }
  if (map[code]) return map[code]
  return key && key.length === 1 ? key.toUpperCase() : null // repli
}

const MODEL_SUGGESTIONS = {
  openrouter: ['anthropic/claude-3.7-sonnet', 'openai/gpt-4o', 'google/gemini-2.0-flash-001'],
  anthropic: ['claude-3-7-sonnet-latest', 'claude-3-5-haiku-latest'],
  openai: ['gpt-4o', 'gpt-4o-mini'],
  ollama: ['llama3.1', 'mistral', 'qwen2.5']
}

function SettingsLayout({ title, children, initial, busy, onSave, saved }) {
  const t = useT()
  const [current, select] = useState(initial)
  const sections = Children.toArray(children)
  const page = sections.find(item => item.props.id === current) || sections[0]
  return (
    <section className="work-area preferences">
      <SharedStyles />
      <div className="work-content">
        <div className="work-head">
          <div><p className="eyebrow">{t('LIRA OS / SYSTÈME')}</p><h1>{title}</h1></div>
        </div>
        <div className="settings-layout">
          <nav aria-label={t('Catégories de réglages')}>
            {sections.map(({props})=>(
              <button key={props.id} type="button" disabled={busy && props.id!==page.props.id}
                aria-pressed={props.id===page.props.id} onClick={()=>select(props.id)}>{props.title}</button>
            ))}
          </nav>
          <div className="settings-card">
            {page}
            <SaveBar onSave={onSave} saved={saved} />
          </div>
        </div>
      </div>
    </section>
  )
}

function SettingsPage({ title, subtitle, children }) {
  return (
    <div className="space-y-5">
      <div className="category-head"><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
      {children}
    </div>
  )
}

export default function Settings({ settings, onSave, gpu, initial='model' }) {
  const { draft, set, save, saved } = useDraft(settings, onSave)
  const t = useT()

  // La langue s'applique tout de suite (pas seulement au clic « Enregistrer ») :
  // on met à jour le brouillon ET on persiste le patch {language} immédiatement.
  function changeLanguage(value) {
    set('language', value)
    onSave({ language: value })
  }

  // Export / import de toute la config (transfert vers une autre machine).
  const [ioMsg, setIoMsg] = useState(null)
  async function exportConfig() {
    setIoMsg(null)
    const res = await window.api.settings.export()
    if (res.ok) setIoMsg(t('✓ Configuration exportée.'))
    else if (!res.canceled) setIoMsg(t('Échec : {error}', { error: res.error }))
  }
  async function importConfig() {
    if (!window.confirm(t('Importer remplacera ta configuration actuelle (réglages + conversations). Continuer ?'))) return
    const res = await window.api.settings.import()
    if (res.ok) {
      setIoMsg(t('✓ Import réussi — rechargement…'))
      setTimeout(() => window.location.reload(), 900)
    } else if (!res.canceled) {
      setIoMsg(t('Échec : {error}', { error: res.error }))
    }
  }

  const [models, setModels] = useState([])
  const [pricing, setPricing] = useState({})
  const [loadingModels, setLoadingModels] = useState(false)
  const [modelsError, setModelsError] = useState(null)
  const [avatarError, setAvatarError] = useState(null)
  const [voices, setVoices] = useState([])
  const [loadingVoices, setLoadingVoices] = useState(false)
  const [voicesError, setVoicesError] = useState(null)
  const [testingVoice, setTestingVoice] = useState(false)
  const [previewNote, setPreviewNote] = useState('')
  const [sample, setSample] = useState('hello')
  const samples = {
    hello: t('Bonjour, voici ma voix.'),
    chat: t('Tu sais quoi ? On a encore le temps de faire un détour.'),
    cockpit: t('Attention, le bouclier avant faiblit. On se met à l’abri ?')
  }
  const previewing = useRef(false)
  useEffect(() => () => {
    if(previewing.current) stopSpeech()
  }, [])
  const [capturingGlobal, setCapturingGlobal] = useState(false)
  const [sttTest, setSttTest] = useState({ running: false, recording: false, status: null, result: null, error: null })
  const recRef = useRef(null)
  const micAttempt = useRef(0)
  useEffect(() => () => {
    ++micAttempt.current
    recRef.current?.stop().catch(()=>{})
    recRef.current=null
  }, [])
  const globalInputRef = useRef(null)
  const [globalStatus, setGlobalStatus] = useState(null) // { key, ok }
  const [modelPrep, setModelPrep] = useState(null) // { status:'downloading'|'ready'|'error', percent, error }
  const gpuInfo = gpu // détecté une fois au niveau App (app.getGPUInfo est lent)
  const [version, setVersion] = useState('')
  const [updateStatus, setUpdateStatus] = useState(null)

  useEffect(() => {
    window.api.app.version().then(setVersion)
    const offNone = window.api.update.onNone(() => setUpdateStatus(t('Tu es à jour ✓')))
    const offAvail = window.api.update.onAvailable(({ version }) =>
      setUpdateStatus(t('Mise à jour {version} disponible — téléchargement…', { version }))
    )
    return () => {
      offNone()
      offAvail()
    }
  }, [])

  useEffect(() => window.api.stt.onGlobalStatus(setGlobalStatus), [])

  async function checkUpdates() {
    setUpdateStatus(t('Vérification…'))
    const res = await window.api.update.check()
    if (res && res.dev) setUpdateStatus(t('Indisponible en mode développement (uniquement en version installée).'))
  }

  async function loadModels() {
    setLoadingModels(true)
    setModelsError(null)
    const res = await window.api.models.list(draft)
    setLoadingModels(false)
    if (res.ok) {
      setModels(res.models)
      setPricing(res.pricing || {})
      if (!res.models.length) setModelsError(t('Aucun modèle retourné.'))
    } else {
      setModels([])
      setPricing({})
      setModelsError(res.error)
    }
  }

  // Prix par million de tokens (entrée/sortie), lisible. '' si inconnu.
  function fmtPrice(id) {
    const p = pricing[id]
    if (!p) return ''
    const inM = (p.prompt * 1e6).toFixed(2)
    const outM = (p.completion * 1e6).toFixed(2)
    return `$${inM}/M in · $${outM}/M out`
  }

  async function loadVoices() {
    setLoadingVoices(true)
    setVoicesError(null)
    const res = await window.api.tts.voices()
    setLoadingVoices(false)
    if (res.ok) setVoices(res.voices)
    else setVoicesError(res.error)
  }

  async function testVoice() {
    setVoicesError(null)
    setPreviewNote('')
    setTestingVoice(true)
    previewing.current = true
    try {
      const note = await speak(samples[sample], voiceChoice(draft))
      setPreviewNote(note || '')
    } catch (error) {
      setVoicesError(error.message)
    } finally {
      previewing.current = false
      setTestingVoice(false)
    }
  }

  async function pickAvatar(path) {
    setAvatarError(null)
    const res = await window.api.dialog.pickImage()
    if (res.canceled) return
    if (res.error) return setAvatarError(res.error)
    set(path, res.dataUrl)
  }

  // Active la capture du raccourci micro et donne le focus au champ
  // (sinon le keydown n'arrive pas).
  function beginCapture() {
    setCapturingGlobal(true)
    requestAnimationFrame(() => globalInputRef.current?.focus())
  }

  // Télécharge/charge le modèle vocal AVEC progression visible. À appeler dès la
  // sélection du modèle : ainsi il est prêt avant la 1re dictée (plus de blocage
  // silencieux pendant un appel vocal).
  async function prepareModel(model) {
    setModelPrep({ status: 'downloading', percent: 0 })
    try {
      await loadSTT(model, draft.stt.acceleration || 'auto', (p) => {
        if (p.status === 'progress' && typeof p.progress === 'number') {
          setModelPrep({ status: 'downloading', percent: Math.round(p.progress) })
        }
      })
      setModelPrep({ status: 'ready' })
    } catch (err) {
      setModelPrep({ status: 'error', error: err.message || String(err) })
    }
  }

  function onSelectModel(model) {
    set('stt.model', model)
    prepareModel(model) // prépare immédiatement le modèle choisi
  }

  // Capture un raccourci GLOBAL au format accélérateur Electron (ex. "Alt+1").
  // Utilise e.code (touche PHYSIQUE) pour la touche principale : e.key change
  // avec les modificateurs (Shift+1 = "!", Alt+lettre = caractère mort…), ce qui
  // produit des accélérateurs invalides que globalShortcut refuse d'enregistrer.
  function onCaptureGlobal(e) {
    if (!capturingGlobal) return
    e.preventDefault()
    if (e.key === 'Escape') return setCapturingGlobal(false)
    if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) return // touche modificatrice seule
    const main = codeToAccel(e.code, e.key)
    if (!main) return // touche non supportée comme accélérateur : on attend
    const mods = []
    if (e.ctrlKey) mods.push('Control')
    if (e.altKey) mods.push('Alt')
    if (e.shiftKey) mods.push('Shift')
    if (e.metaKey) mods.push('Super')
    set('stt.globalKey', [...mods, main].join('+'))
    setCapturingGlobal(false)
  }

  // Transcrit un Float32 via le moteur choisi (local Whisper ou cloud) — tests.
  async function doTranscribe(audio, onProgress) {
    return dictate(audio, draft.stt, { onProgress })
  }

  // Vrai test micro : on enregistre pendant que l'utilisateur parle, puis on
  // transcrit avec le moteur sélectionné (teste vraiment la précision).
  async function startMicTest() {
    setSttTest({ running: true, recording: true, status: t('🎤 Parle maintenant… puis clique « Arrêter ».'), result: null, error: null })
    try {
      if (draft.stt.beeps) beep('start')
      const attempt = ++micAttempt.current
      const recorder = await startRecording()
      if (attempt !== micAttempt.current) return recorder.stop().catch(()=>{})
      recRef.current = recorder
    } catch (err) {
      recRef.current = null
      setSttTest({
        running: false,
        recording: false,
        status: null,
        result: null,
        error: t('Micro inaccessible : ') + (err.message || String(err))
      })
    }
  }

  async function stopMicTest() {
    if (!recRef.current) return
    if (draft.stt.beeps) beep('stop')
    setSttTest((s) => ({ ...s, recording: false, status: t('Transcription…') }))
    try {
      const recorder = recRef.current
      recRef.current = null
      const blob = await recorder.stop()
      const audio = await blobToFloat32Mono16k(blob)
      setSttTest((s) => ({ ...s, status: t('Transcription…') }))
      const text = await doTranscribe(audio, (p) => {
        if (p.status === 'progress' && typeof p.progress === 'number') {
          setSttTest((s) => ({ ...s, status: t('Téléchargement du modèle… {percent}%', { percent: Math.round(p.progress) }) }))
        }
      })
      setSttTest({
        running: false,
        recording: false,
        status: null,
        result: text || t('(rien reconnu)'),
        error: null,
        device: (draft.stt.provider || 'local') === 'local' ? getActiveDevice() : null
      })
    } catch (err) {
      setSttTest({ running: false, recording: false, status: null, result: null, error: err.message || String(err) })
    }
  }

  // Test synthétique (sans micro) : voix de synthèse -> reconnaissance. Utile sur
  // une machine sans micro, mais ne teste PAS ta voix réelle.
  async function testSynthetic() {
    const phrase = t('Bonjour, ceci est un test de reconnaissance vocale.')
    setSttTest({ running: true, recording: false, status: t('Génération de la voix…'), result: null, error: null })
    try {
      const tts = await window.api.tts.speak(phrase, draft.voice.name)
      if (!tts.ok) throw new Error(tts.error || t('TTS indisponible'))
      const audio = await blobToFloat32Mono16k(dataUrlToBlob(tts.dataUrl))
      setSttTest((s) => ({ ...s, status: t('Transcription…') }))
      const text = await doTranscribe(audio, (p) => {
        if (p.status === 'progress' && typeof p.progress === 'number') {
          setSttTest((s) => ({ ...s, status: t('Téléchargement du modèle… {percent}%', { percent: Math.round(p.progress) }) }))
        }
      })
      setSttTest({
        running: false,
        recording: false,
        status: null,
        result: text || t('(rien reconnu)'),
        error: null,
        device: (draft.stt.provider || 'local') === 'local' ? getActiveDevice() : null
      })
    } catch (err) {
      setSttTest({ running: false, recording: false, status: null, result: null, error: err.message || String(err) })
    }
  }

  const windows = draft.voice.engine === 'windows'
  const saveBeforeEdge = !windows && settings.voice.engine === 'windows'
  const provider = PROVIDERS.find((p) => p.id === draft.provider)

  return (
    <SettingsLayout title={t('Réglages')} initial={initial} busy={sttTest.recording} onSave={save} saved={saved}>
      {/* Langue de l'interface */}
      <SettingsPage id="language" title={t('Langue')} subtitle={t("Langue de l'interface")}>
        <Field label={t("Langue de l'interface")}>
          <select value={draft.language || 'fr'} onChange={(e) => changeLanguage(e.target.value)} className="input">
            <option value="fr">Français</option>
            <option value="en">English</option>
          </select>
        </Field>
      </SettingsPage>

      {/* Connexion LLM */}
      <SettingsPage id="model" title={t('Connexion LLM')} subtitle={t('Choisis le fournisseur et le modèle utilisés dans le chat.')}>
        <Field label={t('Fournisseur')}>
          <select
            value={draft.provider}
            onChange={(e) => {
              set('provider', e.target.value)
              setModels([])
              setModelsError(null)
            }}
            className="input"
          >
            {PROVIDERS.map((p) => (
              <option key={p.id} value={p.id}>
                {t(p.label)}
              </option>
            ))}
          </select>
        </Field>

        {provider?.needsKey && (
          <Field label={t('Clé API {provider}', { provider: t(provider.label) })}>
            <input
              type="password"
              value={draft.apiKeys[draft.provider] || ''}
              onChange={(e) => set(`apiKeys.${draft.provider}`, e.target.value)}
              placeholder="sk-…"
              className="input"
            />
          </Field>
        )}

        {draft.provider === 'ollama' && (
          <Field label={t('URL Ollama')}>
            <input
              value={draft.ollamaUrl}
              onChange={(e) => set('ollamaUrl', e.target.value)}
              placeholder="http://localhost:11434"
              className="input"
            />
          </Field>
        )}

        <Field label={t('Modèle')}>
          <div className="flex gap-2">
            <input
              value={draft.model}
              onChange={(e) => set('model', e.target.value)}
              list="model-suggestions"
              placeholder={t('ex. anthropic/claude-3.7-sonnet')}
              className="input flex-1"
            />
            <button
              type="button"
              onClick={loadModels}
              disabled={loadingModels}
              className="persona-btn disabled:opacity-40"
            >
              {loadingModels ? t('Chargement…') : t('Charger les modèles')}
            </button>
          </div>
          <datalist id="model-suggestions">
            {(models.length ? models : MODEL_SUGGESTIONS[draft.provider] || []).map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
          {models.length > 0 && (
            <select
              value={models.includes(draft.model) ? draft.model : ''}
              onChange={(e) => set('model', e.target.value)}
              className="input mt-2"
            >
              <option value="" disabled>
                {t('— {count} modèles disponibles, choisis… —', { count: models.length })}
              </option>
              {models.map((m) => (
                <option key={m} value={m}>
                  {m}
                  {fmtPrice(m) ? `   —   ${fmtPrice(m)}` : ''}
                </option>
              ))}
            </select>
          )}
          {draft.model && fmtPrice(draft.model) && (
            <p className="mt-1 text-xs text-lira-accent2">{t('Tarif : {price}', { price: fmtPrice(draft.model) })}</p>
          )}
          {modelsError && <p className="mt-1 text-xs text-red-400">{modelsError}</p>}
          <p className="mt-1 text-xs text-lira-muted">
            {t('Tape directement le nom, ou clique « Charger les modèles » pour la liste à jour.')}
          </p>
        </Field>

        <Field label={t('Messages gardés dans le contexte (0 = illimité)')}>
          <input
            type="number"
            min="0"
            value={draft.contextLimit}
            onChange={(e) => set('contextLimit', Number(e.target.value))}
            className="input"
          />
          <p className="mt-1 text-xs text-lira-muted">
            {t("Seuls les N derniers messages sont envoyés à l'IA. Réduit le coût et évite de dépasser la limite sur les longues conversations (l'historique complet reste affiché).")}
          </p>
        </Field>

        <Field label={t('Limite de tokens par réponse (0 = illimité)')}>
          <input
            type="number"
            min="0"
            value={draft.maxTokens}
            onChange={(e) => set('maxTokens', Number(e.target.value))}
            className="input"
          />
          <p className="mt-1 text-xs text-lira-muted">
            {t("Plafonne la longueur de chaque réponse de l'IA (max_tokens). Utile pour limiter le coût et obtenir des réponses plus courtes. 0 = laisse le fournisseur décider.")}
          </p>
        </Field>

      </SettingsPage>

      {/* Voix (TTS) */}
      <SettingsPage id="voice" title={t('Voix')} subtitle={t('Teste la voix par défaut et choisis comment lire les réponses.')}>
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={draft.voice.enabled}
            onChange={(e) => set('voice.enabled', e.target.checked)}
            className="h-4 w-4 accent-lira-accent"
          />
          <span className="text-sm text-lira-text">{t('Lire les réponses à voix haute automatiquement')}</span>
        </label>

        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={draft.voice.streaming}
            onChange={(e) => set('voice.streaming', e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-lira-accent"
          />
          <span className="text-sm text-lira-text">
            {t('Commencer à parler avant la fin')}
            <span className="block text-xs text-lira-muted">
              {t("Génère et lit l'audio phrase par phrase, sans attendre la fin de la réponse (latence réduite).")}
            </span>
          </span>
        </label>

        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={draft.voice.cleanMarkdown}
            onChange={(e) => set('voice.cleanMarkdown', e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-lira-accent"
          />
          <span className="text-sm text-lira-text">
            {t("Ignorer la mise en forme à l'oral")}
            <span className="block text-xs text-lira-muted">
              {t('Ne lit pas les symboles markdown (« astérisque », « dièse »…) ; garde uniquement le texte.')}
            </span>
          </span>
        </label>

        <Field label={t('Moteur de synthèse')}>
          <select className="input" aria-label={t('Moteur de synthèse')} value={draft.voice.engine || 'edge'}
            onChange={(e) => {
              stopSpeech()
              set('voice.engine', e.target.value)
              setVoicesError(null)
              setPreviewNote('')
            }}>
            <option value="windows">{t('Windows · voix installées sur ce PC')}</option>
            <option value="edge">{t('Microsoft Edge TTS · en ligne')}</option>
          </select>
        </Field>
        <Field label={t('Voix (par défaut)')}>
          <div className="flex gap-2">
            {windows ? (
              <WindowsVoice value={draft.voice.windowsVoice} language={draft.language}
                onChange={(value) => { set('voice.windowsVoice', value); setPreviewNote(''); setVoicesError(null) }} />
            ) : voices.length ? (
              <select
                value={draft.voice.name}
                onChange={(e) => { set('voice.name', e.target.value); setPreviewNote(''); setVoicesError(null) }}
                className="input flex-1"
              >
                {voices.map((v) => (
                  <option key={v.ShortName} value={v.ShortName}>
                    {v.FriendlyName} ({v.Locale}, {v.Gender})
                  </option>
                ))}
              </select>
            ) : (
              <input
                value={draft.voice.name}
                onChange={(e) => { set('voice.name', e.target.value); setPreviewNote(''); setVoicesError(null) }}
                placeholder="fr-FR-DeniseNeural"
                className="input flex-1"
              />
            )}
            {!windows && <button type="button" onClick={loadVoices} disabled={loadingVoices} className="persona-btn disabled:opacity-40">
              {loadingVoices ? '…' : t('Charger les voix')}
            </button>}
          </div>
          {windows && (
            <label className="flex items-center gap-3 pt-3 pb-1">
              {t('Débit de la voix Windows')}
              <input aria-label={t('Débit de la voix Windows')} type="range" min="0.75" max="1.25" step="0.05"
                value={draft.voice.windowsRate ?? 1}
                onChange={e => set('voice.windowsRate', Number(e.target.value))} />
              <span>{t('{percent} %', { percent: Math.round(100 * (draft.voice.windowsRate ?? 1)) })}</span>
            </label>
          )}
          <div className="flex items-center gap-2 pt-3 pb-1">
            <select className="input min-w-0 flex-1" aria-label={t('Phrase d’essai')} disabled={testingVoice}
              value={sample} onChange={(e) => { setSample(e.target.value); setPreviewNote(''); setVoicesError(null) }}>
              {Object.entries(samples).map(([id,line]) => <option key={id} value={id}>{line}</option>)}
            </select>
            <button type="button" onClick={testVoice} disabled={testingVoice || saveBeforeEdge} className="persona-btn disabled:opacity-40">
              {testingVoice ? '…' : t('▶ Tester')}
            </button>
          </div>
          {saveBeforeEdge && <p className="text-xs text-amber-300">{t('Enregistre le changement avant d’essayer Edge TTS en ligne.')}</p>}
          {voicesError && <p role="alert" className="mt-1 text-sm text-red-300">{t.message(voicesError)}</p>}
          {!voicesError && previewNote && <p role="status" className="mt-1 text-sm text-lira-accent">{t.message(previewNote)}</p>}
          <p className="mt-1 text-xs text-lira-muted">
            {windows
              ? t('Le chat, les confirmations du Deck et les répliques du persona sont lus sur ce PC, sans Edge TTS. Le micro et le modèle de chat gardent leurs propres réglages.')
              : t('Edge TTS reçoit le texte à lire. En cas d’échec, Lira cherche une voix locale de la même langue sur ce PC.')}
          </p>
          <p className="mt-1 text-xs text-lira-muted">
            {t('Tu peux aussi choisir une voix par personnage dans Personas.')}
          </p>
        </Field>
      </SettingsPage>

      {/* Micro / dictée (STT) */}
      <SettingsPage id="mic" title={t('Micro')} subtitle={t('Parle à ton IA — reconnaissance vocale locale (Whisper).')}>
        <Field label={t('Mode du micro')}>
          <select className="input h-11" aria-label={t('Mode du micro')} value={draft.stt.hold ? 'hold' : 'toggle'} onChange={e => set('stt.hold', e.target.value === 'hold')}>
            <option value="toggle">{t('Bascule · appuyer pour démarrer puis pour terminer')}</option>
            <option value="hold">{t('Maintien · relâcher pour terminer')}</option>
          </select>
        </Field>
        <Field label={t('Raccourci micro — marche partout, même en jeu')}>
          <div className="flex items-center gap-2">
            <input
              ref={globalInputRef}
              readOnly
              value={capturingGlobal ? t('Appuie sur une combinaison…') : draft.stt.globalKey || t('(désactivé)')}
              onKeyDown={onCaptureGlobal}
              onBlur={() => setCapturingGlobal(false)}
              className={`input flex-1 ${capturingGlobal ? 'border-lira-accent text-lira-accent' : ''}`}
            />
            <button type="button" onClick={() => beginCapture()} className="persona-btn">
              {t('Modifier')}
            </button>
            {draft.stt.globalKey && (
              <button type="button" onClick={() => set('stt.globalKey', '')} className="persona-btn">
                {t('Désactiver')}
              </button>
            )}
          </div>
          {globalStatus && globalStatus.key && (
            <p className={`mt-1 text-xs ${globalStatus.ok ? 'text-emerald-400' : 'text-red-400'}`}>
              {globalStatus.ok
                ? t('✓ Raccourci micro « {key} » actif', { key: globalStatus.key })
                : t("⚠ Échec d'enregistrement de « {key} » — déjà utilisé par une autre appli ? Essaie une autre combinaison.", { key: globalStatus.key })}
            </p>
          )}
          <p className="mt-1 text-xs text-lira-muted">
            {draft.stt.hold ? t('Garde le bouton ou la touche micro enfoncé en parlant. Le maintien global est disponible sous Windows uniquement. Privilégie une touche F inutilisée.') : t("1er appui = démarre la dictée, 2e appui = arrête et envoie. Fonctionne partout, même quand un jeu est au premier plan. Privilégie une combinaison ou une touche F (ex. Alt+Q, F4) que le jeu n'utilise pas — évite une lettre seule (elle serait captée même en écrivant). Enregistre pour l'activer. Tu peux aussi cliquer le bouton 🎤 dans le chat.")}
          </p>
        </Field>

        <Field label={t('Moteur de reconnaissance')}>
          <select
            aria-label={t('Moteur de reconnaissance')}
            value={draft.stt.provider || 'local'}
            onChange={(e) => set('stt.provider', e.target.value)}
            className="input"
          >
            <option value="local">{t('Local — Whisper (hors-ligne, privé, sans clé)')}</option>
            <option value="groq">{t('Groq — Whisper turbo (rapide, niveau gratuit) ⭐')}</option>
            <option value="openai">{t('OpenAI — Whisper (payant)')}</option>
            <option value="openrouter">{t('OpenRouter — via un modèle audio (ex. Gemini)')}</option>
            <option value="custom">{t('Personnalisé (compatible API OpenAI)')}</option>
          </select>
          <p className="mt-1 text-xs text-lira-muted">
            {t('Ce choix s’applique au chat, au Deck vocal et aux essais. En ligne, chaque prise audio est envoyée au service choisi. Enregistre le réglage avant un essai.')}
          </p>
        </Field>

        {draft.stt.provider === 'groq' && (
          <>
            <Field label={t('Clé API Groq')}>
              <input
                type="password"
                value={draft.stt.groqKey || ''}
                onChange={(e) => set('stt.groqKey', e.target.value)}
                placeholder="gsk_…"
                className="input"
              />
              <p className="mt-1 text-xs text-lira-muted">
                {t('Clé gratuite sur')}{' '}
                <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer" className="text-lira-accent underline">
                  console.groq.com/keys
                </a>
                {t('. Défaut : whisper-large-v3-turbo (rapide et précis en français).')}
              </p>
            </Field>
            <Field label={t('Modèle (optionnel)')}>
              <input
                value={draft.stt.cloudModel || ''}
                onChange={(e) => set('stt.cloudModel', e.target.value)}
                placeholder="whisper-large-v3-turbo"
                className="input"
              />
            </Field>
          </>
        )}

        {draft.stt.provider === 'openai' && (
          <Field label={t('Modèle (optionnel)')}>
            <input
              value={draft.stt.cloudModel || ''}
              onChange={(e) => set('stt.cloudModel', e.target.value)}
              placeholder="whisper-1"
              className="input"
            />
            <p className="mt-1 text-xs text-lira-muted">
              {t('Utilise ta clé OpenAI (Réglages → Connexion LLM). Facturé à la minute (~0,006 $/min).')}
            </p>
          </Field>
        )}

        {draft.stt.provider === 'openrouter' && (
          <Field label={t('Modèle audio')}>
            <input
              value={draft.stt.cloudModel || ''}
              onChange={(e) => set('stt.cloudModel', e.target.value)}
              placeholder="google/gemini-2.0-flash-001"
              className="input"
            />
            <p className="mt-1 text-xs text-lira-muted">
              {t("Utilise ta clé OpenRouter. Choisis un modèle qui accepte l'audio en entrée (ex. Gemini). Tous les modèles ne transcrivent pas.")}
            </p>
          </Field>
        )}

        {draft.stt.provider === 'custom' && (
          <>
            <Field label={t("URL de l'endpoint (base)")}>
              <input
                value={draft.stt.customUrl || ''}
                onChange={(e) => set('stt.customUrl', e.target.value)}
                placeholder="https://mon-serveur/v1"
                className="input"
              />
            </Field>
            <Field label={t('Clé API')}>
              <input
                type="password"
                value={draft.stt.customKey || ''}
                onChange={(e) => set('stt.customKey', e.target.value)}
                placeholder={t('clé du service')}
                className="input"
              />
            </Field>
            <Field label={t('Modèle')}>
              <input
                value={draft.stt.cloudModel || ''}
                onChange={(e) => set('stt.cloudModel', e.target.value)}
                placeholder="whisper-1"
                className="input"
              />
            </Field>
          </>
        )}

        {(draft.stt.provider || 'local') === 'local' && (
        <Field label={t('Accélération')}>
          <select
            value={draft.stt.acceleration || 'auto'}
            onChange={(e) => set('stt.acceleration', e.target.value)}
            className="input"
          >
            <option value="auto">{t('Auto — GPU si disponible, sinon CPU')}</option>
            <option value="gpu">{t('GPU (WebGPU) — plus rapide')}</option>
            <option value="cpu">{t('CPU — compatible partout')}</option>
          </select>
          {gpuInfo && (
            <p className="mt-1 text-xs text-lira-muted">
              {gpuInfo.hasNavGpu ? (
                <>
                  {t('GPU détecté :')} <span className="text-lira-accent">{gpuInfo.name || t('compatible WebGPU')}</span>{' '}
                  {t("— l'accélération GPU est disponible. 🚀")}
                </>
              ) : (
                <>
                  {t('GPU détecté :')} <span className="text-lira-text">{gpuInfo.name || t('inconnu')}</span> {t("— mais WebGPU n'est pas disponible ici, la transcription tournera sur le CPU.")}
                </>
              )}
            </p>
          )}
          <p className="mt-1 text-xs text-lira-muted">
            {t('Le GPU accélère fortement la transcription (modèle Small surtout). En cas de souci, on retombe automatiquement sur le CPU.')}
          </p>
        </Field>
        )}

        {(draft.stt.provider || 'local') === 'local' && (
        <Field label={t('Modèle de reconnaissance')}>
          <select
            value={draft.stt.model}
            onChange={(e) => onSelectModel(e.target.value)}
            className="input"
          >
            <option value="Xenova/whisper-tiny">{t('Tiny — le plus rapide, peu précis (~75 Mo)')}</option>
            <option value="Xenova/whisper-base">{t('Base — rapide, précision moyenne (~145 Mo)')}</option>
            <option value="Xenova/whisper-small">{t('Small — précis, recommandé en français (~480 Mo)')}</option>
          </select>

          {modelPrep?.status === 'downloading' && (
            <div className="mt-2">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-lira-border">
                <div
                  className="h-full bg-lira-accent transition-all"
                  style={{ width: `${modelPrep.percent || 0}%` }}
                />
              </div>
              <p className="mt-1 text-xs text-lira-muted">
                {t('Téléchargement du modèle vocal… {percent}%', { percent: modelPrep.percent || 0 })}
              </p>
            </div>
          )}
          {modelPrep?.status === 'ready' && (
            <p className="mt-2 text-xs text-emerald-400">{t('✓ Modèle prêt (hors-ligne désormais)')}</p>
          )}
          {modelPrep?.status === 'error' && (
            <div className="mt-2 flex items-center gap-2">
              <p className="text-xs text-red-400">{t('Échec : {error}', { error: modelPrep.error })}</p>
              <button type="button" onClick={() => prepareModel(draft.stt.model)} className="persona-btn">
                {t('Réessayer')}
              </button>
            </div>
          )}

          <p className="mt-1 text-xs text-lira-muted">
            {t('Le modèle se télécharge dès que tu le choisis (une seule fois, puis hors-ligne) — comme ça il est prêt avant ta 1re dictée. En français, Small comprend nettement mieux que Tiny/Base. Pense à régler la langue parlée ci-dessous.')}
          </p>
        </Field>
        )}

        <Field label={t('Langue parlée')}>
          <select value={draft.stt.language} onChange={(e) => set('stt.language', e.target.value)} className="input">
            <option value="">{t('Détection automatique')}</option>
            <option value="french">Français</option>
            <option value="english">English</option>
            <option value="spanish">Español</option>
            <option value="german">Deutsch</option>
            <option value="italian">Italiano</option>
            <option value="portuguese">Português</option>
          </select>
        </Field>

        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={draft.stt.autoSend}
            onChange={(e) => set('stt.autoSend', e.target.checked)}
            className="h-4 w-4 accent-lira-accent"
          />
          <span className="text-sm text-lira-text">{t('Envoyer automatiquement après la dictée')}</span>
        </label>

        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={draft.stt.beeps}
            onChange={(e) => set('stt.beeps', e.target.checked)}
            className="h-4 w-4 accent-lira-accent"
          />
          <span className="text-sm text-lira-text">{t("Bips d'activation / désactivation du micro")}</span>
        </label>

        <Field label={t('Tester en parlant (vrai micro)')}>
          <div className="flex flex-wrap items-center gap-2">
            {sttTest.recording ? (
              <button
                type="button"
                onClick={stopMicTest}
                className="rounded-lg bg-red-500/20 px-4 py-2 text-sm font-medium text-red-300 hover:bg-red-500/30"
              >
                {t('⏹ Arrêter et transcrire')}
              </button>
            ) : (
              <button
                type="button"
                onClick={startMicTest}
                disabled={sttTest.running}
                className="rounded-lg bg-lira-accent/20 px-4 py-2 text-sm font-medium text-lira-accent hover:bg-lira-accent/30 disabled:opacity-40"
              >
                {t('🎤 Parler')}
              </button>
            )}
            <button
              type="button"
              onClick={testSynthetic}
              disabled={sttTest.running || windows || settings.voice.engine === 'windows'}
              className="rounded-lg bg-lira-accent/20 px-4 py-2 text-sm font-medium text-lira-accent hover:bg-lira-accent/30 disabled:opacity-40"
              title={t('Voix de synthèse → reconnaissance (ne teste pas ta voix réelle)')}
            >
              {windows || settings.voice.engine === 'windows' ? t('Test sans micro · Edge TTS requis') : t('Test sans micro')}
            </button>
          </div>
          {sttTest.status && <p className="mt-2 text-xs text-lira-muted">{sttTest.status}</p>}
          {sttTest.result && (
            <div className="mt-2 rounded-lg border border-lira-border bg-lira-bg px-3 py-2 text-xs">
              <span className="text-lira-muted">{t('Reconnu : ')}</span>
              <span className="text-lira-text">« {sttTest.result} »</span>
              {sttTest.device && (
                <span className="ml-2 text-lira-muted">
                  ({sttTest.device === 'webgpu' ? '⚡ GPU' : 'CPU'})
                </span>
              )}
            </div>
          )}
          {sttTest.error && <p className="mt-2 text-xs text-red-400">{t.message(sttTest.error)}</p>}
          <p className="mt-1 text-xs text-lira-muted">
            {t('Clique « Parler », dis ta phrase, puis « Arrêter » : tu testes la précision réelle de ton micro avec le modèle choisi. La précision dépend beaucoup du modèle (Base < Small).')}
          </p>
        </Field>

        <p className="text-xs text-lira-muted">
          {t('Le modèle se télécharge une seule fois (au premier usage), puis tout est local et hors-ligne.')}
        </p>
      </SettingsPage>

      {/* Utilisateur */}
      <SettingsPage id="me" title={t('Toi')} subtitle={t('Ton avatar et ton personnage dans la conversation.')}>
        <Field label={t('Ton avatar')}>
          <AvatarRow
            src={draft.userAvatar}
            name={t('Toi')}
            accent="accent2"
            onPick={() => pickAvatar('userAvatar')}
            onRemove={() => set('userAvatar', '')}
          />
          {avatarError && <p className="mt-1 text-xs text-red-400">{avatarError}</p>}
        </Field>
        <Field label={t('Ton nom (remplace {{user}})')}>
          <input
            value={draft.userName}
            onChange={(e) => set('userName', e.target.value)}
            placeholder={t('Ex. Antha')}
            className="input"
          />
        </Field>
        <Field label={t('Description de ton personnage (optionnel)')}>
          <textarea
            value={draft.userPersona}
            onChange={(e) => set('userPersona', e.target.value)}
            rows={4}
            placeholder={t("Qui tu es pour l'IA : ton rôle, ton apparence, ton histoire… (injecté dans le contexte)")}
            className="input resize-y"
          />
          <p className="mt-1 text-xs text-lira-muted">
            {t("Injecté dans le contexte pour que l'IA sache à qui elle parle. Tu peux utiliser")}{' '}
            <span className="font-mono">{'{{user}}'}</span> {t('et')}{' '}
            <span className="font-mono">{'{{char}}'}</span> {t('dans les prompts des personas (compat cartes SillyTavern).')}
          </p>
        </Field>
      </SettingsPage>

      {/* Apparence du chat */}
      <SettingsPage id="chat" title={t('Apparence du chat')} subtitle={t('Image de fond derrière la conversation.')}>
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={draft.autoOpenCharPanel !== false}
            onChange={(e) => set('autoOpenCharPanel', e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-lira-accent"
          />
          <span className="text-sm text-lira-text">
            {t('Ouvrir le panneau du personnage pendant les réponses')}
            <span className="block text-xs text-lira-muted">
              {t("Le portrait du perso apparaît à gauche quand l'IA répond. Tu peux aussi l'ouvrir/fermer en cliquant son avatar en haut du chat.")}
            </span>
          </span>
        </label>

        <div className="pt-1">
          {draft.chatBackground ? (
            <div className="space-y-2">
              <div
                className="h-28 w-full rounded-lg border border-lira-border bg-cover bg-center"
                style={{ backgroundImage: `url(${draft.chatBackground})` }}
              />
              <div className="flex gap-2">
                <button type="button" onClick={() => pickAvatar('chatBackground')} className="persona-btn">
                  {t("Changer l'image")}
                </button>
                <button type="button" onClick={() => set('chatBackground', '')} className="persona-btn">
                  {t('Retirer')}
                </button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => pickAvatar('chatBackground')} className="persona-btn">
              {t('Choisir une image')}
            </button>
          )}
          {avatarError && <p className="mt-1 text-xs text-red-400">{avatarError}</p>}
        </div>
        {draft.chatBackground && (
          <Field label={t('Voile sombre : {dim}%', { dim: draft.chatBackgroundDim ?? 70 })}>
            <input
              type="range"
              min="0"
              max="95"
              value={draft.chatBackgroundDim ?? 70}
              onChange={(e) => set('chatBackgroundDim', Number(e.target.value))}
              className="w-full accent-lira-accent"
            />
            <p className="mt-1 text-xs text-lira-muted">
              {t('Plus le voile est élevé, plus le fond est assombri — pratique pour garder le texte lisible.')}
            </p>
          </Field>
        )}
      </SettingsPage>

      {/* Sauvegarde / transfert */}
      <SettingsPage id="backup"
        title={t('Sauvegarde / transfert')}
        subtitle={t('Exporte tous tes réglages et conversations pour les importer sur une autre machine.')}
      >
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={exportConfig} className="persona-btn">
            {t('Exporter la configuration')}
          </button>
          <button type="button" onClick={importConfig} className="persona-btn">
            {t('Importer une configuration')}
          </button>
          {ioMsg && <span className="text-xs text-lira-muted">{ioMsg}</span>}
        </div>
        <p className="text-xs text-lira-muted">
          {t('Inclut réglages, personas, outils, commandes et conversations. ⚠️ Le fichier contient tes clés API en clair — garde-le en lieu sûr. L\'import remplace la configuration actuelle.')}
        </p>
      </SettingsPage>

      {/* À propos */}
      <SettingsPage id="about" title={t('À propos')}>
        <div className="flex items-center gap-3">
          <span className="rounded-md bg-lira-accent/15 px-3 py-1.5 text-sm font-semibold text-lira-accent">
            LiraOS v{version || '…'}
          </span>
          <button type="button" onClick={checkUpdates} className="persona-btn">
            {t('Vérifier les mises à jour')}
          </button>
        </div>
        {updateStatus && <p className="text-xs text-lira-muted">{updateStatus}</p>}
        <p className="text-xs text-lira-muted">
          {t("Les mises à jour s'installent automatiquement.")}{' '}
          <a
            href="https://github.com/Anthanaab/LiraOS/releases"
            target="_blank"
            rel="noreferrer"
            className="text-lira-accent underline"
          >
            {t('Voir les versions')}
          </a>
        </p>
      </SettingsPage>

    </SettingsLayout>
  )
}
