import test from 'node:test'
import assert from 'node:assert/strict'
import { confirmText } from '../src/main/starfleet-confirm.js'
import { createStarFleet, serverBase, slim } from '../src/main/starfleet-client.js'

// Serveur simulé : `reply(url, request)` renvoie [statut, corps].
function setup(t, session, reply, confirm = async () => assert.fail('confirmation inattendue')) {
  const state = { server: 'https://flotte.test/v1', accessToken: 'a1', refreshToken: 'r1', ...session }
  const calls = []
  t.mock.method(globalThis, 'fetch', async (address, request) => {
    const url = new URL(address)
    calls.push({ url, request })
    const [status, body] = await reply(url, request)
    return Response.json({ ok: status < 400, ...body }, { status })
  })
  const client = createStarFleet({ load: () => ({ ...state }), save: (next) => Object.assign(state, next), confirm })
  return { state, calls, client }
}

test('Star Fleet · l’adresse doit être en HTTPS et perd sa fin inutile', () => {
  assert.equal(serverBase(' https://flotte.test/api/v1/ '), 'https://flotte.test/api/v1')
  assert.equal(serverBase('https://flotte.test/api/v1/index.php?x=1'), 'https://flotte.test/api/v1')
  assert.throws(() => serverBase('http://flotte.test/api'), /https/)
  assert.throws(() => serverBase('flotte'), /invalide/)
})

test('Star Fleet · la connexion demande la lecture seule par défaut et n’enregistre pas le mot de passe', async (t) => {
  const { state, calls, client } = setup(t, { accessToken: '' }, () => [
    200, { access_token: 'a2', refresh_token: 'r2', user: { username: 'Pilote' }, corporation: null }
  ])
  await client.login({ url: 'https://autre.test/v1/', identifier: 'moi', password: 'secret-test' })
  assert.equal(JSON.parse(calls[0].request.body).scopes, 'read')
  assert.equal(calls[0].request.redirect, 'error')
  assert.equal(state.server, 'https://autre.test/v1')
  assert.equal(state.account, 'Pilote')
  assert(!JSON.stringify(state).includes('secret-test'))
})

test('Star Fleet · deux lectures avec un jeton expiré ne le renouvellent qu’une fois', async (t) => {
  let renewals = 0
  const { state, client } = setup(t, {}, (url, request) => {
    if (url.searchParams.get('action') === 'refresh') {
      renewals++
      return [200, { access_token: 'a2', refresh_token: 'r2' }]
    }
    return request.headers.Authorization === 'Bearer a2' ? [200, { routes: [] }] : [401, { code: 'TOKEN_EXPIRED' }]
  })
  await Promise.all([client.routes({}), client.routes({})])
  assert.equal(renewals, 1)
  assert.deepEqual([state.accessToken, state.refreshToken], ['a2', 'r2'])
})

test('Star Fleet · un renouvellement refusé oublie la session, une panne la garde', async (t) => {
  let down = true
  const { state, client } = setup(t, {}, (url) => {
    if (url.searchParams.get('action') !== 'refresh') return [401, { code: 'TOKEN_EXPIRED' }]
    return down ? [500, { code: 'INTERNAL_ERROR' }] : [401, { code: 'INVALID_REFRESH_TOKEN' }]
  })
  await assert.rejects(client.fleet({}))
  assert.equal(state.refreshToken, 'r1')
  down = false
  await assert.rejects(client.fleet({}), /Reconnecte-toi/)
  assert.equal(state.refreshToken, '')
})

test('Star Fleet · la déconnexion efface la session même sans réponse du serveur', async (t) => {
  const { state, client } = setup(t, {}, () => {
    throw new Error('réseau')
  })
  assert.deepEqual(await client.logout(), { revoked: false })
  assert.equal(state.accessToken + state.refreshToken, '')
})

test('Star Fleet · ni invitation, ni e-mail, ni identité masquée ne partent vers l’IA', async (t) => {
  const { client } = setup(t, {}, () => [
    200,
    {
      has_corporation: true,
      corporation: { name: 'Corpo', invite_token: 'INVITATION', invite_url: 'https://flotte.test/INVITATION' },
      members: [
        { username: 'Visible', email: 'a@b.test', is_anonymous: false },
        { username: 'VraiNom', rsi_handle: 'VraiNom', is_anonymous: true, is_self: false, corp_role: 'member' }
      ],
      permissions: {}
    }
  ])
  const result = await client.corporation()
  assert(!/INVITATION|a@b|VraiNom/.test(JSON.stringify(result)))
  assert.deepEqual(result.members.map((m) => m.username), ['Visible', 'Masqué'])
})

