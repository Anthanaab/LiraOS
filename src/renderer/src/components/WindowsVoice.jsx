import { useEffect, useState } from 'react'
import { systemVoices } from '../lib/speech.js'
import { useT } from '../lib/i18n.js'

export default function WindowsVoice({ value = '', onChange, language, persona = false }) {
  const t = useT()
  const [voices, setVoices] = useState(systemVoices)
  useEffect(() => {
    const speech = window.speechSynthesis
    const refresh = () => setVoices(systemVoices())
    speech?.addEventListener?.('voiceschanged', refresh)
    refresh()
    return () => speech?.removeEventListener?.('voiceschanged', refresh)
  }, [])
  const absent = value && !voices.some((v) => (v.voiceURI || v.name) === value)
  const lang = language === 'en' ? 'en' : 'fr'
  const noDefault = !persona && !value && !voices.some((v) => v.lang.toLowerCase().split('-')[0] === lang)
  return (
    <div className="flex-1 min-w-0">
      <select
        className="input w-full"
        aria-label={persona ? t('Voix Windows du persona') : t('Voix Windows')}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">
          {persona
            ? t('Voix Windows par défaut de Lira')
            : t('Automatique') + ' · ' + (lang === 'fr' ? t('français') : t('anglais'))}
        </option>
        {absent && (
          <option value={value} disabled>
            {t('Voix absente de ce PC')}
          </option>
        )}
        {voices.map((v) => (
          <option key={v.voiceURI || v.name} value={v.voiceURI || v.name}>
            {v.name} · {v.lang}
          </option>
        ))}
      </select>
      {(noDefault || absent || !voices.length) && (
        <p className="text-xs text-amber-300 mt-1" role="status">
          {t('Voix indisponible. Choisis une voix locale ou ajoute une voix dans les paramètres de Windows, puis relance Lira.')}
        </p>
      )}
    </div>
  )
}
