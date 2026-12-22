// Après npm run build : parcours de l’assistant dans la vraie application, avec un profil temporaire.
// Conversation, transcription et synthèse sont simulées. Rien ne part sur Internet.
const { _electron } = require('playwright-core')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const temp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'lira-app-'))
let service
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
    const sent = async (list) => {
      for (let i = 0; i < 60; i++) {
        if ((await app.evaluate(() => globalThis.said.length)) >= list.length) break
        await p.waitForTimeout(100)
      }
      assert.deepEqual(await app.evaluate(() => globalThis.said), list)
      await p.getByRole('button', { name: 'Envoyer', exact: true }).waitFor()
    }
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].webContents.send('external:ask', { text: 'Demande externe' })
    )
    const said = ['Demande externe']
    await sent(said)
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
    console.log('Chat · demande externe, message, commande, réponse et saisie gardées en changeant d’écran')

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

    // Cockpits enregistrés par une ancienne version.
    await app.evaluate(({ app }, dir) => app.setPath('appData', dir), temp)
    await click('Cockpit')
    await p.getByRole('heading', { name: 'Ton cockpit a déménagé' }).waitFor()
    await p.getByText(/Aucun cockpit enregistré/).waitFor()
    await click('Chat')
    const book = 'lira-deck-shared-v1-layout2-1-profiles'
    await p.evaluate(async (book) => {
      localStorage.setItem(book, '{"entries":[]}')
      localStorage.setItem('lira-voice-wake-lira', 'Capitaine')
      localStorage.setItem('lira-voice-wake-nova', 'Nova')
      await new Promise((ok) => {
        const request = indexedDB.open('lira-deck-revisions', 1)
        request.onupgradeneeded = () => request.result.createObjectStore('posts')
        request.onsuccess = () => {
          const tx = request.result.transaction('posts', 'readwrite')
          tx.objectStore('posts').put({ versions: [{ page: 0 }] }, '1:7')
          tx.oncomplete = () => ok(request.result.close())
        }
      })
    }, book)
    fs.writeFileSync(path.join(temp, 'lira-screens.json'), '[]')
    await click('Cockpit')
    if (process.env.LIRA_SHOTS) await p.screenshot({ path: path.join(process.env.LIRA_SHOTS, 'cockpit.png') })
    await click('Envoyer mes cockpits')
    await p.getByText(/Copie prête/).waitFor()
    const text = fs.readFileSync(path.join(temp, 'Lira Deck transfert', 'cockpits.json'), 'utf8')
    const file = JSON.parse(text)
    assert.deepEqual(file.storage, { [book]: '{"entries":[]}', 'lira-voice-wake-lira': 'Capitaine' })
    assert.deepEqual(file.revisions, [['1:7', { versions: [{ page: 0 }] }]])
    assert.deepEqual(file.screens, [])
    assert.equal(file.settings.stt.globalKey, mic)
    assert(!text.includes('synthetic') && !text.includes('persona-privé') && !text.includes('Bonjour'))
    assert.equal(await p.evaluate((book) => localStorage.getItem(book), book), '{"entries":[]}')
    console.log('Cockpit · envoi vers Lira Deck sans clé ni conversation, données d’origine gardées')
  } finally {
    await app.close()
    service?.close()
    fs.rmSync(temp, { recursive: true, force: true })
  }
})().catch((error) => {
  console.error(error)
  process.exit(1)
})
