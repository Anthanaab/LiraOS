import test from 'node:test'
import assert from 'node:assert/strict'
import { createStarFleet, serverBase, slim } from '../src/main/starfleet-client.js'

// Serveur simulé : `reply(url, request)` renvoie [statut, corps].
function setup(t, session, reply) {
  const state = { server: 'https://flotte.test/v1', accessToken: 'a1', refreshToken: 'r1', ...session }
  const calls = []
  t.mock.method(globalThis, 'fetch', async (address, request) => {
    const url = new URL(address)
    calls.push({ url, request })
    const [status, body] = await reply(url, request)
    return Response.json({ ok: status < 400, ...body }, { status })
  })
  const client = createStarFleet({ load: () => ({ ...state }), save: (next) => Object.assign(state, next) })
  return { state, calls, client }
}

test('Star Fleet · l’adresse doit être en HTTPS et perd sa fin inutile', () => {
  assert.equal(serverBase(' https://flotte.test/api/v1/ '), 'https://flotte.test/api/v1')
  assert.equal(serverBase('https://flotte.test/api/v1/index.php?x=1'), 'https://flotte.test/api/v1')
  assert.throws(() => serverBase('http://flotte.test/api'), /https/)
  assert.throws(() => serverBase('flotte'), /invalide/)
})

test('Star Fleet · la connexion demande la lecture seule et n’enregistre pas le mot de passe', async (t) => {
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
