import { dialog } from 'electron'
import { readFileSync, writeFileSync } from 'fs'
import { shipVoices } from '../shared/shipVoice.js'

// Export / import de personas. Supporte le format LiraOS (JSON) et l'import de
// cartes SillyTavern (JSON V1/V2/V3, et PNG avec données embarquées).

export async function exportPersona(win, persona) {
  const safeName = (persona.name || 'persona').replace(/[^\w-]+/g, '_')
  const res = await dialog.showSaveDialog(win, {
    title: 'Exporter la persona',
    defaultPath: `${safeName}.json`,
    filters: [{ name: 'Persona LiraOS', extensions: ['json'] }]
  })
  if (res.canceled || !res.filePath) return { canceled: true }
  try {
    const data = {
      liraos_persona: 1,
      name: persona.name,
      avatar: persona.avatar || '',
      systemPrompt: persona.systemPrompt || '',
      firstMessage: persona.firstMessage || '',
      lore: persona.lore || '',
      loreEntries: persona.loreEntries || [],
      voiceName: persona.voiceName || '',
      shipVoice: persona.shipVoice || ''
    }
    writeFileSync(res.filePath, JSON.stringify(data, null, 2), 'utf-8')
    return { ok: true }
  } catch (err) {
    return { error: err.message || String(err) }
  }
}

function rid() {
  return 'l-' + Math.random().toString(36).slice(2, 9)
}

function normalizeLiraOS(d) {
  return {
    name: d.name || 'Persona importée',
    avatar: d.avatar || '',
    systemPrompt: d.systemPrompt || '',
    firstMessage: d.firstMessage || '',
    lore: d.lore || '',
    loreEntries: Array.isArray(d.loreEntries) ? d.loreEntries : [],
    voiceName: d.voiceName || '',
    shipVoice: Object.hasOwn(shipVoices, d.shipVoice) ? d.shipVoice : ''
  }
}

function normalizeSillyTavern(card, avatarDataUrl) {
  const d = card.data || card // V2/V3 imbriquent dans .data ; V1 est plat
  const systemPrompt = [
    d.description,
    d.personality ? `Personnalité : ${d.personality}` : '',
    d.scenario ? `Scénario : ${d.scenario}` : ''
  ]
    .filter((s) => s && s.trim())
    .join('\n\n')
  const book = d.character_book || card.character_book
  const loreEntries = (book?.entries || []).map((e) => ({
    id: rid(),
    enabled: e.enabled !== false,
    constant: !!e.constant,
    keys: Array.isArray(e.keys) ? e.keys.join(', ') : e.keys || '',
    content: e.content || ''
  }))
  return {
    name: d.name || 'Personnage importé',
    avatar: avatarDataUrl || '',
    systemPrompt,
    firstMessage: d.first_mes || '',
    lore: '',
    loreEntries,
    voiceName: ''
  }
}

// Extrait le JSON de carte d'un PNG SillyTavern (chunk tEXt 'chara' ou 'ccv3').
function extractPngCard(buf) {
  if (buf.length < 8 || buf.readUInt32BE(0) !== 0x89504e47) return null
  let offset = 8
  let chara = null
  let ccv3 = null
  while (offset + 8 <= buf.length) {
    const len = buf.readUInt32BE(offset)
    const type = buf.toString('ascii', offset + 4, offset + 8)
    const dataStart = offset + 8
    if (type === 'tEXt') {
      const data = buf.subarray(dataStart, dataStart + len)
      const nul = data.indexOf(0)
      if (nul > 0) {
        const keyword = data.toString('ascii', 0, nul)
        const text = data.toString('latin1', nul + 1)
        if (keyword === 'chara') chara = text
        else if (keyword === 'ccv3') ccv3 = text
      }
    }
    if (type === 'IEND') break
    offset = dataStart + len + 4
  }
  const b64 = ccv3 || chara
  if (!b64) return null
  try {
    return JSON.parse(Buffer.from(b64, 'base64').toString('utf-8'))
  } catch {
    return null
  }
}

export async function importPersona(win) {
  const res = await dialog.showOpenDialog(win, {
    title: 'Importer une persona / carte de personnage',
    filters: [{ name: 'Persona ou carte', extensions: ['json', 'png'] }],
    properties: ['openFile']
  })
  if (res.canceled || !res.filePaths[0]) return { canceled: true }
  try {
    const path = res.filePaths[0]
    const buf = readFileSync(path)
    if (path.toLowerCase().endsWith('.png')) {
      const card = extractPngCard(buf)
      if (!card) return { error: "Aucune donnée de personnage trouvée dans ce PNG." }
      const avatar = `data:image/png;base64,${buf.toString('base64')}`
      return { ok: true, persona: normalizeSillyTavern(card, avatar) }
    }
    const json = JSON.parse(buf.toString('utf-8'))
    if (json.liraos_persona) return { ok: true, persona: normalizeLiraOS(json) }
    if (json.spec || json.data || json.first_mes || json.char_name) {
      return { ok: true, persona: normalizeSillyTavern(json, '') }
    }
    return { ok: true, persona: normalizeLiraOS(json) }
  } catch (err) {
    return { error: err.message || String(err) }
  }
}
