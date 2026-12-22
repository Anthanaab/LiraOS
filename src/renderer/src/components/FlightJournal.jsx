import { useEffect, useRef, useState } from 'react'
import { metrics, flightCurve, fleetStats } from '../../../shared/debrief.js'
import { useT } from '../lib/i18n.js'
const api = window.api.starCitizen
// Nombres et dates suivent la langue de l’interface.
function useFormats() {
  const t = useT()
  const value = (n, unit) =>
    Number.isFinite(n) ? Number(n.toFixed(1)).toLocaleString(t.locale) + ' ' + unit : '—'
  const points = (n) => value(n == null ? null : 100 * n, 'pts')
  const date = (start) => new Date(start).toLocaleString(t.locale)
  return { t, value, points, date }
}
function elapsed(ms) {
  return [Math.floor(ms / 3600000), Math.floor(ms / 60000) % 60, Math.floor(ms / 1000) % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}
function FlightPlot({ flight }) {
  const { t, value } = useFormats()
  const [key, select] = useState('shield')
  const curve = flightCurve(flight, key)
  const [title, unit] = metrics[key]
  return (
    <div>
      <div className="flex items-center justify-between text-xs text-lira-muted">
        <select
          aria-label={t('Courbe de vol')}
          className="input !w-auto"
          value={key}
          onChange={(e) => select(e.target.value)}
        >
          {Object.entries(metrics).map(([k, [name]]) => (
            <option key={k} value={k}>
              {t(name)}
            </option>
          ))}
        </select>
        {curve && (
          <span>
            {t('{low} à {high}', { low: value(curve.low, unit), high: value(curve.high, unit) })}
          </span>
        )}
        <span>{elapsed(flight.duration)}</span>
      </div>
      {curve ? (
        <svg
          viewBox="0 -3 600 106"
          preserveAspectRatio="none"
          role="img"
          aria-label={t('Évolution · {title}', { title: t(title) })}
          className="mt-1 h-24 w-full rounded-lg bg-lira-bg"
        >
          <path stroke="currentColor" opacity=".17" d="M0 0H600 M0 50H600 M0 100H600" />
          <path
            d={curve.path}
            fill="none"
            stroke="currentColor"
            className="text-lira-accent"
            vectorEffect="non-scaling-stroke"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      ) : (
        <p>{t('Aucune mesure enregistrée pour cette courbe.')}</p>
      )}
    </div>
  )
}

function SummaryTable({ rows }) {
  const { t, value, points, date } = useFormats()
  return (
    <div className="overflow-auto">
      <table className="w-full text-right tabular-nums whitespace-nowrap text-xs">
        <thead>
          <tr>
            {['Vaisseau', 'Durée', 'Vitesse max.', 'Hydrogène', 'Quantique', 'Dégâts'].map((h) => (
              <th className="p-2 first:text-left" key={h}>
                {t(h)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-lira-border">
              <td className="p-2 text-left">
                {r.model || t('Inconnu')} ·{' '}
                {r.count
                  ? t.plural(r.count, '{count} vol', '{count} vols')
                  : date(r.start)}
              </td>
              <td>{elapsed(r.duration)}</td>
              <td>{value(r.maxSpeed, 'm/s')}</td>
              <td>{points(r.hydrogen)}</td>
              <td>{points(r.quantum)}</td>
              <td>{points(r.damage)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
function Debrief({ chosen, flights }) {
  const { t, date } = useFormats()
  const [id, choose] = useState('')
  const other = flights.find((f) => f.start === Number(id) && f !== chosen)
  return (
    <>
      <FlightPlot flight={chosen} />
      {flights.length > 1 && (
        <label className="flex items-center gap-2 flex-wrap">
          {t('Comparer ce vol à')}
          <select
            className="input !w-auto max-w-full"
            value={other?.start ?? ''}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">{t('Choisir un autre vol')}</option>
            {flights
              .filter((f) => f !== chosen)
              .map((f) => (
                <option value={f.start} key={f.start}>
                  {date(f.start)} · {f.model || t('Inconnu')}
                </option>
              ))}
          </select>
        </label>
      )}
      {other && <SummaryTable rows={[chosen, other]} />}
      <details>
        <summary className="cursor-pointer">{t('Totaux par modèle · vols conservés')}</summary>
        <SummaryTable rows={fleetStats(flights)} />
        <p className="text-xs text-lira-muted">{t('Seules les mesures disponibles contribuent aux totaux.')}</p>
      </details>
      <h3 className="font-semibold">{t('Dégâts et événements · les plus récents en premier')}</h3>
    </>
  )
}
export function FlightJournal({ data }) {
  const { t, value, points, date } = useFormats()
  const [state, set] = useState(null),
    [selected, select] = useState(null),
    [opened, toggle] = useState(false)
  const [confirm, ask] = useState(false)
  const serial = useRef(0)
  async function refresh(command) {
    const token = ++serial.current
    const next = await api.flightLog(command).catch(() => null)
    if (token === serial.current) set(next)
  }
  useEffect(() => {
    if (!api.flightLog) return
    refresh()
    const timer = opened && setInterval(() => refresh(), 2000)
    return () => {
      ++serial.current
      clearInterval(timer)
    }
  }, [opened])
  if (!state) return null
  const { limit, flights, active, enabled, error } = state
  const chosen = flights.find((item) => item.start === selected) ?? flights[0]
  const a = data.approach
  return (
    <div className="module space-y-3 text-sm">
      <div className="flex flex-wrap gap-3 justify-between items-center">
        <h2 className="font-semibold text-base">{t('Approche')}</h2>
        <span className={a?.rapid || a?.near ? 'text-amber-300' : 'text-lira-accent'}>
          {data.simulation ? t('Simulation') + ' · ' : ''}
          {t.message(a?.label ?? 'En attente')}
          {a?.near ? ' · ' + t('Terrain proche') : ''}
        </span>
      </div>
      <div className="flex gap-x-6 flex-wrap tabular-nums">
        <span>
          Radar <b>{value(a?.radar, 'm')}</b>
        </span>
        <span>
          {t('Altitude mer')} <b>{value(data.altitude, 'm')}</b>
        </span>
        <span>
          {t('Vitesse verticale')} <b>{value(data.verticalSpeed, 'm/s')}</b>
        </span>
        <span>
          {t('Train')} <b>{t.message(a?.gear ?? '—')}</b>
        </span>
      </div>
      <label className="flex flex-wrap items-center gap-3">
        {t('Descente rapide au-delà de')}
        <select
          className="input !w-auto"
          value={limit}
          onChange={(e) => refresh({ limit: Number(e.target.value) })}
        >
          {Array.from({ length: 20 }, (_, i) => (
            <option key={i} value={i + 1}>
              {i + 1} m/s
            </option>
          ))}
        </select>
        <span className="text-lira-muted text-xs">
          {t('Le radar mesure le terrain sous le vaisseau. Une plateforme peut être plus haute.')}
        </span>
      </label>
      <details
        onToggle={(e) => toggle(e.currentTarget.open)}
        className="pt-3 border-t border-lira-border space-y-3"
      >
        <summary className="cursor-pointer font-semibold">
          {t('Boîte noire')} · {enabled ? t('Activée') : t('Désactivée')}
        </summary>
        <label className="block">
          <input type="checkbox" checked={enabled} onChange={(e) => refresh({ enabled: e.target.checked })} /> {t('Conserver mes 20 derniers vols sur ce PC')}
        </label>
        <p className="text-xs text-lira-muted">
          {t('Jeu local uniquement. Les coupures interrompent les courbes. Consommation et dégâts en points de pourcentage cumulés, hors pleins et réparations.')}
        </p>
        {error && <p role="alert">{t.message(error)}</p>}
        {chosen ? (
          <>
            <div className="flex items-center gap-3 flex-wrap">
              <select
                className="input !w-auto max-w-full"
                aria-label={t('Vol archivé')}
                value={chosen.start}
                onChange={(e) => select(Number(e.target.value))}
              >
                {flights.map((f, i) => (
                  <option key={f.start} value={f.start}>
                    {date(f.start)} · {f.model || t('Vaisseau')}
                    {i === 0 && active ? ' · ' + t('En cours') : ''}
                  </option>
                ))}
              </select>
              <button className="persona-btn" onClick={() => ask(!confirm)}>
                {confirm ? t('Annuler') : t('Effacer les vols')}
              </button>
              {confirm && (
                <button
                  className="persona-btn"
                  onClick={() => {
                    ask(false)
                    refresh('clear')
                  }}
                >
                  {t('Confirmer la suppression')}
                </button>
              )}
            </div>
            <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
              {[
                ['Pic de vitesse', value(chosen.maxSpeed, 'm/s')],
                ['Hydrogène', points(chosen.hydrogen)],
                ['Quantique', points(chosen.quantum)],
                ['Dégâts', points(chosen.damage)]
              ].map(([label, v]) => (
                <div key={label} className="rounded-lg bg-lira-bg p-3">
                  <span className="block text-xs text-lira-muted">{t(label)}</span>
                  <b className="text-lg tabular-nums">{v}</b>
                </div>
              ))}
            </div>
            <Debrief chosen={chosen} flights={flights} />
            <div className="max-h-44 overflow-auto">
              {chosen.events.length === 0
                ? t('Aucune alerte')
                : chosen.events
                    .slice()
                    .reverse()
                    .map(({ at, label }, i) => (
                      <div key={i} className={label.startsWith('Coque ·') ? 'text-amber-300' : ''}>
                        <time className="text-lira-accent font-mono mr-3">{elapsed(at)}</time>
                        {t.message(label)}
                      </div>
                    ))}
            </div>
          </>
        ) : (
          <p>{t('Aucun vol enregistré')}</p>
        )}
      </details>
    </div>
  )
}
