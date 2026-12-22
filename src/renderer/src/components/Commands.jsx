import { useState } from 'react'
import { useDraft, SaveBar, Section, Collapsible } from './settingsUI.jsx'
import { useT } from '../lib/i18n.js'

const ACTION_TYPES = [
  { id: 'text', label: 'Envoyer un texte à l\'IA' },
  { id: 'tool', label: 'Déclencher un outil (lumières, musique…)' },
  { id: 'url', label: 'Ouvrir une URL' },
  { id: 'app', label: 'Ouvrir une appli / un fichier' },
]

// Outils déclenchables directement (sans passer par l'IA), avec un exemple d'args.
const TOOL_PRESETS = [
  {
    tool: 'control_lights',
    label: 'Lumières (Philips Hue)',
    example: '{"action":"set","target":"all","color":"rouge","effect":"flash"}'
  },
  {
    tool: 'home_assistant',
    label: 'Domotique (Home Assistant)',
    example: '{"action":"control","target":"salon","on":true,"color":"rouge"}'
  },
  {
    tool: 'spotify_control',
    label: 'Spotify',
    example: '{"action":"search_play","query":"musique épique"}'
  }
]

const PLACEHOLDERS = {
  text: 'Donne-moi le statut de la flotte',
  url: 'https://uexcorp.space',
  app: 'C:\\Program Files\\…\\jeu.exe',

}

export default function Commands({ settings, onSave }) {
  const t = useT()
  const { draft, set, pushArray, removeFromArray, saving } = useDraft(settings, onSave)
  const [testMsg, setTestMsg] = useState({})
  function addCommand() {
    pushArray('commands', {
      id: 'c-' + Date.now().toString(36),
      enabled: true,
      phrase: '',
      action: { type: 'text', value: '' }
    })
  }

  async function testCommand(cmd, i) {
    if (cmd.action.type === 'text') {
      setTestMsg((m) => ({ ...m, [i]: t('Enverrait à l\'IA : « {value} »', { value: cmd.action.value }) }))
      return
    }
    const res = await window.api.command.run(cmd.action)
    const ok = res.ok
      ? (res.output ? t('Exécuté ✓ — {output}', { output: res.output }) : t('Exécuté ✓'))
      : t('Échec : {error}', { error: res.error })
    setTestMsg((m) => ({ ...m, [i]: ok }))
  }

  return (
    <div className="work-area h-full overflow-y-auto">
    <div className="work-content general-commands space-y-6">
      <Section title={t('Commandes du chat')} subtitle={t("Associe un mot-clé à une application, une adresse web, un outil ou un message.")}>
        <label className="flex items-start gap-3 rounded-lg border border-lira-border p-3">
          <input
            type="checkbox"
            checked={draft.commandsConfirm !== false}
            onChange={(e) => set('commandsConfirm', e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-lira-accent"
          />
          <span className="flex-1 text-sm text-lira-text">
            {t("Mon personnage confirme les commandes")}
            <span className="block text-xs text-lira-muted">
              {t("Décoche cette option pour afficher uniquement une notification.")}
            </span>
            {draft.commandsConfirm !== false && (
              <span className="mt-2 flex items-center gap-2 text-xs text-lira-muted">
                {t('Limite de réponse en tokens')}
                <input
                  type="number"
                  min="20"
                  max="500"
                  value={draft.commandsConfirmTokens ?? 80}
                  onChange={(e) => set('commandsConfirmTokens', Number(e.target.value))}
                  className="input w-24 py-1"
                  onClick={(e) => e.stopPropagation()}
                />
              </span>
            )}
          </span>
        </label>

        {draft.commands.length === 0 && (
          <p className="text-xs text-lira-muted">{t('Aucune commande. Ajoute-en une ci-dessous.')}</p>
        )}

        {draft.commands.map((cmd, i) => (
          <Collapsible
            key={cmd.id || i}
            title={cmd.phrase || t('Commande sans mot-clé')}
            defaultOpen={!cmd.phrase}
            headerRight={
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={cmd.enabled}
                  onChange={(e) => set(`commands.${i}.enabled`, e.target.checked)}
                  className="h-4 w-4 accent-lira-accent"
                  title={t('Activer cette commande')}
                />
                <button type="button" onClick={() => removeFromArray('commands', i)} className="persona-btn">
                  {t('Supprimer')}
                </button>
              </div>
            }
          >
            <input
              value={cmd.phrase}
              onChange={(e) => set(`commands.${i}.phrase`, e.target.value)}
              placeholder={t('Mot-clé déclencheur (ex. LIRA status)')}
              className="input"
            />

            <div className="flex flex-wrap gap-2">
              <select
                value={cmd.action.type}
                onChange={(e) => set(`commands.${i}.action.type`, e.target.value)}
                className="input w-64"
              >
                {ACTION_TYPES.map((a) => (
                  <option key={a.id} value={a.id}>
                    {t(a.label)}
                  </option>
                ))}
              </select>
              {cmd.action.type === 'tool' ? (
                <div className="flex flex-1 flex-col gap-2">
                  <select
                    value={cmd.action.tool || ''}
                    onChange={(e) => {
                      set(`commands.${i}.action.tool`, e.target.value)
                      const p = TOOL_PRESETS.find((tp) => tp.tool === e.target.value)
                      if (p && !cmd.action.args) set(`commands.${i}.action.args`, p.example)
                    }}
                    className="input"
                  >
                    <option value="" disabled>
                      {t('— Choisir un outil —')}
                    </option>
                    {TOOL_PRESETS.map((tp) => (
                      <option key={tp.tool} value={tp.tool}>
                        {t(tp.label)}
                      </option>
                    ))}
                  </select>
                  <textarea
                    value={cmd.action.args || ''}
                    onChange={(e) => set(`commands.${i}.action.args`, e.target.value)}
                    rows={2}
                    placeholder={t('Arguments JSON, ex. {example}', { example: '{"action":"set","color":"rouge","effect":"flash"}' })}
                    className="input resize-y font-mono text-xs"
                  />
                </div>
              ) : (
                <input
                  value={cmd.action.value}
                  onChange={(e) => set(`commands.${i}.action.value`, e.target.value)}
                  placeholder={t(PLACEHOLDERS[cmd.action.type])}
                  className="input flex-1"
                />
              )}
            </div>

            <div className="flex items-center gap-3">
              <button type="button" onClick={() => testCommand(cmd, i)} className="persona-btn">
                {t('▶ Tester')}
              </button>
              {testMsg[i] && <span className="text-xs text-lira-muted">{testMsg[i]}</span>}
            </div>
          </Collapsible>
        ))}

        <button type="button" onClick={addCommand} className="persona-btn">
          {t('+ Nouvelle commande')}
        </button>

        <p className="text-xs text-lira-muted">
          {t('Les commandes vocales ne peuvent pas envoyer de frappes clavier. Les anciens raccourcis ont été retirés.')}
        </p>
      </Section>

      <SaveBar {...saving} />
    </div>
    </div>
  )
}
