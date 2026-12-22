// Après npm run build, jeu fermé. Aucun accès au jeu, serveur synthétique obligatoire.
const { _electron, chromium } = require('playwright-core')
const grpc = require('@grpc/grpc-js')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const temp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'lira-cockpit-'))
const phrase = require('node:crypto').randomUUID()
const server = new grpc.Server()
const lights = 'v_test_landing_lights'
const encoded = Buffer.from([10, lights.length, ...Buffer.from(lights)])
let testModel = '',
  walking = 0,
  hitState = null,
  shieldFaces = null,
  shieldTotal = 0.5,
  lists = 0,
  taps = 0,
  actionResult = 1,
  interruptStream,
  frozen = false,
  fuel = 0.5,
  lightsOn = true
const rpc = (name) => ({
  path: '/sc.game.telemetry.v1.GameTelemetryService/' + name,
  requestStream: false,
  responseStream: name === 'TelemetryStream',
  requestDeserialize: (b) => b,
  responseSerialize: (b) => b
})
server.addService(
  { stream: rpc('TelemetryStream'), list: rpc('ListTriggerableActions'), tap: rpc('TriggerGameAction') },
  {
    stream(call) {
      let i = 0
      const t = setInterval(() => {
        if (frozen) return
        let b = Buffer.from('0a0208011a1212102801420c1a0a150000003f1d00000000', 'hex')
        if (shieldFaces) {
          const values = Buffer.alloc(4 * shieldFaces.length)
          shieldFaces.forEach((value, j) => values.writeFloatLE(value, j * 4))
          const header = Buffer.from([82, values.length + 7, 13, 0, 0, 0, 0, 18, values.length])
          header.writeFloatLE(shieldTotal, 3)
          const protection = Buffer.concat([header, values])
          b[5] += protection.length
          b[7] += protection.length
          b = Buffer.concat([b, protection])
        }
        if (hitState !== null) {
          const field = Buffer.from([58, 2, 72, hitState])
          b[5] += field.length
          b[7] += field.length
          b = Buffer.concat([b, field])
        }
        if (testModel) {
          const field = Buffer.from([18, testModel.length, ...Buffer.from(testModel)])
          b[5] += field.length
          b[7] += field.length
          b = Buffer.concat([b, field])
        }
        b.writeFloatLE(fuel, 15)
        b[9] = Number(lightsOn)
        // Bloc personnage synthétique seul. Pouls de 80 bpm et déplacement explicite.
        if (walking) b = Buffer.from([10, 2, 8, 1, 50, 11, 10, 5, 61, 0, 0, 160, 66, 18, 2, 8, walking])
        b[3] = ++i
        if (i < 128) call.write(b)
        else call.write(Buffer.concat([Buffer.from([10, 3, 8, 128 | (i & 127), i >> 7]), b.subarray(4)]))
      }, 200)
      interruptStream = () => {
        clearInterval(t)
        call.end()
      }
      call.on('cancelled', () => clearInterval(t))
    },
    list(call, cb) {
      lists++
      assert(call.metadata.get('authorization')[0] === 'Bearer ' + phrase)
      cb(null, Buffer.from([10, encoded.length, ...encoded]))
    },
    tap(call, cb) {
      assert(call.metadata.get('authorization')[0] === 'Bearer ' + phrase)
      assert.deepEqual(call.request, encoded)
      taps++
      cb(null, Buffer.from([8, actionResult]))
    }
  }
)
;(async () => {
  const { NETWORK_LIVE } = await import('../src/main/starcitizen/network.js')
  await new Promise((ok, fail) =>
    server.bindAsync('127.0.0.1:2942', grpc.ServerCredentials.createInsecure(), (err) =>
      err ? fail(err) : ok()
    )
  )
  fs.mkdirSync(path.join(temp, 'data'))
  fs.writeFileSync(
    path.join(temp, 'data', 'settings.json'),
    JSON.stringify({
      onboarded: true,
      sttPrefetched: true,
      personas: [
        { id: 'lira', name: 'Lira', voiceName: 'fr-FR-DeniseNeural', systemPrompt: 'persona-privé' },
        { id: 'nova', name: 'Nova', voiceName: 'test-2' }
      ],
      groups: [{ id: 'legacy', memberIds: ['lira'] }],
      activePersonaId: 'legacy',
      commands: [{ action: { type: 'key', value: 'N' } }],
      starCitizen: { usb: true, lan: true }
    })
  )
  const app = await _electron.launch({
    executablePath: require('electron'),
    args: [
      '--use-fake-device-for-media-stream',
      '--no-sandbox',
      '--disable-gpu',
      '--user-data-dir=' + temp,
      '.'
    ],
    timeout: 15000
  })
  try {
    const p = await app.firstWindow()
    p.setDefaultTimeout(6000)
    const click = (name) => p.getByRole('button', { name, exact: true }).click()
    assert.equal(await p.getByRole('button', { name: /Groupes/ }).count(), 0)
    await p.locator('textarea').first().waitFor()
    if (process.env.LIRA_TEST_CHARACTER === '1') {
      await click('Cockpit')
      const failures = []
      const windows = []
      for (const id of [1, 2]) {
        await p.getByLabel('Fenêtre du Deck').selectOption(String(id))
        const opened = app.waitForEvent('window', { timeout: 6000 })
        await click('Ouvrir Lira Deck ' + id + ' ↗')
        const screen = await opened
        screen.setDefaultTimeout(7500)
        screen.on('pageerror', (e) => failures.push(e.message))
        windows.push(screen)
      }
      const [one, two] = windows
      const hud = one.locator('#characterHud')
      await click('À pied')
      await hud.getByText('À pied', { exact: true }).waitFor()
      const wave = hud.locator('.bioWave')
      const effects = hud.locator('.bioVfx')
      await hud.locator('.bioWave[transform]').waitFor({ state: 'attached' })
      assert.ok(await wave.getAttribute('d'))
      await one.emulateMedia({ reducedMotion: 'no-preference' })
      await hud.locator('.bioVfx[aria-pressed="true"]').waitFor()
      const moving = await wave.getAttribute('transform')
      await one.waitForFunction(
        (old) => document.querySelector('.bioWave').getAttribute('transform') !== old,
        moving
      )
      await effects.click()
      await one.waitForTimeout(150)
      assert.equal(await effects.getAttribute('aria-pressed'), 'false')
      const stopped = await wave.getAttribute('transform')
      await one.waitForTimeout(200)
      assert.equal(await wave.getAttribute('transform'), stopped)
      assert.equal(await two.locator('.bioVfx').getAttribute('aria-pressed'), 'true')
      const secondHud = two.locator('#characterHud')
      const reopen = two.getByRole('button', { name: 'Personnage' })
      await two.locator('.bioClose').click()
      await reopen.waitFor()
      await two.waitForTimeout(800) // Deux cycles de lecture ne doivent pas rouvrir le HUD.
      assert.equal(await secondHud.isVisible(), false)
      assert.equal(await hud.isVisible(), true)
      await click('À pied')
      await secondHud.getByText('À pied', { exact: true }).waitFor()
      await two.keyboard.press('Escape')
      await reopen.waitFor()
      await click('EVA')
      await secondHud.getByText('EVA', { exact: true }).waitFor()
      await hud.getByText('EVA', { exact: true }).waitFor()
      await hud.getByText('Irrespirable').waitFor()
      await hud.locator('[data-id="pulse"] b').getByText('92').waitFor()
      await effects.click()
      await one.emulateMedia({ reducedMotion: 'reduce' })
      await hud.locator('.bioVfx:disabled[aria-pressed="false"]').waitFor()
      await one.emulateMedia({ reducedMotion: 'no-preference' })
      await hud.locator('.bioVfx[aria-pressed="true"]').waitFor()
      await hud.locator('.bioClose').click()
      await hud.waitFor({ state: 'hidden' })
      await click('En vol')
      await secondHud.waitFor({ state: 'hidden' })
      assert.equal(await one.evaluate(() => localStorage.getItem('lira-deck-personal-auto-1')), null)
      // Préférence désactivée sur le poste 2 dans une ancienne version.
      await two.evaluate(() => localStorage.setItem('lira-deck-personal-auto-2', 'off'))
      await two.reload()
      await two.locator('#pages button').first().waitFor()
      await click('À pied')
      await hud.getByText('À pied', { exact: true }).waitFor()
      await secondHud.getByText('À pied', { exact: true }).waitFor()
      await two.locator('.bioClose').click()
      await reopen.click()
      await secondHud.waitFor()
      assert.equal(await two.evaluate(() => localStorage.getItem('lira-deck-personal-auto-2')), 'off')
      await click('En vol')
      await hud.waitFor({ state: 'hidden' })
      await secondHud.waitFor({ state: 'hidden' })
      await p.getByLabel('Phrase de télémétrie').fill(phrase)
      testModel = 'Mustang'
      await click('Connecter au jeu')
      await p.getByText('Commandes actives', { exact: true }).first().waitFor()
      await one.locator('#pages button').nth(1).click()
      const current = await one.locator('#heading').innerText()
      walking = 1
      await hud.getByText('À pied', { exact: true }).waitFor()
      await hud.getByText('JEU LOCAL', { exact: true }).waitFor()
      await hud.locator('[data-id="pulse"] b').getByText('80').waitFor()
      assert.equal(await two.locator('#characterHud').isVisible(), false)
      assert.equal(await p.evaluate(async () => (await window.api.starCitizen.snapshot()).controls), null)
      await two.getByRole('button', { name: 'Personnage' }).click()
      walking = 2
      await two.locator('#characterHud').getByText('EVA', { exact: true }).waitFor()
      frozen = true
      await hud.waitFor({ state: 'hidden' })
      assert.equal(await hud.locator('[data-id="pulse"] b').textContent(), '—')
      assert.equal(await wave.getAttribute('d'), '')
      assert.equal(await wave.getAttribute('transform'), null)
      walking = 0
      frozen = false
      await p.getByText('Commandes actives', { exact: true }).first().waitFor()
      await two.locator('#characterHud').waitFor({ state: 'hidden' })
      assert.equal(await one.locator('#heading').innerText(), current)
      await click('Déconnecter')
      assert.equal(taps, 0)
      assert.deepEqual(failures, [])
      console.log('Personnage · relance, Échap, deux postes, préférence de jeu, EVA, gel, reprise, zéro action')
      return
    }
    if (process.env.LIRA_TEST_LIBRARY === '1') {
      const report = process.env.LIRA_SHOTS
      const failures = []
      const studio = p.locator('.studioShell')
      const frame = studio.frameLocator('iframe')
      const use = (name) => studio.getByRole('button', { name, exact: true }).click()
      const shot = async (label) => {
        if (!report) return
        await p.mouse.move(2, 2)
        await p.screenshot({ path: path.join(report, label + '.png') })
      }
      const book = (slot) =>
        p.evaluate(
          (n) => JSON.parse(localStorage.getItem('lira-deck-shared-v1-layout2-' + n + '-profiles')),
          slot
        )
      const resize = (width, height) =>
        app.evaluate(
          ({ BrowserWindow }, size) => {
            const main = BrowserWindow.getAllWindows().find(
              (w) => w.isVisible() && !w.webContents.getURL().includes('/deck/')
            )
            main.setContentSize(...size)
          },
          [width, height]
        )
      const open = async () => {
        await click('Éditeur de cockpits · Studio')
        await frame.locator('body.studio.editing').waitFor()
      }
      await click('Cockpit')
      await resize(1440, 880)
      const decks = []
      for (const slot of [2, 1]) {
        await p.getByLabel('Fenêtre du Deck').selectOption(String(slot))
        const opened = app.waitForEvent('window')
        await click('Ouvrir Lira Deck ' + slot + ' ↗')
        const screen = await opened
        decks[slot] = screen
        await screen.locator('#pages button').nth(slot).click()
      }
      for (const screen of [p, decks[1], decks[2]]) screen.on('pageerror', (e) => failures.push(e.message))
      await open()
      await use('Constructeurs')
      const cards = frame.locator('#minis article')
      await cards.first().waitFor()
      assert.equal(await cards.count(), 16)
      const original = await book(1)
      const other = await book(2)
      await shot('constructeurs')
      await frame.getByRole('button', { name: 'Aperçu de Drake · Console' }).click()
      assert.equal(await frame.locator('#incomingPages figure').count(), 4)
      await shot('apercu')
      await frame.locator('#discard').click()
      assert.deepEqual(await book(1), original)
      await use('Métiers')
      await frame.getByRole('button', { name: 'Installer Minage' }).waitFor()
      await shot('metiers')
      await frame.locator('#findShip').fill('recuperation')
      assert.equal(await frame.locator('#minis article:visible').count(), 1)
      await resize(1024, 768)
      await use('Constructeurs')
      const install = frame.getByRole('button', { name: 'Installer Drake · Console' })
      await install.waitFor()
      await shot('tablette')
      assert(await frame.locator('#fleet').evaluate((el) => el.scrollWidth <= el.clientWidth))
      // Un profil personnel homonyme ne vaut pas installation du modèle.
      await use('Mes cockpits')
      await frame.locator('#profileName').fill('Drake · Console')
      await frame.locator('#rename').click()
      await use('Constructeurs')
      await install.waitFor()
      const before = await book(1)
      await install.dblclick()
      await frame.locator('#fleetNotice').filter({ hasText: 'actif sur le cockpit 1' }).waitFor()
      await decks[1].locator('#pages button').filter({ hasText: 'Console' }).waitFor()
      const installed = await book(1)
      assert.deepEqual(installed.entries.slice(0, -1), before.entries)
      assert.equal(installed.active, before.entries.length)
      assert.doesNotMatch(JSON.stringify(installed.entries.at(-1)), /manualKey|gameAction|autoShip/)
      assert.deepEqual(await book(2), other)
      assert.equal(installed.entries.length, before.entries.length + 1)
      assert.equal(installed.entries.at(-1).name, 'Drake · Console (2)')
      await frame.locator('#profileName').fill('Mon transporteur')
      await frame.locator('#rename').click()
      await use('Constructeurs')
      const previous = frame.getByRole('button', { name: 'Déjà installé · Mon transporteur' })
      await previous.waitFor()
      assert(await previous.isDisabled())
      assert.equal((await book(1)).entries.length, installed.entries.length)
      await frame.getByRole('button', { name: 'Aperçu de Drake · Console' }).click()
      await frame.locator('#copyName').fill('Mon escorte')
      await frame.getByRole('button', { name: 'Installer une autre copie' }).click()
      await frame
        .locator('#savedProfiles button[aria-pressed=true]')
        .filter({ hasText: 'Mon escorte' })
        .waitFor()
      const multiple = await book(1)
      assert.equal(multiple.entries.length, installed.entries.length + 1)
      assert.notEqual(multiple.entries.at(-1).localId, multiple.entries.at(-2).localId)
      await use('Métiers')
      await frame.getByRole('button', { name: 'Installer Exploration' }).click()
      await decks[1].locator('#pages button').filter({ hasText: 'Exploration' }).waitFor()
      await resize(1440, 880)
      await frame
        .locator('#savedProfiles button[aria-pressed=true]')
        .filter({ hasText: 'Exploration' })
        .waitFor()
      await shot('mes-cockpits')
      await studio.locator('.rigControls summary').click()
      await frame.locator('#fleet[open]').waitFor({ state: 'detached' })
      await studio.locator('.rigPosts > div').last().waitFor()
      assert.equal(await studio.locator('.rigPosts > div').count(), 8)
      await studio.locator('.rigPosts > div').first().filter({ hasText: 'Exploration' }).waitFor()
      await use('Retour à l’éditeur')
      await use('Fermer')
      await open()
      await frame.locator('#pages button[aria-pressed=true]').filter({ hasText: 'Exploration' }).waitFor()
      await use('Constructeurs')
      await previous.waitFor()
      const origin = frame.getByRole('button', { name: 'Installer Origin · Opale' })
      // Conflit de stockage pendant la consultation, aucune copie fantôme.
      const saved = await book(1)
      saved.entries[0].name = 'Mise à jour externe'
      await p.evaluate(
        (book) => localStorage.setItem('lira-deck-shared-v1-layout2-1-profiles', JSON.stringify(book)),
        saved
      )
      await origin.click()
      await frame.locator('#fleetNotice').filter({ hasText: 'Ce profil a changé' }).waitFor()
      await use('Mes cockpits')
      assert.equal(await frame.locator('#savedProfiles button').count(), saved.entries.length)
      assert.deepEqual(await book(1), saved)
      assert.deepEqual(await book(2), other)
      assert.equal(taps, 0)
      assert.deepEqual(failures, [])
      console.log(
        'Bibliothèque · aperçus, installation directe, copie distincte, métiers, persistance, concurrence et second poste intact'
      )
      return
    }
    if (process.env.LIRA_TEST_PILOT === '1') {
      const report = process.env.LIRA_SHOTS
      await click('Cockpit')
      const pending = app.waitForEvent('window')
      await click('Ouvrir Lira Deck 1 ↗')
      const cockpit = await pending
      cockpit.setDefaultTimeout(6000)
      const failures = []
      for (const w of [p, cockpit]) w.on('pageerror', (e) => failures.push(e.message))
      await app.evaluate(({ BrowserWindow }) => {
        for (const window of BrowserWindow.getAllWindows())
          if (window.isVisible()) window.setContentSize(1440, 790)
      })
      const shot = async (window, name) => {
        if (!report) return
        await window.mouse.move(4, 4)
        await window.screenshot({ path: path.join(report, name + '.png') })
      }
      const studio = p.locator('.studioShell')
      const frame = studio.frameLocator('iframe')
      const book = () =>
        p.evaluate(() => JSON.parse(localStorage.getItem('lira-deck-shared-v1-layout2-1-profiles')))
      const use = async (name) => studio.getByRole('button', { name, exact: true }).click()
      const tab = async (i) => cockpit.locator('#pages button').nth(i).click()
      const train = cockpit.locator('#pads .pad').first()
      const position = async () => train.boundingBox()
      const open = async () => {
        await cockpit.locator('#profiles').click()
        await frame.locator('body.studio.editing').waitFor()
      }
      await open()
      await use('Métiers')
      const before = await book()
      await frame.locator('#minis button').filter({ hasText: 'Poste pilote' }).click()
      assert.equal(await frame.locator('#incomingPages figure').count(), 3)
      assert.deepEqual(await book(), before)
      await frame.locator('#install').click()
      await frame
        .locator('#savedProfiles button[aria-pressed=true]')
        .filter({ hasText: 'Poste pilote' })
        .waitFor()
      await use('Retour à l’éditeur')
      await frame.locator('#board[data-bezel=pilot]').waitFor()
      await use('Composer')
      await frame.locator('#sources button').filter({ hasText: 'Hologramme 3D' }).click()
      await frame.locator('#sources button').filter({ hasText: 'Réserves' }).click()
      await frame.locator('[data-screen="1"] .pilotBars').waitFor()
      await cockpit.locator('[data-screen="1"] .pilotBars').waitFor()
      await use('Annuler')
      await cockpit.locator('[data-screen="1"] .pilotHolo').waitFor()
      await frame.locator('[data-screen="1"] .pilotHolo').waitFor()
      await use('Tester')
      await frame.locator('#pages button').nth(1).click()
      await frame.locator('#pads .pad').first().click()
      await frame.locator('.pilotLine b').filter({ hasText: 'sorti' }).waitFor()
      await use('Retour à l’éditeur')
      await frame.locator('body.editing').waitFor()
      await shot(p, 'Studio')
      await frame.locator('#element').selectOption('0')
      await frame.getByPlaceholder('Identifiant API facultatif').fill(lights)
      await frame.getByRole('button', { name: 'Copier l’action vers Approche · Systèmes' }).click()
      await frame.locator('#element').selectOption('6')
      await frame.locator('.quickSlots summary').click()
      await frame.locator('.quickSlots select').nth(1).selectOption('20')
      await use('Composer')
      await frame.locator('#sources button').filter({ hasText: '+ Page Console' }).click()
      await frame.locator('#pads [data-mechanism=guard]').first().waitFor()
      assert.equal(await frame.locator('#pads [data-mechanism=dial]').count(), 2)
      await frame.locator('#pages button').first().click()
      await studio.locator('.studioApply:enabled').click()
      await studio.getByText(/Disposition enregistrée sur le poste/).waitFor()
      const linked = await book()
      const installed = linked.entries[linked.active].layout
      assert(installed.pages.slice(0, 3).every((row) => row[0].gameAction === lights))
      assert.equal(installed.pages[3][0].gameAction, undefined)
      assert.deepEqual(installed.details[0].screens[0].mfdKeys, [22, 20, 10])
      await use('Fermer')
      await cockpit.locator('#studioNotice').waitFor({ state: 'hidden' })
      await cockpit.evaluate(() => document.fonts.ready)
      await cockpit.waitForTimeout(500)
      await shot(cockpit, 'Vol')
      const pos = await position()
      await tab(1)
      assert.deepEqual(await position(), pos)
      await train.click()
      await cockpit.locator('.pilotLine b').filter({ hasText: 'sorti' }).waitFor()
      await cockpit.waitForTimeout(200)
      await shot(cockpit, 'Approche')
      await tab(2)
      assert.deepEqual(await position(), pos)
      assert.equal(await train.getAttribute('aria-pressed'), 'true')
      await cockpit.getByRole('button', { name: 'Impact', exact: true }).click()
      await cockpit.locator('.pilotBar b').filter({ hasText: '68' }).waitFor()
      await cockpit.waitForTimeout(210)
      await shot(cockpit, 'Systemes')
      await cockpit.locator('#impactEdge').waitFor({ state: 'hidden' })
      await tab(3)
      await cockpit.waitForTimeout(300)
      await shot(cockpit, 'Console')
      const cap = cockpit.locator('#pads .pad').first()
      const dial = cockpit.locator('#pads [data-mechanism=dial]').first()
      const switchOn = await cap.getAttribute('aria-pressed')
      await cap.click()
      await cockpit.locator('.openGuard').waitFor()
      assert.equal(await cap.getAttribute('aria-pressed'), switchOn)
      await cockpit.waitForTimeout(420)
      await shot(cockpit, 'Capot')
      await cap.click()
      assert.notEqual(await cap.getAttribute('aria-pressed'), switchOn)
      await dial.click({ position: { x: 12, y: 50 } })
      assert.equal(await dial.locator('kbd').textContent(), '4 / 10')
      await tab(0)
      await cockpit.locator('#quickNight').click()
      await cockpit.waitForTimeout(330)
      await shot(cockpit, 'Nuit')
      await cockpit.locator('#quickNight').click()
      const left = cockpit.locator('[data-screen="0"]')
      const quick = left.locator('.flightKeys button')
      assert.equal(await quick.nth(1).getAttribute('aria-label'), 'Ingénierie')
      await quick.nth(1).click()
      await cockpit.locator('[data-screen="0"][data-source="20"]').waitFor()
      await quick.first().click()
      await left.locator('.mfdMenu').click()
      await shot(cockpit, 'MFD')
      await cockpit.locator('#mfdTools input').press('ArrowLeft')
      await cockpit.locator('#mfdTools button').click()
      await cockpit.locator('#sources button').filter({ hasText: 'Réserves' }).click()
      await cockpit.reload()
      await cockpit.locator('[data-screen="0"] .pilotBars').waitFor()
      assert.deepEqual(
        (await book()).entries[1].layout.details[0].screens.map((s) => s.source),
        [23, 19, 22]
      )
      const savedLeft = (await book()).entries[1].layout.details[0].screens[0]
      assert.equal(savedLeft.brightness, 99)
      assert.equal(savedLeft.night, true)
      assert.deepEqual(savedLeft.mfdKeys, [22, 20, 10])
      assert.equal((await book()).entries[0].name, 'Standard')
      assert.equal(taps, 0)
      assert.deepEqual(failures, [])
      console.log(
        'Poste pilote · copie, échange, aperçu, annulation, test, vol, approche, impact et persistance OK'
      )
      return
    }
    if (process.env.LIRA_TEST_RIGS === '1') {
      await click('Cockpit')
      p.on('pageerror', (err) => console.error(err.message))
      const report = process.env.LIRA_SHOTS
      await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1060, 670))
      if (report) await p.screenshot({ path: report + '/accueil.png' })
      await p.getByLabel('Activer les actions API locales à la connexion').uncheck()
      await p.getByLabel('Phrase de télémétrie').fill(phrase)
      testModel = 'Mustang'
      await click('Connecter au jeu')
      await p.locator('.deck-banner').getByRole('button', { name: 'Activer les commandes' }).waitFor()
      const screens = []
      for (let i = 1; i <= 2; i++) {
        await p.getByLabel('Fenêtre du Deck').selectOption(String(i))
        const opened = app.waitForEvent('window', { timeout: 6000 })
        await click('Ouvrir Lira Deck ' + i + ' ↗')
        const deck = await opened
        deck.setDefaultTimeout(6000)
        screens.push(deck)
        deck.on('pageerror', (err) => console.error(err.message))
        await deck.locator('#source').waitFor({ state: 'hidden' })
        assert(await deck.locator('#edit').isHidden())
        await deck.locator('.shipname').filter({ hasText: 'Mustang' }).waitFor({ state: 'attached' })
        await deck.locator('#pages button').nth(i).click()
      }
      const studio = p.locator('.studioShell'),
        panel = studio.locator('.rigControls')
      const title = panel.getByLabel('Nom de la configuration')
      const settings = studio.getByLabel('Cadence maximale du cockpit')
      const openRigs = async () => {
        await click('Éditeur de cockpits · Studio')
        await studio.frameLocator('iframe').locator('body.studio.editing').waitFor()
        await panel.locator('summary').click()
      }
      const pressRig = (op) => panel.locator('[data-sc-scene=' + op + ']').click()
      const state = () => p.evaluate(() => window.api.starCitizen.scene({ op: 'list' }))
      const selectedPage = (deck, n) =>
        deck.locator('#pages button[aria-pressed=true]:nth-child(' + n + ')').waitFor()
      await screens[1].locator('#profiles').click()
      const frame = studio.frameLocator('iframe')
      await frame.locator('body.studio.editing').waitFor()
      await studio.getByText('Identifier 2').waitFor()
      await studio.locator('.studioFleet button>i').first().waitFor()
      assert.equal(await studio.locator('.studioFleet button>i:visible').count(), 8)
      await studio.getByText('Mes cockpits', { exact: true }).click()
      await frame.locator('#fleet[open]').waitFor()
      await frame.locator('#clone').click()
      await frame.locator('#profileName').fill('Navigation')
      await frame.locator('#rename').click()
      await frame.locator('#theme').selectOption('drake')
      await studio.getByText('Écran et rôle', { exact: true }).click()
      await frame.locator('#crew summary').click()
      await frame.locator('#role').selectOption('Ingénieur')
      await studio.getByText('Mes cockpits', { exact: true }).click()
      if (report) await p.screenshot({ path: report + '/profils.png' })
      await studio.getByText('Retour à l’éditeur').click()
      await studio
        .getByLabel('Profil du cockpit')
        .locator('option:checked')
        .filter({ hasText: 'Navigation' })
        .waitFor({ state: 'attached' })
      await screens[1].locator('html[data-theme=drake]').waitFor({ state: 'attached' })
      if (report) await p.screenshot({ path: report + '/studio.png' })
      await frame.getByLabel('Nom du bouton').fill('Test cockpit')
      await studio.locator('.studioApply:enabled').waitFor()
      await studio.getByText('Tester', { exact: true }).click()
      await frame.locator('#pads .pad').first().click()
      await frame.locator('#pages button').first().click()
      await frame.locator('.mfdMenu').first().click()
      await frame.locator('#sources').getByText('Atterrissage', { exact: true }).click()
      await frame.locator('.landing').first().waitFor()
      assert.equal(taps, 0)
      if (report) await p.screenshot({ path: report + '/tester.png' })
      await studio.getByText('Retour à l’éditeur').click()
      assert.equal(await frame.getByLabel('Nom du bouton').inputValue(), 'Test cockpit')
      await frame.locator('#pages button[aria-pressed=true]:nth-child(3)').waitFor()
      await studio.locator('.studioApply').click()
      await studio.getByText(/Disposition enregistrée sur le poste 2/).waitFor()
      await panel.locator('summary').click()
      await settings.selectOption('4')
      await title.fill('Poste Mustang')
      await pressRig('store')
      await panel.getByText('Associer à Mustang').click()
      await panel.getByText('Dissocier le vaisseau').waitFor()
      assert.equal((await state()).items[0].local, 2)
      if (process.env.LIRA_VESSEL_PNG) await p.screenshot({ path: process.env.LIRA_VESSEL_PNG })
      // Capture le fichier au clic sans lancer de téléchargement vers le dossier de l’utilisateur.
      await p.evaluate(() => {
        const save = HTMLAnchorElement.prototype.click
        HTMLAnchorElement.prototype.click = function () {
          if (this.download === 'Lira-Deck-Configuration.json') {
            window.rigFile = fetch(this.href).then((r) => r.text())
            HTMLAnchorElement.prototype.click = save
          } else save.call(this)
        }
      })
      await panel.getByText('Exporter', { exact: true }).click()
      const file = await p.evaluate(() => window.rigFile)
      assert.equal(JSON.parse(file).posts.length, 8)
      assert(!file.includes(phrase))
      await panel
        .locator('input[type=file]')
        .setInputFiles({ name: 'Exemple.json', mimeType: 'application/json', buffer: Buffer.from(file) })
      await pressRig('import')
      await panel
        .getByLabel('Configurations enregistrées')
        .locator('option:checked')
        .filter({ hasText: 'Configuration importée' })
        .waitFor({ state: 'attached' })
      assert.equal((await state()).items[1].model, null)
      await panel.getByLabel('Configurations enregistrées').selectOption({ index: 0 })
      await title.fill('Poste Vulture')
      await pressRig('copy')
      await panel
        .getByLabel('Configurations enregistrées')
        .locator('option:checked')
        .filter({ hasText: 'Poste Vulture' })
        .waitFor({ state: 'attached' })
      const original = (await state()).items
      assert(original[0].views.every((v, i) => v.profile !== original[2].views[i].profile))
      await pressRig('restore')
      await studio.getByText('Configuration rappelée sur les huit postes.').waitFor()
      await studio.getByText('Fermer', { exact: true }).click()
      testModel = 'Vulture'
      for (const deck of screens)
        await deck.locator('.shipname').filter({ hasText: 'Vulture' }).waitFor({ state: 'attached' })
      await screens[0].locator('#pages button').nth(3).click()
      await screens[1].locator('#pages button').first().click()
      await openRigs()
      await panel.getByLabel('Configurations enregistrées').selectOption({ label: 'Poste Vulture' })
      await settings.selectOption('8')
      await title.fill('Poste Vulture')
      await p.evaluate(() => {
        window.confirm = () => true
      })
      await pressRig('store')
      await studio.getByText('Les huit postes sont mémorisés.').waitFor()
      await panel.getByText('Associer à Vulture').click()
      await panel.getByText('Dissocier le vaisseau').waitFor()
      await studio.getByText('Fermer', { exact: true }).click()
      await click('Chat')
      for (const [model, first, second, hz] of [
        ['Mustang', 2, 3, 4],
        ['Vulture', 4, 1, 8]
      ]) {
        testModel = model
        await selectedPage(screens[0], first)
        await selectedPage(screens[1], second)
        const rig = (await state()).items.find((s) => s.model === model)
        const active = await p.evaluate(() =>
          Array.from({ length: 8 }, (_, i) => {
            const book = JSON.parse(
              localStorage.getItem('lira-deck-shared-v1-layout2-' + (i + 1) + '-profiles')
            )
            return book.entries[book.active].localId
          })
        )
        assert.deepEqual(
          active,
          rig.views.map((s) => s.profile)
        )
        assert.equal(await p.evaluate(() => Number(localStorage.getItem('lira-display-2-hz'))), hz)
      }
      assert.equal(taps, 0)
      assert.equal(lists, 0)
      await click('Cockpit')
      await click('Déconnecter')
      for (const win of screens)
        await win.locator('#commandStatus').filter({ hasText: 'Démonstration' }).waitFor()
      await screens[0].locator('.pad').first().click()
      await p.getByLabel('Phrase de télémétrie').fill(phrase)
      await click('Connecter au jeu')
      await screens[0].locator('.shipname').filter({ hasText: 'Vulture' }).waitFor({ state: 'attached' })
      await screens[1].locator('#commandStatus').filter({ hasText: 'Activer les actions' }).waitFor()
      await selectedPage(screens[1], 1)
      assert.equal(taps, 0)
      console.log(
        'Studio · export, import, copie de huit profils, Mustang et Vulture alternés depuis le chat · 2 fenêtres, 8 profils, 0 action'
      )
      return
    }

    const migrated = await p.evaluate(() => window.api.settings.get())
    assert.equal(migrated.groups, undefined)
    assert.equal(migrated.activePersonaId, 'lira')
    const mic = 'Control+Shift+F8'
    const voiceBar = p.getByRole('region', { name: 'Deck vocal', exact: true })
    const checkVoice = async (active) => {
      await voiceBar.getByText(active ? 'Activé' : 'Désactivé', { exact: true }).waitFor()
      assert.equal(await voiceBar.getAttribute('data-active'), String(active))
      if (!active)
        assert.equal(
          await p.evaluate(async () => (await window.api.starCitizen.voiceState()).voiceActive),
          false
        )
    }
    await checkVoice(false)
    await click('Gérer les phrases')
    await click('Réglages de la voix →')
    await app.evaluate(({ ipcMain }) => {
      ipcMain.removeHandler('tts:speak')
      globalThis.edgeCalls = 0
      ipcMain.handle('tts:speak', (_, clip) => {
        globalThis.edgeCalls++
        return { ok: false, error: 'Edge TTS a refusé la connexion (403).', fallbackText: clip.text }
      })
    })
    await p.evaluate(() => {
      window.testVoices = [{ name: 'Cloud', lang: 'fr-FR', localService: false }]
      window.heard = []
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          getVoices: () => window.testVoices,
          speak: (utterance) => {
            window.heard.push([utterance.voice.name, utterance.text, utterance.rate])
            queueMicrotask(() => utterance.onend())
          },
          cancel() {}
        }
      })
      Object.defineProperty(window, 'SpeechSynthesisUtterance', {
        configurable: true,
        value: class {
          constructor(text) {
            this.text = text
          }
        }
      })
    })
    await click('▶ Tester')
    await p
      .getByRole('alert')
      .filter({ hasText: /403.*Aucune voix locale/ })
      .waitFor()
    await p.evaluate(() => window.testVoices.push({ name: 'Locale', lang: 'fr-FR', localService: true }))
    await click('▶ Tester')
    await p
      .getByRole('status')
      .filter({ hasText: /Lecture locale avec Locale/ })
      .waitFor()
    assert.deepEqual(await p.evaluate(() => window.heard), [['Locale', 'Bonjour, voici ma voix.', 1]])
    const engine = p.getByLabel('Moteur de synthèse', { exact: true })
    await engine.selectOption('windows')
    const choice = p.getByLabel('Voix Windows', { exact: true })
    assert.equal(await choice.locator('option').count(), 2)
    await choice.selectOption('Locale')
    const rate = p.getByLabel('Débit de la voix Windows', { exact: true })
    await rate.press('ArrowLeft')
    await p.getByLabel('Phrase d’essai').selectOption('chat')
    await click('▶ Tester')
    await p.waitForFunction(() => window.heard.length === 2)
    assert.deepEqual(await p.evaluate(() => window.heard[1]), [
      'Locale',
      'Tu sais quoi ? On a encore le temps de faire un détour.',
      0.95
    ])
    await click('Enregistrer')
    await p.waitForFunction(async () => (await window.api.settings.get()).voice.engine === 'windows')
    if (process.env.LIRA_WINDOWS_SCREENSHOT)
      await p.locator('.settings-layout').screenshot({ path: process.env.LIRA_WINDOWS_SCREENSHOT })
    await click('Cockpit')
    const settingsAlerts = p.locator('.flight-announcements')
    await settingsAlerts.locator('summary').click()
    await settingsAlerts.getByLabel('Voix des annonces').selectOption('persona')
    assert.equal(await settingsAlerts.getByText('Préparer la voix').count(), 0)
    await settingsAlerts.getByRole('button', { name: 'Personnaliser · Hydrogène' }).click()
    const voiceEditor = p.getByRole('dialog')
    await voiceEditor.getByLabel('Texte à vérifier').fill('On fait le plein ?')
    await voiceEditor.getByRole('button', { name: 'Ajouter une variante' }).click()
    await settingsAlerts.getByRole('button', { name: 'Écouter la variante 1 · Hydrogène' }).click()
    await p.waitForFunction(() => window.heard.length === 3)
    assert.deepEqual(await p.evaluate(() => window.heard[2]), ['Locale', 'On fait le plein ?', 0.95])
    assert.equal(await app.evaluate(() => globalThis.edgeCalls), 2)
    await settingsAlerts.getByLabel('Style de Lira').selectOption('calm')
    const recharge = settingsAlerts.getByLabel('Recharge des boucliers', { exact: true })
    assert.equal(await recharge.isChecked(), false)
    await recharge.check()
    await settingsAlerts.getByRole('button', { name: 'Écouter · Recharge des boucliers' }).click()
    await p.waitForFunction(() => window.heard.length === 4)
    assert.deepEqual(await p.evaluate(() => window.heard[3]), [
      'Locale',
      'Les boucliers se rechargent.',
      0.95
    ])
    assert.equal(await app.evaluate(() => globalThis.edgeCalls), 2)
    await recharge.uncheck()
    await settingsAlerts.getByLabel('Voix des annonces').selectOption('local')
    await click('Réglages')
    await p.getByText('Voix', { exact: true }).first().click()
    assert.equal(await choice.inputValue(), 'Locale')
    await engine.selectOption('edge')
    assert(await p.getByRole('button', { name: '▶ Tester', exact: true }).isDisabled())
    await click('Enregistrer')
    await p.waitForFunction(async () => (await window.api.settings.get()).voice.engine === 'edge')
    console.log('Windows · débit, voix locale, essai de variante du persona, zéro appel Edge en mode Windows')
    await p.evaluate(() => {
      delete window.speechSynthesis
      delete window.SpeechSynthesisUtterance
    })
    console.log('Réglages voix · 403 simulé, exclusion de la voix distante, lecture locale')
    await p.getByText('Micro', { exact: true }).click()
    await click('Modifier')
    const capture = p.locator('input:focus').first()
    await capture.press(mic)
    await click('Enregistrer')
    await p.getByText(/Raccourci micro .* actif/).waitFor()
    assert.equal(await p.evaluate(async () => (await window.api.settings.get()).stt.globalKey), mic)
    assert(await app.evaluate(({ globalShortcut }, key) => globalShortcut.isRegistered(key), mic))
    await app.evaluate(({ ipcMain }) => {
      ipcMain.removeHandler('tts:speak')
      ipcMain.handle('tts:speak', (_, clip) => ({
        ok: true,
        dataUrl: 'data:audio/wav;base64,' + Buffer.from(clip.text).toString('base64')
      }))
    })
    // Keep audio capture/decoding real, substitute only Whisper's result.
    await p.evaluate(() => {
      window.whisperCalls = 0
      window.Worker = class {
        postMessage({ type, id, audio }) {
          window.whisperCalls++
          if (type === 'transcribe' && !audio?.length) throw Error('Missing audio')
          const respond = () =>
            this.onmessage({ data: { id, type: 'result', result: { text: window.spoken } } })
          if (type === 'transcribe' && window.hold) window.deliver = respond
          else queueMicrotask(respond)
        }
      }
    })
    await click('Commandes')
    const voice = p.getByRole('button', { name: 'Voix du jeu', exact: true })
    const cockpit = p.getByLabel('Cockpit à configurer')
    const binding = p.getByLabel('Action du jeu', { exact: true })
    const saveBinding = async (target) => {
      await binding.fill(target)
      await click('Enregistrer l’affectation')
      await p.getByText('Affectation enregistrée · aucun envoi au jeu').waitFor()
      assert.equal(taps, 0)
    }
    await cockpit.selectOption('2')
    const pageChoice = p.getByLabel('Page à configurer')
    await pageChoice.selectOption('1')
    await p.locator('.binding-item').nth(1).click()
    await saveBinding(lights)
    await click('Ajouter une phrase vocale ↗')
    assert.equal(await p.getByLabel('Action API', { exact: true }).inputValue(), lights)
    assert.equal(await p.getByLabel('Poste vocal').inputValue(), '2')
    await click('Boutons du cockpit')
    assert.equal(await pageChoice.inputValue(), '1')
    assert.equal(await binding.inputValue(), lights)
    await saveBinding('')
    await cockpit.selectOption('1')
    assert.equal(await binding.inputValue(), '')
    await voice.click()
    const spoken = 'Allume les phares'
    await p.getByLabel('Action API', { exact: true }).fill(lights)
    await p.getByLabel('Phrase vocale').fill(spoken)
    const variant = 'Active les feux'
    const dictateDraft = async (value, hold = false) => {
      await p.evaluate(
        ({ value, hold }) => {
          window.spoken = value
          window.hold = hold
          window.deliver = null
        },
        { value, hold }
      )
      await click('Dicter ma commande')
      await voiceEditor.getByRole('button', { name: 'Démarrer la dictée' }).click()
      const done = voiceEditor.getByRole('button', { name: 'Terminer la dictée' })
      await done.waitFor()
      await p.waitForTimeout(1250)
      await done.click()
      if (hold) await p.waitForFunction(() => !!window.deliver)
      else
        await p.waitForFunction(
          (expected) => document.querySelector('dialog.voice-entry input')?.value === expected,
          value
        )
    }
    await dictateDraft('Lira ' + variant, true)
    await voiceEditor.getByRole('button', { name: 'Annuler' }).click()
    await p.evaluate(() => {
      window.deliver()
      window.deliver = null
      window.hold = false
    })
    assert.equal(await p.getByLabel('Phrase vocale').inputValue(), spoken)
    assert.equal(await p.getByLabel('Autres formulations').inputValue(), '')
    await dictateDraft('Lira ' + variant)
    const addVariant = voiceEditor.getByRole('button', { name: 'Ajouter une variante' })
    assert(await addVariant.isDisabled())
    await voiceEditor.getByLabel('Texte à vérifier').fill(variant)
    if (process.env.LIRA_ENTRY_SCREENSHOT)
      await voiceEditor.screenshot({ path: process.env.LIRA_ENTRY_SCREENSHOT })
    await addVariant.click()
    assert.equal(await p.getByLabel('Autres formulations').inputValue(), variant)
    assert.equal(await p.evaluate(async () => (await window.api.starCitizen.voiceState()).voiceActive), false)
    assert.equal(taps, 0)
    console.log('Brouillon · dictée, annulation tardive, correction et ajout de variante sans action en jeu')
    await p.getByLabel('En cas d’acceptation').fill('Reçu capitaine.\nBien reçu.')
    await p.getByLabel('En cas de refus').fill('Manœuvre refusée.')
    for (const label of ['Poste vocal', 'Modifier le profil']) {
      const box = await p.getByLabel(label).boundingBox()
      assert(box.height >= 42)
    }
    if (process.env.LIRA_VOICE_SCREENSHOT) await p.screenshot({ path: process.env.LIRA_VOICE_SCREENSHOT })
    await click('Enregistrer la phrase')
    const download = path.join(temp, 'profil.json')
    await app.evaluate(
      ({ session }, file) => {
        globalThis.profileSaved = new Promise((resolve) => {
          session.defaultSession.once('will-download', (_, item) => {
            item.setSavePath(file)
            item.once('done', (_, state) => resolve(state))
          })
          setTimeout(() => resolve('timeout'), 10000)
        })
      },
      download
    )
    await click('Exporter le profil')
    assert.equal(await app.evaluate(() => globalThis.profileSaved), 'completed')
    assert.equal(JSON.parse(fs.readFileSync(download)).rows[0].aliases[0], variant)
    await p.getByLabel('Modifier le profil').selectOption('slot')
    await p.locator('input[type=file][accept=".json"]').first().setInputFiles(download)
    await click('Confirmer l’import')
    await p.getByText('Phrases enregistrées sur ce PC.').waitFor()
    await p.getByLabel('Modifier le profil').selectOption('common')
    await p.getByLabel('Essai écrit sans envoi').fill(spoken)
    await p.getByText(lights, { exact: true }).waitFor()
    await p.evaluate((text) => (window.spoken = text), spoken)
    await click('Tester au micro')
    const listen = p.getByText('Écoute en cours', { exact: true })
    await listen.waitFor()
    await p.waitForTimeout(1250)
    await click('Terminer le test')
    await p.getByText(/Essai · aucun envoi/).waitFor()
    const mode = async (value) => {
      await click('Réglages')
      await p.getByText('Micro', { exact: true }).click()
      await p.getByLabel('Mode du micro').selectOption(value)
      await click('Enregistrer')
      await p.waitForFunction(
        async (v) => (await window.api.settings.get()).stt.hold === (v === 'hold'),
        value
      )
      await click('Commandes')
      await voice.click()
    }
    await mode('hold')
    await click('Entraînement avec le personnage')
    await p.getByLabel('Essai écrit sans envoi').fill(variant + ', Lira !')
    await click('Écouter la réponse à l’essai écrit')
    await p.getByText(/Essai écrit · /).waitFor()
    assert.equal(taps, 0)
    await p.getByLabel('Simuler un refus').check()
    await p.evaluate((v) => (window.spoken = 'Lira, ' + v), variant)
    const holdButton = p.getByRole('button', { name: 'Maintenir pour tester' })
    await holdButton.hover()
    await p.mouse.down()
    await listen.waitFor()
    await p.waitForTimeout(1250)
    await p.mouse.up()
    await p.getByText(/Refus simulé/).waitFor()
    await p.getByText(/Entendu.*Active les feux.*ms/).waitFor()
    assert.equal(await p.evaluate(async () => (await window.api.starCitizen.voiceState()).voiceActive), false)
    await click('Quitter l’entraînement')
    await mode('toggle')
    assert.equal(taps, 0)
    await click('Cockpit')
    const banner = p.locator('.deck-banner')
    const idle = banner.getByText('En attente du jeu', { exact: true })
    const activate = banner.getByRole('button', { name: 'Activer les commandes' })
    const active = banner.getByText('Commandes actives', { exact: true })
    await idle.waitFor()
    if (process.env.LIRA_BANNER_SCREENSHOT)
      await banner.screenshot({ path: process.env.LIRA_BANNER_SCREENSHOT })
    assert.equal(await activate.count(), 0)
    assert(
      await p.evaluate(async () => {
        const a = window.api
        return (
          !(await a.command.run({ type: 'key', value: 'N' })).ok &&
          !(await a.command.run({ type: 'sc:deckTap' })).ok &&
          !(await a.settings.get()).commands.length &&
          !a.starCitizen.usbStart &&
          !a.starCitizen.deckTap &&
          !(await a.starCitizen.snapshot()).lan
        )
      })
    )
    const open = async (name) => {
      const win = app.waitForEvent('window', { timeout: 6000 })
      await click(name)
      const w = await win
      w.setDefaultTimeout(5000)
      w.on('pageerror', (e) => console.error(e.message))
      return w
    }
    // Le centre et le Deck restent ouverts sur deux pages indépendantes du cockpit 2.
    const windowChoice = p.getByLabel('Fenêtre du Deck')
    // Deux fenêtres ouvertes et aucun jeu. La synthèse reste en cours jusqu'à
    // son annulation explicite. Le micro Chromium utilise son périphérique fictif.
    const hostDeck = await open('Ouvrir Lira Deck 1 ↗')
    await windowChoice.selectOption('2')
    const auxDeck = await open('Ouvrir Lira Deck 2 ↗')
    // Le véritable Studio dans la fenêtre principale et deux Deck locaux.
    await click('Éditeur de cockpits · Studio')
    const studio = p.locator('.studioShell')
    const atelier = p.frameLocator('.studioShell iframe')
    const openEditor = async () => {
      await click('Éditeur de cockpits · Studio')
      await atelier.locator('body.studio.editing').waitFor()
    }
    const leaveEditor = async () => studio.getByRole('button', { name: 'Fermer', exact: true }).click()
    const saveStudio = async () => {
      await studio.locator('.studioApply:enabled').click()
      await studio.getByText(/Disposition enregistrée sur le poste/).waitFor()
    }
    const removeRig = async () => {
      await p.evaluate(() => {
        window.confirm = () => true
      })
      await studio.locator('[data-sc-scene=remove]').click()
      await studio.locator('[data-sc-scene=remove]').waitFor({ state: 'hidden' })
      await p.evaluate(() => {
        delete window.confirm
      })
    }
    const openActions = async () => {
      await click('Commandes')
      await click('Boutons du cockpit')
    }
    await atelier.locator('body.studio.editing').waitFor()
    assert.equal(await studio.locator('.studioFleet button').count(), 8)
    await p.waitForTimeout(200)
    assert(await studio.locator('.studioApply').isDisabled())
    assert(await auxDeck.locator('#studioNotice').isHidden())
    await studio.locator('.studioFleet img').first().waitFor()
    await studio.locator('.viewSizes summary').click()
    await studio.locator('.viewSizes section button:enabled').first().click()
    await atelier.locator('#resolution[open]').waitFor()
    assert.match(await atelier.locator('#resolution select').inputValue(), /^[0-9]+x[0-9]+$/)
    await atelier.locator('#closeResolution').click()
    await studio.getByText('Nuit · tous').click()
    assert(
      await p.evaluate(() =>
        Array.from({ length: 8 }, (_, i) => Number(localStorage.getItem('lira-display-' + (i + 1)))).every(
          (n) => n > 0 && n <= 35
        )
      )
    )
    await studio.getByText('Rétablir le jour').click()
    await studio.getByText('Identifier 2').click()
    await auxDeck.locator('#identifyDeck').waitFor()
    assert(await hostDeck.locator('#identifyDeck').isHidden())
    const name = atelier.getByLabel('Nom du bouton')
    const originalName = await name.inputValue()
    const beforeStudio = await p.evaluate(() =>
      localStorage.getItem('lira-deck-shared-v1-layout2-2-profiles')
    )
    await name.fill('TEST STUDIO')
    await auxDeck.getByText('TEST STUDIO', { exact: true }).first().waitFor()
    assert(await auxDeck.locator('#workspace').evaluate((e) => e.inert))
    assert(await hostDeck.locator('#studioNotice').isHidden())
    assert.equal(
      await p.evaluate(() => localStorage.getItem('lira-deck-shared-v1-layout2-2-profiles')),
      beforeStudio
    )
    await studio.getByText('Annuler', { exact: true }).click()
    await auxDeck.locator('#studioNotice').waitFor({ state: 'hidden' })
    await studio.getByText('Disposition précédente rétablie').waitFor()
    assert.equal(await name.inputValue(), originalName)
    await atelier.locator('#copyPad').click()
    await studio.locator('.studioFleet button').nth(7).click()
    await studio.getByText('Identifier 8').waitFor()
    await atelier.locator('body.studio.editing').waitFor()
    await atelier.locator('#pastePad:enabled').waitFor({ state: 'attached' })
    const marquee = atelier.locator('#pads .pad')
    const a = await marquee.first().boundingBox(),
      b = await marquee.nth(1).boundingBox()
    await p.keyboard.down('Shift')
    await p.mouse.move(a.x + a.width / 2, a.y + a.height / 3)
    await p.mouse.down()
    await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 4 })
    await p.mouse.up()
    await p.keyboard.up('Shift')
    assert.equal(await atelier.locator('.multiSelected').count(), 2)
    await atelier.locator('#join').click()
    assert.equal(await atelier.locator('#cluster').inputValue(), '1')
    await atelier.locator('#undo').click()
    await atelier
      .locator('#pads .pad')
      .nth(1)
      .click({ modifiers: ['Control'] })
    assert.equal(await atelier.locator('.multiSelected').count(), 2)
    await atelier.locator('[data-arrange=front]').click()
    await atelier.locator('#multi').click()
    const pair = atelier.locator('#pads .pad')
    const leftPad = await pair.nth(0).boundingBox()
    const right = await pair.nth(1).boundingBox()
    await p.mouse.move(leftPad.x + leftPad.width / 2, leftPad.y + leftPad.height / 2)
    await p.mouse.down()
    await p.mouse.move(leftPad.x + leftPad.width / 2 + 38, leftPad.y + leftPad.height / 2, { steps: 4 })
    await p.mouse.up()
    const shift = (await pair.nth(0).boundingBox()).x - leftPad.x
    assert(shift > 0 && Math.abs((await pair.nth(1).boundingBox()).x - right.x - shift) < 1)
    await atelier.locator('#undo').click()
    assert.equal((await pair.nth(0).boundingBox()).x, leftPad.x)
    await atelier.locator('#zoomLevel').selectOption('1.5')
    assert(await atelier.locator('main').evaluate((el) => el.scrollWidth > el.clientWidth))
    await atelier.locator('#zoomLevel').selectOption('1')
    await atelier.locator('#pages button').nth(2).click()
    await name.fill('BOUTON 8')
    await atelier.locator('#skin summary').click()
    await atelier.locator('#sound').selectOption('soft')
    await atelier.locator('#shape').selectOption('round')
    await atelier.locator('#styleName').fill('Poste test')
    await atelier.locator('#saveStyle').click()
    await atelier.locator('#shape').selectOption('industrial')
    await atelier.locator('#applyStyle').click()
    assert.equal(await atelier.locator('#shape').inputValue(), 'round')
    await atelier.locator('aside').evaluate((e) => (e.scrollTop = 0))
    if (process.env.LIRA_STUDIO_PNG) await p.screenshot({ path: process.env.LIRA_STUDIO_PNG })
    await studio.locator('.studioApply').click()
    await studio.getByText(/Disposition enregistrée sur le poste 8/).waitFor()
    const eight = await p.evaluate(
      () => JSON.parse(localStorage.getItem('lira-deck-shared-v1-layout2-8-profiles')).entries[0]
    )
    assert.equal(eight.last, 2)
    assert.equal(eight.layout.pages[2][0].shape, 'round')
    assert.equal(eight.layout.pages[2][0].label, 'BOUTON 8')
    assert(eight.layout.details[0].boxes[0].z > 2)
    assert.equal(eight.layout.pages[2][0].sound, 'soft')
    await atelier.locator('#historyStatus').click()
    await atelier.locator('#historyList button').filter({ hasText: 'Restaurer' }).first().click()
    assert.notEqual(await name.inputValue(), 'BOUTON 8')
    await studio.locator('.studioApply:enabled').waitFor()
    await studio.getByText('Annuler', { exact: true }).click()
    await studio.getByText('Disposition précédente rétablie').waitFor()
    assert.equal(await name.inputValue(), 'BOUTON 8')
    await name.fill('BROUILLON')
    await atelier.locator('#historyStatus').filter({ hasText: 'Brouillon enregistré' }).waitFor()
    await atelier.locator('body').evaluate(() => location.reload())
    await atelier.locator('#historyStatus').filter({ hasText: 'Brouillon local disponible' }).waitFor()
    await atelier.locator('#historyStatus').click()
    await atelier.locator('#historyList button').filter({ hasText: 'Reprendre' }).click()
    assert.equal(await name.inputValue(), 'BROUILLON')
    await studio.locator('.studioApply:enabled').waitFor()
    await studio.getByText('Annuler', { exact: true }).click()
    await studio.getByText('Disposition précédente rétablie').waitFor()
    assert.equal(await name.inputValue(), 'BOUTON 8')
    await studio.locator('.rigControls summary').click()
    await studio.getByLabel('Nom de la configuration').fill('Cabine')
    await studio.getByText('Mémoriser', { exact: true }).click()
    await studio.getByText('Les huit postes sont mémorisés.').waitFor()
    if (process.env.LIRA_RIG_PNG) await p.screenshot({ path: process.env.LIRA_RIG_PNG })
    await studio.getByLabel('Cadence maximale du cockpit').selectOption('4')
    await studio.getByText('Rappeler', { exact: true }).click()
    await studio.getByText('Configuration rappelée sur les huit postes.').waitFor()
    assert.equal(await studio.getByLabel('Cadence maximale du cockpit').inputValue(), '0')
    await studio.getByText('Fermer', { exact: true }).click()
    await auxDeck.locator('.instrument').first().dblclick()
    await auxDeck.locator('#closeFocus').waitFor()
    await auxDeck.locator('#closeFocus').click()
    await p.evaluate(() => {
      const channel = new BroadcastChannel('lira-atelier-v1')
      channel.postMessage({ slot: 2, type: 'engineering' })
      channel.close()
    })
    await auxDeck.locator('.focusTile.engineering').waitFor()
    assert.equal(await hostDeck.locator('.focusTile').count(), 0)
    await auxDeck.locator('#closeFocus').click()
    assert.equal(taps, 0)
    console.log('Studio · aperçu, annulation et enregistrement isolés, zoom local OK')
    // Deux écrans en simulation et restitution du poste sans démarrer le partage.
    await auxDeck.locator('#pages button').nth(1).click()
    await click('Écrans et réseau')
    await click('Mes configurations')
    await studio.getByText('Cabine', { exact: true }).waitFor({ state: 'attached' })
    await removeRig()
    await studio.getByLabel('Nom de la configuration').fill('Postes test')
    await studio.locator('[data-sc-scene=store]').click()
    await studio.getByText('Les huit postes sont mémorisés.').waitFor()
    await studio.getByText(/2 fenêtres · 0 écrans réseau/).waitFor()
    assert.equal(
      await p.evaluate(() =>
        window.api.starCitizen.scene({ op: 'restore', name: 'Postes test' }).then(
          () => true,
          () => false
        )
      ),
      false
    )
    if (process.env.LIRA_SCENE_SCREENSHOT) await p.screenshot({ path: process.env.LIRA_SCENE_SCREENSHOT })
    await studio.locator('[data-sc-scene=restore]').click()
    await studio.getByText('Configuration rappelée sur les huit postes.').waitFor()
    await auxDeck.locator('#pages button[aria-pressed=true]:nth-child(2)').waitFor()
    await removeRig()
    await leaveEditor()
    await click('Poste de pilotage')
    await auxDeck.locator('#pages button').first().click()
    await auxDeck.locator('.mfdMenu').first().click()
    await auxDeck.locator('#sources').getByText('Atterrissage', { exact: true }).click()
    const landing = auxDeck.locator('.landing')
    await landing.getByText('en sortie', { exact: true }).waitFor({ timeout: 16000 })
    assert.match(await landing.innerText(), /1250 m/)
    assert.match(await landing.innerText(), /12 m/)
    if (process.env.LIRA_LANDING_SCREENSHOT)
      await auxDeck.screenshot({ path: process.env.LIRA_LANDING_SCREENSHOT })
    await landing.getByText('sorti', { exact: true }).waitFor()
    await landing.locator('.proximity').waitFor({ state: 'hidden' })
    assert.equal(await landing.locator('b').nth(1).textContent(), '—')
    assert.notEqual(await landing.locator('.phase').textContent(), 'Posé')
    await landing.getByText('Posé', { exact: true }).waitFor()
    await auxDeck.locator('.mfdMenu').first().click()
    await auxDeck.locator('#sources').getByText('Hydrogène', { exact: true }).click()
    await auxDeck.locator('#profiles').click()
    await studio.getByText('Écran et rôle', { exact: true }).click()
    await atelier.locator('#displayOptions summary').click()
    await atelier.locator('#intensity').fill('0')
    await atelier.locator('#followPower').check()
    await studio.getByText('Retour à l’éditeur', { exact: true }).click()
    await leaveEditor()
    await auxDeck.locator('.mfdMenu').first().click()
    await auxDeck.locator('#sources').getByText('Alimentation', { exact: true }).click()
    await auxDeck.locator('[data-circuit=reactors]').first().click()
    await auxDeck.locator('#hud.standby').waitFor({ state: 'attached' })
    await auxDeck.locator('#resumeDemo').click()
    await auxDeck.locator('#hud.standby').waitFor({ state: 'detached' })
    await auxDeck.locator('.mfdMenu').first().click()
    await auxDeck.locator('#sources').getByText('Hydrogène', { exact: true }).click()
    assert.equal(taps, 0)
    console.log('Simulation · deux postes rappelés, affichage radar, perte du radar et contact distinct')

    for (const view of [p, hostDeck, auxDeck])
      await view.evaluate(() => {
        window.timeline = []
        Object.defineProperty(window, 'speechSynthesis', {
          configurable: true,
          value: {
            getVoices: () => [
              { name: 'Externe', lang: 'fr-FR', localService: false },
              { name: 'Locale', lang: 'fr-FR', localService: true }
            ],
            speak(line) {
              window.timeline.push([line.voice.name, line.text])
              this.line = line
            },
            cancel() {
              if (this.line) {
                window.timeline.push('annulation')
                this.line.onend?.()
                this.line = null
              }
            }
          }
        })
        Object.defineProperty(window, 'SpeechSynthesisUtterance', {
          configurable: true,
          value: class {
            constructor(text) {
              this.text = text
            }
          }
        })
      })
    await p.evaluate(() => {
      const devices = navigator.mediaDevices
      const get = devices.getUserMedia.bind(devices)
      devices.getUserMedia = (options) => {
        window.timeline.push('micro')
        return get(options)
      }
    })
    await p.evaluate((text) => {
      window.spoken = text
    }, spoken)
    for (const cancel of [true, false]) {
      await p.locator('.flight-announcements summary').click()
      await click('Essayer la voix locale')
      await p.waitForFunction(() => window.speechSynthesis.line)
      await click('Commandes')
      await voice.click()
      await click('Tester au micro')
      await listen.waitFor()
      await hostDeck.waitForFunction(async () => (await window.liraDeck.read()).mic)
      if (cancel) await click('Annuler l’écoute')
      else {
        await p.waitForTimeout(1250)
        await click('Terminer le test')
        await p.getByText(/Essai · aucun envoi/).waitFor()
      }
      await auxDeck.waitForFunction(async () => !(await window.liraDeck.read()).mic)
      await click('Cockpit')
      await p.waitForTimeout(600)
      const event = [['Locale', 'Hydrogène à 15 %.'], 'annulation', 'micro']
      assert.deepEqual(await p.evaluate(() => window.timeline), cancel ? event : [...event, ...event])
      for (const win of [hostDeck, auxDeck]) assert.deepEqual(await win.evaluate(() => window.timeline), [])
      assert.equal(taps, 0)
    }
    // Préparation explicite hors jeu, puis choix des extraits sur le PC hôte.
    // Ne jamais laisser ce test appeler le service Edge ni utiliser le vrai micro.
    await app.evaluate(({ ipcMain }) => {
      globalThis.preflight = []
      // Un WAV PCM silencieux de 100 ms pour exercer le décodeur audio Chromium.
      const wav = Buffer.alloc(844, 128)
      Buffer.from(
        '524946464403000057415645666d74201000000001000100401f0000401f0000010008006461746120030000',
        'hex'
      ).copy(wav)
      globalThis.alertWave = 'data:audio/wav;base64,' + wav.toString('base64')
      globalThis.refuse = true
      ipcMain.removeHandler('tts:speak')
      ipcMain.handle('tts:speak', (_, clip) => {
        globalThis.preflight.push(clip)
        if (globalThis.refuse) return { ok: false, error: '403', fallbackText: clip.text }
        return { ok: true, dataUrl: globalThis.alertWave }
      })
    })
    const announcements = p.locator('.flight-announcements')
    const openAlerts = () => announcements.locator('summary').click()
    const narrator = announcements.getByLabel('Voix des annonces')
    await openAlerts()
    await narrator.selectOption('persona')
    await announcements.getByLabel('Style de Lira').selectOption('officer')
    const line = 'Une escale, Commandant ?'
    await announcements.getByLabel('Réplique · Carburant quantique').fill(line)
    assert.equal(await app.evaluate(() => globalThis.preflight.length), 0)
    await click('Préparer la voix')
    await announcements.getByText(/403/).waitFor()
    assert.equal(await app.evaluate(() => globalThis.preflight.length), 1)
    await app.evaluate(() => {
      globalThis.preflight = []
      globalThis.refuse = false
    })
    await click('Préparer la voix')
    const readyVoice = announcements.getByText('Voix prête · Lira')
    await readyVoice.waitFor()
    const prepared = await app.evaluate(() => globalThis.preflight)
    assert.equal(prepared.length, 10)
    assert(prepared.some((c) => c.text === 'On fait le plein ?'))
    assert(prepared.every((c) => c.voice === 'fr-FR-DeniseNeural' && !/persona-privé|%|\d/.test(c.text)))
    assert(prepared.some((c) => c.text === line))
    if (process.env.LIRA_ALERTS_SCREENSHOT)
      await announcements.screenshot({ path: process.env.LIRA_ALERTS_SCREENSHOT })
    const fakeAudio = () =>
      p.evaluate(() => {
        window.oldAudio = window.Audio
        window.Audio = class {
          constructor(src) {
            this.src = src
          }
          play() {
            window.timeline.push(this.src)
            return Promise.resolve()
          }
          pause() {
            window.timeline.push('pause')
          }
          removeAttribute() {}
        }
      })
    await fakeAudio()
    await p.evaluate(() => {
      window.timeline = []
    })
    await announcements.getByLabel('Écouter · Carburant quantique').click()
    await click('Commandes')
    await voice.click()
    await click('Tester au micro')
    await listen.waitFor()
    await click('Annuler l’écoute')
    await auxDeck.waitForFunction(async () => !(await window.liraDeck.read()).mic)
    const clipUrl = await app.evaluate(() => globalThis.alertWave)
    await p.waitForTimeout(600)
    assert.deepEqual(await p.evaluate(() => window.timeline), [clipUrl, 'pause', 'micro'])
    for (const win of [hostDeck, auxDeck]) assert.deepEqual(await win.evaluate(() => window.timeline), [])
    await p.evaluate(() => {
      window.Audio = window.oldAudio
    })
    const switchPersona = async (id) => {
      await click('Chat')
      await p.locator('select:has(option[value="nova"])').selectOption(id)
      await p.waitForFunction(
        async (expected) => (await window.api.settings.get()).activePersonaId === expected,
        id
      )
      await click('Cockpit')
      await openAlerts()
    }
    await switchPersona('nova')
    assert.equal(await narrator.inputValue(), 'local')
    await narrator.selectOption('persona')
    assert.equal(await announcements.getByLabel('Style de Nova').inputValue(), 'friendly')
    await switchPersona('lira')
    await readyVoice.waitFor()
    assert.equal(await announcements.getByLabel('Réplique · Carburant quantique').inputValue(), line)
    await narrator.selectOption('local')
    assert.equal(await app.evaluate(() => globalThis.preflight.length), 10)
    console.log(
      'Persona · styles séparés, refus 403, préparation unique, restauration du cache et coupure avant micro'
    )
    await p.evaluate(() => {
      delete navigator.mediaDevices.getUserMedia
      delete window.speechSynthesis
      delete window.SpeechSynthesisUtterance
    })
    await hostDeck.close()
    await auxDeck.close()
    console.log(
      'Annonce locale unique avec deux cockpits · coupure avant micro, aucune reprise après annulation ou arrêt'
    )
    await windowChoice.selectOption('2')
    await openEditor()
    const editor = atelier
    const selectedButton = p.locator('.binding-item[aria-pressed=true]')
    await editor.locator('#pages button').nth(2).click()
    await editor.locator('#element').selectOption('2')
    await editor.getByLabel('Nom du bouton').fill('Scan avant')
    await editor.getByLabel('Action du jeu').fill(lights)
    await editor.locator('#pageName').fill('Approche')
    await editor.locator('#element').selectOption('0')
    await editor.locator('#deletePad').click()
    await editor.locator('#pages button').first().click()
    await saveStudio()
    await leaveEditor()
    await openActions()
    await cockpit.selectOption('2')
    await pageChoice.selectOption('2')
    assert.match(await pageChoice.locator('option:checked').innerText(), /Approche/)
    const search = p.getByLabel('Rechercher un bouton')
    await search.fill('scan')
    await p.locator('.binding-item').click()
    await selectedButton.filter({ hasText: 'Scan avant' }).waitFor()
    assert.equal(await binding.inputValue(), lights)
    await search.fill('')
    assert.equal(await p.locator('.binding-item').nth(1).getAttribute('aria-pressed'), 'true')
    await click('Cockpit')
    await openEditor()
    await editor.locator('#pages button').nth(2).click()
    await editor.locator('#element').selectOption('1')
    await editor.locator('#deletePad').click()
    await saveStudio()
    await leaveEditor()
    await openActions()
    await cockpit.selectOption('2')
    await pageChoice.selectOption('2')
    await p.locator('.binding-item').nth(1).click()
    await selectedButton.filter({ hasText: 'Décollage' }).waitFor()
    assert.equal(await binding.inputValue(), '')
    assert.equal(taps, 0)
    await click('Cockpit')
    await windowChoice.selectOption('1')
    console.log('Centre et Studio · renommage et suppression sans transférer l’action au bouton voisin')
    await openEditor()
    const offline = atelier
    const options = offline.locator('#panelMenu')
    const centerMfd = offline.locator('#hud [data-screen="2"]')
    await centerMfd.click({ button: 'right' })
    await options.getByRole('button', { name: 'Supprimer', exact: true }).click()
    assert.equal(await offline.locator('#hud .instrument').count(), 2)
    await offline.locator('#undo').click()
    assert.equal(await offline.locator('#hud .instrument').count(), 3)
    await centerMfd.click({ button: 'right' })
    await options.getByRole('button', { name: 'Verrouiller la position', exact: true }).click()
    await centerMfd.click({ button: 'right' })
    assert(await options.getByRole('button', { name: 'Supprimer', exact: true }).isDisabled())
    await p.keyboard.press('Escape')
    await offline.locator('#undo').click()
    await offline.locator('#element').selectOption('0')
    console.log('Options · suppression du MFD central, annulation et protection des panneaux verrouillés')
    const action = offline.getByLabel('Action du jeu')
    if (await offline.locator('#arrangement:not([open])').count())
      await offline.locator('#arrangement summary').click()
    await offline.locator('#cluster').selectOption('2')
    await offline.locator('#element').selectOption('1')
    await offline.locator('#cluster').selectOption('2')
    assert.equal(await offline.locator('#pads .linked').count(), 1)
    const pads = offline.locator('#pads .pad')
    const left = () => pads.evaluateAll((items) => items.map((item) => parseFloat(item.style.left)))
    const beforeDrag = await left()
    const firstBox = await pads.first().boundingBox()
    await pads.first().hover()
    await p.mouse.down()
    await p.mouse.move(firstBox.x + firstBox.width * 0.9, firstBox.y + firstBox.height / 2, {
      steps: 5
    })
    await p.mouse.up()
    const afterDrag = await left()
    assert(afterDrag[0] > beforeDrag[0])
    assert(Math.abs(afterDrag[1] - beforeDrag[1] - (afterDrag[0] - beforeDrag[0])) < 0.01)
    assert.equal(afterDrag[2], beforeDrag[2])
    await offline.locator('#portrait').click()
    await offline.locator('#bezel').selectOption('corners')
    assert.equal(await offline.locator('#board').getAttribute('data-bezel'), 'corners')
    await offline.locator('#undo').click()
    assert.equal(await offline.locator('#board').getAttribute('data-bezel'), 'standard')
    await offline.locator('#redo').click()
    await offline.locator('#wide').click()
    await offline.locator('#previewPage').click()
    await offline.getByLabel('Résolution du panneau').selectOption('800x1280')
    assert.equal(await offline.locator('.previewHost #board').evaluate((el) => el.offsetWidth), 800)
    assert.equal(await offline.locator('.previewHost .instrument').count(), 3)
    await offline.locator('#closeResolution').click()
    await offline.locator('#positionLock').click()
    assert.ok(await offline.locator('#wide').isDisabled())
    assert.equal(await offline.locator('#board .fixedTile .grip').count(), 0)
    await offline.locator('#positionLock').click()

    await offline.locator('#arrangement summary').click()
    await offline.locator('#library summary').click()
    const library = offline.locator('#instruments')
    const firstMfd = offline.locator('#hud .instrument').first()
    await offline.locator('#element').selectOption('6')
    for (const text of ['Navigation', 'Maintenance', 'Chronomètre', 'Communications']) {
      await library.getByText(text, { exact: true }).click()
      await firstMfd.getByText(text, { exact: true }).waitFor()
    }
    await library.getByText('Atterrissage', { exact: true }).click()
    await offline.locator('#copyPad').click()
    await offline.locator('#pages button').nth(1).click()
    await offline.locator('#pastePad').click()
    await offline.locator('#targetChoices button').nth(1).click()
    await offline.locator('#hud [data-screen="1"] .landing').waitFor()
    await offline.locator('#duplicatePad').click()
    await offline.locator('#targetChoices button').last().click()
    assert.equal(await offline.locator('#hud .landing').count(), 2)
    assert.equal(await offline.locator('#hud .instrument').count(), 4)
    await offline.locator('#pages button').first().click()
    await offline.locator('#element').selectOption('6')
    console.log('Atelier · aperçu portrait, verrouillage, copie du MFD entre pages et duplication')
    await library.getByText('Hydrogène', { exact: true }).click()
    await offline.locator('#library summary').click()
    await studio.getByText('Annuler', { exact: true }).click()
    await studio.getByText('Disposition précédente rétablie').waitFor()
    await offline.locator('#element').selectOption('1')
    assert.equal(await action.inputValue(), '')
    await offline.locator('#copyPad').click()
    await offline.locator('#pastePad').click()
    assert.equal(await offline.locator('#pads .pad').count(), 7)
    await offline.locator('#duplicatePad').click()
    assert.equal(await offline.locator('#pads .pad').count(), 8)
    await offline.locator('#deletePad').click()
    await offline.locator('#deletePad').click()
    assert.equal(await offline.locator('#pads .pad').count(), 6)
    await offline.locator('#element').selectOption('1')
    assert.equal(await offline.locator('.symbols button').count(), 36)
    await offline.getByLabel('Actif', { exact: true }).fill('#ee9900')
    await offline.locator('#tryPage').click()
    const sample = offline.locator('#trials article').nth(1)
    await sample.getByText('Essayer').click()
    assert.match(await offline.locator('#result').innerText(), /Sans affectation · Aucun envoi/)
    await sample.getByText('Voyant · —').click()
    await sample.getByText('Voyant · ON').waitFor()
    await offline.locator('#leaveBench').click()
    await offline.locator('#element').selectOption('6')
    await offline.getByLabel('Luminosité de cet instrument').fill('65')
    assert.equal(
      await offline
        .locator('[data-screen="0"]')
        .first()
        .evaluate((el) => el.style.filter),
      'brightness(65%)'
    )
    await offline.locator('#element').selectOption('1')
    await saveStudio()
    assert.equal(await offline.locator('body').evaluate(() => !!window.liraDeck), false)
    await offline.locator('#addScreen').click()
    await offline.locator('#hud .diagnostic').waitFor()
    if (await offline.locator('#arrangement:not([open])').count())
      await offline.locator('#arrangement summary').click()
    await offline.locator('#bezel').selectOption('physical')
    await saveStudio()
    await leaveEditor()
    const pilotView = await open('Ouvrir Lira Deck 1 ↗')
    await pilotView.locator('#commandStatus').filter({ hasText: 'Démonstration' }).waitFor()
    const extra = pilotView.locator('#hud [data-screen="3"]')
    await extra.getByLabel('Jour ou nuit').click()
    assert.match(await extra.getAttribute('style'), /brightness\(40%\)/)
    await extra.getByLabel('Jour ou nuit').click()
    await extra.getByLabel('MFD suivant').click()
    await extra.getByLabel(/Changer MFD 4 · Hologramme 3D/).waitFor()
    await extra.getByLabel('MFD suivant').click()
    await extra.getByLabel(/Changer MFD 4 · Ingénierie/).waitFor()
    await extra.locator('.trendBar').waitFor({ state: 'attached' })
    await extra.getByLabel('MFD suivant').click()
    await extra.getByLabel(/Changer MFD 4 · Boîte noire/).waitFor()
    await extra.locator('.trendFooter input').waitFor({ state: 'attached' })
    await extra.getByLabel('MFD suivant').click()
    for (const name of ['Instruments de vol', 'Réserves', 'Intégrité']) {
      await extra.getByLabel('Changer MFD 4 · ' + name).waitFor()
      await extra.locator('.pilotMeter').waitFor()
      await extra.getByLabel('MFD suivant').click()
    }
    await extra.getByLabel(/Changer MFD 4 · Hydrogène/).click()
    await pilotView.locator('#sources').getByText('Checklist', { exact: true }).click()
    await extra.getByText(/Démarrage/).click()
    await extra.getByText(/Autorisation reçue/).click()
    assert.match(await extra.innerText(), /✓ Autorisation reçue/i)
    assert.equal(taps, 0)
    console.log('MFD supplémentaire · diagnostic, touches physiques, nuit et checklist hors jeu')
    await pilotView.locator('.mfdMenu').first().click()
    await pilotView.locator('#sources').getByText('Trajectoire').click()
    await pilotView.locator('.trajectory .phase').filter({ hasText: 'MONTÉE' }).waitFor()
    await pilotView.locator('.trajectory .slope').filter({ hasText: '+1,4°' }).waitFor()
    await pilotView.locator('.mfdMenu').first().click()
    await pilotView.locator('#sources').getByText('Hydrogène').click()
    await pilotView.locator('#profiles').click()
    await studio.getByText('Transférer', { exact: true }).click()
    const archive = path.join(temp, 'cockpit.json')
    await app.evaluate(
      ({ session }, file) =>
        session.defaultSession.once('will-download', (_, item) => item.setSavePath(file)) && true,
      archive
    )
    await offline.locator('#withImages').check()
    await offline.locator('#exportFile').click()
    for (let i = 0; i < 30 && !fs.existsSync(archive); i++) await p.waitForTimeout(100)
    const saved = JSON.parse(fs.readFileSync(archive))
    assert.equal(saved.format, 'lira-deck-2')
    assert.equal(saved.layout.details[0].extra[0].source, 9)
    assert.doesNotMatch(JSON.stringify(saved), /gameAction|manualKey|localId/)
    await offline.locator('#file').setInputFiles(archive)
    await offline.locator('#incoming').waitFor()
    await offline.locator('#discard').click()
    const imported = await offline.locator('body').evaluate(async () => {
      const { fresh, upgrade } = await import('./profiles.js')
      const layout = upgrade(fresh())
      layout.pages[0][0].gameAction = 'v_lights'
      return JSON.stringify({ format: 'lira-deck-1', name: 'Test import', layout })
    })
    await offline
      .locator('#file')
      .setInputFiles({ name: 'profil.json', mimeType: 'application/json', buffer: Buffer.from(imported) })
    await offline.locator('#incomingName').getByText('Test import').waitFor()
    assert.equal(await offline.locator('#incomingPages figure').count(), 4)
    await offline.locator('#discard').click()
    assert.equal(await offline.locator('#choose option').count(), 1)
    await studio.getByText('Écran et rôle', { exact: true }).click()
    await offline.locator('#displayOptions summary').click()
    await offline.locator('#accent').fill('#fe7722')
    assert.equal(
      await offline.locator('body').evaluate(() => document.documentElement.style.getPropertyValue('--cyan')),
      '#fe7722'
    )
    await offline.locator('#resetAccent').click()
    await offline.locator('#displayOptions summary').click()
    await studio.getByText('Mes cockpits', { exact: true }).click()
    await offline.locator('#autoProfiles').uncheck()
    await offline.locator('#autoProfiles').check()
    await offline.locator('#fromTemplate').click()
    await offline.getByRole('button', { name: 'Aperçu de Standard', exact: true }).click()
    assert.equal(await offline.locator('#choose option').count(), 1)
    await offline.locator('#discard').click()
    await offline.locator('#modelType').selectOption('ship')
    await offline.locator('#findShip').fill('400i')
    assert.equal(await offline.locator('#minis article:visible').count(), 1)
    await offline.locator('#findShip').fill('')
    await offline.locator('#minis button').filter({ hasText: 'Drake Vulture' }).click()
    await offline.locator('#linkNew').check()
    await offline.locator('#install').click()
    assert.match(await offline.locator('#profiles').innerText(), /Drake Vulture/)
    await offline.locator('#savedProfiles button').first().click()
    await studio.getByText('Métiers', { exact: true }).click()
    await offline.locator('#modelType').selectOption('career')
    await offline.getByRole('button', { name: 'Aperçu de Standard', exact: true }).click()
    await offline.locator('#copyName').fill('Standard')
    await offline.locator('#install').click()
    await offline.getByText('Choisis un nom différent pour cette copie.').waitFor()
    assert.equal(await offline.locator('#savedProfiles button').count(), 2)
    await offline.locator('#copyName').fill('Cargo test')
    await offline.locator('#install').click()
    assert.equal(await offline.locator('#savedProfiles button').count(), 3)
    await offline.locator('#savedProfiles button').last().filter({ hasText: 'Cargo test' }).waitFor()
    await studio.getByText('Retour à l’éditeur', { exact: true }).click()
    await studio
      .getByLabel('Profil du cockpit')
      .locator('option:checked')
      .filter({ hasText: 'Cargo test' })
      .waitFor({ state: 'attached' })
    await offline.locator('#pages button').nth(1).click()
    await offline.locator('#pageName').fill('Route cargo')
    await offline.getByLabel('Nom du bouton', { exact: true }).fill('Phares cargo')
    await saveStudio()
    await leaveEditor()
    await pilotView.locator('#pages button[aria-pressed=true]').filter({ hasText: 'Route cargo' }).waitFor()
    assert.match(await pilotView.locator('#pads .pad').first().textContent(), /Phares cargo/)
    await openActions()
    await cockpit.selectOption('1')
    const profileChoice = p.getByLabel('Profil du Deck')
    await profileChoice
      .locator('option:checked')
      .filter({ hasText: 'Cargo test' })
      .waitFor({ state: 'attached' })
    await pageChoice.selectOption('1')
    assert.match(await selectedButton.innerText(), /Phares cargo/)
    await pilotView.locator('#profiles').click()
    await studio.getByText('Mes cockpits', { exact: true }).click()
    await offline.locator('#fleet[open]').waitFor()
    assert.equal(await offline.locator('#savedProfiles button').count(), 3)
    await offline.locator('#savedProfiles button').first().click()
    await studio.getByText('Retour à l’éditeur', { exact: true }).click()
    await leaveEditor()
    await pilotView.locator('#pages button[aria-pressed=true]').filter({ hasText: /Vol/i }).waitFor()
    await pilotView.close()
    console.log('Profils communs · aperçu, copie métier, association vaisseau, retour au profil initial')
    await click('En vol')
    await p.getByText('72 %', { exact: true }).waitFor()
    assert.equal(await p.evaluate(() => window.api.starCitizen.lanStart('127.0.0.1')), null)
    await idle.waitFor()
    assert.equal(await activate.count(), 0)
    await openEditor()
    await atelier.locator('#element').selectOption('1')
    const savedKey = atelier.getByLabel('Action du jeu')
    assert.equal(await savedKey.inputValue(), '')
    await leaveEditor()
    await openEditor()
    await atelier.locator('#element').selectOption('1')
    assert.equal(await savedKey.inputValue(), '')
    await leaveEditor()
    assert.equal(taps, 0)
    await click('Écrans et réseau')
    const select = p.getByLabel('Écran des jauges')
    await select.selectOption({ index: 1 })
    await click('Poste de pilotage')
    const auto = p.getByLabel('Activer les actions API locales à la connexion')
    assert(await auto.isChecked())
    assert.equal(await p.evaluate(() => window.api.starCitizen.start('', false, true)), false)
    await auto.uncheck()
    await click('Chat')
    await click('Cockpit')
    assert.equal(await auto.isChecked(), false)
    await p.getByLabel('Phrase de télémétrie').fill(phrase)
    testModel = 'Mustang'
    await click('Connecter au jeu')
    await activate.waitFor()
    assert.equal(lists, 0)
    await openAlerts()
    await announcements.getByText('Personnaliser pour Mustang').click()
    await announcements.getByLabel('Annonce · Entrée à bord', { exact: true }).fill('Salut pilote.')
    await openAlerts()
    const vesselDeck = await open('Ouvrir Lira Deck 1 ↗')

    await vesselDeck.locator('.shipname').filter({ hasText: 'Mustang' }).waitFor({ state: 'attached' })
    await vesselDeck.locator('#pages button').nth(1).click()
    await click('Écrans et réseau')
    await p.evaluate(() => localStorage.setItem('lira-display-8-hz', '10'))
    await click('Mes configurations')
    await studio.getByLabel('Nom de la configuration').fill('Poste Mustang')
    await studio.locator('[data-sc-scene=store]').click()
    await studio.locator('[data-sc-scene=link]').click()
    await studio.locator('[data-sc-scene=unlink]').waitFor()
    await leaveEditor()
    await p.evaluate(() => localStorage.setItem('lira-display-8-hz', '4'))
    testModel = 'Vulture'
    await vesselDeck.locator('.shipname').filter({ hasText: 'Vulture' }).waitFor({ state: 'attached' })
    await vesselDeck.locator('#pages button').first().click()
    await click('Poste de pilotage')
    await openAlerts()
    await announcements.getByText('Personnaliser pour Vulture').waitFor()
    assert.notEqual(
      await announcements.getByLabel('Annonce · Entrée à bord', { exact: true }).inputValue(),
      'Salut pilote.'
    )
    testModel = 'Mustang'
    await announcements.getByText('Annonces de Mustang').waitFor()
    assert.equal(
      await announcements.getByLabel('Annonce · Entrée à bord', { exact: true }).inputValue(),
      'Salut pilote.'
    )
    await openAlerts()
    await vesselDeck.locator('#pages button[aria-pressed=true]:nth-child(2)').waitFor()
    await click('Écrans et réseau')
    assert.equal(await p.evaluate(() => localStorage.getItem('lira-display-8-hz')), '10')
    await click('Mes configurations')
    await studio.locator('[data-sc-scene=unlink]').click()
    await studio.locator('[data-sc-scene=link]').waitFor()
    await removeRig()
    await leaveEditor()
    await vesselDeck.locator('#pages button').first().click()
    await vesselDeck.close()
    await click('Poste de pilotage')
    assert.equal(taps, 0)
    assert.equal(lists, 0)
    console.log('Vaisseaux · Mustang → Vulture → Mustang, page et annonces restaurées sans action')
    testModel = ''
    await click('Déconnecter')
    await idle.waitFor()
    await auto.check()
    await p.getByLabel('Phrase de télémétrie').fill(phrase)
    await p.getByLabel('Phrase de télémétrie').press('Enter')
    await p.getByText('50 %', { exact: true }).waitFor()
    await p.getByText('0 %', { exact: true }).waitFor()
    assert(await p.evaluate(() => window.api.starCitizen.enable()))
    assert.equal(await p.evaluate(async () => (await window.api.starCitizen.snapshot()).lan), null)
    await active.waitFor()
    assert.equal(lists, 1)
    assert.equal(taps, 0)
    assert.equal(await p.evaluate(async () => (await window.api.starCitizen.voiceState()).voiceActive), false)
    assert.equal(await banner.getByLabel('Clavier manuel').count(), 0)
    await p.locator('.flight-announcements summary').click()
    await p.evaluate(() => {
      window.lines = []
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          getVoices: () => [
            { name: 'Cloud', localService: false, lang: 'fr-FR' },
            { name: 'Système', localService: true, lang: 'fr-FR' }
          ],
          speak(line) {
            window.lines.push([line.voice.name, line.text])
            queueMicrotask(() => line.onend?.())
          },
          cancel() {}
        }
      })
      Object.defineProperty(window, 'SpeechSynthesisUtterance', {
        configurable: true,
        value: class {
          constructor(text) {
            this.text = text
          }
        }
      })
    })
    await p.getByLabel('Annonce · Carburant quantique').fill('Réserve {niveau}')
    await p.getByLabel('Activer les annonces de vol').check()
    await p.waitForFunction(() => window.lines.length > 0)
    await p.waitForTimeout(1000)
    assert.deepEqual(await p.evaluate(() => window.lines), [['Système', 'Réserve 0']])
    await p.getByLabel('Activer les annonces de vol').uncheck()
    await fakeAudio()
    await p.evaluate(() => {
      window.timeline = []
    })
    await narrator.selectOption('persona')
    await readyVoice.waitFor()
    const previousRequests = await app.evaluate(() => globalThis.preflight.length)
    await p.getByLabel('Activer les annonces de vol').check()
    await p.waitForFunction(() => window.timeline.length === 1)
    await p.waitForTimeout(900)
    assert.deepEqual(await p.evaluate(() => window.timeline), [clipUrl])
    assert.equal(await app.evaluate(() => globalThis.preflight.length), previousRequests)
    await p.getByLabel('Activer les annonces de vol').uncheck()
    assert.deepEqual(await p.evaluate(() => window.timeline), [clipUrl, 'pause'])
    await p.evaluate(() => {
      window.Audio = window.oldAudio
      window.lines = []
    })
    await announcements.getByLabel('Ajouter le pourcentage exact', { exact: false }).check()
    await p.getByLabel('Activer les annonces de vol').check()
    await announcements.getByText('Voix de Lira · lecture sur ce PC').waitFor()
    assert.deepEqual(await p.evaluate(() => window.lines), [['Système', '0 %.']])
    await p.getByLabel('Activer les annonces de vol').uncheck()
    assert.equal(await app.evaluate(() => globalThis.preflight.length), previousRequests)
    console.log('Annonce en vol · WAV décodé par Chromium, zéro lu localement, aucune nouvelle requête TTS')
    await click('Supprimer les extraits')
    await announcements.getByText('Extraits supprimés de ce PC.').waitFor()
    await narrator.selectOption('local')
    await p.evaluate(() => {
      window.Audio = window.oldAudio
      delete window.speechSynthesis
      delete window.SpeechSynthesisUtterance
    })
    await p.locator('.flight-announcements summary').click()
    assert.equal(taps, 0)
    console.log('Connexion · API active par défaut, lecture seule mémorisée, aucun appui automatique')
    await p.getByText('Verrouiller les commandes').waitFor()
    await click('Phrases vocales →')
    assert.equal(await p.evaluate(() => window.api.starCitizen.voiceArm([])), false)
    await click('Activer la voix du jeu (1)')
    const talk = p.getByRole('button', { name: 'Parler au jeu' })
    await talk.waitFor()
    assert.equal(await p.evaluate(() => window.api.starCitizen.voiceBegin()), null)
    const dictate = async (text, hold = false) => {
      await p.evaluate(
        ({ text, hold }) => {
          window.spoken = text
          window.hold = hold
        },
        { text, hold }
      )
      await talk.click()
      await listen.waitFor()
      await p.waitForTimeout(1250)
      await click('Terminer et envoyer')
    }
    await dictate(spoken + ' si tu veux')
    await p.getByText(/Phrase non reconnue/).waitFor()
    assert.equal(taps, 0)
    const micToggle = (edge) =>
      app.evaluate(
        ({ BrowserWindow }, edge) => BrowserWindow.getAllWindows()[0].webContents.send('stt:toggle', edge),
        edge
      )
    await p.evaluate((text) => (window.spoken = text), spoken + '.')
    await micToggle('down')
    await listen.waitFor()
    await micToggle('down')
    await p.waitForTimeout(1250)
    await micToggle('up')
    await micToggle('up')
    await p.getByText(/Action acceptée/).waitFor()
    assert.equal(taps, 1)
    await dictate(spoken, true)
    await p.waitForFunction(() => !!window.deliver)
    await click('Verrouiller les commandes')
    await p.getByRole('button', { name: 'Activer les commandes', exact: true }).waitFor()
    await p.evaluate(() => window.deliver())
    await click('Activer les commandes')
    await p.getByText('Commandes actives', { exact: true }).waitFor()
    await click('Activer la voix du jeu (1)')
    await talk.waitFor()
    // Intercept the normal chat provider, never send a test utterance to an AI.
    await app.evaluate(({ ipcMain, BrowserWindow }, text) => {
      globalThis.syntheticChat = 0
      globalThis.said = []
      globalThis.clips = []
      ipcMain.removeHandler('tts:speak')
      ipcMain.handle('tts:speak', (_, clip) => {
        globalThis.clips.push(clip)
        return { ok: true, dataUrl: 'data:audio/wav;base64,' + Buffer.from(clip.text).toString('base64') }
      })
      ipcMain.removeAllListeners('chat:send')
      ipcMain.on('chat:send', (e, messages) => {
        globalThis.said.push(messages.at(-1)?.content)
        globalThis.syntheticChat++
        e.sender.send('chat:done', 'Chat simulé')
      })
      BrowserWindow.getAllWindows()[0].webContents.send('external:ask', { text })
    }, spoken)
    const expectChats = async (n) => {
      for (let i = 0; i < 40; i++) {
        if ((await app.evaluate(() => globalThis.syntheticChat)) === n) return
        await p.waitForTimeout(100)
      }
      assert.equal(await app.evaluate(() => globalThis.syntheticChat), n)
    }
    await expectChats(1)
    const chat = p.locator('textarea').first()
    await chat.fill('Bonjour à bord')
    await chat.press('Enter')
    await expectChats(2)
    assert.equal(await p.evaluate(async () => (await window.api.starCitizen.voiceState()).voiceActive), false)
    assert.equal(taps, 1)
    console.log(
      'Voix locale · essai, préfixe, verrouillage, chat et pont externe sans envoi, une prise valide = une action'
    )
    await p.evaluate(() => {
      window.hold = false
      window.played = []
      HTMLAudioElement.prototype.play = async function () {
        window.played.push(this.src)
        this.onended?.()
      }
    })
    const chatMic = p.locator('button[data-sc-voice=record]')
    const say = async (text, hotkey = false) => {
      await p.evaluate((s) => (window.spoken = s), text)
      const toggle = () => (hotkey ? micToggle() : chatMic.click())
      await toggle()
      await p.getByText('Écoute en cours…', { exact: true }).waitFor()
      await p.waitForTimeout(1250)
      await toggle()
      await p.waitForFunction(() =>
        document.querySelector('[data-sc-voice=record]').textContent.includes('🎤')
      )
    }
    await checkVoice(true)
    await voiceBar.getByText('« Allume les phares »', { exact: true }).waitFor()
    assert.equal(await p.evaluate(() => window.api.starCitizen.voiceChat([], 'Lira', '')), null)
    const captureVoice = async (name) => {
      if (process.env.LIRA_DECK_VOICE_SHOT)
        await voiceBar
          .locator('..')
          .screenshot({ path: process.env.LIRA_DECK_VOICE_SHOT + '-' + name + '.png' })
    }
    const localQuestion = voiceBar.getByLabel(/Questions au copilote/)
    await click('Options du Deck vocal')
    await localQuestion.check()
    await click('Options du Deck vocal')
    await p.evaluate(() => {
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          getVoices: () => [{ name: 'Locale', lang: 'fr-FR', localService: true }],
          speak(line) {
            window.localReport = line.text
            line.onend?.()
          },
          cancel() {}
        }
      })
      Object.defineProperty(window, 'SpeechSynthesisUtterance', {
        configurable: true,
        value: class {
          constructor(text) {
            this.text = text
          }
        }
      })
    })
    const priorClips = await app.evaluate(() => globalThis.clips.length)
    await say('Lira, combien de carburant il me reste ?')
    await p.waitForFunction(() => window.localReport?.includes('Hydrogène'))
    await voiceBar.getByText(/Hydrogène.*Carburant quantique/).waitFor()
    await p.evaluate(() => {
      window.displayRequests = []
      window.deskProbe = new BroadcastChannel('lira-atelier-v1')
      window.deskProbe.onmessage = (e) => window.displayRequests.push(e.data)
    })
    await say('Lira, affiche l’ingénierie sur l’écran deux.')
    await p.waitForFunction(() => window.localReport?.includes('cockpit 2'))
    await say('Lira, résume-moi les derniers impacts.')
    await p.waitForFunction(() => /impact/i.test(window.localReport))
    assert.deepEqual(
      await p.evaluate(() => {
        window.deskProbe.close()
        return window.displayRequests
      }),
      [{ type: 'engineering', slot: 2 }]
    )
    assert.equal(await app.evaluate(() => globalThis.clips.length), priorClips)
    assert.equal(await app.evaluate(() => globalThis.syntheticChat), 2)
    assert.equal(taps, 1)
    await p.evaluate(() => {
      delete window.speechSynthesis
      delete window.SpeechSynthesisUtterance
    })
    await click('Options du Deck vocal')
    await localQuestion.uncheck()
    await click('Options du Deck vocal')
    console.log('Copilote · question au micro, réponse locale, zéro action, aucun appel au chat ni à Edge')
    await captureVoice('on')
    await say(spoken)
    await voiceBar.getByText('Action acceptée', { exact: true }).waitFor()
    assert.equal(taps, 2)
    await captureVoice('ok')
    await say('Lira allume les phares Lira')
    await voiceBar.getByText('Commande non envoyée', { exact: true }).waitFor()
    assert.equal(taps, 2)
    assert.equal(await app.evaluate(() => globalThis.syntheticChat), 2)
    await voiceBar.getByRole('button', { name: 'Pause', exact: true }).click()
    await checkVoice(false)
    await app.evaluate(() => {
      globalThis.clips = []
    })
    await p.evaluate(() => {
      window.played = []
    })
    await click('Options du Deck vocal')
    await p.getByLabel('Mot d’appel facultatif').fill('Nova')
    const audio = voiceBar.getByLabel('Réponses vocales via Edge TTS')
    await audio.check()
    await click('Reprendre')
    await checkVoice(true)
    const order = 'Nova, ' + spoken
    await chat.fill('Tu vas bien Nova ?')
    await chat.press('Enter')
    await expectChats(3)
    await app.evaluate(
      ({ BrowserWindow }, text) =>
        BrowserWindow.getAllWindows()[0].webContents.send('external:ask', { text }),
      order
    )
    await expectChats(4)
    await say('Nova, comment tu vas ?')
    await expectChats(5)
    const clips = await app.evaluate(() => globalThis.clips)
    assert.equal(clips.length, 6)
    assert(clips.every((c) => c.voice === 'fr-FR-DeniseNeural' && !c.text.includes(spoken)))
    await expectChats(5)
    await say(order + ' si tu veux')
    assert.equal(taps, 2)
    await say('On arrive à la station, ' + variant + ', et tu en penses quoi ?', true)
    await expectChats(6)
    assert.equal(
      await app.evaluate(() => globalThis.said.at(-1)),
      'On arrive à la station et tu en penses quoi ?'
    )
    await captureVoice('conversation')
    console.log('Micro du personnage · une action au milieu de la phrase, confirmation et reste seul au chat')
    assert.equal(taps, 3)
    actionResult = 7
    await say(order)
    await p.getByText('Action bloquée par le jeu', { exact: true }).waitFor()
    actionResult = 1
    assert.equal(taps, 4)
    assert.equal(await app.evaluate(() => globalThis.syntheticChat), 6)
    assert.equal(await app.evaluate(() => globalThis.clips.length), 6)
    assert.deepEqual(
      await p.evaluate(() => window.played.map((url) => url.split(',')[1])),
      [1, 3, 5].map((i) => Buffer.from(clips[i].text).toString('base64'))
    )
    await p.evaluate(() => {
      window.deliver = null
      window.hold = true
    })
    await micToggle()
    await p.getByText('Écoute en cours…', { exact: true }).waitFor()
    await p.waitForTimeout(1250)
    await micToggle()
    await p.waitForFunction(() => !!window.deliver)
    await voiceBar.getByRole('button', { name: 'Pause', exact: true }).click()
    await checkVoice(false)
    await p.evaluate(() => window.deliver())
    await p.waitForTimeout(250)
    assert.equal(taps, 4)
    assert.equal(await app.evaluate(() => globalThis.syntheticChat), 6)
    console.log(
      'Chat · activation directe, déclencheur au début ou à la fin, mot personnalisé, conversation, isolation, acceptation, refus et annulation pendant la transcription'
    )
    await click('Options du Deck vocal')
    await audio.uncheck()
    await p.evaluate(() => {
      window.hold = false
    })
    await click('Reprendre')
    await checkVoice(true)
    await captureVoice('facultatif')
    await say(spoken + ' si tu veux')
    await voiceBar.getByText('Commande non envoyée', { exact: true }).waitFor()
    assert.equal(taps, 4)
    await say(spoken, true)
    await voiceBar.getByText('Action acceptée', { exact: true }).waitFor()
    assert.equal(taps, 5)
    await say('Comment se passe le vol ?')
    await expectChats(7)
    assert.equal(taps, 5)
    await chat.fill('allume les phares')
    await voiceBar.getByText(/À l’envoi · action du jeu/).waitFor()
    await captureVoice('avant')
    await p.evaluate(() => document.querySelector('[data-game-send]').click())
    assert.equal(
      await p.evaluate(() => window.api.starCitizen.submitChatAction({ text: 'allume les phares' })),
      'Commande non envoyée'
    )
    await chat.press('Shift+Enter')
    assert.equal(taps, 5)
    await chat.fill('allume les phares')
    await chat.press('Enter')
    await voiceBar.getByText('Écrit « allume les phares »', { exact: true }).waitFor()
    await voiceBar.getByText('Action acceptée', { exact: true }).waitFor()
    await captureVoice('apres')
    await expectChats(7)
    assert.equal(taps, 6)
    await p.waitForTimeout(380)
    await chat.fill('On approche, active les feux, et on va où ?')
    await p.locator('[data-game-send]').click()
    await expectChats(8)
    assert.equal(await app.evaluate(() => globalThis.said.at(-1)), 'On approche et on va où ?')
    assert.equal(taps, 7)
    await chat.fill('Ne dis pas allume les phares')
    await chat.press('Enter')
    await voiceBar.getByText('Commande ambiguë · aucun envoi.', { exact: true }).waitFor()
    assert.equal(taps, 7)
    await chat.fill('')
    console.log('Écrit · Entrée, Envoyer, message mixte, refus des négations et du clic synthétique')
    await voiceBar.getByRole('button', { name: 'Pause', exact: true }).click()
    await checkVoice(false)
    await chat.fill(spoken)
    await chat.press('Enter')
    await expectChats(9)
    assert.equal(taps, 7)
    await click('Reprendre')
    await checkVoice(true)
    await p.evaluate(() => window.api.starCitizen.lock())
    await checkVoice(false)
    await voiceBar.getByText('Active les commandes dans le cockpit.', { exact: true }).waitFor()
    assert.equal(await app.evaluate(() => globalThis.clips.length), 6)
    assert.equal(taps, 7)
    await click('Options du Deck vocal')
    await audio.check()
    await click('Ouvrir le cockpit')
    await activate.click()
    await active.waitFor()
    console.log('Chat · désactivation automatique après verrouillage et retour au cockpit')
    // Endpoint de transcription compatible OpenAI, entièrement synthétique sur loopback.
    const localCalls = await p.evaluate(() => window.whisperCalls)
    assert(localCalls > 0)
    let reply = spoken,
      failure = false,
      delayed,
      audioCalls = 0
    const service = require('node:http').createServer(async (req, res) => {
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      const body = Buffer.concat(chunks).toString('latin1')
      assert.equal(req.url, '/v1/audio/transcriptions')
      assert(body.includes('RIFF') && body.includes('WAVE'))
      assert(body.includes('name="model"\r\n\r\nmodel-test'))
      assert(body.includes('name="language"\r\n\r\nfr'))
      assert(!body.includes(phrase) && !body.includes(lights))
      audioCalls++
      const send = () => {
        res.writeHead(failure ? 503 : 200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ text: reply }))
      }
      if (reply === 'delay') delayed = send
      else send()
    })
    await new Promise((ok) => service.listen(0, '127.0.0.1', ok))
    const chooseProvider = async (value) => {
      await click('Réglages')
      await p.getByText('Micro', { exact: true }).click()
      await p.getByLabel('Moteur de reconnaissance').selectOption(value)
      if (value === 'custom') {
        await p
          .getByPlaceholder('https://mon-serveur/v1')
          .fill('http://127.0.0.1:' + service.address().port + '/v1')
        await p.getByPlaceholder('clé du service').fill('synthetic')
        await p.getByPlaceholder('whisper-1').fill('model-test')
      }
      await click('Enregistrer')
      await p.waitForFunction(async (v) => (await window.api.settings.get()).stt.provider === v, value)
    }
    try {
      await chooseProvider('custom')
      await click('Commandes')
      await voice.click()
      await p.getByText('Audio envoyé à ton serveur personnalisé', { exact: true }).waitFor()
      await click('Tester au micro')
      await listen.waitFor()
      await p.waitForTimeout(1250)
      await click('Terminer le test')
      await p.getByText(/Essai · aucun envoi/).waitFor()
      assert.equal(taps, 7)
      await click('Activer la voix du jeu (1)')
      await dictate('aucune phrase locale')
      await p.getByText(/Action acceptée/).waitFor()
      assert.equal(taps, 8)
      await click('Chat')
      await voiceBar.getByText(/Audio envoyé à ton serveur personnalisé/).waitFor()
      await checkVoice(true)
      reply = spoken + ' Nova'
      await say('aucune phrase locale')
      await voiceBar.getByText('Action acceptée', { exact: true }).waitFor()
      assert.equal(taps, 9)
      failure = true
      await say(order)
      await p.getByText(/HTTP 503/).waitFor()
      failure = false
      assert.equal(taps, 9)
      reply = 'delay'
      await chatMic.click()
      await p.getByText('Écoute en cours…', { exact: true }).waitFor()
      await p.waitForTimeout(1250)
      await chatMic.click()
      for (let i = 0; i < 35 && !delayed; i++) await p.waitForTimeout(80)
      assert(delayed)
      await voiceBar.getByRole('button', { name: 'Pause', exact: true }).click()
      await checkVoice(false)
      reply = order
      delayed()
      await p.waitForTimeout(300)
      assert.equal(taps, 9)
      assert.equal(audioCalls, 5)
      assert.equal(await p.evaluate(() => window.whisperCalls), localCalls)
      assert.equal(await app.evaluate(() => globalThis.syntheticChat), 9)
      await chooseProvider('local')
      await click('Cockpit')
      await active.waitFor()
      console.log('Micro · modèle et langue en ligne, essai, Deck, chat, erreur et annulation sans Whisper')
    } finally {
      service.close()
      service.closeAllConnections()
    }
    taps = 0
    await click('Écrans et réseau')
    const panel = await open('Ouvrir les jauges ↗')
    await click('Poste de pilotage')
    await panel.locator('[data-id=hydrogen] strong').getByText('50', { exact: true }).waitFor()
    await p.evaluate(() =>
      localStorage.setItem(
        'lira-deck-game-v1-layout2-8-profiles',
        JSON.stringify({
          entries: [{ layout: { pages: [[{ method: 'Clavier', chord: 'K', gameAction: 'v_invoke_ping' }]] } }]
        })
      )
    )
    const d = await open('Ouvrir Lira Deck 1 ↗')
    const journal = p.locator('details').filter({ has: p.getByText(/Boîte noire ·/) })
    await journal.locator('summary').first().click()
    const saveFlights = journal.getByLabel(/Conserver mes 20 derniers vols/)
    await saveFlights.check()
    await journal.getByText('Pic de vitesse').waitFor()
    await journal.getByLabel('Courbe de vol').selectOption('hydrogen')
    await journal.getByRole('img', { name: /Hydrogène consommé/ }).waitFor()
    await saveFlights.uncheck()
    await saveFlights.check()
    await journal.getByLabel('Vol archivé').locator('option').nth(1).waitFor({ state: 'attached' })
    await journal.getByLabel(/Comparer ce vol à/).selectOption({ index: 1 })
    await journal.locator('table:visible tbody tr').nth(1).waitFor()
    await journal.getByText(/Totaux par modèle/).click()
    await journal.getByText(/2 vols/).waitFor()

    await saveFlights.uncheck()
    await journal.getByText('Effacer les vols').click()
    await journal.getByText('Confirmer la suppression').click()
    await journal.getByText('Aucun vol enregistré').waitFor()
    await journal.locator('summary').first().click()
    console.log('Boîte noire · activation explicite, bilan de la session synthétique puis effacement')
    await d.locator('#hud .level').first().waitFor({ state: 'attached' })
    assert.doesNotMatch(
      await d.evaluate(() => localStorage.getItem('lira-deck-game-v1-layout2-8-profiles')),
      /chord|gameAction|Clavier/
    )

    await d.getByText('Jeu · actif').waitFor()
    // Une marche de la source doit produire des valeurs intermédiaires à l'écran.
    for (const [view, selector, target] of [
      [panel, '[data-id=hydrogen] .value', 0.75],
      [d, '#hud .level', 0.5]
    ]) {
      const samples = view.evaluate(
        (selector) =>
          new Promise((resolve) => {
            const values = new Set()
            const start = performance.now()
            function read() {
              const el = document.querySelector(selector)
              values.add(parseFloat(getComputedStyle(el).strokeDasharray))
              if (performance.now() - start < 850) requestAnimationFrame(read)
              else resolve([...values])
            }
            read()
          }),
        selector
      )
      fuel = target
      const values = await samples
      assert.ok(values.filter((v) => v > 50 && v < 75).length >= 3, JSON.stringify(values))
      console.log('Arc interpolé', selector, values.length, 'positions')
    }
    const radar = d.locator('#hud .radar')
    const diagnostic = p.getByRole('group', { name: 'Boucliers reçus du jeu' })
    const gauge = d.locator('#hud .shieldDial')
    const faceValues = (el) => el.locator('[data-face] .ratio').allTextContents()
    shieldFaces = [0.5]
    await radar.getByText('BOUCLIERS 50% · BULLE COMMUNE').waitFor()
    await diagnostic.getByText('1 valeur reçue').waitFor()
    assert.equal(await radar.locator('[data-face] .level').count(), 1)
    await d.locator('#profiles').click()
    await atelier.locator('body.studio.editing').waitFor()
    await atelier.locator('#element').selectOption({
      label: await atelier.locator('#element option').filter({ hasText: 'Vaisseau' }).innerText()
    })
    await atelier.getByRole('button', { name: '4 arcs liés' }).click()
    await saveStudio()
    await leaveEditor()
    await d.locator('.mfdMenu').first().click()
    await d.locator('#sources').getByText('Boucliers', { exact: true }).click()
    await gauge.locator('.layout').filter({ hasText: 'BULLE COMMUNE' }).waitFor()
    for (const value of [0.75, 0, 1]) {
      shieldFaces = [value]
      shieldTotal = value
      await radar
        .locator('.ratio')
        .filter({ hasText: new RegExp('^' + value * 100 + '%$') })
        .waitFor()
      assert.equal(await radar.locator('[data-face]').count(), 1)
      const levels = await radar
        .locator('[data-face] .level')
        .evaluateAll((nodes) => nodes.map((el) => parseFloat(el.getAttribute('stroke-dasharray'))))
      assert.deepEqual(levels, Array(4).fill(value * 100))
      assert.equal(await d.locator('[data-zone]').count(), 0)
    }
    shieldFaces = [1, 1]
    await radar.getByText('BOUCLIERS 100% · 2 FACES').waitFor()
    await diagnostic.getByText('2 valeurs reçues').waitFor()
    assert.deepEqual(await faceValues(radar), ['AV 100%', 'AR 100%'])
    assert.equal(await radar.locator('[data-face] .level').count(), 2)
    shieldTotal = 0.5
    for (const faces of [
      [1, 0, 0.25, 0.75],
      [0, 1, 0.75, 0.25]
    ]) {
      shieldFaces = faces
      const labels = ['AV', 'AR', 'G', 'D'].map((name, i) => name + ' ' + faces[i] * 100 + '%')
      await radar.getByText('BOUCLIERS 50% · 4 FACES').waitFor()
      await radar.locator('.ratio').filter({ hasText: labels[0] }).waitFor()
      await diagnostic.getByText('4 valeurs reçues').waitFor()
      await diagnostic.getByText('Avant ' + faces[0] * 100 + ' %', { exact: true }).waitFor()
      assert.deepEqual(await faceValues(radar), labels)
      assert.deepEqual(await faceValues(gauge), labels)
      assert.equal(await d.locator('[data-zone]').count(), 0)
    }
    testModel = 'TEST58'
    hitState = 1
    shieldFaces = [0.8, 0.8, 0.8, 0.8]
    shieldTotal = 0.8
    await d.locator('.mfdMenu').first().click()
    await d.locator('#sources').getByText('Hologramme 3D').click()
    const holo = d.locator('.hologram')
    await holo.getByText('G 80%', { exact: true }).waitFor()
    assert.equal(await holo.getByRole('button', { name: 'Impact' }).count(), 0)
    await d.waitForTimeout(500)
    hitState = 5
    shieldFaces = [0.8, 0.8, 0.4, 0.8]
    shieldTotal = 0.7
    await holo.locator('[data-face="2"] .impactRing.lit').waitFor()
    await radar.locator('[data-face="2"] .impactRing.lit').waitFor()
    assert.equal(await holo.locator('.impactRing.lit').count(), 1)
    await holo.locator('.impactRing.lit').waitFor({ state: 'detached' })
    hitState = 1
    shieldFaces = [0.8, 0.8, 0.65, 0.55]
    await holo.getByText('G 65%', { exact: true }).waitFor()
    assert.equal(await holo.locator('.impactRing.lit').count(), 0)
    assert.equal(taps, 0)
    console.log(
      'Hologramme 3D et Vaisseau · HIT synthétique, gauche probable, extinction et redistribution sans alerte'
    )
    await d.locator('.mfdMenu').first().click()
    await d.locator('#sources').getByText('Boucliers', { exact: true }).click()
    testModel = ''
    hitState = null
    shieldTotal = 0.5
    shieldFaces = []
    await radar.getByText('BOUCLIERS 50% · TOTAL SEUL').waitFor()
    await diagnostic.getByText('Total seul · aucune face transmise').waitFor()
    assert.equal(await d.locator('#hud [data-face]').count(), 0)
    shieldFaces = null
    await radar.getByText('BOUCLIERS —', { exact: true }).waitFor()
    await diagnostic.getByText('Aucune donnée de bouclier').waitFor()
    await gauge.getByText('INDISPONIBLE').waitFor()
    await d.locator('.mfdMenu').first().click()
    await d.locator('#sources').getByText('Hydrogène').click()
    assert.equal(taps, 0)
    console.log(
      'Boucliers · anneau, 4 arcs liés à une seule mesure, 2 et 4 faces synchronisées à total constant, total seul et perte'
    )
    await openActions()
    await cockpit.selectOption('1')
    await pageChoice.selectOption('0')
    await p.locator('.binding-item').nth(1).click()
    await saveBinding(lights)
    const changedPad = d.locator('.pad').nth(1).locator('kbd')
    await changedPad.filter({ hasText: /API/ }).waitFor()
    await d.locator('.pad').nth(1).click({ button: 'right' })
    await d
      .locator('#panelMenu')
      .getByRole('button', { name: 'Modifier dans le Studio', exact: true })
      .click()
    await atelier.locator('body.studio.editing').waitFor()
    await atelier
      .locator('#element option:checked')
      .filter({ hasText: 'Phares' })
      .waitFor({ state: 'attached' })
    await atelier.locator('select').and(atelier.getByLabel('Action du jeu')).waitFor()
    assert.equal(await atelier.getByLabel('Action du jeu').inputValue(), lights)
    await studio.getByText('Tester', { exact: true }).click()
    await d.locator('#commandStatus').filter({ hasText: 'Studio · en pause' }).waitFor()
    assert.equal(await d.evaluate(async () => (await window.liraDeck.read()).controls), null)
    await atelier.locator('.pad').nth(1).click()
    await studio.getByText('Retour à l’éditeur').click()
    assert.equal(taps, 0)
    await atelier.getByLabel('Action du jeu').selectOption('')
    await atelier.locator('#element').selectOption('0')
    await atelier.getByLabel('Action du jeu').selectOption(lights)
    await atelier.locator('#tryPage').click()
    await atelier.locator('#trials article').first().getByText('Essayer').click()
    assert.match(await atelier.locator('#result').innerText(), /v_test_landing_lights/)
    assert.equal(taps, 0)
    await atelier.locator('#leaveBench').click()
    await atelier.locator('#element').selectOption('1')
    assert.equal(await atelier.getByLabel('Action du jeu').inputValue(), '')
    await saveStudio()
    await leaveEditor()
    await changedPad.filter({ hasText: /À définir/ }).waitFor()
    console.log('Studio · clic droit ciblé, catalogue, test sans envoi et affectation sur le Deck')
    await d.getByText('Jeu · actif').waitFor()
    const unboundPad = d.locator('.pad').nth(1)
    assert.equal(await unboundPad.locator('kbd').textContent(), 'À définir')
    await d.locator('#pads .pad:nth-child(2)[data-state=true]').waitFor()
    assert.equal(await unboundPad.evaluate((el) => el.style.getPropertyValue('--active')), '#ee9900')
    assert.equal(
      await d.locator('#hud [data-screen="0"]').evaluate((el) => el.style.filter),
      'brightness(65%)'
    )
    lightsOn = false
    await d.locator('#pads .pad:nth-child(2)[data-state=false]').waitFor()
    const pad = d.locator('.pad').first()
    await pad.evaluate((el) => el.click())
    assert.match(
      await d.evaluate(
        async (value) =>
          window.liraDeck.tap({ ticket: (await window.liraDeck.read()).controls.ticket, kind: 'api', value }),
        lights
      ),
      /Appui direct/
    )
    await d.waitForTimeout(450)
    assert.equal(taps, 0)
    await pad.click()
    await d.getByText('Action acceptée', { exact: true }).waitFor()
    await pad.locator('.answer[data-kind=ok]').waitFor()
    await d.waitForTimeout(500)
    assert.equal(taps, 1)
    await p.getByText(/Fréquence · [0-9]/).waitFor()
    const previousLists = lists
    interruptStream()
    await p.getByText(/Nouvel essai dans/).waitFor()
    await active.waitFor()
    assert.equal(lists, previousLists + 1)
    assert.equal(taps, 1)
    await banner.getByRole('button', { name: 'Verrouiller les commandes' }).click()
    await activate.waitFor()
    interruptStream()
    await p.getByText(/Nouvel essai dans/).waitFor()
    await activate.waitFor()
    assert.equal(lists, previousLists + 1)
    assert.equal(await p.evaluate(async () => (await window.api.starCitizen.snapshot()).controls), null)
    assert.equal(taps, 1)
    await d.getByRole('button', { name: 'Activer les actions', exact: true }).waitFor()
    assert(await pad.isDisabled())
    assert(await unboundPad.isDisabled())
    const status = d.locator('#commandStatus')
    await status.click()
    const auth = d.locator('#authorizeApi')
    await auth.evaluate((el) => el.click())
    await d.getByText('Confirmation locale requise').waitFor()
    assert.equal(await d.evaluate(async () => (await window.liraDeck.read()).controls), null)
    await auth.click()
    const commands = d.locator('#commands')
    await commands.locator('#lockCommands').waitFor()
    assert.equal(await commands.locator('select').count(), 0)
    await commands.locator('#closeCommands').click()
    await unboundPad.click()
    await atelier.locator('body.studio.editing').waitFor()
    await atelier
      .locator('#element option:checked')
      .filter({ hasText: 'Phares' })
      .waitFor({ state: 'attached' })
    assert.equal(await atelier.getByLabel('Action du jeu').inputValue(), '')
    await leaveEditor()
    assert.equal(taps, 1)
    assert(await unboundPad.isEnabled())
    await pad.click()
    await d.getByText('Action acceptée', { exact: true }).waitFor()
    assert.equal(taps, 2)
    await mode('hold')
    await p.getByLabel('Réponses vocales du personnage').uncheck()
    const beforeHold = await app.evaluate(() => globalThis.clips.length)
    await click('Activer la voix du jeu (1)')
    await p.evaluate((v) => {
      window.spoken = v
      window.hold = false
    }, variant)
    await p.getByRole('button', { name: 'Maintenir pour parler au jeu' }).hover()
    await p.mouse.down()
    await listen.waitFor()
    await p.waitForTimeout(1250)
    assert.equal(taps, 2)
    await p.mouse.up()
    await pad.locator('.answer[data-kind=ok] svg').waitFor()
    assert.equal(await app.evaluate(() => globalThis.clips.length), beforeHold)
    assert.equal(taps, 3)
    await click('Désactiver la voix du jeu')
    await click('Cockpit')
    console.log('Retour du micro visible sur le bouton affecté à la variante')
    await status.click()
    await d.locator('#lockCommands').click()
    await activate.waitFor()
    await d.getByRole('button', { name: 'Activer les actions', exact: true }).waitFor()
    assert(await pad.isDisabled())
    // Appel direct des gestionnaires, sans l’interface qui désactive déjà ces boutons.
    const invoke = (name, value) =>
      app.evaluate(
        async ({ ipcMain, BrowserWindow }, [name, value]) => {
          const sender = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('/renderer/index.html')).webContents
          return ipcMain._invokeHandlers.get('sc:' + name)({ sender, senderFrame: sender.mainFrame }, value)
        },
        [name, value]
      )
    const network = () => p.evaluate(async () => (await window.api.starCitizen.snapshot()).lan)
    if (!NETWORK_LIVE) {
      await click('Écrans et réseau')
      await p.getByText(/Réservé à la simulation/).waitFor()
      await p.getByLabel('Interface réseau').selectOption('127.0.0.1')
      assert(await p.getByRole('button', { name: 'Activer le partage réseau' }).isDisabled())
      assert.equal(await invoke('lanStart', { address: '127.0.0.1', slot: 1 }), null)
      assert.match(await invoke('lanActions', { id: 'x', enable: true, activate: true }), /simulation/)
      assert.equal(await p.evaluate(async () => (await window.api.starCitizen.snapshot()).controls), null)
      assert.equal(await network(), null)
      await click('Poste de pilotage')
      console.log('Écran réseau refusé avec le flux du jeu · aucun serveur, aucune commande')
    }
    // Parcours avec les mesures et commandes du jeu, à rejouer si CIG donne son accord.
    if (process.env.LIRA_TEST_BROWSER && NETWORK_LIVE) {
      await click('Écrans et réseau')
      await p.getByLabel('Interface réseau').selectOption('127.0.0.1')
      await p.getByLabel('Contenu partagé').selectOption('1')
      await click('Activer le partage réseau')
      const code = await p.locator('strong.tracking-widest').innerText()
      const url = await p.locator('b.select-text').innerText()
      assert.equal(new URL(url).hostname, '127.0.0.1')
      const browser = await chromium.launch({
        executablePath: process.env.LIRA_TEST_BROWSER,
        args: ['--no-sandbox']
      })
      try {
        const screen = await browser.newPage({ hasTouch: true, ignoreHTTPSErrors: true })
        screen.setDefaultTimeout(7000)
        await screen.goto(url)
        await screen.locator('#pair input').fill(code)
        await screen.getByRole('button', { name: 'Associer' }).tap()
        await screen.getByText(/Confirme l’écran/).waitFor()
        assert(!(await screen.locator('#image').isVisible()))
        await screen.reload()
        await screen.getByText(/Confirme l’écran/).waitFor()
        assert(!(await screen.locator('#image').isVisible()))
        assert(
          await screen.evaluate(
            (code) =>
              localStorage.length === 0 &&
              !JSON.stringify(sessionStorage).includes(code) &&
              !location.href.includes(code),
            code
          )
        )
        const id = await p.evaluate(async () => (await window.api.starCitizen.snapshot()).lan.clients[0].id)
        assert.equal(await p.evaluate((id) => window.api.starCitizen.lanApprove(id), id), false)
        assert((await screen.locator('#notice').innerText()).includes(id.slice(0, 8)))
        await click('Confirmer cet écran')
        await screen.locator('#image').waitFor()
        await screen.locator('#image[data-page="0"]').waitFor()
        assert.equal(await screen.locator('#image').evaluate((i) => i.width), 1280)
        await screen.locator('#prefs').tap()
        await screen.locator('#nickname').fill('Poste mécano')
        await screen.locator('#light').fill('77')
        await screen.locator('#night').tap()
        assert.equal(await screen.locator('#light').inputValue(), '35')
        await screen.locator('#night').tap()
        assert.equal(await screen.locator('#light').inputValue(), '77')
        await screen.locator('#tint').fill('22')
        if (process.env.LIRA_DISPLAY_SCREENSHOT)
          await screen.screenshot({ path: process.env.LIRA_DISPLAY_SCREENSHOT })
        await screen.locator('#done').tap()
        await p
          .getByText(/Poste mécano/)
          .first()
          .waitFor()
        await screen.locator('#latency').filter({ hasText: /ms/ }).waitFor({ state: 'attached' })
        // Count distinct cyan arc lengths in decoded JPEGs for a single source step.
        const frames = screen.locator('#image').evaluate(
          (img) =>
            new Promise((resolve) => {
              const canvas = document.createElement('canvas')
              canvas.width = 300
              canvas.height = 250
              const ctx = canvas.getContext('2d', { willReadFrequently: true })
              const lengths = new Set()
              let received = 0
              function measure() {
                ctx.drawImage(img, -78, -140)
                const pixels = ctx.getImageData(0, 0, 300, 250).data
                let cyan = 0
                for (let i = 0; i < pixels.length; i += 4) if (pixels[i + 2] - pixels[i] > 100) cyan++
                lengths.add(cyan)
                received++
              }
              img.addEventListener('frame', measure)
              setTimeout(() => {
                img.removeEventListener('frame', measure)
                resolve([received, lengths.size])
              }, 1000)
            })
        )
        fuel = 0.85
        const [received, distinct] = await frames
        console.log('JPEG en une seconde', received, 'tracés distincts', distinct)
        assert(distinct >= 3)
        // A dropped request and a malformed JPEG must not blank the previous frame or unpair.
        await screen.evaluate(() => {
          window.blanked = false
          const canvas = document.querySelector('#image')
          window.observer = new MutationObserver(() => {
            if (canvas.hidden) window.blanked = true
          })
          window.observer.observe(canvas, { attributes: true, attributeFilter: ['hidden'] })
        })
        let faults = 0
        await screen.route('**/display', (route) => {
          ++faults
          if (faults === 1) return route.abort()
          if (faults === 3) return route.fulfill({ status: 204, headers: { 'X-Lira-Wait': 'render' } })
          if (faults === 2)
            return route.fulfill({ status: 200, contentType: 'image/jpeg', body: 'incomplete' })
          return route.continue()
        })
        await screen.waitForResponse((r) => faults > 3 && r.url().endsWith('/display') && r.ok())
        await screen.unroute('**/display')
        assert.equal(
          await screen.evaluate(() => {
            window.observer.disconnect()
            return window.blanked
          }),
          false
        )
        await screen.getByText('Plein écran', { exact: true }).tap()
        await screen.getByRole('button', { name: 'Quitter' }).waitFor()
        await screen.locator('#image').evaluate((i) => {
          if (i.getBoundingClientRect().height < innerHeight - 1) throw Error('Plein écran incomplet')
        })
        if (process.env.LIRA_TEST_SCREENSHOT)
          await screen.screenshot({ path: process.env.LIRA_TEST_SCREENSHOT })
        await screen.getByRole('button', { name: 'Cockpit 1', exact: true }).tap()
        await screen.locator('#image[data-page="1"]').waitFor()
        assert.equal(await screen.locator('#image').evaluate((i) => i.width), 1280)
        if (process.env.LIRA_DECK_SCREENSHOT)
          await screen.screenshot({ path: process.env.LIRA_DECK_SCREENSHOT })
        // Aperçu Studio dans le vrai flux HTTPS, y compris au retour depuis un zoom tactile.
        const firstPanel = await screen.waitForResponse(
          (r) => r.url().endsWith('/display/cockpit/1') && !!r.headers()['x-lira-panels']
        )
        const [x, y, width, height] = JSON.parse(firstPanel.headers()['x-lira-panels'])[0]
        const rect = await screen.locator('#image').boundingBox()
        for (let i = 0; i < 2; i++)
          await screen.touchscreen.tap(
            rect.x + (rect.width * (x + width / 2)) / 10000,
            rect.y + (rect.height * (y + height / 2)) / 10000
          )
        await screen.locator('#backToDeck').waitFor()
        await screen.locator('#backToDeck').tap()
        await click('Éditeur de cockpits · Studio')
        await studio.locator('.studioFleet button').first().click()
        await studio.getByText('Identifier 1').waitFor()
        await atelier.locator('body.studio.editing').waitFor()
        await studio.locator('.viewSizes summary').click()
        await studio.locator('.viewSizes section').filter({ hasText: 'ms' }).first().waitFor()
        await studio.locator('.viewSizes summary').click()
        await atelier.getByLabel('Nom du bouton').fill('TEST RESEAU')
        await screen.getByText(/termine l’édition du cockpit/).waitFor()
        assert.equal(await screen.locator('#targets button').count(), 0)
        if (process.env.LIRA_REMOTE_PNG) await screen.screenshot({ path: process.env.LIRA_REMOTE_PNG })
        await studio.getByText('Annuler', { exact: true }).click()
        await studio.getByText('Disposition précédente rétablie').waitFor()
        await studio.getByText('Fermer', { exact: true }).click()
        console.log('Studio · aperçu HTTPS et zoom tactile OK')
        const target = screen.getByRole('button', { name: 'Action API 1', exact: true })
        assert.equal(await target.count(), 0)
        await screen.getByText(/Sur le PC, choisis « Activer l’API/).waitFor()
        assert.equal(await p.evaluate((id) => window.api.starCitizen.lanActions(id), id), false)
        await click('Activer l’API et autoriser cet écran')
        await active.waitFor()
        await target.waitFor()
        assert.equal(await screen.locator('#targets button').count(), 1)
        assert(
          await screen.evaluate(
            () =>
              document.querySelector('header').getBoundingClientRect().bottom <=
              document.querySelector('#image').getBoundingClientRect().top + 1
          )
        )
        if (process.env.LIRA_DECK_SCREENSHOT)
          await screen.screenshot({ path: process.env.LIRA_DECK_SCREENSHOT })
        // Exercise the actual cockpit canvas while the host app is minimized.
        const panelWindow = await app.browserWindow(p)
        await panelWindow.evaluate((w) => w.minimize())
        const run = screen.evaluate(async () => {
          const canvas = document.querySelector('#image')
          const ctx = canvas.getContext('2d')
          const traces = new Set()
          let rendered = 0,
            blanked = 0
          const read = () => {
            rendered++
            const rgba = ctx.getImageData(0, 0, 410, 460).data
            let lit = 0
            for (let i = 0; i < rgba.length; i += 16) if (rgba[i + 2] > 145) lit++
            if (!lit) blanked++
            traces.add(lit)
          }
          canvas.addEventListener('frame', read)
          const monitor = setInterval(() => {
            if (canvas.hidden || canvas.classList.contains('paused')) blanked++
          }, 50)
          await new Promise((resolve) => setTimeout(resolve, 7500))
          clearInterval(monitor)
          canvas.removeEventListener('frame', read)
          return { rendered, blanked, distinct: traces.size }
        })
        const changing = setInterval(() => {
          fuel = fuel > 0.6 ? 0.34 : 0.87
        }, 600)
        const stats = await run.finally(() => clearInterval(changing))
        await panelWindow.evaluate((w) => w.restore())
        console.log('Cockpit hôte réduit', stats)
        assert(stats.rendered >= 10 && stats.blanked === 0 && stats.distinct >= 4)
        assert.equal(taps, 3)
        // Force a stalled offscreen renderer. No tap while frozen, no re-pairing.
        const firstView = await app.evaluate(({ BrowserWindow }) => {
          const view = BrowserWindow.getAllWindows().find((w) => w.webContents.isOffscreen())
          view.webContents.removeAllListeners('paint')
          return view.id
        })
        await screen.locator('#image.paused').waitFor()
        assert.equal(await target.count(), 0)
        await target.waitFor()
        assert(await screen.locator('#image').isVisible())
        assert.notEqual(
          await app.evaluate(
            ({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.webContents.isOffscreen()).id
          ),
          firstView
        )
        console.log('Rendu hors écran rétabli sans nouvelle association')
        await target.evaluate((b) => b.click())
        assert.equal(taps, 3)
        const started = performance.now()
        await target.tap()
        await screen.getByText('Action acceptée', { exact: true }).waitFor()
        assert.equal(taps, 4)
        console.log('Appui → confirmation synthétique (ms)', Math.round(performance.now() - started))
        await openEditor()
        await studio.getByText('Tester', { exact: true }).click()
        await target.waitFor({ state: 'detached' })
        await atelier.locator('#pads .pad').first().click()
        assert.equal(taps, 4)
        await studio.getByText('Retour à l’éditeur').click()
        await leaveEditor()
        await d.getByText('Jeu · actif').waitFor()
        await click('Autoriser les actions sur cet écran')
        await target.waitFor()
        assert.equal(taps, 4)
        console.log(
          'Même profil à distance · retrait des commandes pendant le test, réautorisation explicite en jeu'
        )
        await screen.reload()
        await screen.locator('#image[data-page="1"]').waitFor()
        await target.waitFor()
        const context = screen.context()
        await context.setOffline(true)
        await screen.locator('#targets button').waitFor({ state: 'detached' })
        await screen
          .locator('#latency')
          .filter({ hasText: /Reconnexion/ })
          .waitFor({ state: 'attached' })
        await context.setOffline(false)
        await target.waitFor()
        assert.equal(taps, 4)
        await click('Retirer les actions')
        await target.waitFor({ state: 'detached' })
        await click('Autoriser les actions sur cet écran')
        await target.waitFor()
        await banner.getByRole('button', { name: 'Verrouiller les commandes' }).click()
        await target.waitFor({ state: 'detached' })
        assert.equal(taps, 4)
        await screen.getByRole('button', { name: 'Page suivante' }).tap()
        await screen.locator('#image[data-page="2"]').waitFor()
        await screen.reload()
        await screen.locator('#image[data-page="2"]').waitFor()
        assert.match(await screen.locator('#image').evaluate((el) => el.style.filter), /brightness.*22deg/)
        assert.equal(await screen.locator('#nickname').inputValue(), 'Poste mécano')
        await screen.locator('#prefs').tap()
        await screen.locator('#preferred').selectOption('2')
        await screen.locator('#done').tap()
        await screen.getByRole('button', { name: 'Page précédente' }).tap()
        await screen.locator('#image[data-page="1"]').waitFor()
        await screen.reload()
        await screen.locator('#image[data-page="2"]').waitFor()
        assert.deepEqual(
          await p.evaluate(async () =>
            (await window.api.starCitizen.snapshot()).lan.clients.map((c) => c.id)
          ),
          [id]
        )
        assert.equal(await target.count(), 0)
        await click('Ajouter un appareil')
        const second = await browser.newPage({ hasTouch: true, ignoreHTTPSErrors: true })
        second.setDefaultTimeout(7500)
        await second.goto(url)
        await second.locator('#pair input').fill(await p.locator('strong.tracking-widest').innerText())
        await second.getByRole('button', { name: 'Associer' }).tap()
        await second.getByText(/Confirme l’écran/).waitFor()
        await click('Confirmer cet écran')
        await second.locator('#image[data-page="0"]').waitFor()
        const other = await p.evaluate(
          async () => (await window.api.starCitizen.snapshot()).lan.clients[1].id
        )
        const suffix = other.slice(0, 8)
        assert.equal(
          await p.evaluate((id) => window.api.starCitizen.lanConfigure(id, { slot: 2 }), other),
          false
        )
        await p.getByLabel('Cockpit attribué à ' + suffix).press('ArrowDown')
        await second.getByRole('button', { name: 'Cockpit 2', exact: true }).waitFor()
        await p.getByLabel('Qualité de ' + suffix).selectOption('eco')
        await p.getByLabel('Fluidité de ' + suffix).selectOption('8')
        await p.getByLabel('Page attribuée à ' + suffix).selectOption('1')
        await second.locator('#image[width="848"]').waitFor()
        await p.waitForFunction(
          () =>
            [...document.querySelectorAll('img[alt^="Aperçu de"]')].filter((i) => i.naturalWidth === 224)
              .length === 2
        )
        assert.equal(await screen.locator('#image').evaluate((i) => i.width), 1280)
        assert.deepEqual(
          await p.evaluate(async () =>
            (await window.api.starCitizen.snapshot()).lan.clients.map((c) => [c.slot, c.quality, c.fps])
          ),
          [
            [1, 'standard', 16],
            [2, 'eco', 8]
          ]
        )
        console.log('Écrans indépendants · deux cockpits, miniatures, qualités et cadences distinctes')
        await second.locator('#image[data-page="1"]').waitFor()
        assert(await second.locator('#next').isDisabled())
        // Restart only projection 2, reload its browser with the same pairing, then cancel.
        const storedPair = () =>
          p.evaluate(() =>
            [1, 2].map((n) => localStorage.getItem('lira-deck-shared-v1-layout2-' + n + '-profiles'))
          )
        const originals = await storedPair()
        const projectedNames = () =>
          app.evaluate(async ({ BrowserWindow }) => {
            const views = BrowserWindow.getAllWindows().filter((w) => w.webContents.isOffscreen())
            return Object.fromEntries(
              await Promise.all(
                views.map(async (w) => [
                  new URL(w.webContents.getURL()).searchParams.get('slot'),
                  await w.webContents.executeJavaScript(
                    "document.querySelector('#pads .keyname')?.textContent"
                  )
                ])
              )
            )
          })
        const namesBefore = await projectedNames()
        assert(namesBefore['1'] && namesBefore['2'])
        await click('Éditeur de cockpits · Studio')
        await studio.locator('.studioFleet button').nth(1).click()
        await studio.getByText('Identifier 2').waitFor()
        await atelier.locator('body.studio.editing').waitFor()
        await atelier.getByLabel('Nom du bouton').fill('REPRISE 02')
        await second.getByText(/termine l’édition du cockpit/).waitFor()
        await app.evaluate(({ BrowserWindow }) => {
          const view = BrowserWindow.getAllWindows().find(
            (w) =>
              w.webContents.isOffscreen() && new URL(w.webContents.getURL()).searchParams.get('slot') === '2'
          )
          view.destroy()
        })
        await second.reload()
        await second.locator('#image[data-page="1"]').waitFor()
        await second.getByText(/termine l’édition du cockpit/).waitFor()
        assert.deepEqual(await projectedNames(), { ...namesBefore, 2: 'REPRISE 02' })
        assert(await screen.locator('#image[data-page="2"]').isVisible())
        await studio.getByText('Annuler', { exact: true }).click()
        await studio.getByText('Disposition précédente rétablie').waitFor()
        await second.getByText(/termine l’édition du cockpit/).waitFor({ state: 'hidden' })
        await studio.getByText('Fermer', { exact: true }).click()
        assert.deepEqual(await projectedNames(), namesBefore)
        assert.deepEqual(await storedPair(), originals)
        assert.equal(taps, 4)
        console.log(
          'Reconnexion pendant édition · brouillon du poste 2 retrouvé, poste 1 intact, annulation et stockage inchangés'
        )
        await second.locator('#immerse').tap()
        await second.reload()
        await second.locator('#image[data-page="1"]').waitFor()
        assert(await second.locator('nav').isHidden())
        await second.locator('#reveal').tap()
        await second.locator('nav').waitFor()
        await second.getByRole('button', { name: 'Cockpit 2', exact: true }).waitFor()
        assert.equal(await second.locator('#image').evaluate((i) => i.width), 848)
        assert(await screen.locator('#image[data-page="2"]').isVisible())
        for (const [format, w, h] of [
          ['portrait', 477, 848],
          ['wide', 848, 363]
        ]) {
          await p.getByLabel('Format de ' + suffix).selectOption(format)
          const canvas = second.locator('#image[width="' + w + '"]')
          await canvas.waitFor()
          const rect = await canvas.boundingBox()
          assert(Math.abs(rect.width / rect.height - w / h) < 0.01)
          assert.equal(await screen.locator('#image').evaluate((i) => i.width), 1280)
        }
        await p.evaluate((id) => window.api.starCitizen.lanRevoke(id), other)
        await second.locator('#pair input').waitFor()
        await second.close()
        frozen = true
        await screen.getByText('En attente du signal', { exact: true }).waitFor()
        assert(!(await screen.locator('#image').isVisible()))
        frozen = false
        await screen.locator('#image[data-page="2"]').waitFor()
        await screen.getByRole('button', { name: 'Jauges' }).tap()
        await screen.locator('#image[data-page="0"]').waitFor()
        await p.evaluate((id) => window.api.starCitizen.lanRevoke(id), id)
        await screen
          .locator('#notice')
          .filter({ hasText: /Écran déconnecté/ })
          .waitFor()
        await screen.reload()
        await screen.locator('#pair input').waitFor()
        assert(await screen.evaluate(() => sessionStorage.length === 0))
        await click('Arrêter le partage réseau')
        await click('Poste de pilotage')
        assert(!(await screen.locator('#image').isVisible()))
        console.log(
          'URL HTTPS OK · attente, identification, confirmation, JPEG, plein écran tactile, reprise après F5, révocation et arrêt'
        )
      } finally {
        await browser.close()
      }
    }
    await click('Déconnecter')
    await panel.getByText('Déconnecté').waitFor()
    assert(
      await panel
        .locator('[data-id=hydrogen] .value')
        .evaluate((el) => el.getAttribute('visibility') === 'hidden' && !el.getAnimations().length)
    )
    await idle.waitFor()
    assert.equal(await activate.count(), 0)
    assert.equal(taps, process.env.LIRA_TEST_BROWSER && NETWORK_LIVE ? 4 : 3)
    if (!NETWORK_LIVE) {
      await click('En vol')
      await click('Écrans et réseau')
      await p.getByLabel('Interface réseau').selectOption('127.0.0.1')
      await p.getByLabel('Contenu partagé').selectOption('1')
      await click('Activer le partage réseau')
      const code = await p.locator('strong.tracking-widest').innerText()
      if (process.env.LIRA_TEST_BROWSER) {
        const browser = await chromium.launch({
          executablePath: process.env.LIRA_TEST_BROWSER,
          args: ['--no-sandbox']
        })
        try {
          const screen = await browser.newPage({ hasTouch: true, ignoreHTTPSErrors: true })
          screen.setDefaultTimeout(7000)
          await screen.goto(await p.locator('b.select-text').innerText())
          await screen.locator('#pair input').fill(code)
          await screen.getByRole('button', { name: 'Associer' }).tap()
          await click('Confirmer cet écran')
          await screen.locator('#image[data-page="0"]').waitFor()
          await screen.getByRole('button', { name: 'Cockpit 1', exact: true }).tap()
          await screen.locator('#image[data-page="1"]').waitFor()
          assert.equal(await screen.locator('#targets button').count(), 0)
          assert.equal(await p.locator('[data-sc-remote]').count(), 0)
          const { id } = (await network()).clients[0]
          assert.match(await invoke('lanActions', { id, enable: true, activate: true }), /simulation/)
          assert.equal((await network()).clients[0].actions, false)
        } finally {
          await browser.close()
        }
      }
      // La connexion au jeu ferme le partage de simulation.
      await invoke('start', { phrase, remember: false, autoActions: false })
      await p.waitForFunction(async () => {
        const s = await window.api.starCitizen.snapshot()
        return !s.simulation && s.status === 'Flux actif'
      })
      assert.equal(await network(), null)
      assert.equal(await invoke('lanStart', { address: '127.0.0.1', slot: 1 }), null)
      await invoke('disconnect')
      console.log('Écran réseau en simulation OK · lecture seule, fermé à la connexion au jeu')
    }
    console.log(
      'Atelier OK · touche micro, copie, API seule, essai isolé, profils, voyants, luminosité, reconnexion et verrouillage manuel'
    )
    console.log(
      'Electron OK · 50 %, zéro, deux fenêtres, refus des commandes génériques et du clic synthétique, un seul appel, verrouillage et déconnexion'
    )
  } finally {
    await app.close()
  }
})()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => {
    server.forceShutdown()
    fs.rmSync(temp, { recursive: true, force: true })
  })
