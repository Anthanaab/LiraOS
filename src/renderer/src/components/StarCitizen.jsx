import { useState } from 'react'
import { Collapsible } from './settingsUI.jsx'
import { useT } from '../lib/i18n.js'

const STATUS = {
  operational: 'tout fonctionne',
  notice: 'annonce en cours',
  disrupted: 'perturbés',
  down: 'en panne'
}

const Source = ({ href, children }) => (
  <a href={href} target="_blank" rel="noreferrer" className="text-lira-accent underline">
    {children}
  </a>
)

// Star Citizen Wiki, état des serveurs et actus : rien à saisir, une case suffit.
export default function StarCitizen({ draft, set, save }) {
  const t = useT()
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)

  async function test() {
    setBusy(true)
    setResult(null)
    await save()
    const [wiki, servers] = await Promise.all([
      window.api.tools.run('sc_ship', { name: 'Carrack' }),
      window.api.tools.run('sc_server_status')
    ])
    const state = servers.result?.overall
    setResult([
      wiki.result?.found
        ? t('✓ Wiki : {name}, {scu} SCU', { name: wiki.result.name, scu: wiki.result.cargo_scu })
        : t.message(wiki.error || wiki.result?.message),
      servers.ok ? t('✓ Serveurs : {state}', { state: STATUS[state] ? t(STATUS[state]) : state }) : t.message(servers.error)
    ])
    setBusy(false)
  }

  return (
    <Collapsible
      title="Star Citizen"
      subtitle={t('Vaisseaux, objets, missions, lieux, lore, actus et état des serveurs.')}
      defaultOpen={draft.starCitizenWiki.enabled}
    >
      <label className="flex items-center gap-3">
        <input
          type="checkbox"
          checked={draft.starCitizenWiki.enabled}
          onChange={(e) => set('starCitizenWiki.enabled', e.target.checked)}
          className="h-4 w-4 accent-lira-accent"
        />
        <span className="text-sm text-lira-text">{t('Activer les outils Star Citizen')}</span>
      </label>

      <p className="text-xs text-lira-muted">
        {t('Sans compte ni clé. Demande par exemple « Compare le Cutlass Black et le Freelancer », « Quelles missions il y a dans Pyro ? », « Les serveurs sont en panne ? » ou « Quoi de neuf sur Star Citizen ? ».')}
      </p>

      <button type="button" onClick={test} disabled={busy || !draft.starCitizenWiki.enabled} className="persona-btn">
        {busy ? t('Test de connexion…') : t('▶ Tester la connexion')}
      </button>
      {result && (
        <div role="status" className="text-xs text-lira-muted">
          {result.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>
      )}

      <p className="text-xs text-lira-muted">
        {t('Données :')} <Source href="https://api.star-citizen.wiki">Star Citizen Wiki</Source> {t('et')}{' '}
        <Source href="https://status.robertsspaceindustries.com">RSI Status</Source>.{' '}
        {t('LiraOS est un projet de fan, sans lien avec Cloud Imperium. Ta recherche est envoyée à ces sites, puis leur réponse à l’IA choisie dans LiraOS.')}
      </p>
    </Collapsible>
  )
}