test('Star Fleet · les notes ne sortent que pour son propre hangar', async (t) => {
  let scope = 'corp'
  const { client } = setup(t, {}, () => [
    200, { effective_scope: scope, ships: [], entries: [{ name: 'C2', notes: 'assurance', owner: {} }] }
  ])
  assert.equal((await client.fleet({})).details, undefined)
  scope = 'mine'
  assert.equal((await client.fleet({ scope })).details[0].notes, 'assurance')
})

test('Star Fleet · une longue liste est coupée en gardant son total', () => {
  const result = slim({ ships: Array.from({ length: 48 }, (_, i) => ({ id: i, name: 'v' + i })) })
  assert.equal(result.ships.length, 30)
  assert.equal(result.ships_total, 48)
  assert.deepEqual(result.ships[0], { name: 'v0' })
})

test('Star Fleet · les prix cherchent la commodité par son nom', async (t) => {
  const { client, calls } = setup(t, {}, (url) =>
    url.searchParams.get('action') === 'commodities'
      ? [200, { items: [{ id: 3, name: 'Laranite (Raw)' }, { id: 7, name: 'Laranite' }] }]
      : [200, { commodity: { name: 'Laranite' }, buy: Array(9).fill({ price: 1 }), sell: [], best_routes: [] }]
  )
  const result = await client.prices({ commodity: 'laranite', scu: 696 })
  assert.equal(calls[1].url.searchParams.get('commodity_id'), '7')
  assert.equal(calls[1].url.searchParams.get('scu'), '696')
  assert.equal(result.buy.length, 5)
})

const isWrite = ({ url }) => ['add', 'save_route'].includes(url.searchParams.get('action'))

test('Star Fleet · un ajout refusé ou interdit n’envoie rien', async (t) => {
  const reply = () => [200, { items: [{ id: 4, name: 'Cutlass Black' }] }]
  const { state, client, calls } = setup(t, { write: true }, reply, async () => false)
  assert((await client.addShip({ ship: 'Cutlass Black', acquired: 'real' })).cancelled)
  assert((await client.saveRoute({ origin: 'A', destination: 'B', commodity: 'C' })).cancelled)
  state.write = false
  await assert.rejects(client.addShip({ ship: 'Cutlass Black', acquired: 'real' }), /lecture seule/)
  await assert.rejects(client.saveRoute({ origin: 'A', destination: 'B', commodity: 'C' }), /lecture seule/)
  assert.equal(calls.filter(isWrite).length, 0)
})

test('Star Fleet · un modèle ambigu ou une quantité fausse ne va pas jusqu’à la confirmation', async (t) => {
  const { client } = setup(t, { write: true }, () => [200, { items: [{ id: 1, name: 'Cutlass Black' }, { id: 2, name: 'Cutlass Red' }] }])
  assert.deepEqual((await client.addShip({ ship: 'Cutlass', acquired: 'real' })).models, ['Cutlass Black', 'Cutlass Red'])
  assert((await client.addShip({ ship: 'Cutlass Red', acquired: 'real', quantity: 500 })).error)
  assert((await client.addShip({ ship: 'Cutlass Red' })).error)
})

test('Star Fleet · ce qui est confirmé est exactement ce qui part, une seule fois', async (t) => {
  let shown
  const { client, calls } = setup(
    t, { write: true },
    (url) => (url.searchParams.get('action') === 'save_route' ? [201, { visibility: 'corpo' }] : [200, {}]),
    async (change) => ((shown = change), true)
  )
  const result = await client.saveRoute({
    origin: 'Area18', destination: 'Lorville', commodity: 'Laranite', scu: 96, buy_price: 10, visibility: 'corpo', notes: 'a\n\nb'
  })
  assert(result.ok && shown.announced)
  const sent = calls.filter(isWrite)
  assert.equal(sent.length, 1)
  assert.deepEqual(JSON.parse(sent[0].request.body), JSON.parse(JSON.stringify(shown.details)))
  assert.equal(shown.details.notes, 'a b')
  assert.match(confirmText(shown, 'fr').detail, /Visible par : toute ta corporation/)
  assert.match(confirmText(shown, 'en').detail, /Visible to: your whole corporation/)
})

test('Star Fleet · une route est privée si le partage n’est pas demandé', async (t) => {
  const { client, calls } = setup(t, { write: true }, () => [201, {}], async () => true)
  await client.saveRoute({ origin: 'A', destination: 'B', commodity: 'C' })
  assert.equal(JSON.parse(calls[0].request.body).visibility, 'private')
})

