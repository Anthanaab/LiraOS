import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { parse } from '@babel/parser'
import { EN, translate, translateMessage, makeT } from '../src/renderer/src/lib/i18n.js'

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
  'Aucune voix locale compatible.',
  'exécutée avec succès', 'ÉCHEC —', 'erreur inconnue', // consigne envoyée à l’IA
  'Systèmes en ligne.', // premier message enregistré dans le personnage
  // réponses données à l’IA
  "L'utilisateur a refusé. Rien n'a été envoyé. Ne réessaie pas sans qu'il le demande.",
  "Demande à l'utilisateur si le vaisseau est acheté en argent réel, en jeu ou prêté.",
  'Plusieurs modèles correspondent. Demande lequel.', 'Quantité entre 1 et 99.',
  'Il faut un départ, une arrivée et une marchandise.',
  'Pas de réponse de Star Fleet. Le changement est peut-être passé : vérifie avant de réessayer.',
  'Connexion en lecture seule. Reconnecte-toi en autorisant les changements.',
  'Demande quel vaisseau.', 'Demande quelle route.', 'Plusieurs vaisseaux correspondent. Demande lequel.',
  'Plusieurs routes correspondent. Demande laquelle.', "Aucune route enregistrée par l'utilisateur ne correspond.",
  'Rien à changer : la fiche a déjà ces valeurs.',
  'Masqué', // pseudo d’un membre anonyme, donné à l’IA
  'Ingénieur', 'Français', 'Português', 'gsk_…',
  'https://…/api/v1',
  '{"action":"search_play","query":"musique épique"}', 'C:\\Program Files\\…\\jeu.exe'
])

test('Aucun texte français des écrans principaux n’échappe à la traduction', () => {
  const screens = ['App', 'components/WindowsVoice', 'components/Settings', 'components/Commands', 'components/Chat']
  const files = [
    ...screens.map((name) => 'renderer/src/' + name + '.jsx'),
    'renderer/src/lib/dictation.js', 'renderer/src/lib/speech.js',
    'renderer/src/components/StarCitizen.jsx', 'renderer/src/components/StarFleet.jsx', 'main/starfleet-client.js',
    'renderer/src/components/ShipVoice.jsx', 'main/shipVoice.js',
    'main/stt-cloud.js', 'main/tts.js'
  ]
  const missing = []
  for (const path of files)
    literals(path, (node) => {
      if (allowed.has(node.value?.trim?.())) return
      if (node.type === 'JSXText' && french(node.value)) return missing.push(path + ' · ' + node.value.trim())
      if (node.type !== 'StringLiteral' || !french(node.value) || Object.hasOwn(EN, node.value)) return
      if (translateMessage('en', node.value) === node.value) missing.push(path + ' · ' + node.value)
    })
  assert.deepEqual(missing, [])
})

test('Les messages reçus avec des valeurs sont traduits', () => {
  const en = makeT('en')
  assert.equal(en.message('La page d’état de RSI ne répond pas. Réessaie plus tard.'), 'The RSI status page is not responding. Try again later.')
  assert.equal(
    en.message('Edge TTS a refusé la connexion (403). Réessaie dans une minute. Lecture locale avec Hortense.'),
    'Edge TTS refused the connection (403). Try again in a minute. Played locally with Hortense.'
  )
  assert.equal(en.message('Texte inconnu'), 'Texte inconnu')
  assert.equal(makeT('fr').message('Lecture locale avec Hortense.'), 'Lecture locale avec Hortense.')
})
