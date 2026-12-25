import test from 'node:test'
import assert from 'node:assert/strict'
import { ship, item, missions, lore, news, serverStatus, readIncidents } from '../src/main/starcitizen.js'

// Sites simulés : `reply(url)` renvoie un corps JSON, un texte ou une Response.
function sites(t, reply) {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (address) => {
    const url = new URL(address)
    calls.push(url)
    const body = reply(url)
    if (body instanceof Response) return body
    return typeof body === 'string' ? new Response(body) : Response.json(body)
  })
  return calls
}

test('Star Citizen · la fiche choisit le modèle de base et cite les autres', async (t) => {
  const calls = sites(t, () => ({
    data: [
      { name: 'Cutlass Black PYAM Exec' },
      {
        name: 'Cutlass Red',
        cargo_capacity: 12,
        ore_capacity: null,
        crew: { min: 2, max: 3, operation: null },
        game_description: { en_EN: 'Medical ship', fr_FR: 'Vaisseau médical' },
        uex_prices: { purchase: [{ price_buy: 0 }, { price_buy: 900, terminal_name: 'B' }, { price_buy: 800, terminal_name: 'A' }] },
        ports: [{ secret: 1 }]
      }
    ]
  }))
  const v = await ship({ name: 'Cutlass' }, 'fr')
  assert.equal(calls[0].searchParams.get('filter[name]'), 'Cutlass')
  assert.equal(v.name, 'Cutlass Red')
  assert.deepEqual(v.crew, { min: 2, max: 3 })
  assert.equal(v.description, 'Vaisseau médical')
  assert.deepEqual(v.buy_in_game.map((o) => o.place), ['A', 'B'])
  assert.deepEqual(v.other_models, ['Cutlass Black PYAM Exec'])
  assert(!JSON.stringify(v).includes('secret'))
  assert(!('weapons' in v))
})

test('Star Citizen · un nom coupé par le Wiki est retrouvé avec son dernier mot', async (t) => {
  const all = ['Constellation Mk IV Andromeda', 'Constellation Mk IV Andromeda', 'Andromeda Poster']
  const calls = sites(t, (url) => {
    const q = url.searchParams.get('filter[name]').toLowerCase()
    return { data: all.filter((name) => name.toLowerCase().includes(q)).map((name) => ({ name })) }
  })
  const v = await ship({ name: 'Constellation Andromeda' }, 'fr')
  assert.equal(v.name, 'Constellation Mk IV Andromeda')
  assert(!('other_models' in v))
  assert.equal(calls.length, 2)
})

test('Star Citizen · un nom inconnu ou une panne donnent un message clair', async (t) => {
  let reply = () => ({ data: [] })
  sites(t, (url) => reply(url))
  assert.equal((await item({ name: 'Zzz' }, 'fr')).found, false)
  reply = () => new Response('', { status: 429 })
  await assert.rejects(item({ name: 'x' }, 'fr'), /trop de demandes/)
  reply = () => {
    throw new TypeError('fetch failed')
  }
  await assert.rejects(serverStatus(), /ne répond pas/)
})

test('Star Citizen · les missions sont filtrées, regroupées et sans récompense inventée', async (t) => {
  const calls = sites(t, () => ({
    data: [{ title: 'Agent of Chaos', reward_min: 0, reward_max: 0, illegal: true, min_standing_name: '<= PLACEHOLDER =>', star_systems: ['Pyro'] }],
    meta: { total: 40 }
  }))
  const res = await missions({ system: 'Pyro', illegal: false, limit: 99 }, 'fr')
  const query = Object.fromEntries(calls[0].searchParams)
  assert.deepEqual(query, { 'filter[star_system]': 'Pyro', 'filter[illegal]': '0', 'filter[grouped]': '1', 'page[size]': '15' })
  assert.equal(res.total, 40)
  assert.deepEqual(res.missions, [{ title: 'Agent of Chaos', systems: ['Pyro'], illegal: true }])
})

test('Star Citizen · lore et actus restent courts et suivent la langue', async (t) => {
  const long = 'Les [Humains](https://rsi.test/a) ' + 'mot '.repeat(3000)
  sites(t, () => ({ data: [{ title: 'Banu', created_at: '2026-12-10T16:00:00+00:00', translations: { en_EN: long, fr_FR: '' } }] }))
  const { article } = await lore({ subject: 'banu' }, 'fr')
  assert(article.startsWith('Les Humains mot') && article.length <= 3001)
  const [first] = (await news({}, 'en')).news
  assert.equal(first.date, '2026-12-10')
  assert(first.text.length <= 1201)
})

test('Star Citizen · l’état des serveurs lit les incidents du flux officiel', async (t) => {
  const feed = `<rss><channel><title>RSI Status</title>
    <item><title>Live Services &amp; Login</title><link>https://s.test/1</link><pubDate>Sat, 19 Dec 2026 01:00:00 +0000</pubDate>
      <description>&lt;p&gt;Can&amp;rsquo;t log in &amp;amp; play&lt;/p&gt;</description></item>
    <item><title>[Resolved] Live Deployment</title><description><![CDATA[<b>Deployed</b>]]></description></item>
  </channel></rss>`
  sites(t, (url) =>
    url.pathname.endsWith('.xml')
      ? feed
      : { summaryStatus: 'disrupted', systems: [{ name: 'Platform', status: 'operational', unresolvedIssues: [] }] }
  )
  const res = await serverStatus()
  assert.equal(res.overall, 'disrupted')
  assert.deepEqual(res.services, [{ name: 'Platform', status: 'operational' }])
  assert.equal(res.recent_incidents[0].title, 'Live Services & Login')
  assert.equal(res.recent_incidents[0].resolved, false)
  assert.equal(res.recent_incidents[0].details, 'Can’t log in & play')
  assert.deepEqual([res.recent_incidents[1].title, res.recent_incidents[1].resolved], ['Live Deployment', true])
  assert.equal(readIncidents(feed, 1).length, 1)
})
