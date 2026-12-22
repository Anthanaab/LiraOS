// Restore the unchanged runtime from the latest stable Windows distribution. Never run the installer.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync, chmodSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { path7za } from '7zip-bin'
import { extractFile } from '@electron/asar'

const filename = 'live2dcubismcore.min.js'
const curl = process.platform === 'win32' ? 'curl.exe' : 'curl'
const flags = ['--proto', '=https', '--fail', '--location', '--retry', '3', '--silent', '--show-error']
const repo = 'Anthanaab/LiraOS'
const release = JSON.parse(
  execFileSync(curl, [...flags, 'https://api.github.com/repos/' + repo + '/releases/latest'], {
    encoding: 'utf8'
  })
)
if (!/^v\d+\.\d+\.\d+$/.test(release.tag_name) || release.draft || release.prerelease)
  throw Error('Version stable introuvable')
const name = 'LiraOS-Setup-' + release.tag_name.slice(1) + '.exe'
const digest = release.assets.find((a) => a.name === name)?.digest
if (!/^sha256:[a-f0-9]{64}$/.test(digest)) throw Error('Empreinte de l’installateur introuvable')
const asset = 'https://github.com/' + repo + '/releases/download/' + release.tag_name + '/' + name
console.log('Live2D · source vérifiée à utiliser : ' + name)
function verify(bytes, digest) {
  if (createHash('sha256').update(bytes).digest('hex') !== digest) throw Error('Empreinte SHA-256 incorrecte')
}
const dir = mkdtempSync(join(tmpdir(), 'lira-core-'))
try {
  const pkg = join(dir, 'setup.exe')
  execFileSync(curl, [...flags, '-o', pkg, asset])
  verify(readFileSync(pkg), digest.slice(7))
  if (process.platform !== 'win32') chmodSync(path7za, 0o755)
  execFileSync(path7za, ['x', '-t7z', pkg, 'resources/app.asar'], { cwd: dir })
  const core = extractFile(join(dir, 'resources/app.asar'), join('out', 'renderer', filename))
  verify(core, '25ae938cb4fe282ce189b357bcc97e603d1e1f7ec78bf04150d401c23cdc792f')
  mkdirSync('src/renderer/public', { recursive: true })
  writeFileSync(join('src/renderer/public', filename), core)
} finally {
  rmSync(dir, { recursive: true, force: true })
}
