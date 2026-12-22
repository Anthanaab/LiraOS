import { DeckStudio } from './DeckStudio.jsx'
import { FlightJournal } from './FlightJournal.jsx'
import { FlightAlerts } from './FlightAlerts.jsx'
import { readDeckSlot, deckSlotKey } from '../lib/copilot.js'
import { QRCodeSVG } from 'qrcode.react'
import { SharedStyles } from './settingsUI.jsx'
import { useT } from '../lib/i18n.js'
import { useEffect, useState } from 'react'

function Gauge({ label, value, color }) {
  const t = useT()
  const percent = value == null ? null : Math.round(value * 100)
  return (
    <div className="module">
      <div className="mb-3 flex items-center justify-between gap-3">
        <span>{label}</span>
        <strong className="text-2xl tabular-nums">{percent == null ? '—' : t('{percent} %', { percent })}</strong>
      </div>
      {percent == null ? (
        <div className="h-3 border-y border-dashed border-lira-muted" aria-label={t('Indisponible')} />
      ) : (
        <div
          role="meter"
          aria-label={label}
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-3 overflow-hidden rounded bg-lira-border"
        >
          <div
            className={
              'h-full origin-left ' +
              color +
              (value > 0 ? ' motion-safe:transition-transform duration-[300ms] ease-linear' : '')
            }
            style={{ transform: 'scaleX(' + value + ')' }}
          />
        </div>
      )}
    </div>
  )
}

