import { useState, useEffect } from 'react'
import { useDraft, ScreenShell, SaveBar, Section, Collapsible, Field } from './settingsUI.jsx'
import { useT } from '../lib/i18n.js'
import StarCitizen from './StarCitizen.jsx'
import StarFleet from './StarFleet.jsx'

// Listes par défaut (si on ne charge pas depuis le backend SD en direct).
const DEFAULT_SAMPLERS = [
  'Euler a', 'Euler', 'LMS', 'Heun', 'DPM2', 'DPM2 a', 'DPM++ 2S a', 'DPM++ 2M',
  'DPM++ SDE', 'DPM++ 2M SDE', 'DPM++ 2M SDE Heun', 'DPM++ 3M SDE', 'DPM fast',
  'DPM adaptive', 'Restart', 'DDIM', 'PLMS', 'UniPC', 'LCM'
]
const DEFAULT_SCHEDULERS = [
  'Automatic', 'Uniform', 'Karras', 'Exponential', 'Polyexponential', 'SGM Uniform',
  'KL Optimal', 'Align Your Steps', 'Simple', 'Normal', 'DDIM', 'Beta'
]

// Union d'une liste avec la valeur courante (pour qu'une valeur custom reste sélectionnable).
function withValue(list, value) {
  return value && !list.includes(value) ? [value, ...list] : list
}

