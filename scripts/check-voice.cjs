// Vraies voix de vaisseau : téléchargement du modèle, installation, lecture des quatre voix, suppression.
// Sur Windows, utilise le programme empaqueté pour vérifier que le moteur y est complet.
const { _electron } = require('playwright-core')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'lira-voix-'))
const packaged = path.resolve('dist/win-unpacked/LiraOS.exe')
const real = process.platform === 'win32' && fs.existsSync(packaged)
;(async () => {
  fs.mkdirSync(path.join(temp, 'data'))
  fs.writeFileSync(
    path.join(temp, 'data', 'settings.json'),
    JSON.stringify({ onboarded: true, voice: { engine: 'ship' }, stt: { provider: '' } })
  )
  const app = await _electron.launch({
    executablePath: real ? packaged : require('electron'),
    args: ['--no-sandbox', '--disable-gpu', '--user-data-dir=' + temp, ...(real ? [] : ['.'])],
    timeout: 20000
  })
  try {
    const p = await app.firstWindow()
    p.setDefaultTimeout(15000)
    const click = (name) => p.getByRole('button', { name, exact: true }).click()
    await click('Réglages')
    await click('Voix')
    assert(await p.getByRole('button', { name: '▶ Tester', exact: true }).isDisabled())
    const shot = async (name) => {
      if (process.env.LIRA_SHOTS) await p.screenshot({ path: path.join(process.env.LIRA_SHOTS, name + '.png') })
    }
    await shot('voix-a-telecharger')
    await click('Télécharger les voix')
    await p.getByText(/^Téléchargement… [1-9]/).waitFor({ timeout: 60000 })
    await shot('voix-telechargement')
    await p.getByText('✓ Voix installées').waitFor({ timeout: 240000 })
    await shot('voix-installees')

    const sounds = new Set()
    for (const language of ['fr', 'en'])
      for (const name of ['ordinateur', 'intercom', 'synthetique', 'doux']) {
        const text = language === 'fr' ? 'On a encore le temps de faire un détour.' : 'We still have time for a detour.'
        const start = Date.now()
        const res = await p.evaluate(([text, voice]) => window.api.tts.speak(text, voice), [text, { engine: 'ship', name, language }])
        assert(res.ok, res.error)
        const sound = Buffer.from(res.dataUrl.split(',')[1], 'base64')
        const seconds = (sound.length - 44) / 2 / sound.readUInt32LE(24)
        assert(seconds > 1 && seconds < 6, name + ' ' + seconds)
        sounds.add(res.dataUrl)
        console.log(`${name} ${language} · ${seconds.toFixed(1)} s de voix en ${((Date.now() - start) / 1000).toFixed(1)} s`)
      }
    assert.equal(sounds.size, 8)

    await p.getByLabel('Voix de vaisseau', { exact: true }).selectOption('doux')
    await click('▶ Tester')
    await p.getByText('Lecture sur ce PC.').waitFor({ timeout: 30000 })
    await click('Supprimer les voix')
    await p.getByRole('button', { name: 'Télécharger les voix', exact: true }).waitFor()
    assert.deepEqual(fs.readdirSync(path.join(temp, 'voix-vaisseau')), [])
    console.log('Voix de vaisseau · installées, lues puis supprimées' + (real ? ' avec le programme empaqueté' : ''))
  } finally {
    await app.close()
    fs.rmSync(temp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
  }
})().catch((error) => {
  console.error(error)
  process.exit(1)
})
