import { useState, useEffect } from 'react'
import { Collapsible, Field } from './settingsUI.jsx'
import { useT } from '../lib/i18n.js'

// Connexion au Star Fleet de la corporation : l'IA lit la flotte et le commerce UEX.
export default function StarFleet({ draft, set, save }) {
  const t = useT()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [write, setWrite] = useState(true)
  const [status, setStatus] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  async function check() {
    const res = await window.api.starFleet.status()
    setStatus(res)
    setError(res.error || null)
  }
  useEffect(() => void check(), [])

  async function run(action) {
    setBusy(true)
    setError(null)
    await action()
    setBusy(false)
  }

  const connect = (event) => {
    event.preventDefault()
    return run(async () => {
      await save()
      const res = await window.api.starFleet.login({ url: draft.starFleet.url, identifier, password, write })
      setPassword('')
      if (!res.ok) return setError(res.error)
      set('starFleet.enabled', true)
      await check()
    })
  }

  const disconnect = () =>
    run(async () => {
      const res = await window.api.starFleet.logout()
      setStatus({ connected: false })
      if (!res.revoked)
        setError('Déconnecté de ce PC, mais Star Fleet n’a pas confirmé. Vérifie les appareils connectés dans ton compte Star Fleet.')
    })

  return (
    <Collapsible
      title="Star Fleet (Star Citizen)"
      subtitle={t('La flotte de ta corporation Star Citizen, avec les prix et routes UEX.')}
      defaultOpen={draft.starFleet.enabled}
    >
      <label className="flex items-center gap-3">
        <input
          type="checkbox"
          checked={draft.starFleet.enabled}
          onChange={(e) => set('starFleet.enabled', e.target.checked)}
          className="h-4 w-4 accent-lira-accent"
        />
        <span className="text-sm text-lira-text">{t('Activer les outils Star Fleet')}</span>
      </label>

      <p className="rounded-md border border-lira-border bg-lira-bg px-3 py-2 text-xs text-lira-text">
        {t('UEX est déjà intégré à Star Fleet : pas besoin d’activer l’outil UEX Corp en plus. Il reste utile seulement pour l’équipage, les dimensions et la plateforme d’atterrissage des vaisseaux.')}
      </p>

      {status?.connected ? (
        <div className="space-y-2">
          <p className="text-xs text-lira-text">
            {status.account ? t('✓ Connecté : {name}', { name: status.account }) : t('✓ Connecté')}
          </p>
          {status.mine !== undefined && (
            <p className="text-xs text-lira-muted">
              {status.corp === null
                ? t('Ton hangar : {mine} vaisseau(x).', { mine: status.mine })
                : t('Ton hangar : {mine} vaisseau(x). Flotte de la corporation : {corp}.', { mine: status.mine, corp: status.corp })}
            </p>
          )}
          <p className="text-xs text-lira-muted">
            {status.write
              ? t('Changements autorisés : ajouter, modifier ou retirer tes vaisseaux et tes routes. LiraOS te demande toujours de confirmer.')
              : t('Lecture seule. Pour changer ton hangar ou tes routes, déconnecte-toi puis reconnecte-toi en l’autorisant.')}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => run(check)} disabled={busy} className="persona-btn">
              {t('▶ Tester la connexion')}
            </button>
            <button type="button" onClick={disconnect} disabled={busy} className="persona-btn">
              {t('Déconnecter')}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={connect} className="space-y-4">
          <Field label={t('Adresse de l’API Star Fleet')}>
            <input
              value={draft.starFleet.url}
              onChange={(e) => set('starFleet.url', e.target.value)}
              placeholder="https://…/api/v1"
              className="input"
            />
            <p className="mt-1 text-xs text-lira-muted">
              {t('Demande-la à la personne qui gère Star Fleet dans ta corporation.')}
            </p>
          </Field>
          <Field label={t('Pseudo, e-mail ou handle RSI')}>
            <input
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              autoComplete="off"
              className="input"
            />
          </Field>
          <Field label={t('Mot de passe')}>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="off"
              className="input"
            />
            <p className="mt-1 text-xs text-lira-muted">
              {t('Le mot de passe sert une seule fois et n’est pas enregistré.')}
            </p>
          </Field>
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={write}
              onChange={(e) => setWrite(e.target.checked)}
              className="h-4 w-4 accent-lira-accent"
            />
            <span className="text-sm text-lira-text">
              {t('Autoriser les changements dans ton hangar et tes routes (LiraOS te montre chacun avant de l’envoyer)')}
            </span>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={busy || !draft.starFleet.url || !identifier || !password}
              className="persona-btn"
            >
              {busy ? t('⏳ Connexion…') : t('Se connecter')}
            </button>
            {draft.starFleet.enabled && (
              <span className="text-xs text-lira-muted">
                {t('Connecte-toi pour que l’IA puisse utiliser Star Fleet.')}
              </span>
            )}
          </div>
        </form>
      )}

      {error && (
        <p role="alert" className="text-xs text-red-400">
          {t.message(error)}
        </p>
      )}

      <p className="text-xs text-lira-muted">
        {t('Les données lues (vaisseaux, pseudos des membres, routes) sont envoyées à l’IA choisie dans LiraOS. Avec Ollama sur ton PC, elles ne partent pas chez un service d’IA en ligne.')}
      </p>
    </Collapsible>
  )
}