export default function Tools({ settings, onSave, embedded }) {
  const t = useT()
  const { draft, set, pushArray, removeFromArray, save, saving } = useDraft(settings, onSave)
  const [uexTest, setUexTest] = useState(null)
  const [webTest, setWebTest] = useState(null)
  const [imgTest, setImgTest] = useState({ running: false, url: null, error: null })
  const [imgModels, setImgModels] = useState([])
  const [chatModels, setChatModels] = useState([])
  const [sdOpts, setSdOpts] = useState({ samplers: [], schedulers: [] })
  const [sdOptsMsg, setSdOptsMsg] = useState(null)
  const [imgLog, setImgLog] = useState([])
  const [spotifyStatus, setSpotifyStatus] = useState(null)
  const [spotifyBusy, setSpotifyBusy] = useState(false)
  const [hueStatus, setHueStatus] = useState(null)
  const [hueMsg, setHueMsg] = useState(null)
  const [hueBusy, setHueBusy] = useState(false)
  const [haStatus, setHaStatus] = useState(null)
  const [haMsg, setHaMsg] = useState(null)

  async function testHa() {
    setHaMsg(t('Test de connexion…'))
    await save() // le backend lit l'URL + token enregistrés
    const res = await window.api.ha.status()
    setHaStatus(res)
    if (res.connected) setHaMsg(t('✓ Connecté — {n} entité(s) détectée(s)', { n: res.entities }))
    else setHaMsg(t('Échec : {e}', { e: res.error || t('vérifie URL et token') }))
  }

  async function loadHueStatus() {
    setHueStatus(await window.api.hue.status())
  }

  async function discoverHue() {
    setHueMsg(t('Recherche du pont sur le réseau…'))
    const res = await window.api.hue.discover()
    if (res.ok && res.bridges?.length) {
      set('hue.bridgeIp', res.bridges[0].ip)
      setHueMsg(t('✓ Pont trouvé : {ip}', { ip: res.bridges[0].ip }))
    } else {
      setHueMsg(t("Aucun pont détecté automatiquement. Saisis l'IP du pont à la main (visible dans l'appli Hue > Paramètres > Mes ponts)."))
    }
  }

  async function pairHue() {
    setHueBusy(true)
    setHueMsg(t('Liaison en cours…'))
    await save() // enregistre l'IP avant la liaison
    const res = await window.api.hue.pair(draft.hue?.bridgeIp)
    setHueBusy(false)
    if (res.ok) {
      setHueMsg(t('✓ Pont lié !'))
      await loadHueStatus()
    } else {
      setHueMsg((res.needLink ? '⚠️ ' : t('Erreur : ')) + res.error)
    }
  }

  async function unpairHue() {
    await window.api.hue.unpair()
    await loadHueStatus()
    setHueMsg(null)
  }

  async function loadSpotifyStatus() {
    setSpotifyStatus(await window.api.spotify.status())
  }
  useEffect(() => {
    loadSpotifyStatus()
    loadHueStatus()
    window.api.ha.status().then(setHaStatus)
  }, [])

  async function connectSpotify() {
    setSpotifyBusy(true)
    await save() // enregistre le Client ID avant d'ouvrir l'OAuth
    const res = await window.api.spotify.authStart(draft.spotify?.clientId)
    setSpotifyBusy(false)
    if (!res.ok) setSpotifyStatus({ connected: false, error: res.error })
    else await loadSpotifyStatus()
  }

  async function disconnectSpotify() {
    await window.api.spotify.disconnect()
    await loadSpotifyStatus()
  }

  async function loadImgLog() {
    setImgLog(await window.api.image.log())
  }
  async function clearImgLog() {
    await window.api.image.clearLog()
    setImgLog([])
  }

  async function loadImgModels() {
    const res = await window.api.image.models()
    if (res.ok) setImgModels(res.models)
  }

  async function loadChatModels() {
    const res = await window.api.models.list(draft)
    if (res.ok) setChatModels(res.models)
  }

  async function loadSdOptions() {
    setSdOptsMsg(t('Chargement…'))
    const res = await window.api.image.sdOptions(draft)
    if (res.ok) {
      setSdOpts({ samplers: res.samplers || [], schedulers: res.schedulers || [] })
      setSdOptsMsg(
        t('✓ {n} samplers', { n: res.samplers?.length || 0 }) +
          (res.schedulers?.length
            ? t(', {n} schedulers', { n: res.schedulers.length })
            : t(' (schedulers : non fournis par ce backend)'))
      )
    } else {
      setSdOptsMsg(t('Erreur : ') + res.error)
    }
  }

  async function testImage() {
    setImgTest({ running: true, url: null, error: null })
    // Sauvegarde d'abord (le backend lit les réglages enregistrés).
    await save()
    const res = await window.api.image.generate('a small cute robot mascot, simple, centered')
    if (res.ok) setImgTest({ running: false, url: res.dataUrl, error: null })
    else setImgTest({ running: false, url: null, error: res.error })
  }

  async function testWeb() {
    setWebTest(t('Recherche…'))
    await save() // le backend lit la clé enregistrée
    const res = await window.api.tools.run('web_search', { query: 'actualité du jour' })
    if (res.ok && res.result?.results) {
      setWebTest(
        t('✓ {n} résultats — ex. « {title} »', {
          n: res.result.results.length,
          title: res.result.results[0]?.title || '—'
        })
      )
    } else {
      setWebTest(t('Échec : {e}', { e: res.error || res.result?.error || t('inconnu') }))
    }
  }

  async function testUex() {
    setUexTest('…')
    // 1) Validité de la clé
    const key = await window.api.uex.verify(draft.uex.apiKey)
    // 2) Test fonctionnel (passe en mode public si la clé est refusée)
    const run = await window.api.tools.run('uex_ship_specs', { name: 'Caterpillar' })
    const dataOk = run.ok && run.result?.found
    const dataMsg = dataOk
      ? t('données OK ({name} : {scu} SCU)', { name: run.result.name, scu: run.result.cargo_scu })
      : t('données indisponibles')
    setUexTest(`${key.message} — ${dataMsg}`)
  }

  function addTool() {
    pushArray('tools', {
      id: 't-' + Date.now().toString(36),
      enabled: true,
      name: '',
      description: '',
      method: 'GET',
      url: '',
      params: [],
      headers: []
    })
  }

  return (
    <ScreenShell title={t('Connexions')} embedded={embedded}>
      {/* Recherche web */}
      <Collapsible
        title={t('Recherche web')}
        subtitle={t("L'IA cherche des infos à jour sur le web (via Tavily) quand c'est utile.")}
        defaultOpen={draft.webSearch?.enabled}
      >
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={!!draft.webSearch?.enabled}
            onChange={(e) => set('webSearch.enabled', e.target.checked)}
            className="h-4 w-4 accent-lira-accent"
          />
          <span className="text-sm text-lira-text">{t("Autoriser l'IA à faire des recherches web")}</span>
        </label>

        <Field label={t('Clé API Tavily')}>
          <input
            type="password"
            value={draft.webSearch?.apiKey || ''}
            onChange={(e) => set('webSearch.apiKey', e.target.value)}
            placeholder="tvly-…"
            className="input"
          />
          <p className="mt-1 text-xs text-lira-muted">
            {t('Clé gratuite (1000 recherches/mois) sur')}{' '}
            <a href="https://app.tavily.com" target="_blank" rel="noreferrer" className="text-lira-accent underline">
              app.tavily.com
            </a>
            . {t('Tavily est pensé pour les IA (résultats propres).')}
          </p>
        </Field>

        <Field label={t('Nombre de résultats par recherche')}>
          <input
            type="number"
            min="1"
            max="10"
            value={draft.webSearch?.maxResults ?? 5}
            onChange={(e) => set('webSearch.maxResults', Number(e.target.value))}
            className="input"
          />
        </Field>

        <div className="pt-1">
          <button type="button" onClick={testWeb} className="persona-btn">
            {t('▶ Tester (« actualité du jour »)')}
          </button>
          {webTest && <p className="mt-2 text-xs text-lira-muted">{webTest}</p>}
        </div>

        <p className="text-xs text-lira-muted">
          {t("L'IA appelle l'outil")} <span className="font-mono">web_search</span>{' '}
          {t('toute seule quand la question porte sur du récent/factuel. Nécessite un modèle qui gère le « function calling ».')}
        </p>
      </Collapsible>

      {/* Spotify */}
      <Collapsible
        title="Spotify"
        subtitle={t("L'IA contrôle ta musique (lecture, pause, recherche…). Compte Premium requis.")}
        defaultOpen={draft.spotify?.enabled}
      >
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={!!draft.spotify?.enabled}
            onChange={(e) => set('spotify.enabled', e.target.checked)}
            className="h-4 w-4 accent-lira-accent"
          />
          <span className="text-sm text-lira-text">{t("Autoriser l'IA à contrôler Spotify")}</span>
        </label>

        <Field label={t('Client ID Spotify')}>
          <input
            value={draft.spotify?.clientId || ''}
            onChange={(e) => set('spotify.clientId', e.target.value)}
            placeholder={t('ex. 4f8a2b…')}
            className="input"
          />
          <p className="mt-1 text-xs text-lira-muted">
            {t('Crée une app gratuite sur')}{' '}
            <a
              href="https://developer.spotify.com/dashboard"
              target="_blank"
              rel="noreferrer"
              className="text-lira-accent underline"
            >
              developer.spotify.com/dashboard
            </a>{' '}
            {t('(« Create app »), puis ajoute exactement cette')} <strong>Redirect URI</strong> :
          </p>
          <code className="mt-1 block select-all rounded-md border border-lira-border bg-lira-bg px-2 py-1 font-mono text-xs text-lira-text">
            http://127.0.0.1:8888/callback
          </code>
          <p className="mt-1 text-xs text-lira-muted">
            {t('Copie ensuite le')} <strong>Client ID</strong> {t('ci-dessus. (Pas besoin du « Client secret ».)')}
          </p>
        </Field>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {spotifyStatus?.connected ? (
            <>
              <span className="text-xs text-lira-muted">
                {t('✓ Connecté')}{spotifyStatus.name ? ` : ${spotifyStatus.name}` : ''}
                {spotifyStatus.product && spotifyStatus.product !== 'premium' && (
                  <span className="text-amber-400"> {t('— compte {p} (contrôle limité, Premium requis)', { p: spotifyStatus.product })}</span>
                )}
              </span>
              <button type="button" onClick={disconnectSpotify} className="persona-btn">
                {t('Déconnecter')}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={connectSpotify}
              disabled={spotifyBusy || !draft.spotify?.clientId}
              className="persona-btn"
            >
              {spotifyBusy ? t('Connexion… (vérifie ton navigateur)') : t('▶ Connecter mon compte Spotify')}
            </button>
          )}
          {spotifyStatus?.error && <span className="text-xs text-red-400">{t('Erreur : ')}{spotifyStatus.error}</span>}
        </div>

        <p className="text-xs text-lira-muted">
          {t("L'IA appelle l'outil")} <span className="font-mono">spotify_control</span>{' '}
          {t('toute seule (« mets de la musique épique », « pause », « chanson suivante »…). La lecture nécessite Spotify ouvert quelque part (appli ou web) et un compte')} <strong>Premium</strong>.
        </p>
      </Collapsible>

      {/* Lumières Philips Hue */}
      <Collapsible
        title={t('Lumières (Philips Hue)')}
        subtitle={t("L'IA contrôle tes lumières connectées (« mode alerte rouge », « tamise le salon »…).")}
        defaultOpen={draft.hue?.enabled}
      >
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={!!draft.hue?.enabled}
            onChange={(e) => set('hue.enabled', e.target.checked)}
            className="h-4 w-4 accent-lira-accent"
          />
          <span className="text-sm text-lira-text">{t("Autoriser l'IA à contrôler les lumières Hue")}</span>
        </label>

        <Field label={t('Adresse IP du pont Hue')}>
          <div className="flex gap-2">
            <input
              value={draft.hue?.bridgeIp || ''}
              onChange={(e) => set('hue.bridgeIp', e.target.value)}
              placeholder="ex. 192.168.1.42"
              className="input flex-1"
            />
            <button type="button" onClick={discoverHue} className="persona-btn">
              {t('Détecter')}
            </button>
          </div>
          <p className="mt-1 text-xs text-lira-muted">
            {t('« Détecter » cherche le pont sur ton réseau. Sinon, l\'IP est dans l\'appli Hue → Paramètres → Mes ponts.')}
          </p>
        </Field>

        <div className="rounded-lg border border-lira-border p-3">
          <p className="mb-2 text-xs text-lira-muted">
            <strong>1.</strong> {t('Appuie sur le')} <strong>{t('gros bouton rond')}</strong> {t('au centre du pont Hue.')}
            <br />
            <strong>2.</strong> {t('Dans les 30 s, clique « Lier ».')}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {hueStatus?.linked ? (
              <>
                <span className="text-xs text-lira-muted">
                  {hueStatus.connected
                    ? t('✓ Pont lié — {lights} lampe(s), {rooms} pièce(s)', { lights: hueStatus.lights, rooms: hueStatus.rooms })
                    : t('✓ Pont lié (injoignable pour le moment)')}
                </span>
                <button type="button" onClick={loadHueStatus} className="persona-btn">
                  {t('Re-tester')}
                </button>
                <button type="button" onClick={unpairHue} className="persona-btn">
                  {t('Délier')}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={pairHue}
                disabled={hueBusy || !draft.hue?.bridgeIp}
                className="persona-btn"
              >
                {hueBusy ? t('Liaison…') : t('🔗 Lier le pont')}
              </button>
            )}
          </div>
          {hueMsg && <p className="mt-2 text-xs text-lira-muted">{hueMsg}</p>}
          {hueStatus?.linked && !hueStatus?.connected && hueStatus?.error && (
            <p className="mt-2 text-xs text-amber-400">
              {t('Le pont est lié mais injoignable ({e}). Vérifie qu\'il est allumé et sur le même réseau — pas besoin de le relier, clique « Re-tester ».', { e: hueStatus.error })}
            </p>
          )}
        </div>

        <p className="text-xs text-lira-muted">
          {t("L'IA appelle l'outil")} <span className="font-mono">control_lights</span>{' '}
          {t("toute seule. Elle peut allumer/éteindre, changer la couleur, la luminosité, et lancer des effets (clignotement d'alerte, cycle de couleurs) sur une lampe, une pièce, ou tout d'un coup.")}
        </p>
      </Collapsible>

      {/* Home Assistant */}
      <Collapsible
        title="Home Assistant"
        subtitle={t("L'IA contrôle toute ta domotique (appareils, prises, scènes, volets, chauffage, médias…).")}
        defaultOpen={draft.homeAssistant?.enabled}
      >
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={!!draft.homeAssistant?.enabled}
            onChange={(e) => set('homeAssistant.enabled', e.target.checked)}
            className="h-4 w-4 accent-lira-accent"
          />
          <span className="text-sm text-lira-text">{t("Autoriser l'IA à contrôler Home Assistant")}</span>
        </label>

        <Field label={t('URL de ton instance Home Assistant')}>
          <input
            value={draft.homeAssistant?.url || ''}
            onChange={(e) => set('homeAssistant.url', e.target.value)}
            placeholder="http://homeassistant.local:8123 ou http://192.168.1.x:8123"
            className="input"
          />
        </Field>

        <Field label={t("Jeton d'accès longue durée")}>
          <input
            type="password"
            value={draft.homeAssistant?.token || ''}
            onChange={(e) => set('homeAssistant.token', e.target.value)}
            placeholder={t('colle ici le token')}
            className="input"
          />
          <p className="mt-1 text-xs text-lira-muted">
            {t('Dans Home Assistant : clique sur ton')} <strong>{t('profil')}</strong> {t('(en bas à gauche) → onglet')} <strong>{t('Sécurité')}</strong> {t('→ tout en bas,')} <strong>{t("« Jetons d'accès longue durée »")}</strong>{' '}
            {t("→ Créer un jeton → copie-le ici (il ne s'affiche qu'une fois).")}
          </p>
        </Field>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button type="button" onClick={testHa} className="persona-btn">
            {t('▶ Tester la connexion')}
          </button>
          {haMsg && (
            <span className={`text-xs ${haStatus?.connected ? 'text-lira-muted' : 'text-red-400'}`}>
              {haMsg}
            </span>
          )}
          {!haMsg && haStatus?.connected && (
            <span className="text-xs text-lira-muted">{t('✓ Connecté — {n} entité(s)', { n: haStatus.entities })}</span>
          )}
        </div>

        <p className="text-xs text-lira-muted">
          {t("L'IA appelle l'outil")} <span className="font-mono">home_assistant</span>{' '}
          {t('toute seule. Elle peut allumer/éteindre des appareils, régler des lampes, activer des scènes (« mode cinéma »), et piloter tout ce que ton Home Assistant expose. Elle liste tes appareils elle-même si besoin.')}
        </p>
      </Collapsible>

      <StarCitizen draft={draft} set={set} save={save} />

      <StarFleet draft={draft} set={set} save={save} />

      {/* UEX Corp */}
      <Collapsible
        title={t('UEX Corp (Star Citizen)')}
        subtitle={t('Prix, vaisseaux et routes commerciales en temps réel.')}
        defaultOpen={draft.uex.enabled}
      >
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={draft.uex.enabled}
            onChange={(e) => set('uex.enabled', e.target.checked)}
            className="h-4 w-4 accent-lira-accent"
          />
          <span className="text-sm text-lira-text">{t('Activer les outils UEX Corp')}</span>
        </label>

        {draft.starFleet?.enabled && (
          <p className="text-xs text-lira-accent">
            {t('Star Fleet est activé : il a déjà les prix et les routes UEX. Garde cet outil seulement pour l’équipage, les dimensions et la plateforme d’atterrissage des vaisseaux.')}
          </p>
        )}

        <Field label={t("Token d'application UEX (optionnel)")}>
          <input
            type="password"
            value={draft.uex.apiKey}
            onChange={(e) => set('uex.apiKey', e.target.value)}
            placeholder={t("Laisse vide pour le mode public, ou colle ton token d'application")}
            className="input"
          />
          <p className="mt-1 text-xs text-lira-muted">
            {t('Les outils marchent')} <strong>{t('sans clé')}</strong> {t('(lecture seule). Une clé augmente tes quotas : crée un')} <strong>{t("token d'application")}</strong> {t('(pas ta secret key) sur')}{' '}
            <a
              href="https://uexcorp.space/api/apps"
              target="_blank"
              rel="noreferrer"
              className="text-lira-accent underline"
            >
              uexcorp.space/api/apps
            </a>
            .
          </p>
        </Field>

        <div className="pt-1">
          <button type="button" onClick={testUex} className="persona-btn">
            {t('▶ Tester (specs du Caterpillar)')}
          </button>
          {uexTest && <p className="mt-2 text-xs text-lira-muted">{uexTest}</p>}
        </div>

        <p className="text-xs text-lira-muted">
          {t("Outils fournis : prix d'une commodité, specs d'un vaisseau, meilleures routes commerciales. L'IA les appelle toute seule quand c'est pertinent.")}
        </p>
      </Collapsible>

      {/* Génération d'images */}
      <Collapsible
        title={t("Génération d'images")}
        subtitle={t("Commande /image et outil que l'IA peut appeler.")}
      >
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={draft.image.enabled}
            onChange={(e) => set('image.enabled', e.target.checked)}
            className="h-4 w-4 accent-lira-accent"
          />
          <span className="text-sm text-lira-text">{t("Activer la génération d'images")}</span>
        </label>

        <Field label={t('Service')}>
          <select
            value={draft.image.provider}
            onChange={(e) => set('image.provider', e.target.value)}
            className="input"
          >
            <option value="openrouter">{t('OpenRouter (ta clé OpenRouter)')}</option>
            <option value="openai">OpenAI (DALL·E / gpt-image)</option>
            <option value="sd">{t('Stable Diffusion local (AUTOMATIC1111 / Forge, LoRAs)')}</option>
            <option value="custom">{t('Personnalisé (compatible API Images OpenAI)')}</option>
          </select>
        </Field>

        {draft.image.provider === 'custom' && (
          <>
            <Field label={t("URL de l'endpoint (base)")}>
              <input
                value={draft.image.customUrl}
                onChange={(e) => set('image.customUrl', e.target.value)}
                placeholder="https://mon-serveur/v1"
                className="input"
              />
            </Field>
            <Field label={t('Clé API')}>
              <input
                type="password"
                value={draft.image.customKey}
                onChange={(e) => set('image.customKey', e.target.value)}
                placeholder={t('clé du service')}
                className="input"
              />
            </Field>
          </>
        )}

        {draft.image.provider === 'sd' && (
          <>
            <Field label={t('URL du serveur (AUTOMATIC1111 / Forge)')}>
              <input
                value={draft.image.sdUrl}
                onChange={(e) => set('image.sdUrl', e.target.value)}
                placeholder="http://localhost:7860"
                className="input"
              />
            </Field>
            <Field label={t('Ajout de prompt — LoRAs / style (appliqué à chaque image)')}>
              <textarea
                value={draft.image.sdExtraPrompt}
                onChange={(e) => set('image.sdExtraPrompt', e.target.value)}
                rows={2}
                placeholder="<lora:monStyle:0.8>, masterpiece, best quality, detailed"
                className="input resize-y font-mono"
              />
            </Field>
            <Field label="Negative prompt">
              <textarea
                value={draft.image.sdNegative}
                onChange={(e) => set('image.sdNegative', e.target.value)}
                rows={2}
                placeholder="lowres, bad anatomy, blurry, watermark…"
                className="input resize-y"
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Steps">
                <input value={draft.image.sdSteps} onChange={(e) => set('image.sdSteps', e.target.value)} className="input" />
              </Field>
              <Field label="CFG scale">
                <input value={draft.image.sdCfg} onChange={(e) => set('image.sdCfg', e.target.value)} className="input" />
              </Field>
              <Field label="Sampler">
                <select
                  value={draft.image.sdSampler}
                  onChange={(e) => set('image.sdSampler', e.target.value)}
                  className="input"
                >
                  {withValue(sdOpts.samplers.length ? sdOpts.samplers : DEFAULT_SAMPLERS, draft.image.sdSampler).map(
                    (s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    )
                  )}
                </select>
              </Field>
              <Field label="Scheduler">
                <select
                  value={draft.image.sdScheduler || ''}
                  onChange={(e) => set('image.sdScheduler', e.target.value)}
                  className="input"
                >
                  <option value="">{t('— Par défaut du backend —')}</option>
                  {withValue(sdOpts.schedulers.length ? sdOpts.schedulers : DEFAULT_SCHEDULERS, draft.image.sdScheduler).map(
                    (s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    )
                  )}
                </select>
              </Field>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={loadSdOptions} className="persona-btn">
                {t('Charger samplers/schedulers depuis SD')}
              </button>
              {sdOptsMsg && <span className="text-xs text-lira-muted">{sdOptsMsg}</span>}
            </div>
            <Field label={t('Auth (optionnel, user:pass si lancé avec --api-auth)')}>
              <input
                value={draft.image.sdAuth}
                onChange={(e) => set('image.sdAuth', e.target.value)}
                placeholder={t("(laisser vide si pas d'authentification)")}
                className="input"
              />
            </Field>
            <p className="text-xs text-lira-muted">
              {t("Lance ton WebUI avec l'API activée (argument")} <span className="font-mono">--api</span>{t('). Tes LoRAs vont dans « Ajout de prompt » (')}<span className="font-mono">&lt;lora:nom:poids&gt;</span>).
            </p>
          </>
        )}

        {draft.image.provider !== 'sd' && (
          <Field label={t('Modèle')}>
          <div className="flex gap-2">
            <input
              value={draft.image.model}
              onChange={(e) => set('image.model', e.target.value)}
              placeholder={
                draft.image.provider === 'openai'
                  ? 'dall-e-3 ou gpt-image-1'
                  : draft.image.provider === 'openrouter'
                    ? 'google/gemini-2.5-flash-image'
                    : t('nom du modèle')
              }
              className="input flex-1"
            />
            {draft.image.provider === 'openrouter' && (
              <button type="button" onClick={loadImgModels} className="persona-btn">
                {t('Charger les modèles')}
              </button>
            )}
          </div>
          {imgModels.length > 0 && (
            <select
              value={imgModels.includes(draft.image.model) ? draft.image.model : ''}
              onChange={(e) => set('image.model', e.target.value)}
              className="input mt-2"
            >
              <option value="" disabled>
                {t("— {n} modèles d'image —", { n: imgModels.length })}
              </option>
              {imgModels.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          )}
        </Field>
        )}

        <Field label={t('Taille')}>
          <input
            value={draft.image.size}
            onChange={(e) => set('image.size', e.target.value)}
            placeholder="1024x1024"
            className="input"
          />
        </Field>

        <Field label={t("Modèle dédié à l'appel d'outil image (fiabilité — optionnel)")}>
          <div className="flex gap-2">
            <input
              value={draft.image.toolModel || ''}
              onChange={(e) => set('image.toolModel', e.target.value)}
              list="chat-model-suggestions"
              placeholder={t('Vide = le modèle de chat gère lui-même')}
              className="input flex-1"
            />
            <button type="button" onClick={loadChatModels} className="persona-btn">
              {t('Charger les modèles')}
            </button>
          </div>
          <datalist id="chat-model-suggestions">
            {chatModels.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
          {chatModels.length > 0 && (
            <select
              value={chatModels.includes(draft.image.toolModel) ? draft.image.toolModel : ''}
              onChange={(e) => set('image.toolModel', e.target.value)}
              className="input mt-2"
            >
              <option value="">{t('— Aucun (le modèle de chat gère) —')}</option>
              {chatModels.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          )}
          <p className="mt-1 text-xs text-lira-muted">
            {t("Si ton modèle de chat appelle mal les outils (il décrit l'image au lieu de la générer), choisis ici un modèle fiable du même fournisseur. Il rattrape la génération quand une image est demandée. Laisse vide si ton modèle principal s'en sort bien.")}
          </p>
        </Field>

        <div className="pt-1">
          <button type="button" onClick={testImage} disabled={imgTest.running} className="persona-btn">
            {imgTest.running ? t('Génération…') : t('▶ Générer une image test')}
          </button>
          {imgTest.error && <p className="mt-2 text-xs text-red-400">{imgTest.error}</p>}
          {imgTest.url && (
            <img
              src={imgTest.url}
              alt={t('test')}
              className="mt-2 max-h-48 rounded-lg border border-lira-border"
            />
          )}
        </div>

        {/* Journal des prompts envoyés */}
        <div className="space-y-2 rounded-lg border border-lira-border p-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-lira-text">{t('Journal des prompts envoyés')}</h3>
              <p className="text-xs text-lira-muted">
                {t('Le prompt réellement envoyé (LoRAs + perso + négatif + params). Rafraîchis après une génération.')}
              </p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={loadImgLog} className="persona-btn">
                {t('Rafraîchir')}
              </button>
              {imgLog.length > 0 && (
                <button type="button" onClick={clearImgLog} className="persona-btn">
                  {t('Vider')}
                </button>
              )}
            </div>
          </div>

          {imgLog.length === 0 ? (
            <p className="text-xs text-lira-muted">
              {t('Aucune entrée pour cette session. Génère une image puis clique « Rafraîchir ».')}
            </p>
          ) : (
            <div className="space-y-2">
              {imgLog.map((e, i) => (
                <div key={i} className="rounded-md border border-lira-border bg-lira-bg p-2 text-xs">
                  <div className="mb-1 flex items-center justify-between text-lira-muted">
                    <span className="uppercase">{e.provider}</span>
                    <span>
                      {e.status} ·{' '}
                      {new Date(e.time).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </span>
                  </div>
                  <p className="whitespace-pre-wrap break-words font-mono text-lira-text">{e.prompt}</p>
                  {e.negative && (
                    <p className="mt-1 whitespace-pre-wrap break-words font-mono text-lira-muted">
                      <span className="text-red-400">{t('négatif :')}</span> {e.negative}
                    </p>
                  )}
                  {e.params && (
                    <p className="mt-1 text-lira-muted">
                      {Object.entries(e.params)
                        .filter(([, v]) => v !== '' && v != null)
                        .map(([k, v]) => `${k}: ${v}`)
                        .join(' · ')}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </Collapsible>

      {/* Outils personnalisés */}
      <Section
        title={t('Outils personnalisés')}
        subtitle={t("Branche n'importe quelle API HTTP. L'IA l'appellera via function calling.")}
      >
        {draft.tools.length === 0 && (
          <p className="text-xs text-lira-muted">{t('Aucun outil personnalisé. Ajoute-en un ci-dessous.')}</p>
        )}

        {draft.tools.map((tool, i) => (
          <Collapsible
            key={tool.id || i}
            title={tool.name || t('Outil sans nom')}
            defaultOpen={!tool.name}
            headerRight={
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={tool.enabled}
                  onChange={(e) => set(`tools.${i}.enabled`, e.target.checked)}
                  className="h-4 w-4 accent-lira-accent"
                  title={t('Activer cet outil')}
                />
                <button type="button" onClick={() => removeFromArray('tools', i)} className="persona-btn">
                  {t('Supprimer')}
                </button>
              </div>
            }
          >
            <input
              value={tool.name}
              onChange={(e) => set(`tools.${i}.name`, e.target.value)}
              placeholder={t('nom_outil (sans espace)')}
              className="input"
            />

            <input
              value={tool.description}
              onChange={(e) => set(`tools.${i}.description`, e.target.value)}
              placeholder={t("Description — explique à l'IA quand utiliser cet outil")}
              className="input"
            />

            <div className="flex gap-2">
              <select
                value={tool.method}
                onChange={(e) => set(`tools.${i}.method`, e.target.value)}
                className="input"
                style={{ width: '7rem', flex: '0 0 7rem' }}
              >
                <option>GET</option>
                <option>POST</option>
                <option>PUT</option>
                <option>DELETE</option>
              </select>
              <input
                value={tool.url}
                onChange={(e) => set(`tools.${i}.url`, e.target.value)}
                placeholder={t("URL de l'outil — ex. https://api.exemple.com/ressource/{param}")}
                className="input"
                style={{ flex: '1 1 0%', minWidth: 0, width: 'auto' }}
              />
            </div>

            {/* Paramètres */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-lira-muted">{t('Paramètres')}</span>
                <button
                  type="button"
                  onClick={() =>
                    pushArray(`tools.${i}.params`, {
                      name: '',
                      description: '',
                      location: 'query',
                      required: false,
                      type: 'string'
                    })
                  }
                  className="persona-btn"
                >
                  {t('+ Paramètre')}
                </button>
              </div>
              {(tool.params || []).map((p, j) => (
                <div key={j} className="flex flex-wrap items-center gap-2">
                  <input
                    value={p.name}
                    onChange={(e) => set(`tools.${i}.params.${j}.name`, e.target.value)}
                    placeholder={t('nom')}
                    className="input w-28"
                  />
                  <select
                    value={p.location}
                    onChange={(e) => set(`tools.${i}.params.${j}.location`, e.target.value)}
                    className="input w-28"
                  >
                    <option value="query">query</option>
                    <option value="path">path</option>
                    <option value="body">body</option>
                    <option value="header">header</option>
                  </select>
                  <input
                    value={p.description}
                    onChange={(e) => set(`tools.${i}.params.${j}.description`, e.target.value)}
                    placeholder={t("description (pour l'IA)")}
                    className="input flex-1"
                  />
                  <label className="flex items-center gap-1 text-xs text-lira-muted">
                    <input
                      type="checkbox"
                      checked={p.required}
                      onChange={(e) => set(`tools.${i}.params.${j}.required`, e.target.checked)}
                      className="h-3.5 w-3.5 accent-lira-accent"
                    />
                    {t('requis')}
                  </label>
                  <button
                    type="button"
                    onClick={() => removeFromArray(`tools.${i}.params`, j)}
                    className="text-xs text-lira-muted hover:text-red-400"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>

            {/* En-têtes */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-lira-muted">{t('En-têtes (optionnel)')}</span>
                <button
                  type="button"
                  onClick={() => pushArray(`tools.${i}.headers`, { key: '', value: '' })}
                  className="persona-btn"
                >
                  {t('+ En-tête')}
                </button>
              </div>
              {(tool.headers || []).map((h, j) => (
                <div key={j} className="flex items-center gap-2">
                  <input
                    value={h.key}
                    onChange={(e) => set(`tools.${i}.headers.${j}.key`, e.target.value)}
                    placeholder="Authorization"
                    className="input w-40"
                  />
                  <input
                    value={h.value}
                    onChange={(e) => set(`tools.${i}.headers.${j}.value`, e.target.value)}
                    placeholder="Bearer …"
                    className="input flex-1"
                  />
                  <button
                    type="button"
                    onClick={() => removeFromArray(`tools.${i}.headers`, j)}
                    className="text-xs text-lira-muted hover:text-red-400"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </Collapsible>
        ))}

        <button type="button" onClick={addTool} className="persona-btn">
          {t('+ Nouvel outil')}
        </button>
        <p className="text-xs text-lira-muted">
          {t("Utilise {param} dans l'URL pour les paramètres « path ». Les outils ne marchent qu'avec les modèles qui supportent le « function calling ».")}
        </p>
      </Section>

      <SaveBar {...saving} />
    </ScreenShell>
  )
}
