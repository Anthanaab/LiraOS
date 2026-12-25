import WindowsVoice from './WindowsVoice.jsx'
import { ShipVoiceChoice } from './ShipVoice.jsx'
import { useState } from 'react'
import { useDraft, ScreenShell, SaveBar, Section, Collapsible, Field, AvatarRow, Slider } from './settingsUI.jsx'
import { EMOTIONS } from '../lib/expressions.js'
import { useT } from '../lib/i18n.js'

export default function Personas({ settings, onSave, tabs }) {
  const t = useT()
  const { draft, setDraft, set, pushArray, removeFromArray, saving } = useDraft(
    settings,
    onSave
  )
  const [avatarError, setAvatarError] = useState(null)
  const [voices, setVoices] = useState([])
  const [pIdx, setPIdx] = useState(() => {
    const i = (settings.personas || []).findIndex((p) => p.id === settings.activePersonaId)
    return i < 0 ? 0 : i
  })

  async function loadVoices() {
    const res = await window.api.tts.voices()
    if (res.ok) setVoices(res.voices)
  }

  async function pickAvatar(path) {
    setAvatarError(null)
    const res = await window.api.dialog.pickImage()
    if (res.canceled) return
    if (res.error) return setAvatarError(res.error)
    set(path, res.dataUrl)
  }

  async function pickModel(path) {
    const res = await window.api.dialog.pickModel()
    if (res.canceled || res.error) return
    set(path, res.path)
  }

  // --- Émotions personnalisables par perso -----------------------------------
  const emotionsOf = (persona) => (persona.emotions?.length ? persona.emotions : EMOTIONS)

  // Initialise persona.emotions (copie des défauts) si pas encore custom.
  function initEmotions(p) {
    if (!p.emotions || !p.emotions.length) p.emotions = EMOTIONS.map((e) => ({ ...e }))
  }

  function addEmotion(pIdx) {
    setDraft((prev) => {
      const next = structuredClone(prev)
      const p = next.personas[pIdx]
      initEmotions(p)
      let key = 'emo-' + Date.now().toString(36)
      p.emotions.push({ key, label: t('Nouvelle émotion') })
      return next
    })
  }

  function removeEmotion(pIdx, idx) {
    setDraft((prev) => {
      const next = structuredClone(prev)
      const p = next.personas[pIdx]
      initEmotions(p)
      const [removed] = p.emotions.splice(idx, 1)
      if (removed && p.expressions) delete p.expressions[removed.key]
      return next
    })
  }

  function setEmotionLabel(pIdx, idx, label) {
    setDraft((prev) => {
      const next = structuredClone(prev)
      const p = next.personas[pIdx]
      initEmotions(p)
      p.emotions[idx].label = label // la clé interne reste stable
      return next
    })
  }

  function newPersonaId() {
    return 'p-' + Date.now().toString(36) + Math.floor(Math.random() * 1000)
  }

  function addPersona() {
    setDraft((prev) => {
      const next = structuredClone(prev)
      next.personas.push({
        id: newPersonaId(),
        name: t('Nouvelle IA'),
        avatar: '',
        systemPrompt: '',
        firstMessage: '',
        lore: '',
        voiceName: ''
      })
      return next
    })
    setPIdx(draft.personas.length)
  }

  function duplicatePersona() {
    setDraft((prev) => {
      const next = structuredClone(prev)
      const src = next.personas[pIdx]
      next.personas.splice(pIdx + 1, 0, {
        ...structuredClone(src),
        id: newPersonaId(),
        name: src.name + t(' (copie)')
      })
      return next
    })
    setPIdx(pIdx + 1)
  }

  function deletePersona() {
    if (draft.personas.length <= 1) return
    if (!confirm(t('Supprimer « {name} » ?', { name: draft.personas[pIdx].name }))) return
    setDraft((prev) => {
      const next = structuredClone(prev)
      const removed = next.personas.splice(pIdx, 1)[0]
      if (next.activePersonaId === removed.id) next.activePersonaId = next.personas[0].id
      return next
    })
    setPIdx((i) => Math.max(0, i - 1))
  }

  function activatePersona() {
    set('activePersonaId', draft.personas[pIdx].id)
  }

  const [ioMsg, setIoMsg] = useState(null)

  async function exportCurrent() {
    setIoMsg(null)
    const res = await window.api.persona.export(draft.personas[pIdx])
    if (res.error) setIoMsg(t('Export échoué : {error}', { error: res.error }))
    else if (res.ok) setIoMsg(t('Personnage exporté ✓'))
  }

  async function importPersona() {
    setIoMsg(null)
    const res = await window.api.persona.import()
    if (res.canceled) return
    if (res.error) return setIoMsg(t('Import échoué : {error}', { error: res.error }))
    if (res.persona) {
      const insertAt = draft.personas.length
      setDraft((prev) => {
        const next = structuredClone(prev)
        next.personas.push({ ...res.persona, id: newPersonaId() })
        return next
      })
      setPIdx(insertAt)
      setIoMsg(t('« {name} » importé ✓', { name: res.persona.name }))
    }
  }

  const persona = draft.personas[pIdx] || draft.personas[0]
  const isActive = draft.activePersonaId === persona?.id

  return (
    <ScreenShell title={t('Personnages')} tabs={tabs}>
      <Section subtitle={t('Crée plusieurs IA et bascule entre elles. Chacune garde sa propre conversation.')}>
        <div className="flex flex-wrap items-center gap-2">
          <select value={pIdx} onChange={(e) => setPIdx(Number(e.target.value))} className="input flex-1">
            {draft.personas.map((p, i) => (
              <option key={p.id} value={i}>
                {p.name}
                {p.id === draft.activePersonaId ? t('  ✓ actif') : ''}
              </option>
            ))}
          </select>
          <button type="button" onClick={addPersona} className="persona-btn">
            {t('+ Nouveau')}
          </button>
          <button type="button" onClick={duplicatePersona} className="persona-btn">
            {t('Dupliquer')}
          </button>
          <button
            type="button"
            onClick={deletePersona}
            disabled={draft.personas.length <= 1}
            className="persona-btn disabled:opacity-40"
          >
            {t('Supprimer')}
          </button>
          <button type="button" onClick={exportCurrent} className="persona-btn">
            {t('Exporter')}
          </button>
          <button type="button" onClick={importPersona} className="persona-btn">
            {t('Importer')}
          </button>
        </div>
        {ioMsg && <p className="text-xs text-lira-muted">{ioMsg}</p>}

        <div className="flex items-center gap-2">
          {isActive ? (
            <span className="rounded-md bg-lira-accent/15 px-3 py-1.5 text-xs text-lira-accent">
              {t('Personnage actif')}
            </span>
          ) : (
            <button
              type="button"
              onClick={activatePersona}
              className="rounded-md border border-lira-border bg-lira-panel px-3 py-1.5 text-xs text-lira-accent hover:border-lira-accent"
            >
              {t('Rendre actif')}
            </button>
          )}
        </div>

        <Field label={t("Avatar de l'IA")}>
          <AvatarRow
            src={persona.avatar}
            name={persona.name}
            accent="accent"
            onPick={() => pickAvatar(`personas.${pIdx}.avatar`)}
            onRemove={() => set(`personas.${pIdx}.avatar`, '')}
          />
          {avatarError && <p className="mt-1 text-xs text-red-400">{avatarError}</p>}
        </Field>
        <Field label={t('Nom')}>
          <input
            value={persona.name}
            onChange={(e) => set(`personas.${pIdx}.name`, e.target.value)}
            className="input"
          />
        </Field>
        <Field label={t('Personnalité / instructions (system prompt)')}>
          <textarea
            value={persona.systemPrompt}
            onChange={(e) => set(`personas.${pIdx}.systemPrompt`, e.target.value)}
            rows={6}
            className="input resize-y"
          />
        </Field>
        <Field label={t('Lore général (toujours injecté)')}>
          <textarea
            value={persona.lore}
            onChange={(e) => set(`personas.${pIdx}.lore`, e.target.value)}
            rows={3}
            placeholder={t("Contexte de base toujours présent (ex. l'univers, le rôle…).")}
            className="input resize-y"
          />
        </Field>

        {/* World Info : entrées déclenchées par mots-clés */}
        <div className="space-y-3 rounded-lg border border-lira-border p-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-lira-text">{t('World Info (lore à tags)')}</h3>
              <p className="text-xs text-lira-muted">
                {t('Entrées injectées seulement quand un mot-clé apparaît dans la conversation. Idéal pour un gros univers sans surcharger chaque message.')}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                pushArray(`personas.${pIdx}.loreEntries`, {
                  id: 'l-' + Date.now().toString(36),
                  enabled: true,
                  constant: false,
                  title: '',
                  keys: '',
                  content: ''
                })
              }
              className="persona-btn"
            >
              {t('+ Entrée')}
            </button>
          </div>

          {(persona.loreEntries || []).length === 0 && (
            <p className="text-xs text-lira-muted">{t('Aucune entrée. Ajoute-en une pour enrichir le lore.')}</p>
          )}

          {(persona.loreEntries || []).map((entry, j) => (
            <Collapsible
              key={entry.id || j}
              title={
                (entry.constant ? '⭐ ' : '') +
                (entry.title || entry.keys || (entry.constant ? t('Toujours actif') : t('Entrée sans mot-clé')))
              }
              defaultOpen={!entry.title && !entry.keys && !entry.content}
              headerRight={
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={entry.enabled}
                    onChange={(e) => set(`personas.${pIdx}.loreEntries.${j}.enabled`, e.target.checked)}
                    className="h-4 w-4 accent-lira-accent"
                    title={t('Activer cette entrée')}
                  />
                  <button
                    type="button"
                    onClick={() => removeFromArray(`personas.${pIdx}.loreEntries`, j)}
                    className="text-xs text-lira-muted hover:text-red-400"
                    title={t('Supprimer')}
                  >
                    ✕
                  </button>
                </div>
              }
            >
              <input
                value={entry.title || ''}
                onChange={(e) => set(`personas.${pIdx}.loreEntries.${j}.title`, e.target.value)}
                placeholder={t("Titre de l'entrée (ex. Vaisseaux Drake) — pour t'y retrouver")}
                className="input"
              />
              <input
                value={entry.keys}
                onChange={(e) => set(`personas.${pIdx}.loreEntries.${j}.keys`, e.target.value)}
                placeholder={t('Mots-clés, séparés par des virgules (ex. Drake, Buccaneer)')}
                className="input"
                disabled={entry.constant}
              />
              <textarea
                value={entry.content}
                onChange={(e) => set(`personas.${pIdx}.loreEntries.${j}.content`, e.target.value)}
                rows={2}
                placeholder={t('Contenu injecté quand un mot-clé est détecté.')}
                className="input resize-y"
              />
              <label className="flex items-center gap-2 text-xs text-lira-muted">
                <input
                  type="checkbox"
                  checked={entry.constant}
                  onChange={(e) => set(`personas.${pIdx}.loreEntries.${j}.constant`, e.target.checked)}
                  className="h-3.5 w-3.5 accent-lira-accent"
                />
                {t('Toujours actif (injecté en permanence, sans mot-clé)')}
              </label>
            </Collapsible>
          ))}
        </div>

        {/* Bibliothèques de lore partagées attachées à ce perso */}
        <div className="space-y-2 rounded-lg border border-lira-border p-4">
          <h3 className="text-sm font-semibold text-lira-text">{t('Bibliothèques de lore')}</h3>
          <p className="text-xs text-lira-muted">
            {t("Coche les bases d'infos partagées (écran ")}<strong>{t('Lore')}</strong>{t(") à activer pour ce perso. Leurs entrées s'ajoutent au World Info ci-dessus.")}
          </p>
          {(draft.lorebooks || []).length === 0 ? (
            <p className="text-xs text-lira-muted">
              {t("Aucune bibliothèque. Crée-en dans l'écran ")}<strong>{t('Lore')}</strong>{t(' (barre de gauche).')}
            </p>
          ) : (
            <div className="flex flex-col gap-1.5">
              {draft.lorebooks.map((b) => {
                const checked = (persona.lorebookIds || []).includes(b.id)
                return (
                  <label key={b.id} className="flex items-center gap-2 text-sm text-lira-text">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        const ids = new Set(persona.lorebookIds || [])
                        if (e.target.checked) ids.add(b.id)
                        else ids.delete(b.id)
                        set(`personas.${pIdx}.lorebookIds`, [...ids])
                      }}
                      className="h-4 w-4 accent-lira-accent"
                    />
                    {b.name}{' '}
                    <span className="text-xs text-lira-muted">{t('({count} entrées)', { count: (b.entries || []).length })}</span>
                  </label>
                )
              })}
            </div>
          )}
        </div>

        <Field label={t('Premier message')}>
          <textarea
            value={persona.firstMessage}
            onChange={(e) => set(`personas.${pIdx}.firstMessage`, e.target.value)}
            rows={2}
            className="input resize-y"
          />
        </Field>
        <Field label={t('Voix de ce personnage (optionnel)')}>
          {draft.voice.engine === 'windows' ? (
            <WindowsVoice persona language={draft.language} value={persona.windowsVoice}
              onChange={(value) => set(`personas.${pIdx}.windowsVoice`, value)} />
          ) : draft.voice.engine === 'ship' ? (
            <ShipVoiceChoice persona value={persona.shipVoice}
              onChange={(value) => set(`personas.${pIdx}.shipVoice`, value)} />
          ) : voices.length ? (
            <select
              value={persona.voiceName}
              onChange={(e) => set(`personas.${pIdx}.voiceName`, e.target.value)}
              className="input"
            >
              <option value="">{t('— Voix globale par défaut —')}</option>
              {voices.map((v) => (
                <option key={v.ShortName} value={v.ShortName}>
                  {v.FriendlyName} ({v.Locale}, {v.Gender})
                </option>
              ))}
            </select>
          ) : (
            <div className="flex gap-2">
              <input
                value={persona.voiceName}
                onChange={(e) => set(`personas.${pIdx}.voiceName`, e.target.value)}
                placeholder={t('Vide = voix globale')}
                className="input flex-1"
              />
              <button type="button" onClick={loadVoices} className="persona-btn">
                {t('Charger les voix')}
              </button>
            </div>
          )}
        </Field>

        {/* Expressions : images affichées dans le panneau selon l'émotion */}
        <Collapsible
          title={t('Expressions (panneau du perso)')}
          subtitle={t("Images affichées à gauche selon l'émotion de la réponse. Vide = utilise l'avatar.")}
        >
          <div className="grid grid-cols-4 gap-3">
            {emotionsOf(persona).map((emo, eIdx) => {
              const src = persona.expressions?.[emo.key]
              return (
                <div key={emo.key} className="flex flex-col items-center gap-1">
                  {src ? (
                    <img
                      src={src}
                      alt={emo.label}
                      onClick={() => pickAvatar(`personas.${pIdx}.expressions.${emo.key}`)}
                      className="h-20 w-20 cursor-pointer rounded-lg border border-lira-border object-cover"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => pickAvatar(`personas.${pIdx}.expressions.${emo.key}`)}
                      className="flex h-20 w-20 items-center justify-center rounded-lg border border-dashed border-lira-border text-2xl text-lira-muted hover:border-lira-accent hover:text-lira-accent"
                    >
                      +
                    </button>
                  )}
                  <input
                    value={emo.label}
                    onChange={(e) => setEmotionLabel(pIdx, eIdx, e.target.value)}
                    className="w-20 rounded border border-lira-border bg-lira-bg px-1 py-0.5 text-center text-xs text-lira-text focus:border-lira-accent focus:outline-none"
                    title={t("Nom de l'émotion")}
                  />
                  <div className="flex gap-2">
                    {src && (
                      <button
                        type="button"
                        onClick={() => set(`personas.${pIdx}.expressions.${emo.key}`, '')}
                        className="text-xs text-lira-muted hover:text-red-400"
                      >
                        {t('Image')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeEmotion(pIdx, eIdx)}
                      className="text-xs text-lira-muted hover:text-red-400"
                      title={t('Supprimer cette émotion')}
                    >
                      ✕
                    </button>
                  </div>
                </div>
              )
            })}
            <button
              type="button"
              onClick={() => addEmotion(pIdx)}
              className="flex h-20 w-20 flex-col items-center justify-center rounded-lg border border-dashed border-lira-accent/50 text-xs text-lira-accent hover:bg-lira-accent/10"
            >
              <span className="text-2xl">+</span>
              {t('émotion')}
            </button>
          </div>
          {avatarError && <p className="mt-1 text-xs text-red-400">{avatarError}</p>}
          <p className="text-xs text-lira-muted">
            {t("Après chaque réponse, l'IA classe l'émotion (parmi cette liste) et le panneau affiche l'image correspondante. Tu peux ")}<strong>{t('renommer')}</strong>{t(' une émotion (champ texte), en')}{' '}
            <strong>{t('ajouter')}</strong>{t(' ou en ')}<strong>{t('retirer')}</strong>{t(' (✕). « Image » enlève juste la photo. Astuce : même cadrage/perso, expressions différentes, images légères.')}
          </p>
        </Collapsible>

        {/* Modèle Live2D (animé) — prioritaire sur l'image dans le panneau */}
        <Collapsible
          title={t('Modèle Live2D')}
          subtitle={t("Un personnage 2D animé (respiration, clignement) dans le panneau, à la place de l'image.")}
        >
          <Field label={t('Fichier du modèle (.model3.json)')}>
            <div className="flex gap-2">
              <input
                value={persona.live2dModel || ''}
                onChange={(e) => set(`personas.${pIdx}.live2dModel`, e.target.value)}
                placeholder={t('Aucun modèle — clique « Choisir »')}
                className="input flex-1 font-mono text-xs"
              />
              <button type="button" onClick={() => pickModel(`personas.${pIdx}.live2dModel`)} className="persona-btn">
                {t('Choisir')}
              </button>
              {persona.live2dModel && (
                <button
                  type="button"
                  onClick={() => set(`personas.${pIdx}.live2dModel`, '')}
                  className="persona-btn"
                >
                  {t('Retirer')}
                </button>
              )}
            </div>
            <p className="mt-1 text-xs text-lira-muted">
              {t('Sélectionne le fichier ')}<span className="font-mono">.model3.json</span>{t(' du modèle (les textures et le ')}<span className="font-mono">.moc3</span>{t(" doivent être dans le même dossier). Quand un modèle est défini, il remplace l'image/les expressions dans le panneau du chat.")}
            </p>
          </Field>
          <Field label={t("Échelle d'affichage")}>
            <input
              type="number"
              step="0.05"
              min="0.1"
              max="3"
              value={persona.live2dScale ?? 1}
              onChange={(e) => set(`personas.${pIdx}.live2dScale`, Number(e.target.value))}
              className="input w-28"
            />
          </Field>
        </Collapsible>

        {/* Prompts image propres à ce perso (Stable Diffusion) */}
        <Collapsible
          title={t('Image / Stable Diffusion (optionnel)')}
          subtitle={t('Ajouts de prompt propres à ce perso — ex. un LoRA dédié à ce personnage.')}
        >
          <Field label={t('Ajout au prompt positif (LoRA / traits du perso)')}>
            <textarea
              value={persona.imagePositive || ''}
              onChange={(e) => set(`personas.${pIdx}.imagePositive`, e.target.value)}
              rows={2}
              placeholder={t('<lora:monPerso:0.8>, monPerso, cheveux bruns, yeux verts…')}
              className="input resize-y font-mono"
            />
          </Field>
          <Field label={t('Ajout au prompt négatif')}>
            <textarea
              value={persona.imageNegative || ''}
              onChange={(e) => set(`personas.${pIdx}.imageNegative`, e.target.value)}
              rows={2}
              placeholder={t('(spécifique à ce perso, en plus du négatif global)')}
              className="input resize-y"
            />
          </Field>
          <p className="text-xs text-lira-muted">
            {t("Ces ajouts s'")}<strong>{t('additionnent')}</strong>{t(' aux réglages globaux (Réglages → Connexions → Génération d’images) quand ce perso est actif. Idéal pour un personnage avec son propre LoRA. Backend Stable Diffusion.')}
          </p>
        </Collapsible>

        {/* Paramètres de génération LLM propres à ce perso */}
        <Collapsible
          title={t('Paramètres de génération (LLM)')}
          subtitle={t('Le style des réponses de CE perso — créativité, répétitions… Neutre par défaut.')}
          headerRight={
            <button
              type="button"
              onClick={() => {
                set(`personas.${pIdx}.temperature`, 1)
                set(`personas.${pIdx}.topP`, 1)
                set(`personas.${pIdx}.frequencyPenalty`, 0)
                set(`personas.${pIdx}.presencePenalty`, 0)
              }}
              className="persona-btn"
            >
              {t('Réinitialiser')}
            </button>
          }
        >
          <Slider
            label={t('Température')}
            hint={t('Créativité / aléatoire. Bas = factuel et stable, haut = créatif (Anthropic plafonné à 1).')}
            min={0}
            max={2}
            step={0.05}
            value={persona.temperature ?? 1}
            onChange={(v) => set(`personas.${pIdx}.temperature`, v)}
          />
          <Slider
            label={t('Top-p')}
            hint={t('Nucleus sampling. 1 = désactivé. Réduire = vocabulaire plus restreint.')}
            min={0}
            max={1}
            step={0.01}
            value={persona.topP ?? 1}
            onChange={(v) => set(`personas.${pIdx}.topP`, v)}
          />
          <Slider
            label={t('Pénalité de fréquence')}
            hint={t('↑ réduit les répétitions de mots (OpenAI-compatibles uniquement).')}
            min={-2}
            max={2}
            step={0.1}
            value={persona.frequencyPenalty ?? 0}
            onChange={(v) => set(`personas.${pIdx}.frequencyPenalty`, v)}
          />
          <Slider
            label={t('Pénalité de présence')}
            hint={t('↑ pousse à aborder de nouveaux sujets (OpenAI-compatibles uniquement).')}
            min={-2}
            max={2}
            step={0.1}
            value={persona.presencePenalty ?? 0}
            onChange={(v) => set(`personas.${pIdx}.presencePenalty`, v)}
          />
        </Collapsible>
      </Section>

      <SaveBar {...saving} />
    </ScreenShell>
  )
}
