// Client de l'API Star Fleet (gestion de flotte d'une corporation Star Citizen).
// Lecture, plus deux ajouts si l'utilisateur les autorise à la connexion : un
// vaisseau dans son hangar et une route. Chaque ajout passe d'abord par `confirm`.
// Rien ne modifie ni ne supprime une donnée existante d'un autre membre.
//
// L'adresse du serveur est saisie par l'utilisateur, jamais écrite dans l'app.
// `load` / `save` lisent et enregistrent la session ; le mot de passe n'est
// jamais conservé.

const TIMEOUT = 15000
const MAX_ITEMS = 30

const EXPIRED = 'Session Star Fleet expirée. Reconnecte-toi dans Réglages → Connexions.'
const ERRORS = {
  INVALID_CREDENTIALS: 'Identifiant ou mot de passe incorrect.',
  MISSING_CREDENTIALS: 'Saisis ton identifiant et ton mot de passe.',
  RATE_LIMITED: 'Trop de tentatives. Réessaie dans quelques minutes.',
  INSUFFICIENT_SCOPE: 'Connexion en lecture seule. Reconnecte-toi en autorisant les ajouts.',
  NO_CORPORATION: 'Ce compte Star Fleet n’appartient à aucune corporation.',
  AUTH_REQUIRED: EXPIRED,
  TOKEN_EXPIRED: EXPIRED,
  INVALID_TOKEN: EXPIRED,
  INVALID_REFRESH_TOKEN: EXPIRED
}

// Base de l'API sans barre finale. HTTPS obligatoire, sauf sur ce PC.
export function serverBase(input) {
  let url
  try {
    url = new URL(String(input || '').trim())
  } catch {
    throw new Error('Adresse Star Fleet invalide.')
  }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:'))
    throw new Error('L’adresse Star Fleet doit commencer par https://.')
  return (url.origin + url.pathname).replace(/\/(index\.php|client\.js)?$/, '')
}

// Allège une réponse avant de la donner à l'IA : ni jeton, ni lien d'invitation,
// ni e-mail, ni image. Une liste coupée garde son nombre total d'éléments.
const HIDDEN = /token|invite|e-?mail|password|csrf|permissions|slug|facets|(^|_)url$|(^|_)id$/i
export function slim(value) {
  if (Array.isArray(value)) return value.slice(0, MAX_ITEMS).map(slim)
  if (!value || typeof value !== 'object') return value
  const out = {}
  for (const [key, item] of Object.entries(value)) {
    if (HIDDEN.test(key) || item == null || item === '') continue
    out[key] = slim(item)
    if (Array.isArray(item) && item.length > MAX_ITEMS) {
      out[key + '_total'] = item.length
      out[key + '_note'] = `Liste coupée aux ${MAX_ITEMS} premiers éléments.`
    }
  }
  return out
}

// Les responsables reçoivent l'identité réelle des membres masqués : on la
// retire, pour qu'elle ne parte pas chez le fournisseur d'IA.
function maskMember(member) {
  if (!member?.is_anonymous || member.is_self) return member
  const { corp_role, total_ships, total_scu } = member
  return { username: 'Masqué', corp_role, total_ships, total_scu }
}

// Texte sur une seule ligne : ce qui est confirmé est exactement ce qui part.
const line = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
const amount = (value) => (Number(value) > 0 ? Number(value) : undefined)

const REFUSED = { cancelled: true, message: "L'utilisateur a refusé. Rien n'a été envoyé. Ne réessaie pas sans qu'il le demande." }

const norm = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()