function ShieldReadings({ data }) {
  const t = useT()
  const { reportedFaces, faceCount, shield, faces } = data
  const percent = (value) => (Number.isFinite(value) ? t('{percent} %', { percent: Math.round(value * 100) }) : '—')
  const labels = faceCount === 1 ? ['Bulle'] : ['Avant', 'Arrière', 'Gauche', 'Droite'].slice(0, faceCount)
  const detail =
    reportedFaces == null
      ? t('Aucune donnée de bouclier')
      : !reportedFaces
        ? t('Total seul · aucune face transmise')
        : !faceCount
          ? t('{count} valeurs · format inconnu', { count: reportedFaces })
          : faceCount === 1
            ? t('1 valeur reçue')
            : t('{count} valeurs reçues', { count: faceCount })
  return (
    <div className="module space-y-2 text-sm tabular-nums" aria-label={t('Boucliers reçus du jeu')} role="group">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <strong>{t('Boucliers')} · {data.name || t('Vaisseau')}</strong>
        <span className="text-xs text-slate-300">{detail}</span>
      </div>
      {reportedFaces != null && (
        <div className="flex flex-wrap gap-x-5 gap-y-1">
          <span>
            Total <b className="text-lira-accent">{percent(shield)}</b>
          </span>
          {labels.map((label, index) => (
            <span key={label}>
              {t(label)} <b>{percent(faces[index])}</b>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

const api = window.api.starCitizen
const btn = 'persona-btn disabled:opacity-40 aria-pressed:text-lira-accent'
const modes = ['En vol', 'Approche', 'Réservoirs vides', 'Sans réservoir quantique', 'À pied', 'EVA', 'Figer le flux']

export default function Fuel({ onCommands, alerts, studioRequest, consumed }) {
  const t = useT()
  const [data, setData] = useState({ status: 'Déconnecté' })
  const [slot, setSlot] = useState(readDeckSlot)
  const [studio, setStudio] = useState(null)
  useEffect(() => {
    if (!studioRequest) return
    setStudio(studioRequest)
    consumed(null)
  }, [studioRequest, consumed])
  function chooseSlot(id) {
    setSlot(id)
    localStorage.setItem(deckSlotKey, String(id))
  }
  const edit = () => setStudio({slot})
  const [screensTab, setScreensTab] = useState(false)
  const [screens, setScreens] = useState([])
  const [display, setDisplay] = useState('')
  async function refreshScreens() {
    const list = await api.screens()
    setScreens(list)
    setDisplay((id) => (list.some((d) => String(d.id) === id) ? id : ''))
  }
  const [networks, setNetworks] = useState([])
  const [address, setAddress] = useState('')
  const [shareSlot, setShareSlot] = useState(0)
  const [lanBusy, setLanBusy] = useState(false)
  const [remoteMessage, setRemoteMessage] = useState('')
  async function toggleRemote(id) {
    setRemoteMessage('')
    setWaiting(true)
    try {
      const message = await api.lanActions(id)
      setRemoteMessage(message === false ? t('Confirmation locale requise.') : message)
    } catch {
      setRemoteMessage(t('Impossible de modifier les commandes de cet écran.'))
    } finally {
      setWaiting(false)
    }
  }
  const [lanError, setLanError] = useState(false)
  const lan = data.lan
  const [images, setImages] = useState({})
  const previewing = !studio && screensTab && !!lan?.clients?.length && data.status === 'Flux actif'
  useEffect(() => {
    if (!previewing) {
      setImages({})
      return
    }
    let disposed = false,
      timer
    async function update() {
      try {
        const frames = await api.lanPreviews()
        if (!disposed) setImages(frames)
      } catch {
        if (!disposed) setImages({})
      } finally {
        if (!disposed) timer = setTimeout(update, 1000)
      }
    }
    update()
    return () => {
      disposed = true
      clearTimeout(timer)
    }
  }, [previewing])
  async function configure(id, patch) {
    setRemoteMessage((await api.lanConfigure(id, patch)) ? '' : t('Écran ou réglage indisponible.'))
  }
  async function refreshNetworks() {
    const list = await api.lanList()
    setNetworks(list)
    setAddress((previous) => (list.some((d) => d.address === previous) ? previous : list[0]?.address || ''))
  }
  async function toggleLan() {
    setLanBusy(true)
    setLanError(false)
    try {
      if (lan) await api.lanStop()
      else setLanError(!(await api.lanStart(address, shareSlot)))
    } catch {
      setLanError(true)
    } finally {
      setLanBusy(false)
    }
  }
  const [notice, setNotice] = useState('')
  const [autoActions, setAutoActions] = useState(() => localStorage.getItem('lira-auto-actions') !== 'off')
  const [waiting, setWaiting] = useState(false)
  const onFoot = data.status === 'À pied' || data.status === 'EVA'
  const connected = !data.simulation && (onFoot || data.status === 'Flux actif')
  const ready = !data.simulation && data.status === 'Flux actif'
  useEffect(() => {
    if (!ready) {
      setNotice('')
    }
  }, [ready])

  async function enable() {
    setWaiting(true)
    try {
      const error = await api.enable()
      setNotice(error)
    } catch {
      setNotice(t('Activation impossible. Vérifie la connexion au jeu.'))
    } finally {
      setWaiting(false)
    }
  }
  useEffect(() => {
    let alive = true
    async function read() {
      const started = performance.now()
      const current = await api.snapshot()
      if (alive && current)
        setData({ ...current, roundTrip: Math.round((performance.now() - started) * 10) / 10 })
    }
    refreshScreens()
    refreshNetworks()
    read()
    const timer = setInterval(read, 200)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [])

  async function connect(event) {
    event.preventDefault()
    const form = event.currentTarget.form
    if (!form.reportValidity()) return
    const input = form.elements.phrase
    setNotice('')
    const request = api.start(input.value, form.elements.remember?.checked === true, autoActions)
    input.value = ''
    await request
  }

  return (
    <section className="work-area deck-console">
      <SharedStyles />
      <div className="work-content">
        <div className="work-head">
          <div>
            <p className="eyebrow">{t('STAR CITIZEN / INTÉGRATION NON OFFICIELLE')}</p>
            <h1>Cockpit</h1>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-4">
          <span className={'signal ' + (connected ? 'online' : '')}>
            {data.simulation ? t('Démonstration') : connected ? t('Connecté au jeu') : t('Hors jeu')}
          </span>
          <button type="button" className="rounded-lg bg-lira-accent px-4 py-2 font-semibold text-lira-bg" onClick={edit}>
            {t('Éditeur de cockpits · Studio')}
          </button>
          </div>
        </div>
        {studio && <DeckStudio data={data} request={studio} onSlot={chooseSlot} close={()=>setStudio(null)} clients={lan?.clients||[]} />}
        <nav className="work-tabs" aria-label="Cockpit">
          <button aria-pressed={!screensTab} onClick={() => setScreensTab(false)}>
            {t('Poste de pilotage')}
          </button>
          <button aria-pressed={screensTab} onClick={() => setScreensTab(true)}>
            {t('Écrans et réseau')}{lan?.clients?.length ? ' · ' + lan.clients.length : ''}
          </button>
        </nav>
        <div className={'deck-banner rounded-2xl' + (screensTab ? ' screen-mode' : '')}>
          <div className="relative overflow-hidden p-6" hidden={screensTab}>
            <img src="./deck/altair.svg" alt="" />
            <div className="relative max-w-[62%]">
              <h2 className="my-2 text-3xl font-semibold tracking-tight">
                Lira <span className="font-light text-lira-accent">Deck</span>
              </h2>
              <p className="mb-4 text-sm text-slate-300">
                {t('Choisis un cockpit pour piloter. Sans connexion au jeu, il affiche des données de démonstration. Gère tes profils et tes écrans dans le Studio.')}
              </p>
              <label className="persona-btn relative mr-2 inline-flex items-center gap-3 focus-within:ring-2 focus-within:ring-lira-accent">
                <span aria-hidden="true">Cockpit {slot} ▾</span>
                <select
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  aria-label={t('Fenêtre du Deck')}
                  value={slot}
                  onChange={(event) => {
                    setSlot(Number(event.target.value))
                    localStorage.setItem(deckSlotKey, event.target.value)
                  }}
                >
                  {Array.from({ length: 8 }, (_, i) => (
                    <option className="bg-slate-900" key={i} value={i + 1}>
                      Cockpit {i + 1}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="persona-btn"
                onClick={() => api.openDeck(slot)}
              >
                {t('Ouvrir Lira Deck {slot}', { slot })} ↗
              </button>
            </div>
          </div>
          <div
            className="relative border-t border-cyan-900 bg-slate-950/60 px-6 py-4 text-sm space-y-3"
            aria-live="polite"
          >
            <div className="quick-links" hidden={screensTab}>
              <button type="button" onClick={() => setStudio({slot, configurations:true})}>{t('Mes configurations')} →</button>
              <button type="button" onClick={() => onCommands('voice', slot)}>
                {t('Phrases vocales')} →
              </button>
            </div>
            {onFoot ? (
              <div className="flex flex-wrap gap-2">
                <strong className="text-cyan-300">{data.simulation ? t('Démo') + ' · ' : ''}{t.message(data.status)}</strong>
                <span>
                  {data.simulation
                    ? t('Pour rouvrir le HUD, clique à nouveau sur « À pied » ou « EVA » dans Démonstration.')
                    : t('Commandes du vaisseau suspendues. HUD fermé ? Clique sur « Personnage » dans le Deck local.')}
                </span>
              </div>
            ) : !ready ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <strong className="text-slate-200">{t('En attente du jeu')}</strong>
                <span className="text-slate-400">
                  {data.simulation
                    ? t('Démonstration en lecture seule. Connecte le jeu pour activer les commandes.')
                    : t('Connecte le jeu et prends les commandes d’un vaisseau.')}
                </span>
              </div>
            ) : data.actionsPending ? (
              <span>{t('Vérification des actions proposées par le jeu…')}</span>
            ) : data.controls ? (
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-auto">
                  <strong className="block text-emerald-300">{t('Commandes actives')}</strong>
                  <p className="text-slate-300">{t('Actions API · {count}', { count: data.controls.actions.length })}</p>
                </div>
                <button type="button" className={btn} onClick={api.lock}>
                  {t('Verrouiller les commandes')}
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    className="rounded-lg bg-amber-300 px-4 py-2 font-semibold text-slate-950 hover:bg-amber-200 disabled:opacity-50"
                    disabled={waiting}
                    data-sc-enable=""
                    onClick={enable}
                  >
                    {waiting ? t('Activation…') : t('Activer les commandes')}
                  </button>
                  <span className="text-slate-300">
                    {t('Actions hors combat proposées par le jeu pour cette session.')}
                  </span>
                </div>

                {(notice || data.actionsError) && (
                  <p role="alert" className="text-amber-300">
                    {t.message(notice || data.actionsError)}
                  </p>
                )}
              </>
            )}
          </div>
        </div>
        <div className="space-y-4" hidden={screensTab}>
          <div className="module space-y-3 text-sm">
            <h2 className="font-semibold text-base">{t('Connexion au jeu')}</h2>
            <p className="text-slate-300">
              {t('Dans Star Citizen, choisis')} <b>Local Only</b> {t('et active')} <b>Game Telemetry</b>{t('. Pour utiliser les boutons, active aussi')} <b>Game Telemetry Actions</b>.
            </p>
            <form
              onSubmit={(event) => event.preventDefault()}
              autoComplete="off"
              className="flex flex-wrap items-center gap-2"
            >
              <input
                type="password"
                className="input min-w-48 flex-1"
                name="phrase"
                spellCheck={false}
                aria-label={t('Phrase de télémétrie')}
                placeholder={
                  data.phraseState?.saved
                    ? t('Phrase mémorisée · laisser vide pour la réutiliser')
                    : 'Game Telemetry Passphrase'
                }
                maxLength={128}
                required={!data.phraseState?.saved}
                autoComplete="off"
              />
              <button className={btn} type="submit" data-sc-connect="" onClick={connect}>
                {t('Connecter au jeu')}
              </button>
              <button
                className={btn}
                type="button"
                disabled={!data.active && data.retryIn == null}
                onClick={api.disconnect}
              >
                {t('Déconnecter')}
              </button>
              <label className="w-full">
                <input
                  type="checkbox"
                  checked={autoActions}
                  onChange={(event) => {
                    const checked = event.target.checked
                    setAutoActions(checked)
                    localStorage.setItem('lira-auto-actions', checked ? 'on' : 'off')
                  }}
                /> {t('Activer les actions API locales à la connexion')}
              </label>
              {data.phraseState?.available && (
                <label className="w-full">
                  <input type="checkbox" name="remember" /> {t('Mémoriser la nouvelle phrase avec mon compte Windows après connexion')}
                </label>
              )}
              {data.phraseState?.saved && (
                <>
                  <span>{t('Phrase mémorisée · laisse le champ vide pour la réutiliser.')}</span>
                  <button type="button" className={btn} onClick={api.forgetPhrase}>
                    {t('Oublier la phrase')}
                  </button>
                </>
              )}
              {data.phraseState?.error && <span role="alert">{t.message(data.phraseState.error)}</span>}
            </form>
            <details className="connection-help">
              <summary>{t('Confidentialité et reconnexion')}</summary>
              <p>
                {t('Lira contacte le jeu sur ce PC uniquement (127.0.0.1:2942). Sans mémorisation, la phrase reste en mémoire vive. L’option réseau partage une image sur les seuls écrans confirmés. En cas de coupure, Lira tente cinq reconnexions. Si l’activation automatique est cochée à la connexion, Lira redemande les actions disponibles au jeu. Un verrouillage manuel reste prioritaire. La voix et les commandes réseau nécessitent une nouvelle autorisation. Déconnecter annule les essais.')}
              </p>
              <p>
                {t('LiraOS et Lira Deck sont gratuits et indépendants, sans affiliation à Cloud Imperium Games, Roberts Space Industries ou Star Citizen. Ni CIG ni RSI ne les approuvent ou n’en assurent le support.')}
              </p>
            </details>
          </div>
          <FlightJournal data={data}/>
          <FlightAlerts alerts={alerts} />
          <div role="status" className="flex items-center gap-3 text-sm">
            <span className={data.simulation ? 'text-amber-400' : 'text-lira-accent'}>
              {data.simulation ? t('SIMULATION') : t('JEU LOCAL')}
            </span>
            {t.message(data.status)}
            {data.retryIn != null && <span>{t('Nouvel essai dans {retryIn} s', { retryIn: data.retryIn })}</span>}
          </div>
          {data.frameAge != null && (
            <div className="flex flex-wrap gap-4 text-xs tabular-nums text-slate-300">
              <span>{t('Fréquence · {hz} Hz', { hz: data.hz ?? '—' })}</span>
              <span>{t('Dernière trame · {frameAge} ms', { frameAge: data.frameAge })}</span>
              <span title={t('Aller-retour entre l’interface et le processus local de Lira')}>
                {t('Latence locale Lira · {roundTrip} ms', { roundTrip: data.roundTrip })}
              </span>
            </div>
          )}
          <div className="grid gap-3 md:grid-cols-2">
            <Gauge
              key={data.model + String(data.simulation)}
              label={t('Hydrogène')}
              value={data.hydrogen}
              color="bg-lira-accent"
            />
            <Gauge
              key={'qt' + data.model + String(data.simulation)}
              label={t('Carburant quantique')}
              value={data.quantum}
              color="bg-lira-accent2"
            />
          </div>
          {data.frameAge != null && <ShieldReadings data={data} />}
          <p className="text-sm text-slate-400">{t('Un tiret indique une valeur indisponible. Pour essayer le HUD personnage, ouvre Lira Deck puis choisis « À pied » ou « EVA ». Les constantes restent sur ce PC.')}</p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-2 text-sm">{t('Démonstration')}</span>
            {modes.map((name) => (
              <button
                key={name}
                className={btn}
                aria-pressed={data.mode === name}
                disabled={(!data.simulation && data.active) || (!data.simulation && name === 'Figer le flux')}
                onClick={() => api.simulate(name)}
              >
                {t(name)}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-4" hidden={!screensTab}>
          <div className="module flex flex-wrap items-center gap-3">
            <p className="flex-1 text-slate-300">{t('Gère les huit postes, les profils et le rappel par vaisseau dans le Studio.')}</p>
            <button type="button" className="persona-btn" onClick={() => setStudio({slot, configurations:true})}>{t('Mes configurations')}</button>
          </div>
          <div className="module flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-60 flex-1">
              <h2 className="font-semibold">{t('Instruments de vol · Lecture seule')}</h2>
              <p className="text-sm text-slate-400">
                {t('Affiche les deux carburants, le boost, la vitesse, le cap et l’altitude sans boutons de commande.')}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                className="persona-btn"
                aria-label={t('Écran des jauges')}
                value={display}
                onChange={(e) => setDisplay(e.target.value)}
              >
                <option value="">{t('Écran automatique')}</option>
                {screens.map((d, i) => (
                  <option key={d.id} value={d.id}>
                    {d.label || t('Écran {n}', { n: i + 1 })} · {d.size.width} × {d.size.height}
                  </option>
                ))}
              </select>
              <button className={btn} onClick={refreshScreens}>
                {t('Actualiser les écrans')}
              </button>
              <button
                type="button"
                className="persona-btn"
                onClick={() => api.openPanel(display === '' ? undefined : Number(display))}
              >
                {t('Ouvrir les jauges')} ↗
              </button>
            </div>
            <details className="w-full text-slate-300">
              <summary className="cursor-pointer">{t('Autre option · écran sans fil Windows')}</summary>
              <p>
                {t('Sur ton deuxième PC compatible Miracast, active « Projection sur ce PC » et ouvre Affichage sans fil. Sur le PC de jeu, fais Windows + K et choisis ton écran. Avec Windows + P, sélectionne Étendre. Actualise les écrans ici, choisis le deuxième écran et ouvre les jauges. Affiche-les uniquement sur ton propre périphérique.')}
              </p>
            </details>
          </div>
          <div className="module space-y-3 text-sm">
            <h2 className="font-semibold text-base">{t('Écran réseau · Jauges et cockpit par URL')}</h2>
            <p>
              {t('Connecte le jeu ou choisis « En vol ». Sur ton réseau privé, associe uniquement tes propres écrans de simulateur. Chaque écran confirmé démarre en lecture seule. Pour commander, active Game Telemetry Actions dans le jeu puis autorise l’écran ici. Seuls les poussoirs et leviers associés à l’API sont utilisables. Réserve ce mode à tes appareils de confiance. Le changement de source coupe le partage. Cette utilisation sur PC autonome reste à confirmer auprès de RSI.')}
            </p>
            {!lan && (
              <div className="flex flex-wrap gap-2 items-center">
                <select
                  aria-label={t('Interface réseau')}
                  className="persona-btn"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                >
                  {networks.map((n) => (
                    <option className="bg-slate-900" key={n.address} value={n.address}>
                      {n.name} · {n.address}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={t('Contenu partagé')}
                  className="persona-btn"
                  value={shareSlot}
                  onChange={(e) => setShareSlot(Number(e.target.value))}
                >
                  <option className="bg-slate-900" value="0">
                    {t('Jauges seules')}
                  </option>
                  {Array.from({ length: 8 }, (_, i) => (
                    <option className="bg-slate-900" key={i} value={i + 1}>
                      {t('Jauges + cockpit {n}', { n: i + 1 })}
                    </option>
                  ))}
                </select>
                <button className={btn} onClick={refreshNetworks}>
                  {t('Actualiser')}
                </button>
                {!address && <span>{t('Aucune adresse IPv4 privée disponible.')}</span>}
              </div>
            )}
            {!!(lan?.slot ?? shareSlot) && (
              <p>
                {t('Cockpit {slot} · Les écrans associés voient les pages et les libellés du profil commun, y compris les modifications enregistrées en simulation. Chaque écran choisit sa page. Les images personnelles restent sur ce PC.', { slot: lan?.slot ?? shareSlot })}
              </p>
            )}
            <button
              className={btn}
              disabled={lanBusy || (!lan && (data.status !== 'Flux actif' || !address))}
              data-sc-share=""
              onClick={toggleLan}
            >
              {lanBusy ? t('Patiente…') : lan ? t('Arrêter le partage réseau') : t('Activer le partage réseau')}
            </button>
            {lanError && <p role="alert">{t('Partage impossible. Vérifie l’interface et le port TCP 2944.')}</p>}
            {lan && (
              <>
                <p>
                  {t('Sur le second PC, ouvre')} <b className="select-text text-lira-accent">{lan.url}</b>
                </p>
                <details className="space-y-2">
                  <summary className="cursor-pointer">{t('Afficher le QR code de connexion')}</summary>
                  <QRCodeSVG
                    value={lan.url}
                    size={188}
                    marginSize={4}
                    level="M"
                    title={t('Adresse HTTPS de l’écran')}
                  />
                  <p>
                    {t('Scanne avec la tablette sur le même réseau. Vérifie l’empreinte puis saisis le code à usage unique. Le QR code contient uniquement l’adresse.')}
                  </p>
                </details>
                <p>
                  {t('Certificat local auto-signé. Avant de saisir le code, compare son empreinte SHA-256 dans le navigateur. En cas de différence, ferme la page.')}
                </p>
                <code className="block select-text break-all text-xs">{lan.fingerprint}</code>
                {remoteMessage && (
                  <p role="alert" className="text-amber-300">
                    {t.message(remoteMessage)}
                  </p>
                )}
                {lan.slot > 0 && (
                  <p>
                    {!ready
                      ? t('Démonstration ou jeu indisponible · lecture seule.')
                      : t('Changer le cockpit d’un écran retire son autorisation de commande. Vérifie les libellés de chaque profil avant de le partager.')}
                  </p>
                )}
                {lan.clients.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center gap-3 border-t border-slate-700 py-3"
                  >
                    {c.approved && (
                      <>
                        {images[c.id] && c.page != null && previewing && (
                          <img
                            src={images[c.id]}
                            width="168"
                            style={{ maxHeight: 112, objectFit: 'contain' }}
                            alt={t('Aperçu de {name}', { name: c.name || c.id.slice(0, 8) })}
                            className="rounded border border-slate-700"
                          />
                        )}
                        <span className="tabular-nums">
                          {c.latency != null
                            ? c.latency + ' ms · ' + (c.latency < 80 ? t('Fluide') : c.latency < 200 ? t('Variable') : t('Lent')) + (c.rate!=null?' · ' + t('{rate} i/s', { rate: c.rate }):'') + (c.limited?' · ' + t('Éco auto'):'')
                            : t('Mesure en attente')}
                        </span>
                        {!!lan.slot && (
                          <select
                            className={btn}
                            data-sc-slot={c.id}
                            aria-label={t('Cockpit attribué à {id}', { id: c.id.slice(0, 8) })}
                            value={c.slot}
                            onChange={(e) => configure(c.id, { slot: Number(e.target.value) })}
                          >
                            {Array.from({ length: 8 }, (_, i) => (
                              <option className="bg-slate-900" key={i} value={i + 1}>
                                Cockpit {i + 1}
                              </option>
                            ))}
                          </select>
                        )}
                        {!!lan.slot && (
                          <select
                            className={btn}
                            aria-label={t('Format de {id}', { id: c.id.slice(0, 8) })}
                            value={c.format}
                            onChange={(e) => configure(c.id, { format: e.target.value })}
                          >
                            <option className="bg-slate-900" value="landscape">
                              {t('Paysage 16:9')}
                            </option>
                            <option className="bg-slate-900" value="portrait">
                              {t('Portrait 9:16')}
                            </option>
                            <option className="bg-slate-900" value="wide">
                              {t('Ultralarge 21:9')}
                            </option>
                          </select>
                        )}
                        <select
                          className={btn}
                          aria-label={t('Qualité de {id}', { id: c.id.slice(0, 8) })}
                          value={c.quality}
                          onChange={(e) => configure(c.id, { quality: e.target.value })}
                        >
                          <option className="bg-slate-900" value="auto">{t('Automatique · selon le réseau')}</option>
                          <option className="bg-slate-900" value="standard">
                            Standard
                          </option>
                          <option className="bg-slate-900" value="eco">
                            {t('Économique')}
                          </option>
                        </select>
                        <select
                          className={btn}
                          aria-label={t('Fluidité de {id}', { id: c.id.slice(0, 8) })}
                          value={c.fps}
                          onChange={(e) => configure(c.id, { fps: Number(e.target.value) })}
                        >
                          {[8, 12, 16].map((n) => (
                            <option className="bg-slate-900" key={n} value={n}>
                              {t('{n} i/s max.', { n })}
                            </option>
                          ))}
                        </select>
                      </>
                    )}
                    <span>
                      {c.name ? c.name + ' · ' : ''}
                      {c.peer} · {c.id.slice(0, 8)} ·{' '}
                      {c.approved
                        ? c.actions
                          ? t('Actions API autorisées')
                          : t('Lecture seule')
                        : t('Compare cet identifiant sur les deux écrans')}
                    </span>
                    {c.approved && !!lan.slot && (
                      <label>
                        {t('Écran {id}', { id: c.id.slice(0, 8) })} · {c.page == null ? t('En pause') : c.page ? 'Page ' + c.page : t('Jauges')}{' '}
                        <select
                          className={btn}
                          aria-label={t('Page attribuée à {id}', { id: c.id.slice(0, 8) })}
                          value={c.pin}
                          onChange={async (e) => {
                            if (!(await api.lanAssign(c.id, Number(e.target.value))))
                              setRemoteMessage(t('Page indisponible sur cet écran.'))
                          }}
                        >
                          <option className="bg-slate-900" value="0">
                            {t('Navigation libre')}
                          </option>
                          {Array.from(
                            {
                              length:
                                c.count ??
                                lan.clients.find((other) => other.slot === c.slot && other.count)?.count ??
                                1
                            },
                            (_, i) => (
                              <option className="bg-slate-900" key={i} value={i + 1}>
                                {t('Fixer la page {n}', { n: i + 1 })}
                              </option>
                            )
                          )}
                        </select>
                      </label>
                    )}
                    {c.approved && !!lan.slot && (
                      <button
                        className={btn}
                        disabled={
                          waiting ||
                          (!c.actions && (!ready || (!!data.controls && !data.controls.actions.length)))
                        }
                        data-activate={String(!data.controls)}

                        data-sc-remote={c.id}
                        data-enable={String(!c.actions)}
                        onClick={() => toggleRemote(c.id)}
                      >
                        {c.actions
                          ? t('Retirer les actions')
                          : !data.controls
                            ? t('Activer l’API et autoriser cet écran')
                            : t('Autoriser les actions sur cet écran')}
                      </button>
                    )}
                    {!c.approved && (
                      <button className={btn} data-sc-screen={c.id} onClick={() => api.lanApprove(c.id)}>
                        {t('Confirmer cet écran')}
                      </button>
                    )}
                    <button className={btn} onClick={() => api.lanRevoke(c.id)}>
                      {t('Déconnecter')}
                    </button>
                  </div>
                ))}
                {lan.code ? (
                  <p>
                    {t('Code à usage unique · 5 minutes')}{' · '}
                    <strong className="select-text tracking-widest">{lan.code}</strong>
                  </p>
                ) : (
                  lan.clients.length < 8 && (
                    <button className={btn} onClick={() => api.lanInvite()}>
                      {t('Ajouter un appareil')}
                    </button>
                  )
                )}
                <button className={btn} onClick={api.lanReset}>
                  {lan.peer ? t('Déconnecter et renouveler le code') : t('Renouveler le code')}
                </button>
                <p className="text-xs text-slate-400">
                  {t('Jusqu’à huit appareils. Chaque ajout utilise un code distinct. Renouveler pour tous coupe les sessions. Arrêt après 8 h maximum. Si Windows le demande, autorise uniquement les réseaux privés.')}
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
