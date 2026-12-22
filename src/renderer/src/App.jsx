import { micReady } from '../../shared/stt.js'
import { useEffect, useState } from 'react'
import Chat from './components/Chat.jsx'
import Characters from './components/Characters.jsx'
import Cockpit from './components/Cockpit.jsx'
import Commands from './components/Commands.jsx'
import Settings from './components/Settings.jsx'
import Onboarding from './components/Onboarding.jsx'
import { IconFuel, LogoMark, IconComms, IconHelmet, IconBolt, IconSliders } from './components/Icons.jsx'
import { SharedStyles } from './components/settingsUI.jsx'
import { applySettingsPatch } from '../../shared/settingsPatch.js'
import { I18nProvider, translate, useT } from './lib/i18n.js'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

export default function App() {
  const [view, setView] = useState('chat')
  const [settingsSection, setSettingsSection] = useState('model')
  function openSettings(section='model') {
    setSettingsSection(section)
    setView('settings')
  }
  const [settings, setSettings] = useState(null)
  const [update, setUpdate] = useState(null) // { progress } puis { ready, version, notes }
  const [showNotes, setShowNotes] = useState(false) // changelog déplié ?
  const [version, setVersion] = useState('')
  const [pendingAsk, setPendingAsk] = useState(null) // phrase reçue du serveur local (VoiceAttack)

  // Serveur local (VoiceAttack…) : une phrase arrive → on bascule sur le chat et
  // on la fait traiter par la conversation active (réponse + voix de LIRA).
  useEffect(() => {
    if (!window.api?.external?.onAsk) return
    return window.api.external.onAsk(({ text }) => {
      if (!text) return
      setView('chat')
      setPendingAsk({ text, ts: Date.now() })
    })
  }, [])

  useEffect(() => {
    window.api.settings.get().then(setSettings)
    window.api.app.version().then(setVersion)
  }, [])

  // Libère l’espace de l’ancien Whisper local (jusqu’à 480 Mo). Sans effet ensuite.
  useEffect(() => {
    window.caches?.delete('transformers-cache').catch(() => {})
  }, [])

  useEffect(() => {
    if (!settings) return
    const language = settings.language === 'en' ? 'en' : 'fr'
    document.documentElement.lang = language
  }, [settings?.language, !settings])

  useEffect(() => {
    const offAvailable = window.api.update.onAvailable(({ version, notes }) =>
      setUpdate((u) => (u && u.ready ? u : { version, notes, progress: 0 }))
    )
    const offProgress = window.api.update.onProgress(({ percent }) =>
      setUpdate((u) => (u && u.ready ? u : { ...(u || {}), progress: percent }))
    )
    const offReady = window.api.update.onReady(({ version, notes }) =>
      setUpdate((u) => ({ ready: true, version, notes: notes || u?.notes }))
    )
    const offError = window.api.update.onError((msg) => setUpdate((u) => ({ ...(u || {}), error: msg })))
    return () => {
      offAvailable()
      offProgress()
      offReady()
      offError()
    }
  }, [])

  // `merge` : ne contient que les valeurs changées par un écran de réglages. On les
  // affiche tout de suite, pour qu'un écran rouvert aussitôt ne montre pas l'ancien état.
  async function saveSettings(next, { merge = false } = {}) {
    if (!merge) return setSettings(await window.api.settings.set(next))
    setSettings((current) => applySettingsPatch(current, next))
    setSettings(await window.api.settings.patch(next))
  }

  if (!settings) {
    return (
      <div className="flex h-full items-center justify-center text-lira-muted">
        Démarrage de LiraOS…
      </div>
    )
  }

  const lang = settings.language || 'fr'
  const t = (k, p) => translate(lang, k, p)

  // Premier lancement : wizard de configuration avant d'entrer dans l'app.
  if (!settings.onboarded) {
    return (
      <I18nProvider value={lang}>
        <Onboarding settings={settings} onComplete={saveSettings} />
      </I18nProvider>
    )
  }

  return (
    <I18nProvider value={lang}>
    <div className="flex h-full flex-col">
      <SharedStyles />
      {update?.ready && (
        <div className="bg-lira-accent/15 text-lira-accent">
          <div className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
            <span>{t('Mise à jour {version} prête à installer.', { version: update.version })}</span>
            <div className="flex items-center gap-2">
              {update.notes && (
                <button
                  onClick={() => setShowNotes((s) => !s)}
                  className="rounded-md bg-lira-accent/15 px-2 py-1 text-xs hover:bg-lira-accent/30"
                >
                  {showNotes ? t('Masquer les nouveautés') : t('Voir les nouveautés')}
                </button>
              )}
              <button
                onClick={() => window.api.update.install()}
                className="rounded-md bg-lira-accent/25 px-3 py-1 text-xs font-medium hover:bg-lira-accent/40"
              >
                {t('Redémarrer pour mettre à jour')}
              </button>
            </div>
          </div>
          {showNotes && update.notes && <ChangelogPanel notes={update.notes} />}
        </div>
      )}
      {update && !update.ready && typeof update.progress === 'number' && (
        <div className="bg-lira-panel text-xs text-lira-muted">
          <div className="flex items-center justify-between gap-3 px-4 py-1">
            <span>{t('Téléchargement de la mise à jour… {progress}%', { progress: update.progress })}</span>
            {update.notes && (
              <button
                onClick={() => setShowNotes((s) => !s)}
                className="rounded-md px-2 py-0.5 text-[11px] text-lira-accent hover:bg-lira-accent/15"
              >
                {showNotes ? t('Masquer les nouveautés') : t('Voir les nouveautés')}
              </button>
            )}
          </div>
          {showNotes && update.notes && <ChangelogPanel notes={update.notes} />}
        </div>
      )}
      {update?.error && (
        <div className="flex items-center justify-between gap-3 bg-red-500/15 px-4 py-2 text-xs text-red-300">
          <span>
            {t(
              "Échec de la mise à jour : {error}. Un antivirus (BitDefender…) bloque peut-être l'installeur — télécharge la dernière version manuellement.",
              { error: update.error }
            )}
          </span>
          <a
            href="https://github.com/Anthanaab/LiraOS/releases/latest"
            target="_blank"
            rel="noreferrer"
            className="whitespace-nowrap rounded-md bg-red-500/25 px-3 py-1 font-medium hover:bg-red-500/40"
          >
            {t('Télécharger')}
          </a>
        </div>
      )}
      {settings.sttNotice && !micReady(settings.stt) && view !== 'settings' && (
        <div role="status" className="flex items-center justify-between gap-3 bg-lira-accent/15 px-4 py-2 text-xs text-lira-accent">
          <span>
            {t('Lira ne transcrit plus la voix sur ce PC. Pour parler au chat, choisis un service en ligne.')}
          </span>
          <span className="flex shrink-0 gap-2">
            <button className="persona-btn" onClick={() => openSettings('mic')}>{t('Régler le micro')}</button>
            <button className="persona-btn" onClick={() => saveSettings({ sttNotice: false })}>{t('Plus tard')}</button>
          </span>
        </div>
      )}
      <div className="flex min-h-0 flex-1">
      {/* Barre latérale de navigation */}
      <nav aria-label="LiraOS" className="lira-rail flex w-[72px] overflow-y-auto flex-col items-center gap-1 border-r border-lira-border bg-lira-panel py-4">
        <div className="mb-4 text-lira-accent" title="LiraOS">
          <LogoMark /><b className="rail-brand">LIRA<span>OS</span></b>
        </div>
        <NavButton active={view === 'chat'} onClick={() => setView('chat')} label={t('Chat')} Icon={IconComms} />
        <NavButton active={view === 'commands'} onClick={() => setView('commands')} label={t('Commandes')} Icon={IconBolt} />
        <NavButton active={view === 'personas'} onClick={() => setView('personas')} label={t('Personnages')} Icon={IconHelmet} />
        <NavButton active={view === 'settings'} onClick={() => openSettings()} label={t('Réglages')} Icon={IconSliders} />
        <NavButton active={view === 'cockpit'} onClick={() => setView('cockpit')} label="Cockpit" Icon={IconFuel} />
        {version && <div className="mt-auto pt-2 text-[9px] text-lira-muted">v{version}</div>}
      </nav>

      <main className="flex-1 overflow-hidden">
        {view === 'chat' && (
          <Chat
            settings={settings}
            onSave={saveSettings}
            onOpenSettings={() => openSettings()}
            onMicSettings={() => openSettings('mic')}
            pendingAsk={pendingAsk}
            onAskConsumed={(ask) => setPendingAsk((current) => current === ask ? null : current)}
          />
        )}
        {view === 'personas' && <Characters settings={settings} onSave={saveSettings} />}
        {view === 'commands' && <Commands settings={settings} onSave={saveSettings} />}
        {view === 'cockpit' && <Cockpit />}
        {view === 'settings' && <Settings initial={settingsSection} settings={settings} onSave={saveSettings} />}
      </main>
      </div>
    </div>
    </I18nProvider>
  )
}