export function createStarFleet({ load, save, confirm }) {
  let refreshing = null

  async function call(server, path, { params = {}, token, body } = {}) {
    const query = new URLSearchParams()
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null || value === '') continue
      query.set(key, typeof value === 'boolean' ? (value ? '1' : '0') : String(value))
    }
    const headers = { Accept: 'application/json' }
    if (token) headers.Authorization = `Bearer ${token}`
    if (body) headers['Content-Type'] = 'application/json'
    let res
    try {
      res = await fetch(`${server}/${path}${query.size ? '?' + query : ''}`, {
        method: body ? 'POST' : 'GET',
        headers,
        body: body && JSON.stringify(body),
        redirect: 'error', // identifiants et jetons ne suivent jamais une redirection
        signal: AbortSignal.timeout(TIMEOUT)
      })
    } catch {
      if (body && token && params.action !== 'logout')
        throw new Error('Pas de réponse de Star Fleet. L’ajout est peut-être passé : vérifie avant de réessayer.')
      throw new Error('Serveur Star Fleet injoignable.')
    }
    const data = await res.json().catch(() => null)
    if (res.ok && data?.ok) return data
    const error = new Error(ERRORS[data?.code] || data?.error || `Réponse Star Fleet inattendue (HTTP ${res.status}).`)
    error.code = data?.code
    error.status = res.status
    throw error
  }

  const forget = () => save({ accessToken: '', refreshToken: '', account: '', write: false })

  // Le serveur invalide l'ancienne paire à chaque renouvellement : un seul à la fois.
  function refresh() {
    refreshing ??= (async () => {
      const { server, refreshToken } = load()
      if (!refreshToken) throw new Error(EXPIRED)
      try {
        const data = await call(server, 'auth.php', {
          params: { action: 'refresh' },
          body: { refresh_token: refreshToken }
        })
        // Déconnecté ou reconnecté pendant l'attente : ne pas rétablir l'ancienne session.
        if (load().refreshToken !== refreshToken) return
        save({ accessToken: data.access_token, refreshToken: data.refresh_token })
      } catch (error) {
        if (error.status === 401 && load().refreshToken === refreshToken) forget()
        throw error
      }
    })().finally(() => (refreshing = null))
    return refreshing
  }

  async function get(path, params, body) {
    if (refreshing) await refreshing.catch(() => {})
    const { server, accessToken } = load()
    if (!server || !accessToken) throw new Error('Star Fleet n’est pas connecté. Connecte-toi dans Réglages → Connexions.')
    try {
      return await call(server, path, { params, body, token: accessToken })
    } catch (error) {
      if (error.status !== 401) throw error
      // Un autre appel a pu renouveler le jeton entre-temps.
      if (load().accessToken === accessToken) await refresh()
      const session = load()
      if (!session.accessToken) throw error
      return call(session.server, path, { params, body, token: session.accessToken })
    }
  }

  async function findCommodity(name) {
    const { items = [] } = await get('trade.php', { action: 'commodities', q: name })
    const q = norm(name)
    return items.find((c) => norm(c.name) === q || norm(c.code) === q) || items[0]
  }

  return {
    async login({ url, identifier, password, write = false }) {
      const server = serverBase(url)
      if (!identifier || !password) throw new Error(ERRORS.MISSING_CREDENTIALS)
      const data = await call(server, 'auth.php', {
        params: { action: 'login' },
        body: { identifier, password, remember: true, app_name: 'LiraOS', device_name: 'PC Windows', scopes: write ? 'read,write' : 'read' }
      })
      if (!data.access_token || !data.refresh_token) throw new Error('Réponse Star Fleet incomplète.')
      const account = [data.user?.username, data.corporation?.name].filter(Boolean).join(' · ')
      save({ url, server, accessToken: data.access_token, refreshToken: data.refresh_token, account, write: !!write })
      return { account }
    },

    // Oublie la session sur ce PC même si le serveur ne répond pas.
    async logout() {
      const { server, accessToken } = load()
      forget()
      if (!server || !accessToken) return { revoked: true }
      try {
        await call(server, 'auth.php', { params: { action: 'logout' }, token: accessToken, body: {} })
        return { revoked: true }
      } catch {
        return { revoked: false }
      }
    },

    async status() {
      if (!load().accessToken) return { connected: false }
      try {
        const { user, corporation, summary } = await get('me.php')
        return {
          connected: true,
          account: [user?.username, corporation?.name].filter(Boolean).join(' · '),
          mine: summary?.my_fleet?.total_ships ?? 0,
          corp: summary?.corp_fleet?.total_ships ?? null
        }
      } catch (error) {
        return { connected: !!load().accessToken, account: load().account, error: error.message }
      }
    },

    // --- Lectures proposées à l'IA ---
    async fleet({ scope = 'corp', query, role, manufacturer, acquired, min_scu }) {
      const data = await get('fleet.php', { scope, q: query, role, manufacturer, via: acquired, min_scu })
      const { effective_scope, kpis, ships, entries } = data
      // Surnoms et notes : seulement pour son propre hangar.
      const result = { scope: effective_scope, kpis, ships }
      if (effective_scope === 'mine')
        result.details = (entries || []).map(({ name, quantity, via, custom_name, notes }) => ({
          name, quantity, via, custom_name, notes
        }))
      return slim(result)
    },
    async ships({ query, role, manufacturer, size, min_scu, max_scu, owned = 'all', sort }) {
      const { items, pagination } = await get('ships.php', {
        q: query, role, manufacturer, size, min_scu, max_scu, owned_scope: owned, sort, per_page: MAX_ITEMS
      })
      return slim({ total: pagination?.total, ships: items })
    },
    async corporation() {
      const { has_corporation, corporation, kpis, members } = await get('corporation.php')
      if (has_corporation === false) return { error: ERRORS.NO_CORPORATION }
      const { name, tag, motto, description, recruitment_open } = corporation || {}
      return slim({
        corporation: { name, tag, motto, description, recruitment_open },
        kpis,
        members: (members || []).map(maskMember)
      })
    },
    async prices({ commodity, scu }) {
      const found = await findCommodity(commodity)
      if (!found) return { found: false, message: `Commodité « ${commodity} » introuvable.` }
      const data = await get('trade.php', { action: 'commodity_prices', commodity_id: found.id, scu })
      const { buy, sell, best_routes } = data
      return slim({
        found: true,
        unit: 'aUEC / SCU',
        commodity: data.commodity,
        buy: buy?.slice(0, 5),
        sell: sell?.slice(0, 5),
        best_routes: best_routes?.slice(0, 5)
      })
    },
    async routes({ scu, budget, system, illegal = false, limit }) {
      const { routes } = await get('trade.php', {
        action: 'top_routes', scu, budget, system, illegal,
        limit: Math.min(Math.max(Number(limit) || 5, 1), 10)
      })
      return slim({ currency: 'aUEC', routes })
    },
    async savedRoutes({ scope = 'all' }) {
      const { routes } = await get('trade.php', { action: 'saved_routes', scope })
      return slim({ routes })
    },

    // --- Ajouts, toujours confirmés par l'utilisateur ---
    async addShip({ ship, quantity = 1, acquired, custom_name, notes }) {
      if (!load().write) throw new Error(ERRORS.INSUFFICIENT_SCOPE)
      const count = Number(quantity)
      if (!Number.isInteger(count) || count < 1 || count > 99) return { error: 'Quantité entre 1 et 99.' }
      if (!['real', 'ingame', 'loaner'].includes(acquired))
        return { error: "Demande à l'utilisateur si le vaisseau est acheté en argent réel, en jeu ou prêté." }
      const { items = [] } = await get('ships.php', { q: ship, per_page: 10 })
      const found = items.find((s) => norm(s.name) === norm(ship)) || (items.length === 1 && items[0])
      if (!found)
        return items.length
          ? { error: 'Plusieurs modèles correspondent. Demande lequel.', models: items.map((s) => s.name) }
          : { error: `Vaisseau « ${ship} » introuvable.` }
      const details = {
        name: found.name, quantity: count, acquired_via: acquired,
        custom_name: line(custom_name, 120), notes: line(notes, 500)
      }
      if (!(await confirm({ kind: 'ship', details, announced: true }))) return REFUSED
      const { name, ...body } = details
      await get('fleet.php', { action: 'add' }, { ship_id: found.id, ...body })
      return { ok: true, added: name, quantity: count }
    },
    async saveRoute({ origin, destination, commodity, buy_price, sell_price, scu, visibility, notes }) {
      if (!load().write) throw new Error(ERRORS.INSUFFICIENT_SCOPE)
      const details = {
        origin: line(origin, 200), destination: line(destination, 200), commodity: line(commodity, 200),
        buy_price: amount(buy_price), sell_price: amount(sell_price), scu: Math.floor(amount(scu) || 1) || 1,
        visibility: visibility === 'corpo' ? 'corpo' : 'private', notes: line(notes, 500)
      }
      if (!details.origin || !details.destination || !details.commodity)
        return { error: 'Il faut un départ, une arrivée et une marchandise.' }
      if (!(await confirm({ kind: 'route', details, announced: details.visibility === 'corpo' }))) return REFUSED
      const saved = await get('trade.php', { action: 'save_route' }, details)
      return slim({ ok: true, visibility: saved.visibility, total_profit: saved.total_profit })
    }
  }
}
