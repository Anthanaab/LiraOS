import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { parse } from '@babel/parser'
import { EN, translate, translateMessage, makeT } from '../src/renderer/src/lib/i18n.js'
import { flightAlerts, alertSettings } from '../src/shared/flightAlerts.js'
import { personaOptions, scriptFor, styles } from '../src/shared/flightPersona.js'

const root = new URL('../src/', import.meta.url)
const source = (path) => readFileSync(new URL(path, root), 'utf8')
const folder = (path) =>
  readdirSync(new URL(path, root))
    .filter((name) => /\.jsx?$/.test(name))
    .map((name) => path + name)

function literals(path, visit) {
  function walk(node, parents) {
    if (!node?.type) return
    visit(node, parents)
    for (const [key, value] of Object.entries(node)) {
      if (key.endsWith('Comments') || key === 'loc') continue
      for (const child of Array.isArray(value) ? value : [value]) walk(child, [node, ...parents])
    }
  }
  walk(parse(source(path), { sourceType: 'module', plugins: ['jsx'] }).program, [])
}
const isT = (node) =>
  node?.type === 'CallExpression' &&
  (node.callee.name === 't' || (node.callee.object?.name === 't' && node.callee.property.name === 'plural'))
const holes = (text) => [...text.matchAll(/\{\w+\}/g)].map(String).sort()

test('Chaque texte passé à t() possède une traduction anglaise', () => {
  const missing = new Set()
  for (const path of ['renderer/src/App.jsx', ...folder('renderer/src/components/'), ...folder('renderer/src/lib/')])
    literals(path, (node, [parent]) => {
      if (node.type !== 'StringLiteral') return
      const direct = isT(parent) && parent.arguments.includes(node)
      if (direct && !Object.hasOwn(EN, node.value)) missing.add(node.value)
    })
  assert.deepEqual([...missing], [])
})

test('Les traductions gardent les mêmes variables', () => {
  for (const [key, text] of Object.entries(EN))
    assert.deepEqual(new Set(holes(text)), new Set(holes(key)), key)
})

// Repère le français par ses accents, son apostrophe ou ses mots-outils.
const french = (text) =>
  /[éèêàùçîôâÉÀÊ’…]|(?:^|\s)(?:le|la|les|des?|du|une?|et|ou|pour|sans|sur|aucune?|commande|actif|vol)(?:\s|$)/iu.test(text) &&
  /\p{L}{3}/u.test(text)

// Fragments assemblés puis reconnus par modèle, mots à prononcer en français,
// rôles internes, noms de langues et exemples de saisie.
const allowed = new Set([
  'Démarrage de LiraOS…', // affiché avant la lecture des réglages, langue encore inconnue
  'Affichage de l’ingénierie demandé au cockpit', 'pour trente secondes.',
  'Aucune voix locale compatible.', 'écran(s) rappelé(s). Commandes réseau verrouillées.',
  'en cours d’édition ou de chargement', 'Écran', 'indisponible ou ambigu', '». Choisis une autre phrase.',
  'exécutée avec succès', 'ÉCHEC —', 'erreur inconnue', // consigne envoyée à l’IA
  'Systèmes en ligne.', // premier message enregistré dans le personnage
  'Ingénieur', 'Français', 'Português', 'gsk_…',
  '{"action":"search_play","query":"musique épique"}', 'C:\\Program Files\\…\\jeu.exe'
])
const spoken = /^(?:pourquoi comment|ne n non|exemple phrase) /

test('Aucun texte français du cockpit n’échappe à la traduction', () => {
  const screens = [
    'App', 'components/Fuel', 'components/CommandCenter', 'components/DeckStudio', 'components/DeckVoice',
    'components/FlightAlerts', 'components/FlightJournal', 'components/RigControls', 'components/VoiceEntry',
    'components/WindowsVoice', 'components/useChatDeck', 'components/Settings', 'components/Commands', 'components/Chat'
  ].map((name) => 'renderer/src/' + name + '.jsx')
  const services = ['actions', 'flightLog', 'index', 'phrase', 'scenes', 'session', 'stream', 'voice']
  const files = [
    ...screens,
    'renderer/src/components/useFlightPersona.js',
    'renderer/src/lib/dictation.js',
    'renderer/src/lib/speech.js',
    ...services.map((name) => 'main/starcitizen/' + name + '.js'),
    'shared/copilot.js', 'shared/debrief.js', 'shared/deckVoice.js', 'shared/flightAlerts.js', 'shared/flightPersona.js',
    'shared/fuel.js', 'main/stt-cloud.js', 'main/tts.js'
  ]
  const missing = []
  for (const path of files)
    literals(path, (node) => {
      if (allowed.has(node.value?.trim?.()) || spoken.test(node.value)) return
      if (node.type === 'JSXText' && french(node.value)) return missing.push(path + ' · ' + node.value.trim())
      if (node.type !== 'StringLiteral' || !french(node.value) || Object.hasOwn(EN, node.value)) return
      if (translateMessage('en', node.value) === node.value) missing.push(path + ' · ' + node.value)
    })
  assert.deepEqual(missing, [])
})

test('Les messages reçus avec des valeurs sont traduits sans toucher aux noms', () => {
  const en = makeT('en')
  assert.equal(
    en.message('3 écran(s) rappelé(s). Commandes réseau verrouillées. · Cockpit 2 · moniteur absent · Écran Tablette indisponible ou ambigu'),
    '3 screen(s) recalled. Network commands locked. · Cockpit 2 · monitor missing · Screen Tablette unavailable or ambiguous'
  )
  assert.equal(en.message('Coque · 83 %'), 'Hull · 83 %')
  assert.equal(en.message('Alerte · Terrain proche'), 'Alert · Terrain close')
  assert.equal(en.message('ship_lights · Action acceptée'), 'ship_lights · Action accepted')
  assert.equal(
    en.message('Edge TTS a refusé la connexion (403). Réessaie dans une minute. Lecture locale avec Hortense.'),
    'Edge TTS refused the connection (403). Try again in a minute. Played locally with Hortense.'
  )
  assert.equal(en.message('Mustang Alpha'), 'Mustang Alpha')
  assert.equal(makeT('fr').message('Flux actif'), 'Flux actif')
})

test('Le pluriel suit la langue, zéro compris', () => {
  const count = (lang, n) => makeT(lang).plural(n, '{count} vol', '{count} vols')
  assert.deepEqual([0, 1, 2].map((n) => count('fr', n)), ['0 vol', '1 vol', '2 vols'])
  assert.deepEqual([0, 1, 2].map((n) => count('en', n)), ['0 flights', '1 flight', '2 flights'])
  assert.equal(translate('fr', 'Réseau · {count}', { count: 2 }), 'Réseau · 2')
})

test('La face du bouclier est nommée dans la langue des annonces', () => {
  const data = { status: 'Flux actif', model: 'A', frameAge: 0, faceCount: 4, faces: [0.1, 1, 1, 1] }
  const spokenBy = (options) =>
    flightAlerts()(data, { ...alertSettings({ enabled: true }), ...options }, 0).map((line) => line.text)
  assert.deepEqual(spokenBy({}), ['Bouclier avant à 10 %.'])
  assert.deepEqual(
    spokenBy({ shield: { on: true, limit: 25, text: 'Shield {face} at {niveau}%.' }, faces: { avant: 'front' } }),
    ['Shield front at 10%.']
  )
  const options = personaOptions({ usePersona: true })
  assert.equal(scriptFor(options)['shield-avant'], styles.friendly.shield.replace('{face}', 'avant'))
  assert.match(scriptFor(options, false, makeT('en'))['shield-avant'], /front/)
})
