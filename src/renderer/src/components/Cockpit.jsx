import { useState } from 'react'
import { hasCockpits, sendToDeck } from '../lib/transfer.js'
import { useT } from '../lib/i18n.js'

const download = 'https://github.com/Anthanaab/LiraDeck/releases/latest'

// Le cockpit Star Citizen est devenu une application à part.
export default function Cockpit() {
  const t = useT()
  const [available] = useState(hasCockpits)
  const [status, setStatus] = useState('')

  async function send() {
    setStatus('…')
    try {
      await sendToDeck()
      setStatus(t('Copie prête. Ouvre Lira Deck et choisis « Importer ».'))
    } catch (error) {
      setStatus(t('Envoi impossible : {error}', { error: error.message }))
    }
  }

  return (
    <div className="work-area h-full overflow-y-auto">
      <div className="work-content space-y-6">
        <header className="work-head">
          <div>
            <h1>{t('Ton cockpit a déménagé')}</h1>
            <p>{t('Le cockpit Star Citizen et ses commandes vocales sont maintenant dans Lira Deck, une application gratuite à part. LiraOS reste ton assistant.')}</p>
          </div>
        </header>
        <section className="settings-card space-y-3">
          <h2 className="font-semibold">{t('1. Installer Lira Deck')}</h2>
          <a className="persona-btn inline-block" href={download} target="_blank" rel="noreferrer">
            {t('Télécharger Lira Deck')}
          </a>
        </section>
        <section className="settings-card space-y-3">
          <h2 className="font-semibold">{t('2. Récupérer tes cockpits')}</h2>
          <p className="text-sm text-lira-muted">
            {available
              ? t('Tes cockpits, tes phrases vocales, tes annonces et tes configurations d’écrans sont copiés pour Lira Deck, sur ce PC uniquement. Rien n’est supprimé ici. Les clés API ne sont pas copiées : tu les saisiras dans Lira Deck.')
              : t('Aucun cockpit enregistré dans LiraOS sur ce PC. Lira Deck te propose des modèles à son ouverture.')}
          </p>
          {available && (
            <button className="persona-btn" disabled={status === '…'} onClick={send}>
              {t('Envoyer mes cockpits')}
            </button>
          )}
          <p role="status" className="text-sm text-lira-accent">{status}</p>
        </section>
      </div>
    </div>
  )
}
