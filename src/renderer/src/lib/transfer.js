import { transferable } from '../../../shared/transfer.js'

// Ancien historique du Studio. Une base absente reste absente.
function savedRevisions() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('lira-deck-revisions', 1)
    request.onupgradeneeded = () => request.transaction.abort()
    request.onerror = () => (request.error?.name === 'AbortError' ? resolve([]) : reject(request.error))
    request.onsuccess = () => {
      const db = request.result
      const rows = []
      const cursor = db.transaction('posts').objectStore('posts').openCursor()
      cursor.onerror = () => reject(cursor.error)
      cursor.onsuccess = () => {
        if (cursor.result) {
          rows.push([cursor.result.key, cursor.result.value])
          cursor.result.continue()
        } else {
          db.close()
          resolve(rows)
        }
      }
    }
  })
}

const keys = () => Object.keys(localStorage).filter(transferable)
export const hasCockpits = () => keys().length > 0

export async function sendToDeck() {
  const storage = Object.fromEntries(keys().map((key) => [key, localStorage.getItem(key)]))
  const result = await window.api.transfer.save({ storage, revisions: await savedRevisions() })
  if (!result.ok) throw Error(result.error)
}
