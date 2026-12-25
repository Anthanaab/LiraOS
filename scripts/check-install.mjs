// Windows, après le paquet : les données survivent aux installations, même quand une version
// d'avant la correction a été installée dans le dossier des données (%APPDATA%).
// Installe et désinstalle vraiment : réservé à la machine de test de GitHub.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'

if (process.platform !== 'win32' || !process.env.CI) throw new Error('Réservé à la machine de test Windows.')

const { name, version, build } = JSON.parse(readFileSync('package.json', 'utf8'))
const product = build.productName
const installerName = (v) => `${product.replace(' ', '')}-Setup-${v}.exe`
const LAST_AFFECTED = name === 'liradeck' ? '0.2.5' : '0.1.72'

const data = join(process.env.APPDATA, name)
const program = join(process.env.LOCALAPPDATA, 'Programs', product)
const current = join(process.cwd(), 'dist', installerName(version))
const old = join(mkdtempSync(join(tmpdir(), 'lira-install-')), 'ancien.exe')
const { owner, repo } = build.publish
execFileSync('curl.exe', ['-fsSL', '--retry', '3', '-o', old,
  `https://github.com/${owner}/${repo}/releases/download/v${LAST_AFFECTED}/${installerName(LAST_AFFECTED)}`])

// `/D=` doit rester le dernier argument, sans guillemets.
function run(exe, args) {
  const done = spawnSync(exe, [args], { windowsVerbatimArguments: true, timeout: 180000, argv0: `"${exe}"` })
  assert.equal(done.error, undefined)
  assert.equal(done.status, 0, `${exe} ${args}`)
}
const files = { 'data/settings.json': '{"cle":"essai"}', 'data/history.json': '{}', 'Local State': '{"os_crypt":{}}' }
function writeData() {
  mkdirSync(join(data, 'data'), { recursive: true })
  for (const [file, text] of Object.entries(files)) writeFileSync(join(data, file), text)
}
function assertHealthy(step) {
  for (const [file, text] of Object.entries(files)) {
    assert(existsSync(join(data, file)), `${step} : ${file} effacé`)
    assert.equal(readFileSync(join(data, file), 'utf8'), text, `${step} : ${file} modifié`)
  }
  for (const left of [`${product}.exe`, 'resources', 'locales', 'ffmpeg.dll'])
    assert(!existsSync(join(data, left)), `${step} : ${left} resté parmi les données`)
}

// Ancienne version dans le dossier des données, puis mise à jour.
run(old, `/S /currentuser /D=${data}`)
assert(existsSync(join(data, `${product}.exe`)), 'ancienne version non installée dans les données')
writeData()
run(current, '/S --updated')
assertHealthy('mise à jour')
assert(existsSync(join(program, `${product}.exe`)), 'programme absent du dossier habituel')

run(current, '/S')
assertHealthy('réinstallation')

// Dossier des données demandé explicitement.
run(current, `/S /currentuser /D=${data}`)
assertHealthy('dossier interdit')
assert(existsSync(join(program, `${product}.exe`)))

run(join(program, `Uninstall ${product}.exe`), `/S /currentuser _?=${program}`)
assertHealthy('désinstallation')
assert(!existsSync(join(program, `${product}.exe`)))
console.log('Installation : données conservées.')
