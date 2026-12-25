// Connexion « Star Citizen » : Star Citizen Wiki (vaisseaux, objets, missions,
// lieux, lore, actus) et page d'état officielle de RSI. Lecture seule, sans compte.
//
// Wiki : https://api.star-citizen.wiki — source à créditer, usage non commercial.
// Les fiches brutes sont énormes : on ne garde que ce qui sert à répondre.

const WIKI = 'https://api.star-citizen.wiki/api'
const STATUS = 'https://status.robertsspaceindustries.com'
const SOURCE = 'Star Citizen Wiki (api.star-citizen.wiki)'
const TIMEOUT = 15000

async function get(url, site) {
  let res
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT) })
  } catch {
    throw new Error(`${site} ne répond pas. Réessaie plus tard.`)
  }
  if (res.status === 429) throw new Error(`${site} : trop de demandes. Réessaie dans une minute.`)
  if (!res.ok) throw new Error(`${site} : erreur HTTP ${res.status}.`)
  return res
}

async function wiki(path, params) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value))
  }
  return (await get(`${WIKI}/${path}?${query}`, 'Star Citizen Wiki')).json()
}

const norm = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()

const clamp = (value, fallback, max) => Math.min(Math.max(Math.trunc(Number(value)) || fallback, 1), max)

// Retire les champs vides, pour ne pas donner à l'IA des « null » à interpréter.
function compact(value) {
  if (Array.isArray(value)) return value.map(compact)
  if (!value || typeof value !== 'object') return value
  const out = {}
  for (const [key, item] of Object.entries(value)) {
    const kept = compact(item)
    if (kept === undefined || kept === null || kept === '') continue
    if (typeof kept === 'object' && !Object.keys(kept).length) continue
    out[key] = kept
  }
  return out
}

// Texte traduit (ou simple chaîne), en français si possible, coupé à `max`.
function text(value, lang, max) {
  const raw = typeof value === 'string' ? value : value?.[lang === 'en' ? 'en_EN' : 'fr_FR'] || value?.en_EN
  const clean = String(raw || '')
    .replace(/\\n/g, '\n')
    .replace(/!?\[([^\]]*)\]\(https?:[^)]*\)/g, '$1') // liens Markdown
    .replace(/<\/?EM\d*>|-{4,}/gi, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim()
  return clean.length > max ? clean.slice(0, max).trimEnd() + '…' : clean
}

// Meilleure fiche : nom exact, sinon un nom qui commence pareil, puis le plus court (le modèle de base avant ses variantes).
function best(list, query, label = 'name') {
  const q = norm(query)
  const exact = list.find((item) => norm(item[label]) === q)
  const away = (item) => (norm(item[label]).startsWith(q) ? 0 : 1)
  return exact || [...list].sort((a, b) => away(a) - away(b) || a[label].length - b[label].length)[0]
}

const others = (list, chosen, label = 'name') =>
  [...new Set(list.map((item) => item[label]).filter((name) => name !== chosen[label]))].slice(0, 15)

// Le Wiki cherche la suite exacte de lettres : « Constellation Andromeda » ne trouve pas
// « Constellation Mk IV Andromeda ». On réessaie alors avec le dernier mot, puis on trie.
async function search(path, field, query, params) {
  const find = async (value) => (await wiki(path, { [`filter[${field}]`]: value, ...params })).data || []
  const found = await find(query)
  const words = norm(query).split(/\s+/)
  if (found.length || words.length < 2) return found
  return (await find(words.at(-1))).filter((entry) => words.every((word) => norm(entry[field]).includes(word)))
}

const missing = (what, query) => ({ found: false, message: `${what} introuvable dans le Star Citizen Wiki : « ${query} ».` })

const offers = (list, price) =>
  [...(list || [])]
    .filter((offer) => offer[price] > 0)
    .sort((a, b) => a[price] - b[price])
    .slice(0, 5)
    .map((offer) => ({ place: offer.terminal_name, price_auec: offer[price], checked: offer.date_updated?.slice(0, 10) }))

export async function ship({ name }, lang) {
  const data = await search('vehicles', 'name', name, { 'page[size]': 15 })
  if (!data.length) return missing('Vaisseau', name)
  const v = best(data, name)
  return compact({
    found: true,
    name: v.name,
    manufacturer: v.manufacturer?.name,
    career: v.career,
    role: v.role,
    description: text(v.game_description, lang, 500),
    crew: { min: v.crew?.min, max: v.crew?.max },
    cargo_scu: v.cargo_capacity,
    dimensions_m: v.dimension && { length: v.dimension.length, width: v.dimension.width, height: v.dimension.height },
    mass_kg: v.mass_total,
    hull_hp: v.health,
    shield_hp: v.shield_hp,
    speed_ms: { scm: v.speed?.scm, max: v.speed?.max },
    agility_deg_s: { pitch: v.agility?.pitch, yaw: v.agility?.yaw, roll: v.agility?.roll },
    weapons: {
      pilot_dps: v.weaponry?.pilot_dps,
      turret_dps: v.weaponry?.turret_dps,
      missiles: v.weapon_snapshot?.missile_count
    },
    insurance_claim_minutes: v.insurance?.claim_time,
    pledge_usd: v.msrp,
    buy_in_game: offers(v.uex_prices?.purchase, 'price_buy'),
    rent_in_game: offers(v.uex_prices?.rental, 'price_rent'),
    other_models: others(data, v),
    game_version: v.version,
    source: SOURCE
  })
}