// Les notes GitHub arrivent en HTML (flux atom) ; on les assainit (retire
// script/style/handlers, force l'ouverture externe des liens).
function sanitizeHtml(html) {
  return String(html)
    .replace(/<\/?(script|style|iframe)[^>]*>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/<a\s/gi, '<a target="_blank" rel="noreferrer" ')
}

// Affiche les notes de version (changelog) dans un encart défilable. HTML si les
// notes en contiennent (cas GitHub), sinon markdown.
function ChangelogPanel({ notes }) {
  const isHtml = /<\/?[a-z][\s\S]*>/i.test(notes)
  return (
    <div className="changelog max-h-52 overflow-y-auto border-t border-lira-border/40 bg-lira-bg/50 px-4 py-2 text-xs leading-relaxed text-lira-text">
      {isHtml ? (
        <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(notes) }} />
      ) : (
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{ a: (props) => <a {...props} target="_blank" rel="noreferrer" /> }}
        >
          {notes}
        </ReactMarkdown>
      )}
    </div>
  )
}

function NavButton({ active, onClick, label, Icon, badge }) {
  const t = useT()
  return (
    <button
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      title={badge ? t('{label} (bêta — en construction)', { label }) : label}
      className={`group relative flex h-14 w-14 flex-col items-center justify-center gap-1 rounded-xl transition-colors ${
        active
          ? 'bg-lira-accent/10 text-lira-accent'
          : 'text-lira-muted hover:bg-lira-border/30 hover:text-lira-text'
      }`}
    >
      {/* Barre d'accent active (style HUD) */}
      <span
        className={`absolute left-0 top-1/2 h-6 w-0.5 -translate-y-1/2 rounded-r bg-lira-accent transition-opacity ${
          active ? 'opacity-100' : 'opacity-0'
        }`}
      />
      {badge && (
        <span className="absolute right-1 top-1 rounded-full bg-lira-accent2/20 px-1 text-[8px] font-semibold uppercase leading-tight text-lira-accent2">
          {badge}
        </span>
      )}
      <Icon />
      <span className="text-[9px] font-medium uppercase tracking-wide">{label}</span>
    </button>
  )
}
