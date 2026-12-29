import { createReadStream } from 'node:fs'
import { mkdir, rm, open } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import unbzip2 from 'unbzip2-stream'

// Modèle Kokoro 82M v1.0 (Apache 2.0) préparé pour sherpa-onnx. L’empreinte fige le contenu.
// Copie gardée dans ce dépôt : l’éditeur remplace parfois son fichier à la même adresse.
export const model = {
  url: 'https://github.com/Anthanaab/LiraOS/releases/download/voix-kokoro-v1/kokoro-int8-multi-lang-v1_0.tar.bz2',
  size: 132371493,
  sha256: '986f8279096a8feeba7debbb229c9d878cb52caed46ad53279b2a0557bf121d7'
}

// Fichiers utiles au français et à l’anglais, sans le dossier racine de l’archive.
const wanted = (path) =>
  ['model.int8.onnx', 'voices.bin', 'tokens.txt', 'lexicon-us-en.txt', 'LICENSE'].includes(path) ||
  (path.startsWith('espeak-ng-data/') && !path.split('/').includes('..'))

const text = (header, from, length) => header.toString('latin1', from, from + length).replace(/\0.*$/s, '')

// Lit l’archive .tar.bz2 au fil de l’eau. Node ne sait pas décompresser le bzip2,
// et le tar.exe de Windows ne le sait pas sur toutes les versions.
export async function unpack(archive, folder) {
  await rm(folder, { recursive: true, force: true })
  await mkdir(folder, { recursive: true })
  const source = createReadStream(archive, { highWaterMark: 1 << 20 })
  const stream = source.pipe(unbzip2())
  source.on('error', (error) => stream.emit('error', error))
  let header = Buffer.alloc(0)
  let left = 0, // octets du fichier en cours
    padding = 0,
    file = null
  try {
    for await (let chunk of asyncChunks(stream)) {
      while (chunk.length) {
        if (left) {
          const part = chunk.subarray(0, left)
          if (file) await file.write(part)
          left -= part.length
          chunk = chunk.subarray(part.length)
          if (!left) {
            await file?.close()
            file = null
          }
        } else if (padding) {
          const skip = Math.min(padding, chunk.length)
          padding -= skip
          chunk = chunk.subarray(skip)
        } else {
          const part = chunk.subarray(0, 512 - header.length)
          header = Buffer.concat([header, part])
          chunk = chunk.subarray(part.length)
          if (header.length < 512) continue
          const name = text(header, 0, 100).split('/').slice(1).join('/')
          const type = text(header, 156, 1)
          left = parseInt(text(header, 124, 12), 8) || 0
          padding = (512 - (left % 512)) % 512
          if (left && (type === '0' || !type) && wanted(name)) {
            await mkdir(dirname(join(folder, name)), { recursive: true })
            file = await open(join(folder, name), 'w')
          }
          header = Buffer.alloc(0)
        }
      }
    }
  } finally {
    await file?.close()
    source.destroy()
  }
  if (left) throw Error('Archive incomplète.')
}

// unbzip2-stream est un ancien flux Node, sans itérateur.
async function* asyncChunks(stream) {
  const queue = []
  let ended = false,
    failure = null,
    wake = () => {}
  stream.on('data', (chunk) => {
    queue.push(chunk)
    if (queue.length > 8) stream.pause()
    wake()
  })
  stream.on('end', () => {
    ended = true
    wake()
  })
  stream.on('error', (error) => {
    failure = error
    wake()
  })
  while (true) {
    if (failure) throw failure
    if (queue.length) {
      yield queue.shift()
      if (!queue.length && !ended) stream.resume()
    } else if (ended) return
    else await new Promise((resolve) => (wake = resolve))
  }
}
