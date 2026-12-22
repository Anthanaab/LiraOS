import { useEffect, useRef, useState } from 'react'
import { rigLibrary } from '../lib/rigs.js'
import { useT } from '../lib/i18n.js'

const api = window.api.starCitizen
function legacy() {
  try {
    const old = JSON.parse(localStorage.getItem('lira-studio-rigs-v1'))
    if (Array.isArray(old))
      return old
        .filter((v) => typeof v?.name === 'string' && v.views?.length === 8)
        .map((v) => ({ ...v, legacy: true }))
  } catch {}
  return []
}
export function RigControls({ model, draft, notice, reload, screens, onToggle }) {
  const t = useT()
  const [rigs, set] = useState([]),
    [name, choose] = useState(''),
    [title, titleTo] = useState('')
  const [file, preview] = useState(null),
    [busy, wait] = useState(false)
  const lib = useRef(null)
  const selected = rigs.find((r) => r.name === name)
  const unavailable = !!draft || busy
  const posts = screens.map(({ slot, book, entry, page }) => {
    if (selected?.views) {
      const view = selected.views[slot - 1]
      entry = book.entries.find((item) => item.localId === view?.profile)
      page = entry?.layout.details.findIndex((detail) => detail.localId === view?.page)
    }
    const detail = entry?.layout.details[page]
    return { slot, name: entry?.name, page: detail?.name, missing: book.readOnly || !detail }
  })
  const incomplete = selected?.views && posts.some((post) => post.missing)
  useEffect(() => {
    function recalled({ detail }) {
      if (detail.ok) choose(detail.name)
    }
    window.addEventListener('lira-rig', recalled)
    return () => window.removeEventListener('lira-rig', recalled)
  }, [])
  function refresh(state) {
    const current = state.items
    const all = [...current, ...legacy().filter((old) => !state.items.some((s) => s.name === old.name))]
    set(all)
    choose((prev) =>
      all.some((s) => s.name === prev)
        ? prev
        : all.find((s) => model && s.model === model)?.name || all[0]?.name || ''
    )
  }
  useEffect(() => {
    rigLibrary.then((m) => (lib.current = m))
    api.scene({ op: 'list' }).then(refresh)
  }, [])
  async function run(op) {
    const key = ['store', 'copy', 'import'].includes(op) ? title.trim() : name
    if (unavailable || !key) return
    if (op === 'restore' && selected.legacy) {
      try {
        lib.current.applyViews(selected.views)
        reload()
        notice(t('Ancienne configuration rappelée. Mémorise-la pour associer les écrans.'))
      } catch {
        notice(t('Profil ou page introuvable.'))
      }
      return
    }
    const replace = op === 'store' && rigs.some((x) => x.name === key && !x.legacy)
    if (replace && !confirm(t('Remplacer « {key} » par les postes actuels ?', { key }))) return
    if (op === 'remove' && !confirm(t('Retirer « {name} » et conserver les profils ?', { name }))) return
    if (
      op === 'link' &&
      rigs.some((x) => x.model === model) &&
      !confirm(t('Remplacer le rappel actuel de {model} ?', { model }))
    )
      return
    let created
    wait(true)
    try {
      if (op === 'copy' || op === 'import') {
        if (rigs.some((x) => x.name === key)) return notice(t('Choisis un nouveau nom pour la copie.'))
        created = lib.current.makeCopy(key, op === 'import' ? file : selected, op === 'import')
      }
      const views = op === 'store' ? lib.current.captureViews() : created?.views
      const state = await api.scene({
        op,
        name: key,
        views,
        from: name,
        model,
        replace,
        placement: op === 'import' ? file.placement : undefined
      })
      if (!state?.items) throw Error()
      if (created && !state.items.some((r) => r.name === key)) created.rollback()
      refresh(state)
      if (state.items.some((r) => r.name === key)) {
        choose(key)
        if (op === 'import') preview(null)
        if (views) titleTo('')
      }
      if (op !== 'restore' || state.message !== 'Rappel en cours…') notice(state.message)
      reload()
    } catch {
      created?.rollback()
      notice(t('Opération impossible. Vérifie le stockage et les profils.'))
    } finally {
      wait(false)
    }
  }
  async function exportFile() {
    try {
      const text = lib.current.archive(selected)
      const blob = new Blob([text], { type: 'application/json' })
      if (blob.size > 8 * 1024 * 1024) throw Error()
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = 'Lira-Deck-Configuration.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    } catch {
      notice(t('Export impossible. Vérifie la taille et la présence des huit profils.'))
    }
  }
  async function read(event) {
    const input = event.target,
      chosen = input.files?.[0]
    input.value = ''
    if (!chosen) return
    preview(null)
    try {
      if (chosen.size > 8 * 1024 * 1024) throw Error()
      preview(lib.current.unpack(await chosen.text()))
      titleTo(t('Configuration importée'))
    } catch {
      notice(t('Fichier de configuration invalide ou trop volumineux.'))
    }
  }
  return (
    <details
      name="deck-options"
      className="rigControls"
      onToggle={(event) => onToggle(event.currentTarget.open)}
    >
      <summary>{t('Mes vaisseaux')}</summary>
      <div className="rigLibrary">
        <section>
          <b>{t('Configurations par vaisseau')}</b>
          <p>
            {model ? t('En vol · {model}.', { model }) : t('Connecte le jeu pour associer un vaisseau.')} {t('Les huit postes, les fenêtres et les écrans réseau nommés sont regroupés ici.')}
          </p>
          {draft && <p>{t('Enregistre ou annule la modification en cours pour gérer les configurations.')}</p>}
          <select
            aria-label={t('Configurations enregistrées')}
            value={name}
            onChange={(e) => choose(e.target.value)}
          >
            {!rigs.length && <option value="">{t('Aucune configuration')}</option>}
            {rigs.map((r) => (
              <option key={r.name} value={r.name}>
                {r.name}
                {r.model ? ' · ' + r.model : ''}
              </option>
            ))}
          </select>
          <button
            data-sc-scene="restore"
            disabled={!selected || unavailable || !!incomplete}
            onClick={() => run('restore')}
          >
            {t('Rappeler')}
          </button>
          {selected && (
            <>
              <p>
                {selected.legacy
                  ? t('Ancienne configuration du Studio')
                  : t('{local} fenêtres · {remote} écrans réseau', { local: selected.local, remote: selected.remote })}
                {selected.model ? ' · ' + t('Automatique pour {model}', { model: selected.model }) : ''}
              </p>
              {!selected.legacy && (
                <>
                  <button
                    data-sc-scene={selected.model ? 'unlink' : 'link'}
                    disabled={unavailable || ((!model || !!incomplete) && !selected.model)}
                    onClick={() => run(selected.model ? 'unlink' : 'link')}
                  >
                    {selected.model
                      ? t('Dissocier le vaisseau')
                      : model
                        ? t('Associer à {model}', { model })
                        : t('Associer en jeu')}
                  </button>
                  <button data-sc-scene="remove" disabled={unavailable} onClick={() => run('remove')}>
                    {t('Retirer')}
                  </button>
                </>
              )}
            </>
          )}
          {selected && !selected.views && (
            <p>{t('Ancienne disposition. Rappelle-la et mémorise-la à nouveau pour inclure les huit profils.')}</p>
          )}
          <b>{selected?.views ? t('Postes mémorisés') : t('Postes actuels')}</b>
          <div className="rigPosts">
            {posts.map((post) => (
              <div key={post.slot} data-missing={post.missing}>
                <span>0{post.slot}</span>
                <strong>{post.name || t('Profil absent')}</strong>
                <small>{post.missing ? t('À vérifier') : post.page}</small>
              </div>
            ))}
          </div>
          {!!incomplete && (
            <p>{t('Un profil ou une page manque. Vérifie les postes puis mémorise la nouvelle disposition.')}</p>
          )}
          <p>
            {t('« Rappeler » ouvre la configuration. Associe-la au vaisseau en jeu pour retrouver tes écrans à chaque changement de modèle.')}
          </p>
        </section>
        <section>
          <b>{file ? t('Importer une copie') : t('Créer ou actualiser')}</b>
          <input
            aria-label={t('Nom de la configuration')}
            placeholder={t('Nom de la configuration')}
            maxLength={40}
            value={title}
            onChange={(e) => titleTo(e.target.value)}
          />
          {file ? (
            <>
              <button
                data-sc-scene="import"
                disabled={unavailable || !title.trim()}
                onClick={() => run('import')}
              >
                {t('Importer')}
              </button>
              <p>
                {t('8 nouveaux profils · {windows} fenêtres · {clients} navigateurs. Vérifie l’ordre des écrans avant de rappeler cette copie. Les actions sont exclues.', { windows: file.placement.windows.length, clients: file.placement.clients.length })}
              </p>
              <button onClick={() => preview(null)}>{t('Abandonner')}</button>
            </>
          ) : (
            <>
              <button
                data-sc-scene="store"
                disabled={unavailable || !title.trim()}
                onClick={() => run('store')}
              >
                {t('Mémoriser')}
              </button>
              <button
                data-sc-scene="copy"
                disabled={unavailable || !selected?.views || selected.legacy || !title.trim()}
                onClick={() => run('copy')}
              >
                {t('Dupliquer les 8 profils')}
              </button>
              <button disabled={unavailable || !selected?.views || selected.legacy} onClick={exportFile}>
                {t('Exporter')}
              </button>
              <p>
                {t('Copie indépendante sous un nouveau nom. Le fichier contient les dispositions et les libellés, sans actions ni autorisations.')}
              </p>
              <label>
                {t('Importer un fichier')}
                <input type="file" accept=".json,application/json" onChange={read} />
              </label>
            </>
          )}
        </section>
      </div>
    </details>
  )
}
