// Après npm run build : parcours de l’assistant dans la vraie application, avec un profil temporaire.
// Conversation, transcription et synthèse sont simulées. Rien ne part sur Internet.
const { _electron } = require('playwright-core')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const temp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'lira-app-'))
let service, fleet
;(async () => {
  fs.mkdirSync(path.join(temp, 'data'))
  fs.writeFileSync(
    path.join(temp, 'data', 'settings.json'),
    JSON.stringify({
      onboarded: true,
      // Réglage de la 0.1.67 : le bandeau doit prévenir que Whisper local a disparu.
      sttPrefetched: true,
      stt: { provider: 'local', acceleration: 'auto', model: 'Xenova/whisper-base' },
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
      args: ['--use-fake-device-for-media-stream', '--no-sandbox', '--disable-gpu', '--user-data-dir=' + temp, '.'],
      timeout: 15000
    })
  try {
    const p = await app.firstWindow()
    p.setDefaultTimeout(6000)
    p.on('pageerror', (error) => console.error(error.message))
    const click = (name) => p.getByRole('button', { name, exact: true }).click()
    await p.locator('textarea').first().waitFor()
    await p.getByText(/Lira ne transcrit plus la voix sur ce PC/).waitFor()
    await click('Plus tard')
    await p.getByText(/Lira ne transcrit plus la voix sur ce PC/).waitFor({ state: 'detached' })
    const migrated = await p.evaluate(() => window.api.settings.get())
    assert.equal(migrated.stt.provider, '')
    assert(!('model' in migrated.stt))
    assert.equal(migrated.groups, undefined)
    assert.equal(migrated.activePersonaId, 'lira')
    assert.equal(migrated.commands.length, 0)
    assert.equal(await p.evaluate(() => window.api.starCitizen), undefined)
    assert(!(await p.evaluate(() => window.api.command.run({ type: 'key', value: 'N' }))).ok)

    await click('Réglages')
    await p.getByRole('button', { name: 'Voix', exact: true }).click()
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
    await p.waitForFunction(async () => (await window.api.settings.get()).voice.engine === 'windows')
    assert.equal(await app.evaluate(() => globalThis.edgeCalls), 2)
    console.log('Voix · refus 403 simulé, voix distante exclue, lecture Windows et débit')

    await p.getByRole('button', { name: 'Micro', exact: true }).click()
    await click('Modifier')
    const mic = 'Control+Shift+F8'
    await p.locator('input:focus').first().press(mic)
    await p.getByText(/Raccourci micro .* actif/).waitFor()
    assert(await app.evaluate(({ globalShortcut }, key) => globalShortcut.isRegistered(key), mic))
    // Souris et joystick pendant la capture, puis retour au clavier.
    const chosen = (key) =>
      p.waitForFunction(async (value) => (await window.api.settings.get()).stt.globalKey === value, key)
    const shown = (text) => p.waitForFunction((v) => [...document.querySelectorAll('input')].some((e) => e.value === v), text)
    await click('Modifier')
    await p.locator('input:focus').first().click({ button: 'middle' })
    await chosen('Mouse3')
    await click('Modifier')
    await p.locator('input:focus').first().waitFor()
    await p.evaluate(() => window.dispatchEvent(new MouseEvent('mousedown', { button: 3, altKey: true })))
    await chosen('Alt+Mouse4')
    await shown('Alt+Souris bouton 4')
    const stick = 'Joy:' + 'a'.repeat(32) + ':' + 'b'.repeat(32) + ':B12:Manche%20d%E2%80%99essai'
    await click('Modifier')
    await p.locator('input:focus').first().waitFor()
    await app.evaluate(({ BrowserWindow }, key) => {
      for (const win of BrowserWindow.getAllWindows()) win.webContents.send('stt:stick', key)
    }, stick)
    await chosen(stick)
    await shown('Manche d’essai · bouton 12')
    if (process.platform === 'win32') await p.getByText(/Manche d’essai · bouton 12 » : appareil débranché/).waitFor()
    if (process.env.LIRA_STICK_SCREENSHOT) await p.screenshot({ path: process.env.LIRA_STICK_SCREENSHOT })
    await click('Modifier')
    await p.locator('input:focus').first().press(mic)
    await chosen(mic)
    await p.getByText(/Raccourci micro .* actif/).waitFor()
    console.log('Réglages · bouton de souris et de joystick choisis comme touche micro')
    // Capture, décodage et envoi réels vers un serveur de la boucle locale.
    let spoken = 'Bonjour à la voix'
    service = require('node:http').createServer(async (req, res) => {
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      const body = Buffer.concat(chunks).toString('latin1')
      assert.equal(req.url, '/v1/audio/transcriptions')
      assert(body.includes('RIFF') && body.includes('name="model"\r\n\r\nmodel-test'))
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ text: spoken }))
    })
    await new Promise((ok) => service.listen(0, '127.0.0.1', ok))
    await p.getByLabel('Moteur de reconnaissance').selectOption('custom')
    await p.getByPlaceholder('https://mon-serveur/v1').fill('http://127.0.0.1:' + service.address().port + '/v1')
    await p.getByPlaceholder('clé du service').fill('synthetic')
    await p.getByPlaceholder('whisper-1').fill('model-test')
    await p.waitForFunction(async () => (await window.api.settings.get()).stt.cloudModel === 'model-test')

    await click('Commandes')
    await p.getByText('Aucune commande. Ajoute-en une ci-dessous.').waitFor()
    await click('+ Nouvelle commande')
    await p.getByPlaceholder('Mot-clé déclencheur (ex. LIRA status)').fill('statut')
    await p.locator('.general-commands input.flex-1').fill('Donne-moi le statut')
    await p.waitForFunction(async () => (await window.api.settings.get()).commands[0]?.action.value === 'Donne-moi le statut')
    if (process.env.LIRA_SHOTS) await p.screenshot({ path: path.join(process.env.LIRA_SHOTS, 'commandes.png') })

    await app.evaluate(({ ipcMain }) => {
      globalThis.said = []
      ipcMain.removeAllListeners('chat:send')
      ipcMain.on('chat:send', (e, messages) => {
        globalThis.said.push(messages.at(-1)?.content)
        globalThis.answer = (text) => e.sender.send('chat:done', text)
        if (globalThis.holdAnswer) e.sender.send('chat:chunk', 'Début de réponse')
        else globalThis.answer('Chat simulé')
      })
    })
    // Tant que la réponse précédente n’est pas affichée, le Chat ignore Entrée.
    const sentTo = async (count) => {
      for (let i = 0; i < 60; i++) {
        if ((await app.evaluate(() => globalThis.said.length)) >= count) break
        await p.waitForTimeout(100)
      }
    }
    const sent = async (list) => {
      await sentTo(list.length)
      assert.deepEqual(await app.evaluate(() => globalThis.said), list)
      await p.getByRole('button', { name: 'Envoyer', exact: true }).waitFor()
    }
    await click('Chat')
    const said = []
    const chat = p.locator('textarea').first()
    if (process.env.LIRA_SHOTS) await p.screenshot({ path: path.join(process.env.LIRA_SHOTS, 'chat.png') })
    await chat.fill('Bonjour')
    await chat.press('Enter')
    said.push('Bonjour')
    await sent(said)
    await chat.fill('statut')
    await click('Envoyer')
    said.push('Donne-moi le statut')
    await sent(said)

    // Quitter le Chat ne perd ni la question, ni la réponse, ni le texte en cours de saisie.
    await app.evaluate(() => (globalThis.holdAnswer = true))
    await chat.fill('Question avant de partir')
    await chat.press('Enter')
    said.push('Question avant de partir')
    await p.getByText('Début de réponse').waitFor()
    await chat.fill('Suite à envoyer')
    await click('Personnages')
    await app.evaluate(() => {
      globalThis.holdAnswer = false
      globalThis.answer('Réponse arrivée entre-temps')
    })
    await click('Chat')
    await p.getByText('Question avant de partir').waitFor()
    await p.getByText('Réponse arrivée entre-temps').waitFor()
    assert.equal(await chat.inputValue(), 'Suite à envoyer')
    await chat.fill('')
    console.log('Chat · message, commande, réponse et saisie gardées en changeant d’écran')

    // Une image web ne se charge qu’après un clic. Toute requête vers ces sites est notée puis bloquée.
    await app.evaluate(({ session }) => {
      globalThis.imageRequests = []
      session.defaultSession.webRequest.onBeforeRequest((details, reply) => {
        const cancel = details.url.includes('images.test')
        if (cancel) globalThis.imageRequests.push(details.url)
        reply({ cancel })
      })
      globalThis.holdAnswer = true
    })
    await chat.fill('Montre un exemple')
    await chat.press('Enter')
    said.push('Montre un exemple')
    await sentTo(said.length)
    await app.evaluate(() => {
      globalThis.holdAnswer = false
      globalThis.answer(
        '![un](https://a.images.test/1.png?q=secret) [![deux](https://b.images.test/2.png)](https://b.images.test/) ' +
          '![partage](//c.images.test/3.png) ![clair](http://d.images.test/4.png) fin des images'
      )
    })
    await p.getByText('fin des images').waitFor()
    await p.waitForTimeout(500)
    assert.deepEqual(await app.evaluate(() => globalThis.imageRequests), [])
    assert.equal(await p.getByRole('button', { name: /^Afficher l’image/ }).count(), 2)
    if (process.env.LIRA_SHOTS) await p.screenshot({ path: path.join(process.env.LIRA_SHOTS, 'image-web.png') })
    await click('Afficher l’image (a.images.test)')
    await p.locator('img[alt=un]').waitFor({ state: 'attached' })
    await p.waitForTimeout(300)
    assert.deepEqual(await app.evaluate(() => globalThis.imageRequests), ['https://a.images.test/1.png?q=secret'])
    await app.evaluate(({ session }) => session.defaultSession.webRequest.onBeforeRequest(null))
    console.log('Chat · image web affichée seulement après un clic')

    // Seuls les liens web quittent l’application.
    await app.evaluate(({ shell }) => {
      globalThis.opened = []
      globalThis.realOpen = shell.openExternal
      shell.openExternal = async (url) => void globalThis.opened.push(url)
      globalThis.holdAnswer = true
    })
    await chat.fill('Donne des liens')
    await chat.press('Enter')
    said.push('Donne des liens')
    await sentTo(said.length)
    await app.evaluate(() => {
      globalThis.holdAnswer = false
      globalThis.answer('[partage](//liens.test/a.txt) [courriel](mailto:a@liens.test) [site](https://liens.test/) fin des liens')
    })
    await p.getByText('fin des liens').waitFor()
    for (const name of ['partage', 'courriel', 'site']) await p.getByRole('link', { name, exact: true }).click()
    await p.waitForTimeout(300)
    assert.deepEqual(await app.evaluate(() => globalThis.opened), ['https://liens.test/'])
    await app.evaluate(({ shell }) => void (shell.openExternal = globalThis.realOpen))
    console.log('Chat · seuls les liens web s’ouvrent')

    const micToggle = (edge) =>
      app.evaluate(({ BrowserWindow }, edge) => BrowserWindow.getAllWindows()[0].webContents.send('stt:toggle', edge), edge)
    const say = async (text, [start, stop]) => {
      spoken = text
      await start()
      await p.getByText('Écoute en cours…', { exact: true }).waitFor()
      await p.waitForTimeout(1000)
      await stop()
    }
    const button = () => p.locator('button', { hasText: /^[🎤⏺]$/u }).click()
    await say('Bonjour à la voix', [button, button])
    said.push('Bonjour à la voix')
    await sent(said)
    // Une commande dictée part toujours, y compris au maintien du raccourci global.
    await say('Statut.', [() => micToggle('down'), () => micToggle('up')])
    said.push('Donne-moi le statut')
    await sent(said)
    console.log('Micro · dictée au bouton et au raccourci maintenu, commande reconnue')

    // Essai des réglages : la touche ouvre le micro, la barre bouge, rien ne part dans le chat.
    await click('Réglages')
    await p.getByRole('button', { name: 'Micro', exact: true }).click()
    await p.getByRole('option', { name: /^Micro par défaut de Windows/ }).waitFor({ state: 'attached' })
    await p.evaluate(() => (document.hasFocus = () => true))
    spoken = 'Essai de ma touche'
    await micToggle()
    await p.getByText('Parle maintenant, la barre doit bouger.').waitFor()
    await p.waitForFunction(() => new DOMMatrix(getComputedStyle(document.querySelector('.mic-meter span')).transform).a > 0.3)
    if (process.env.LIRA_SHOTS) await p.screenshot({ path: path.join(process.env.LIRA_SHOTS, 'essai-micro.png') })
    await p.waitForTimeout(1000)
    await micToggle()
    await p.getByText('✓ Voix captée et reconnue : « Essai de ma touche »').waitFor()
    await p.evaluate(() => delete document.hasFocus)

    // Depuis une autre page, la touche ouvre le Chat et lance l’écoute, au maintien comme en bascule.
    for (const [text, edges] of [
      ['Depuis les commandes', ['down', 'up']],
      ['Encore depuis les commandes', [undefined, undefined]]
    ]) {
      await click('Commandes')
      await say(text, edges.map((edge) => () => micToggle(edge)))
      said.push(text)
      await sent(said)
    }
    console.log('Micro · essai des réglages avec barre de niveau, touche active depuis une autre page')

    // Star Citizen : une case, un essai avec des sites simulés, puis l’outil proposé à l’IA.
    await app.evaluate(() => {
      const real = globalThis.fetch
      globalThis.fetch = async (url, options) => {
        const { hostname, pathname } = new URL(url)
        if (hostname === 'api.star-citizen.wiki') return Response.json({ data: [{ name: 'Carrack', cargo_capacity: 456 }] })
        if (hostname !== 'status.robertsspaceindustries.com') return real(url, options)
        if (pathname === '/index.xml') return new Response('<item><title>[Resolved] Live Deployment</title></item>')
        return Response.json({ summaryStatus: 'operational', systems: [] })
      }
    })
    await click('Réglages')
    await p.getByRole('button', { name: 'Connexions', exact: true }).click()
    assert((await p.evaluate(() => window.api.tools.run('sc_ship', { name: 'Carrack' }))).result.error)
    await p.getByRole('button', { name: /Star Citizen Vaisseaux, objets/ }).click()
    await p.getByLabel('Activer les outils Star Citizen').check()
    await p.getByText(/^Sans compte ni clé/).locator('..').getByRole('button', { name: '▶ Tester la connexion' }).click()
    await p.getByText('✓ Wiki : Carrack, 456 SCU').waitFor()
    await p.getByText('✓ Serveurs : tout fonctionne').waitFor()
    assert((await p.evaluate(() => window.api.settings.get())).starCitizenWiki.enabled)
    if (process.env.LIRA_SHOTS) {
      await p.getByText('✓ Serveurs : tout fonctionne').scrollIntoViewIfNeeded()
      await p.screenshot({ path: path.join(process.env.LIRA_SHOTS, 'star-citizen.png') })
    }
    console.log('Star Citizen · activé d’un clic, fiche et état des serveurs lus')
    await click('Chat')

    // Star Fleet : connexion à un serveur simulé, lecture de la flotte, jeton chiffré, déconnexion.
    const fleetCalls = []
    fleet = require('node:http').createServer(async (req, res) => {
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      fleetCalls.push([req.method, req.url, req.headers.authorization, Buffer.concat(chunks).toString()])
      const reply = req.url.includes('action=login')
        ? { access_token: 'jeton-acces', refresh_token: 'jeton-suite', user: { username: 'Pilote' }, corporation: { name: 'Corpo test' } }
        : req.url.startsWith('/api/me.php')
          ? { user: { username: 'Pilote' }, corporation: { name: 'Corpo test' }, summary: { my_fleet: { total_ships: 2 }, corp_fleet: { total_ships: 9 } } }
          : req.url.startsWith('/api/ships.php')
            ? { items: [{ id: 5, name: 'Cutlass Black' }] }
            : { effective_scope: 'corp', ships: [{ name: 'Hercules', owners: [{ username: 'Pilote' }] }] }
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ ok: true, ...reply }))
    })
    await new Promise((ok) => fleet.listen(0, '127.0.0.1', ok))
    await click('Réglages')
    await p.getByRole('button', { name: 'Connexions', exact: true }).click()
    await p.getByRole('button', { name: /Star Fleet \(Star Citizen\)/ }).click()
    await p.getByText(/pas besoin d’activer l’outil UEX Corp en plus/).waitFor()
    if (process.env.LIRA_SHOTS) await p.screenshot({ path: path.join(process.env.LIRA_SHOTS, 'star-fleet-connexion.png') })
    await p.getByPlaceholder('https://…/api/v1').fill('http://127.0.0.1:' + fleet.address().port + '/api/')
    await p.getByLabel('Pseudo, e-mail ou handle RSI').fill('Pilote')
    await p.getByLabel('Mot de passe').fill('mot-de-passe-test')
    await click('Se connecter')
    await p.getByText('✓ Connecté : Pilote · Corpo test').waitFor()
    await p.getByText('Ton hangar : 2 vaisseau(x). Flotte de la corporation : 9.').waitFor()
    // L’activation suit la connexion, avec l’enregistrement automatique des réglages.
    let enabled = false
    for (let i = 0; i < 60 && !enabled; i++) {
      enabled = (await p.evaluate(() => window.api.settings.get())).starFleet.enabled
      if (!enabled) await p.waitForTimeout(100)
    }
    assert(enabled)
    if (process.env.LIRA_SHOTS) await p.screenshot({ path: path.join(process.env.LIRA_SHOTS, 'star-fleet.png') })
    const login = JSON.parse(fleetCalls.find(([, url]) => url.includes('action=login'))[3])
    assert.equal(login.scopes, 'read,write')
    const read = await p.evaluate(() => window.api.tools.run('starfleet_fleet', { query: 'Hercules' }))
    assert(read.result?.ships, JSON.stringify(read))
    assert.equal(read.result.ships[0].owners[0].username, 'Pilote')
    assert.equal(fleetCalls.at(-1)[2], 'Bearer jeton-acces')
    // Un ajout part seulement après « Envoyer », jamais après « Annuler ».
    await app.evaluate(({ dialog }) => {
      globalThis.asked = []
      dialog.showMessageBox = async (_window, options) => {
        globalThis.asked.push(options)
        return { response: globalThis.asked.length - 1 }
      }
    })
    const add = () => p.evaluate(() => window.api.tools.run('starfleet_add_ship', { ship: 'cutlass black', acquired: 'ingame' }))
    const added = () => fleetCalls.filter(([, url]) => url.includes('action=add'))
    assert((await add()).result.cancelled)
    assert.equal(added().length, 0)
    assert((await add()).result.ok)
    assert.equal(added().length, 1)
    assert.equal(JSON.parse(added()[0][3]).ship_id, 5)
    const [asked] = await app.evaluate(() => globalThis.asked)
    assert(asked.detail.includes('Cutlass Black') && asked.defaultId === 0 && asked.cancelId === 0)
    const disk = fs.readFileSync(path.join(temp, 'data', 'settings.json'), 'utf8')
    assert(!disk.includes('mot-de-passe-test'))
    if (process.platform === 'win32') assert(!disk.includes('jeton-acces') && !disk.includes('jeton-suite'))
    await click('Déconnecter')
    await p.getByLabel('Mot de passe').waitFor()
    assert.equal((await p.evaluate(() => window.api.settings.get())).starFleet.accessToken, '')
    assert((await p.evaluate(() => window.api.tools.run('starfleet_fleet', {}))).result.error)
    console.log('Star Fleet · connexion, flotte lue, ajout envoyé seulement après confirmation, mot de passe non enregistré, déconnexion')

    await click('Réglages')
    await click('Sauvegarde et version')
    const link = p.getByRole('link', { name: 'Lira Deck', exact: true })
    assert.equal(await link.getAttribute('href'), 'https://github.com/Anthanaab/LiraDeck/releases/latest')
    assert.equal(await p.getByRole('button', { name: /Cockpit/ }).count(), 0)
    if (process.env.LIRA_SHOTS) await p.screenshot({ path: path.join(process.env.LIRA_SHOTS, 'version.png') })
    console.log('Réglages · lien vers Lira Deck, aucune entrée Cockpit')
  } finally {
    await app.close()
    service?.close()
    fleet?.close()
    fs.rmSync(temp, { recursive: true, force: true })
  }
})().catch((error) => {
  console.error(error)
  process.exit(1)
})
