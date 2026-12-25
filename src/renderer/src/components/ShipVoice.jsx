import { useEffect, useState } from 'react'
import { useT } from '../lib/i18n.js'
import { shipVoice, shipVoices, shipDownloadMB, shipDiskMB } from '../../../shared/shipVoice.js'

export function useShipVoice() {
  const [status, setStatus] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    const off = window.api.tts.ship.onStatus(setStatus)
    void window.api.tts.ship.status().then((now) => active && setStatus(now))
    return () => {
      active = false
      off()
    }
  }, [])
  async function act(name) {
    setError('')
    const res = await window.api.tts.ship[name]()
    if (!res.ok && res.error !== 'Téléchargement annulé.') setError(res.error)
  }
  return { status, error, install: () => act('install'), remove: () => act('remove') }
}

export function ShipVoiceChoice({ value = '', onChange, persona = false }) {
  const t = useT()
  return (
    <select
      className="input min-w-0 flex-1"
      aria-label={persona ? t('Voix de vaisseau du personnage') : t('Voix de vaisseau')}
      value={persona ? value : shipVoice(value)}
      onChange={(e) => onChange(e.target.value)}
    >
      {persona && <option value="">{t('Voix de vaisseau par défaut de Lira')}</option>}
      {Object.entries(shipVoices).map(([id, [name, note]]) => (
        <option key={id} value={id}>
          {t(name)} · {t(note)}
        </option>
      ))}
    </select>
  )
}

export function ShipVoiceSetup({ status, error, install, remove }) {
  const t = useT()
  if (!status) return null
  return (
    <div className="pt-3">
      {status.phase === 'download' ? (
        <div className="flex items-center gap-3">
          <progress className="h-2 min-w-0 flex-1" max="100" value={status.percent} />
          <span role="status" className="text-sm text-lira-text">{t('Téléchargement… {percent} %', { percent: status.percent })}</span>
          <button type="button" className="persona-btn" onClick={() => window.api.tts.ship.abort()}>{t('Annuler')}</button>
        </div>
      ) : status.phase ? (
        <p role="status" className="text-sm text-lira-text">{t('Installation des voix, environ 20 secondes…')}</p>
      ) : status.installed ? (
        <div className="flex items-center gap-3">
          <span className="flex-1 text-sm text-lira-accent">{t('✓ Voix installées')}</span>
          <button type="button" className="persona-btn" onClick={remove}>{t('Supprimer les voix')}</button>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <p className="flex-1 text-sm text-lira-text">
            {t('À télécharger une seule fois : {size} Mo, puis {disk} Mo sur le disque. Ensuite, plus besoin d’Internet pour la voix.', { size: shipDownloadMB, disk: shipDiskMB })}
          </p>
          <button type="button" className="persona-btn" onClick={install}>{t('Télécharger les voix')}</button>
        </div>
      )}
      {error && <p role="alert" className="mt-1 text-sm text-red-300">{t.message(error)}</p>}
    </div>
  )
}
