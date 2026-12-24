import { useEffect, useRef, useState } from 'react'
import Avatar from './Avatar.jsx'
import { useT } from '../lib/i18n.js'
import { settingsDiff } from '../../../shared/settingsPatch.js'

const SAVE_DELAY = 500

// Logique partagée par les écrans de réglages : on édite une copie locale, qui
// s'enregistre seule après une courte pause ou en quittant l'écran. Seules les
// valeurs changées partent, pour ne pas écraser ce qui a changé ailleurs.
export function useDraft(settings, onSave) {
  const [draft, show] = useState(settings)
  const [status, setStatus] = useState('idle') // idle | pending | saved | error
  const opened = useRef(settings) // état à l'ouverture de l'écran, pour tout annuler
  const stored = useRef(settings) // dernier état envoyé
  const latest = useRef(settings)
  const timer = useRef(null)
  const send = useRef(onSave)
  send.current = onSave

  async function save() {
    clearTimeout(timer.current)
    const before = stored.current
    const after = latest.current
    const patch = settingsDiff(before, after)
    if (!patch) return setStatus((s) => (s === 'pending' ? 'saved' : s))
    stored.current = after
    try {
      await send.current(patch, { merge: true })
      if (latest.current === after) setStatus('saved')
    } catch {
      stored.current = before // le prochain essai renverra aussi ces valeurs
      setStatus('error')
    }
  }

  useEffect(() => {
    const flush = () => void save()
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [])

  function setDraft(update) {
    latest.current = typeof update === 'function' ? update(latest.current) : update
    show(latest.current)
    setStatus('pending')
    clearTimeout(timer.current)
    timer.current = setTimeout(save, SAVE_DELAY)
  }

  // Copie le brouillon et applique `change` au nœud désigné par le chemin.
  function edit(keys, change) {
    setDraft((prev) => {
      const next = structuredClone(prev)
      change(keys.reduce((node, key) => node[key], next))
      return next
    })
  }

  function set(path, value) {
    const keys = path.split('.')
    const last = keys.pop()
    edit(keys, (node) => (node[last] = value))
  }
  const pushArray = (path, item) => edit(path.split('.'), (list) => list.push(item))
  const removeFromArray = (path, index) => edit(path.split('.'), (list) => list.splice(index, 1))

  const saving = {
    status,
    onRetry: save,
    onRevert: draft === opened.current ? null : () => setDraft(opened.current)
  }
  return { draft, setDraft, set, pushArray, removeFromArray, save, saving }
}

// Écran complet, ou simple contenu quand il est placé dans les Réglages.
export function ScreenShell({ title, tabs, action, embedded, children }) {
  if (embedded) return <div className="space-y-5">{children}</div>
  return (
    <div className="library-page work-area">
      <div className="mx-auto max-w-4xl space-y-5">
        <div className="work-head">
          <h1>{title}</h1>
          {action}
        </div>
        {tabs}
        {children}
      </div>
    </div>
  )
}

// État de l'enregistrement automatique. Rien ne s'affiche avant la première modification.
export function SaveBar({ status, onRetry, onRevert }) {
  const t = useT()
  if (status === 'idle') return null
  return (
    <div className="save-state" data-state={status}>
      <span role="status">
        {status === 'error'
          ? t('Enregistrement impossible.')
          : status === 'pending'
            ? t('Enregistrement…')
            : t('Enregistré ✓')}
      </span>
      {status === 'error' && (
        <button type="button" onClick={onRetry}>
          {t('Réessayer')}
        </button>
      )}
      {onRevert && (
        <button type="button" onClick={onRevert} title={t('Revenir à l’état d’ouverture de cet écran')}>
          {t('Annuler mes changements')}
        </button>
      )}
    </div>
  )
}

// Section repliable (accordéon). `headerRight` = contenu à droite de l'en-tête
// (ex. bouton supprimer) — hors de la zone cliquable de pliage.
export function Collapsible({ title, subtitle, defaultOpen = false, headerRight, children }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className="foldout overflow-hidden rounded-lg border border-lira-border">
      <div className="flex items-center justify-between gap-3 bg-lira-panel/40 px-4 py-3">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="flex flex-1 items-center gap-2 text-left"
        >
          <span className={`text-xs text-lira-muted transition-transform ${open ? 'rotate-90' : ''}`}>
            ▶
          </span>
          <span>
            <span className="block text-sm font-semibold text-lira-text">{title}</span>
            {subtitle && <span className="block text-xs text-lira-muted">{subtitle}</span>}
          </span>
        </button>
        {headerRight}
      </div>
      {open && <div className="space-y-4 border-t border-lira-border px-4 py-4">{children}</div>}
    </section>
  )
}

export function Section({ title, subtitle, children }) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-sm font-semibold text-lira-text">{title}</h2>
        {subtitle && <p className="text-xs text-lira-muted">{subtitle}</p>}
      </div>
      {children}
    </section>
  )
}

// `group` : plusieurs commandes sous un même titre, sans qu’un clic sur le texte en actionne une.
export function Field({ label, children, group }) {
  const Tag = group ? 'div' : 'label'
  return (
    <Tag className="block space-y-1.5" {...(group ? { role: 'group', 'aria-label': label } : {})}>
      <span className="text-xs font-medium text-lira-muted">{label}</span>
      {children}
    </Tag>
  )
}

// Curseur réutilisable avec libellé + valeur affichée.
export function Slider({ label, hint, min, max, step, value, onChange }) {
  const v = value ?? min
  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-lira-text">{label}</span>
        <span className="font-mono text-xs text-lira-accent">{Number(v).toFixed(2)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={v}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-lira-accent"
      />
      {hint && <p className="mt-0.5 text-xs text-lira-muted">{hint}</p>}
    </div>
  )
}

export function AvatarRow({ src, name, accent, onPick, onRemove }) {
  const t = useT()
  return (
    <div className="flex items-center gap-4">
      <Avatar src={src} name={name} size={64} accent={accent} />
      <div className="flex gap-2">
        <button type="button" onClick={onPick} className="persona-btn">
          {t('Choisir une image')}
        </button>
        {src && (
          <button type="button" onClick={onRemove} className="persona-btn">
            {t('Retirer')}
          </button>
        )}
      </div>
    </div>
  )
}

// Styles partagés (.input, .persona-btn) injectés une fois par l’application.
export function SharedStyles() {
  return (
    <style>{`
      .input {
        width: 100%;
        border-radius: 0.5rem;
        border: 1px solid #1e293b;
        background: #111722;
        padding: 0.625rem 0.75rem;
        font-size: 0.875rem;
        color: #e2e8f0;
        outline: none;
      }
      .input:focus { border-color: #22d3ee; }
      .persona-btn {
        white-space: nowrap;
        border-radius: 0.5rem;
        border: 1px solid transparent;
        background: rgba(34, 211, 238, 0.18);
        padding: 0.5rem 0.85rem;
        font-size: 0.8125rem;
        font-weight: 500;
        color: #22d3ee;
      }
      .persona-btn:hover:not(:disabled) { background: rgba(34, 211, 238, 0.30); }
      .persona-btn:disabled { opacity: 0.4; cursor: default; }
    `}</style>
  )
}

// Une carte de l’écran Réglages.
export function SettingsPage({ title, subtitle, children }) {
  return (
    <div className="space-y-5">
      <div className="category-head"><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
      {children}
    </div>
  )
}