test('Star Fleet · un ajout sans réponse n’est pas rejoué', async (t) => {
  const { client, calls } = setup(t, { write: true }, () => { throw new Error('réseau') }, async () => true)
  await assert.rejects(client.saveRoute({ origin: 'A', destination: 'B', commodity: 'C' }), /peut-être passé/)
  assert.equal(calls.length, 1)
})

const hangar = [
  { fleet_id: 1, name: 'Cutlass Black', quantity: 3, via: 'real', custom_name: '', notes: 'LTI\nligne 2', owner: { is_self: true } },
  { fleet_id: 2, name: 'C2 Hercules', quantity: 1, via: 'real', custom_name: 'Atlas', owner: { is_self: true } },
  { fleet_id: 3, name: 'C2 Hercules', quantity: 1, via: 'ingame', custom_name: '', owner: { is_self: true } },
  { fleet_id: 9, name: 'Polaris', quantity: 1, via: 'real', owner: { is_self: false } }
]
const posts = (calls) => calls.filter(({ request }) => request.method === 'POST')
const body = ({ request }) => JSON.parse(request.body)

test('Star Fleet · modifier un vaisseau garde les autres champs et montre avant et après', async (t) => {
  let shown
  const { client, calls } = setup(t, { write: true }, () => [200, { entries: hangar }], async (c) => ((shown = c), true))
  assert((await client.updateShip({ ship: 'cutlass', quantity: 2 })).ok)
  assert.deepEqual(body(posts(calls)[0]), { fleet_id: 1, quantity: 2, acquired_via: 'real', custom_name: '', notes: 'LTI\nligne 2' })
  assert.equal(confirmText(shown, 'fr').detail, 'Vaisseau : Cutlass Black\nQuantité : 3 → 2')
  assert((await client.updateShip({ ship: 'cutlass', quantity: 0 })).error)
  assert((await client.updateShip({ ship: 'cutlass', quantity: 3 })).error)
  assert.equal(posts(calls).length, 1)
})

test('Star Fleet · retirer vise une seule ligne de son hangar, après confirmation', async (t) => {
  let answer = false
  let shown
  const { client, calls } = setup(t, { write: true }, () => [200, { entries: hangar }], async (c) => ((shown = c), answer))
  assert.equal((await client.removeShip({ ship: 'C2 Hercules' })).choices.length, 2)
  assert((await client.removeShip({ ship: 'Polaris' })).error)
  assert((await client.removeShip({ ship: '' })).error)
  assert((await client.removeShip({ ship: 'Atlas' })).cancelled)
  assert.equal(posts(calls).length, 0)
  assert.match(confirmText(shown, 'fr').detail, /définitive/)
  answer = true
  assert((await client.removeShip({ ship: 'C2 Hercules', current_acquired: 'ingame' })).ok)
  assert.deepEqual(body(posts(calls)[0]), { fleet_id: 3 })
})

test('Star Fleet · supprimer une route n’atteint jamais celle d’un autre membre', async (t) => {
  const route = { commodity: 'Laranite', origin: 'Area18', destination: 'Lorville', scu: 96, visibility: 'corpo' }
  let routes = [
    { ...route, id: 1, author: { user_id: 8, username: 'Autre' } },
    { ...route, id: 2, user_id: 8 },
    { ...route, id: 3, author: 'Masqué' }, // auteur inconnu : écartée
    { ...route, id: 4, visibility: 'private', user_id: 8 }
  ]
  const { client, calls } = setup(
    t, { write: true }, (url) => [200, url.pathname.endsWith('me.php') ? { user: { id: 2 } } : { routes }], async () => true
  )
  assert((await client.deleteRoute({ commodity: 'Laranite' })).error)
  assert((await client.deleteRoute({})).error)
  assert.equal(posts(calls).length, 0)
  routes = [...routes, { ...route, id: 5, user_id: 2 }, { ...route, id: 6, commodity: 'Or', visibility: 'private' }]
  assert.equal((await client.deleteRoute({ origin: 'Area18' })).choices.length, 2)
  assert((await client.deleteRoute({ commodity: 'laranite' })).ok)
  assert((await client.deleteRoute({ commodity: 'Or' })).ok)
  assert.deepEqual(posts(calls).map(body), [{ id: 5 }, { id: 6 }])
})

test('Star Fleet · une connexion en lecture seule ne change rien', async (t) => {
  const { client, calls } = setup(t, { write: false }, () => [200, { entries: hangar }])
  await assert.rejects(client.updateShip({ ship: 'Atlas', quantity: 2 }), /lecture seule/)
  await assert.rejects(client.removeShip({ ship: 'Atlas' }), /lecture seule/)
  await assert.rejects(client.deleteRoute({ commodity: 'Or' }), /lecture seule/)
  assert.equal(calls.length, 0)
})