export async function item({ name }, lang) {
  const data = await search('items', 'name', name, { 'page[size]': 15 })
  if (!data.length) return missing('Objet', name)
  const i = best(data, name)
  return compact({
    found: true,
    name: i.name,
    type: i.type_label || i.type,
    manufacturer: i.manufacturer?.name,
    size: i.size,
    grade: i.grade,
    class: i.class,
    description: text(i.description, lang, 800),
    buy_in_game: offers(i.uex_prices?.purchase, 'price_buy'),
    other_items: others(data, i),
    game_version: i.version,
    source: SOURCE
  })
}

export async function missions({ query, system, type, illegal, limit }, lang) {
  const { data, meta } = await wiki('missions', {
    'filter[query]': query,
    'filter[star_system]': system,
    'filter[reward_scope]': type,
    'filter[illegal]': typeof illegal === 'boolean' ? Number(illegal) : undefined,
    'filter[grouped]': 1, // sinon chaque variante d'une même mission compte pour une ligne
    'page[size]': clamp(limit, 8, 15)
  })
  return compact({
    total: meta?.total ?? data?.length ?? 0,
    missions: (data || []).map((m) => ({
      title: m.title,
      giver: m.mission_giver,
      type: m.reward_scope,
      systems: m.star_systems,
      reward_min: m.reward_min || undefined,
      reward_max: m.reward_max || undefined,
      currency: m.reward_min || m.reward_max ? 'aUEC' : undefined,
      illegal: m.illegal,
      combat: m.has_combat,
      shareable: m.shareable,
      minutes: m.time_to_complete_minutes,
      required_standing: /PLACEHOLDER/.test(m.min_standing_name || '') ? undefined : m.min_standing_name,
      description: text(m.description, lang, 300)
    })),
    game_version: data?.[0]?.version,
    source: SOURCE
  })
}

export async function place({ name }, lang) {
  const data = await search('locations', 'name', name, { include: 'amenities', 'page[size]': 100 })
  if (!data.length) return missing('Lieu', name)
  const l = best(data, name)
  return compact({
    found: true,
    name: l.name,
    type: l.type?.name,
    system: l.system,
    near: l.parent?.name,
    designation: l.designation,
    description: text(l.description, lang, 1000),
    services: l.amenities?.map((a) => a?.display_name || a?.name || a),
    jurisdiction: l.jurisdiction?.name,
    affiliation: l.affiliation?.name,
    mineable_resources: l.has_resources,
    missions: l.mission_count,
    other_places: others(data, l),
    game_version: l.version,
    source: SOURCE
  })
}

export async function lore({ subject }, lang) {
  const data = await search('galactapedia', 'title', subject, { 'page[size]': 15 })
  if (!data.length) return missing('Article', subject)
  const article = best(data, subject, 'title')
  return compact({
    found: true,
    title: article.title,
    category: article.category,
    article: text(article.translations, lang, 3000),
    other_articles: others(data, article, 'title'),
    source: 'Galactapedia (RSI), via ' + SOURCE
  })
}

export async function news({ limit }, lang) {
  const { data } = await wiki('comm-links', { 'page[size]': clamp(limit, 5, 10) })
  return {
    news: (data || []).map((n) => ({
      title: n.title,
      date: n.created_at?.slice(0, 10),
      url: n.rsi_url,
      text: text(n.translations, lang, 1200)
    })),
    note: 'Le Wiki reprend les annonces avec du retard et peut en manquer. Donne la date de chacune.',
    source: 'Comm-Link (RSI), via ' + SOURCE
  }
}

const ENTITIES = { rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
const decode = (s) =>
  s.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, dec, hex, name) =>
    name ? (ENTITIES[name] ?? all) : String.fromCodePoint(dec ? Number(dec) : parseInt(hex, 16))
  )

// Incidents du flux RSS, du plus récent au plus ancien.
export function readIncidents(xml, max) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, max).map(([, entry]) => {
    const field = (tag) => {
      const raw = entry.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))?.[1] || ''
      const cdata = raw.match(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/)
      return cdata ? cdata[1] : decode(raw)
    }
    const title = field('title').trim()
    return {
      title: title.replace(/^\[Resolved\]\s*/i, ''),
      resolved: /^\[Resolved\]/i.test(title),
      date: field('pubDate').trim(),
      details: text(decode(field('description').replace(/<[^>]+>/g, ' ')), 'en', 600),
      url: field('link').trim()
    }
  })
}

export async function serverStatus() {
  const [summary, feed] = await Promise.all([
    get(`${STATUS}/index.json`, 'La page d’état de RSI').then((res) => res.json()),
    get(`${STATUS}/index.xml`, 'La page d’état de RSI').then((res) => res.text())
  ])
  return {
    now_utc: new Date().toISOString(),
    overall: summary.summaryStatus,
    services: (summary.systems || []).map((s) => ({ name: s.name, status: s.status })),
    recent_incidents: readIncidents(feed, 4),
    source: STATUS
  }
}
