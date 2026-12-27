import MicMeter from './MicMeter.jsx'
import { micButton } from '../lib/micButton.js'
import { useEffect, useRef, useState, useMemo } from 'react'
import Avatar from './Avatar.jsx'
import Live2DStage from './Live2DStage.jsx'
import { speak, startStream, stopSpeech, voiceChoice } from '../lib/speech.js'
import { startRecording, voiceLevel, blobToFloat32Mono16k, beep, warmAudio } from '../lib/mic.js'
import { dictate, micReady, noService } from '../lib/dictation.js'
import { matchCommand } from '../lib/commands.js'
import { applyRegex } from '../lib/regex.js'
import { emotionsFor } from '../lib/expressions.js'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { chatTurns } from '../lib/chatTurn.js'
import Gallery from './Gallery.jsx'
import { useT } from '../lib/i18n.js'
import { micKeyLabel } from '../lib/micKey.js'

// Texte en cours de saisie, gardé quand on change d'écran.
let keptInput = ''

// Sélection d'émojis courants (picker léger, sans dépendance).
const EMOJIS =
  '😀 😃 😄 😁 😆 😅 😂 🤣 😊 🙂 🙃 😉 😌 😍 🥰 😘 😋 😛 😜 🤪 😎 🥳 🤨 🧐 🤓 😏 😒 😔 😟 🙁 😣 😖 😫 😩 🥺 😢 😭 😤 😠 😡 🤬 🤯 😳 🥵 🥶 😱 😨 😰 😥 🤗 🤔 🤭 🤫 😐 😑 😶 🙄 😬 😴 🤤 😵 🤐 🥴 🤢 🤮 🤧 😷 🤒 👍 👎 👌 ✌️ 🤞 🤟 🤘 👏 🙌 🙏 💪 👀 🫡 🔥 ✨ ⭐ 💫 💯 ❤️ 🧡 💛 💚 💙 💜 🖤 🤍 💔 💥 🎉 🚀 ⚡ 🛰️ 🌌 🪐 🛸 🌠'.split(
    ' '
  )

// Remplace {{user}} / {{char}} (compat cartes SillyTavern) pour l'affichage.
function applyVars(text, userName, charName) {
  if (!text) return text
  return text
    .replace(/\{\{user\}\}/gi, userName || 'User')
    .replace(/\{\{char\}\}/gi, charName || 'Assistant')
}

// Registre des commandes slash : sert à l'aide (/help) et à l'autocomplétion.
const SLASH_COMMANDS = [
  { name: 'help', desc: 'Affiche cette aide' },
  { name: 'stats', desc: 'Infos sur la session' },
  { name: 'token', desc: 'Conso de tokens (reset pour remettre à zéro)', usage: '/token [reset]' },
  { name: 'clear', desc: 'Efface la conversation' },
  { name: 'persona', desc: 'Change de personnage', usage: '/persona [nom]' },
  { name: 'voice', desc: 'Active/coupe la voix', usage: '/voice [on|off]' },
  { name: 'say', desc: 'Lit un texte à voix haute', usage: '/say <texte>' },
  { name: 'image', desc: 'Génère une image', usage: '/image <description>' },
  { name: 'retry', desc: 'Régénère la dernière réponse' },
  { name: 'stop', desc: 'Arrête la génération' }
]

export default function Chat({ settings, onSave, onOpenSettings, onMicSettings, openedByMic }) {
  const t = useT()
  const personas = settings.personas || []
  const activePersona =
    personas.find((p) => p.id === settings.activePersonaId) || personas[0] || {}
  const headerName = activePersona.name
  const headerAvatar = activePersona.avatar
  const chatId = activePersona.id
  const voiceEnabled = settings.voice?.enabled
  const voiceStreaming = settings.voice?.streaming
  const voiceName = useMemo(() => voiceChoice(settings, activePersona), [settings, activePersona])
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState(keptInput)
  useEffect(() => {
    keptInput = input
  }, [input])
  const turns = chatTurns()
  const [streaming, setStreaming] = useState(turns.busy)
  const [showGallery, setShowGallery] = useState(false)
  const [error, setError] = useState(null)
  const [toolCalls, setToolCalls] = useState([]) // appels d'outils du tour en cours
  const [commandNotice, setCommandNotice] = useState(null) // confirmation d'une commande exécutée
  const [editingIdx, setEditingIdx] = useState(null) // index du message en cours d'édition
  const [editingText, setEditingText] = useState('')
  const [appVersion, setAppVersion] = useState('')
  const [cmdSel, setCmdSel] = useState(0) // index sélectionné dans l'autocomplétion
  useEffect(() => {
    window.api.app.version().then(setAppVersion)
  }, [])
  // Micro / reconnaissance vocale
  const [recording, setRecording] = useState(false)
  const [transcribing, setTranscribing] = useState(false)
  const errorRef = useRef(null)
  // Accolades requises : scrollIntoView renvoie une promesse, que React prendrait pour un nettoyage.
  useEffect(() => {
    errorRef.current?.scrollIntoView({ block: 'nearest' })
  }, [error])
  const [sttStatus, setSttStatus] = useState(null)
  const [lightbox, setLightbox] = useState(null) // src de l'image agrandie, ou null
  const [showEmoji, setShowEmoji] = useState(false)
  const [showCharPanel, setShowCharPanel] = useState(false)
  const [currentExpression, setCurrentExpression] = useState('neutral')
  const [live2dError, setLive2dError] = useState(null)
  // Émotions à classer après une réponse : celles pour lesquelles le perso a une
  // image d'expression, OU toutes s'il a un modèle Live2D (qui a ses expressions).
  const availableEmotionsRef = useRef([])
  availableEmotionsRef.current = activePersona.live2dModel
      ? emotionsFor(activePersona)
      : emotionsFor(activePersona).filter((e) => activePersona.expressions?.[e.key])
  // Remet l'expression au neutre quand on change de persona.
  useEffect(() => {
    setCurrentExpression('neutral')
    setLive2dError(null)
  }, [activePersona.id])
  // Image du panneau = expression courante, sinon neutre, sinon avatar.
  const panelImage =
    activePersona.expressions?.[currentExpression] ||
    activePersona.expressions?.neutral ||
    activePersona.avatar
  const inputRef = useRef(null)
  const scrollRef = useRef(null)
  const recorderRef = useRef(null)
  const recordingRef = useRef(false)
  const transcribingRef = useRef(false)
  const sttSettingsRef = useRef(settings.stt)
  transcribingRef.current = transcribing
  sttSettingsRef.current = settings.stt
  // Refs pour que les listeners de streaming voient les valeurs voix à jour.
  const voiceEnabledRef = useRef(voiceEnabled)
  const voiceNameRef = useRef(voiceName)
  const personaIdRef = useRef(chatId) // pour écrire dans le bon historique
  personaIdRef.current = chatId
  // Conversations multiples
  const [convs, setConvs] = useState([]) // [{id, title, updatedAt}]
  const [activeConvId, setActiveConvId] = useState(null)
  const convIdRef = useRef(null)
  convIdRef.current = activeConvId
  const messagesRef = useRef(messages)
  const mountedRef = useRef(false)
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  function show(next) {
    messagesRef.current = next
    setMessages(next)
  }

  // Ouvre une conversation, avec sa réponse en cours s'il y en a une.
  function openConv(id, stored) {
    const turn = turns.of(chatId, id)
    setActiveConvId(id)
    setToolCalls(turn?.tools || [])
    setError(turn?.error || null)
    if (turn) show(turn.messages)
    else loadMessages(stored)
  }

  // Modifie et enregistre une conversation. Une image ou un résultat peut arriver
  // après un changement de conversation ou d'écran : il va dans celle d'origine.
  function change(update, convId = activeConvId) {
    const visible = mountedRef.current && personaIdRef.current === chatId && convIdRef.current === convId
    if (!visible || turns.of(chatId, convId)) return turns.change(chatId, convId, update)
    show(update(messagesRef.current))
    window.api.conv.saveMessages(chatId, convId, messagesRef.current)
  }

  // Lance une réponse. Elle continue et s'enregistre même si on quitte le Chat.
  function ask(shown, prompt, options) {
    const speech = voiceEnabled && voiceStreaming ? startStream(voiceName) : null
    setError(null)
    turns.start({
      personaId: chatId,
      convId: activeConvId,
      messages: shown,
      prompt,
      options,
      speech,
      // Sans lecture au fil de l'eau, on lit le texte complet d'un bloc.
      onReply: (full) => {
        if (!speech && voiceEnabledRef.current && !micJob.current?.take)
          speak(full, voiceNameRef.current).catch(() => {})
      }
    })
  }

  function loadMessages(stored) {
    if (stored && stored.length) show(stored)
    else if (activePersona.firstMessage)
      show([
        { role: 'assistant', content: applyVars(activePersona.firstMessage, settings.userName, activePersona.name) }
      ])
    else show([])
  }

  useEffect(() => {
    voiceEnabledRef.current = voiceEnabled
    voiceNameRef.current = voiceName
  }, [voiceEnabled, voiceName])

  // Quand le chat actif change : charge ses conversations.
  const openedChat = useRef(null)
  useEffect(() => {
    if (!chatId) return
    // Revenir au Chat ne coupe pas la lecture en cours, changer de personnage si.
    if (openedChat.current && openedChat.current !== chatId) stopSpeech()
    openedChat.current = chatId
    setActiveConvId(null)
    let cancelled = false
    ;(async () => {
      const { activeId, list } = await window.api.conv.list(chatId)
      const stored = await window.api.conv.messages(chatId, activeId)
      if (cancelled) return
      setConvs(list)
      openConv(activeId, stored)
    })()
    return () => {
      cancelled = true
    }
  }, [chatId])

  // Actions sur les conversations.
  async function switchConv(id) {
    if (id === activeConvId) return
    stopSpeech()
    await window.api.conv.setActive(chatId, id)
    openConv(id, await window.api.conv.messages(chatId, id))
  }
  async function newConversation() {
    stopSpeech()
    const { activeId, list } = await window.api.conv.create(chatId)
    setConvs(list)
    openConv(activeId, [])
  }
  async function renameConv(id, title) {
    await window.api.conv.rename(chatId, id, title)
    setConvs((prev) => prev.map((c) => (c.id === id ? { ...c, title } : c)))
  }
  async function deleteConv(id) {
    const { activeId, list } = await window.api.conv.delete(chatId, id)
    setConvs(list)
    if (activeId !== activeConvId) {
      openConv(activeId, await window.api.conv.messages(chatId, activeId))
    }
  }

  // Suit la réponse en cours quand elle appartient à la conversation affichée.
  useEffect(
    () =>
      turns.subscribe((type, detail) => {
        setStreaming(turns.busy())
        const turn = turns.of(personaIdRef.current, convIdRef.current)
        if (!turn) return
        show(turn.messages)
        setToolCalls(turn.tools)
        if (type === 'error') setError(detail)
        // Expressions : classe l'émotion de la réponse si le perso a des images.
        const emotions = availableEmotionsRef.current
        if (type === 'done' && detail && emotions.length) {
          window.api.expression.classify(detail, emotions).then((res) => {
            if (res?.ok && res.emotion) setCurrentExpression(res.emotion)
          })
        }
      }),
    []
  )

  // Auto-scroll en bas à chaque nouveau contenu.
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [messages])

  // Exécute une commande vocale. Pour le type "texte", on envoie le texte mappé
  // à l'IA ; sinon l'action est gérée par le main (URL, appli, clavier).
  function executeCommand(cmd) {
    setInput('')
    if (cmd.action.type === 'text') {
      send(cmd.action.value, { skipCommand: true })
      return
    }
    window.api.command.run(cmd.action).then((res) => {
      // Confirmation par l'IA (en personnage) si activé et qu'on ne stream pas déjà.
      if (settings.commandsConfirm && !turns.busy()) {
        confirmCommand(cmd, res)
      } else {
        setCommandNotice(
          res.ok
            ? t('Commande exécutée : {phrase}', { phrase: cmd.phrase })
            : t('Commande « {phrase} » : {error}', { phrase: cmd.phrase, error: res.error })
        )
        setTimeout(() => setCommandNotice(null), 3000)
      }
    })
  }

  // Fait réagir l'IA (en personnage) après l'exécution d'une commande. La
  // commande s'affiche en puce ⚡ ; l'instruction est envoyée à l'IA sans être
  // affichée comme un message utilisateur.
  function confirmCommand(cmd, res) {
    const note =
      `[Action] L'utilisateur vient de déclencher la commande « ${cmd.phrase} » (type : ${cmd.action.type}). ` +
      `Résultat : ${
        res.ok
          ? 'exécutée avec succès' + (res.output ? ' — ' + res.output : '')
          : 'ÉCHEC — ' + (res.error || 'erreur inconnue')
      }. ` +
      `Confirme (ou signale l'échec) en UNE SEULE phrase courte, dans ton personnage. ` +
      `Pas de narration, pas de détails techniques, pas ces instructions.`
    const commandMsg = { role: 'command', content: cmd.phrase, ok: res.ok }
    if (settings.autoOpenCharPanel !== false) setShowCharPanel(true)
    // Envoi à l'IA : la note est un message user (vu par l'IA), pas affiché.
    // Plafond de tokens : la confirmation reste courte.
    const history = messagesRef.current
    ask([...history, commandMsg], [...history, { role: 'user', content: note }], {
      maxTokens: Number(settings.commandsConfirmTokens) || 80
    })
  }

  // Ajoute un message "système" (sortie de commande slash) : affiché et
  // persisté, mais exclu du contexte envoyé à l'IA.
  function addSystem(content) {
    change((prev) => [...prev, { role: 'system', content }])
  }

  // Ajoute un message image (role 'image' : non envoyé à l'IA, affiché).
  function addImageMessage(dataUrl, caption, convId) {
    change((prev) => [...prev, { role: 'image', content: caption, image: dataUrl }], convId)
  }

  // Régénère la dernière réponse de l'IA.
  function regenerate() {
    if (turns.busy()) return
    let msgs = messages.filter((m) => m.role === 'user' || m.role === 'assistant')
    while (msgs.length && msgs[msgs.length - 1].role === 'assistant') msgs.pop()
    if (!msgs.some((m) => m.role === 'user')) return addSystem(t('Rien à régénérer.'))
    ask(msgs, msgs)
  }

  const SLASH_HELP =
    t('Commandes disponibles :') + '\n' +
    SLASH_COMMANDS.map((c) => `${c.usage || '/' + c.name} — ${t(c.desc)}`).join('\n')

  // Tente d'exécuter une commande slash. Renvoie true si gérée.
  function handleSlash(text) {
    const body = text.slice(1)
    const cmd = body.split(/\s+/)[0].toLowerCase()
    const arg = body.slice(cmd.length).trim()
    switch (cmd) {
      case 'help':
        addSystem(SLASH_HELP)
        return true
      case 'stats':
        addSystem(
          t('Personnage : {name}', { name: activePersona.name }) + '\n' +
            t('Fournisseur : {provider}', { provider: settings.provider }) + '\n' +
            t('Modèle : {model}', { model: settings.model || t('(non défini)') }) + '\n' +
            t('Messages : {count}', { count: messages.filter((m) => m.role !== 'system').length }) + '\n' +
            t('Voix : {state}', { state: voiceEnabled ? t('activée') : t('coupée') }) + '\n' +
            t('Version : v{version}', { version: appVersion })
        )
        return true
      case 'token':
      case 'tokens':
        if (arg.toLowerCase() === 'reset') {
          window.api.usage.reset().then(() => addSystem(t('Compteur de tokens remis à zéro.')))
          return true
        }
        window.api.usage.get().then((u) => {
          if (!u.turns) {
            addSystem(t('Aucun token compté pour l’instant (envoie au moins un message).'))
            return
          }
          const total = u.prompt + u.completion
          const fmt = (c) => '$' + (c < 0.01 ? c.toFixed(5) : c.toFixed(4))
          let msg =
            t('Tokens — dernier échange : {in} entrée + {out} sortie', { in: u.lastP, out: u.lastC }) + '\n' +
            t('Session : {in} entrée + {out} sortie = {total} (sur {turns} échanges)', {
              in: u.prompt,
              out: u.completion,
              total,
              turns: u.turns
            })
          if (u.cost > 0) {
            msg += '\n' + t('Coût — dernier : {last} · session : {session} USD', {
              last: fmt(u.lastCost),
              session: fmt(u.cost)
            })
          } else if (settings.provider !== 'openrouter') {
            msg += '\n' + t('(Coût non disponible pour {provider} — dispo via OpenRouter)', {
              provider: settings.provider
            })
          }
          addSystem(msg)
        })
        return true
      case 'clear':
        clearChat()
        return true
      case 'persona': {
        if (!arg) {
          addSystem(t('Personnages :') + ' ' + personas.map((p) => p.name).join(', '))
          return true
        }
        const found = personas.find((p) => p.name.toLowerCase() === arg.toLowerCase())
        if (found) {
          switchPersona(found.id)
          addSystem(t('Personnage actif : {name}', { name: found.name }))
        } else {
          addSystem(t('Personnage « {arg} » introuvable.', { arg }))
        }
        return true
      }
      case 'voice': {
        const want = arg.toLowerCase()
        const next = want === 'on' ? true : want === 'off' ? false : !voiceEnabled
        if (next !== voiceEnabled) toggleVoice()
        addSystem(t('Voix {state}.', { state: next ? t('activée') : t('coupée') }))
        return true
      }
      case 'say':
      case 'tts':
        if (arg) speak(arg, voiceName).catch(() => {})
        return true
      case 'image':
      case 'img':
        if (!arg) {
          addSystem(t('Usage : /image <description>'))
          return true
        }
        addSystem('🎨 ' + t('Génération de l’image…'))
        window.api.image.generate(arg).then((res) => {
          if (res.ok) addImageMessage(res.dataUrl, arg, activeConvId)
          else addSystem(t('Échec de la génération : {error}', { error: res.error }))
        })
        return true
      case 'retry':
      case 'regen':
        regenerate()
        return true
      case 'stop':
        stop()
        return true
      default:
        addSystem(t('Commande inconnue : /{cmd}. Tape /help pour la liste.', { cmd }))
        return true
    }
  }

  function send(textArg, opts = {}) {
    let text = (typeof textArg === 'string' ? textArg : input).trim()
    if (!text || turns.busy() || !activeConvId) return
    // Commandes slash (sauf "//" qui échappe en message normal commençant par /).
    if (!opts.skipCommand && text.startsWith('/')) {
      if (text.startsWith('//')) {
        text = text.slice(1)
      } else {
        setInput('')
        handleSlash(text)
        return
      }
    }
    // Une commande vocale a-t-elle la priorité ?
    if (!opts.skipCommand) {
      const cmd = matchCommand(settings.commands, text)
      if (cmd) return executeCommand(cmd)
    }
    // Titre auto de la conversation à partir du 1er message.
    setConvs((prev) =>
      prev.map((c) =>
        c.id === convIdRef.current && (!c.title || c.title === 'Nouvelle conversation')
          ? { ...c, title: text.slice(0, 40) }
          : c
      )
    )

    const userMsg = { role: 'user', content: text }
    const history = [...messages, userMsg]
    setInput('')
    if (settings.autoOpenCharPanel !== false) setShowCharPanel(true)
    ask(history, history)
  }

  function stop() {
    turns.silence()
    window.api.chat.abort()
    stopSpeech()
  }

  function clearChat() {
    if (messages.length && !confirm(t('Effacer tous les messages de cette conversation ?'))) return
    stopSpeech()
    const fresh =
      activePersona.firstMessage
        ? [{ role: 'assistant', content: applyVars(activePersona.firstMessage, settings.userName, activePersona.name) }]
        : []
    change(() => fresh)
    setError(null)
  }

  function switchPersona(id) {
    if (id === settings.activePersonaId) return
    onSave({ activePersonaId: id })
  }

  // Exporte la conversation courante en Markdown (fichier choisi par l'utilisateur).
  function exportConversation() {
    const lines = messages
      .filter((m) => m.role !== 'system')
      .map((m) => {
        if (m.role === 'user') return `**${settings.userName || t('Toi')}** : ${m.content}`
        if (m.role === 'assistant') return `**${activePersona.name || t('Assistant')}** : ${m.content}`
        if (m.role === 'image')
          return `*(${t('image générée')}${m.content ? ' : ' + m.content : ''})*`
        if (m.role === 'command') return `*(${t('commande : {content}', { content: m.content })})*`
        return m.content
      })
    const heading = activePersona.name || t('Conversation')
    const content = `# ${heading}\n\n` + lines.join('\n\n') + '\n'
    const title = convs.find((c) => c.id === activeConvId)?.title || heading
    window.api.conv.export({ title, content })
  }

  function deleteMessage(i) {
    change((prev) => prev.filter((_, j) => j !== i))
    if (editingIdx === i) setEditingIdx(null)
  }

  function beginEdit(i) {
    setEditingIdx(i)
    setEditingText(messages[i].content)
  }

  function commitEdit() {
    change((prev) => prev.map((m, j) => (j === editingIdx ? { ...m, content: editingText } : m)))
    setEditingIdx(null)
  }

  function toggleVoice() {
    if (voiceEnabled) stopSpeech()
    onSave({ voice: { ...settings.voice, enabled: !voiceEnabled } })
  }

  // ---- Micro / dictée ----
  const micJob = useRef(null)
  function abortMic() {
    const job = micJob.current
    if (!job) return
    micJob.current = null
    clearTimeout(job.timer)
    recorderRef.current?.stop().catch(() => {})
    recorderRef.current = null
    recordingRef.current = false
    setRecording(false)
    setTranscribing(false)
    setSttStatus(null)
  }
  useEffect(() => () => abortMic(), [chatId])
  async function startMic(source) {
    if (micJob.current || recordingRef.current || transcribing) return
    if (!micReady(sttSettingsRef.current)) return setError(t(noService))
    const job = { source }
    micJob.current = job
    setError(null)
    try {
      if (source != null) {
        job.timer = setTimeout(() => {
          if (micJob.current !== job) return
          abortMic()
          setError(t('Écoute annulée après 10 secondes. Aucun envoi.'))
        }, 10000)
      }
      const rec = await startRecording(sttSettingsRef.current.device)
      if (micJob.current !== job) {
        await rec.stop()
        return
      }
      recorderRef.current = rec
      recordingRef.current = true
      setRecording(true)
      if (sttSettingsRef.current?.beeps) beep('start')
    } catch (err) {
      if (micJob.current !== job) return
      abortMic()
      setError(
        err.name === 'NotAllowedError'
          ? t('Windows refuse l’accès au micro. Autorise les applications de bureau à l’utiliser.')
          : t('Micro inaccessible : {error}', { error: err.message || err })
      )
    }
  }

  async function stopMic() {
    if (!recordingRef.current) return
    const job = micJob.current
    clearTimeout(job.timer)
    recordingRef.current = false
    setRecording(false)
    if (sttSettingsRef.current?.beeps) beep('stop')

    const rec = recorderRef.current
    recorderRef.current = null
    if (!rec) return

    setTranscribing(true)
    const stt = sttSettingsRef.current
    let clean = ''
    try {
      const blob = await rec.stop()
      if (micJob.current !== job) return
      const audio = await blobToFloat32Mono16k(blob)
      if (audio.length >= 1600 && !audio.some((v) => Math.abs(v) > voiceLevel)) {
        // Un service en ligne invente parfois une phrase à partir d’un silence.
        setError(t('« {mic} » n’a capté aucune voix. Vérifie ton micro dans Réglages → Micro.', { mic: rec.name }))
      } else if (audio.length >= 1600) {
        // >= ~0,1 s : on transcrit (sinon rien à faire)
        setSttStatus(t('Transcription…'))
        clean = await dictate(audio, stt, {
          current: () => micJob.current === job
        })
        if (!clean && micJob.current === job) setError(t('Ta voix est bien captée, mais le service n’a reconnu aucun mot.'))
      }
      if (micJob.current !== job) return
    } catch (err) {
      if (micJob.current !== job) return
      setError(t('Transcription échouée : {error}', { error: t.message(err.message) || err }))
    } finally {
      if (micJob.current === job) abortMic()
    }

    if (!clean) return
    // Une commande vocale dictée se déclenche toujours (même sans envoi auto).
    const cmd = matchCommand(settings.commands, clean)
    if (cmd) {
      executeCommand(cmd)
    } else if (stt.autoSend && !turns.busy()) {
      send(clean, { skipCommand: true })
    } else {
      setInput((prev) => (prev ? prev + ' ' : '') + clean)
    }
  }

  function toggleMic(edge, source = 'global') {
    const job = micJob.current
    if (edge === 'down') {
      if (!job) startMic(source)
    } else if (edge === 'up' || edge === 'cancel') {
      if (!job || job.source !== source) return
      job.source = null
      if (edge === 'cancel' || !recordingRef.current) abortMic()
      else stopMic()
    } else if (edge === 'toggle' && job?.source == null) {
      if (recordingRef.current) stopMic()
      else if (transcribingRef.current) beep('stop')
      else startMic()
    }
  }

  // Insère un émoji à la position du curseur dans la zone de saisie.
  function insertEmoji(emo) {
    const el = inputRef.current
    if (!el) {
      setInput((prev) => prev + emo)
      return
    }
    const start = el.selectionStart ?? input.length
    const end = el.selectionEnd ?? input.length
    const next = input.slice(0, start) + emo + input.slice(end)
    setInput(next)
    requestAnimationFrame(() => {
      el.focus()
      const pos = start + emo.length
      el.setSelectionRange(pos, pos)
    })
  }

  function quickReply(qr) {
    let text = qr.message || ''
    // Cible user/IA : {{msg}} = contenu du dernier message du rôle visé.
    if (qr.target === 'user' || qr.target === 'ai') {
      const role = qr.target === 'user' ? 'user' : 'assistant'
      const last = [...messages].reverse().find((m) => m.role === role)
      text = text.replace(/\{\{msg\}\}/gi, last?.content || '')
    }
    text = applyVars(text, settings.userName, activePersona.name)
    if (qr.send === false) {
      setInput((prev) => (prev ? prev + ' ' : '') + text)
    } else {
      send(text, { skipCommand: true })
    }
  }

  // Garde les dernières versions des handlers pour le Push-to-Talk (évite les
  // closures périmées dans les listeners clavier enregistrés une seule fois).
  const toggleMicRef = useRef(toggleMic)
  toggleMicRef.current = toggleMic

  // Amorce le contexte audio des bips au premier geste utilisateur (clic/touche).
  // Ensuite il reste actif même quand l'app passe en arrière-plan (jeu devant).
  useEffect(() => {
    const warm = () => warmAudio()
    window.addEventListener('pointerdown', warm, { once: true })
    window.addEventListener('keydown', warm, { once: true })
    return () => {
      window.removeEventListener('pointerdown', warm)
      window.removeEventListener('keydown', warm)
    }
  }, [])

  useEffect(() => {
    // Touche micro pressée depuis une autre page : l’écoute commence dès l’arrivée ici.
    const edge = openedByMic?.current
    if (edge) {
      openedByMic.current = null
      toggleMicRef.current(edge)
    }
    return window.api.stt.onToggle((edge) => toggleMicRef.current(edge))
  }, [])

  function onKeyDown(e) {
    const m = !streaming ? /^\/(\w*)$/.exec(input) : null
    const sugg = m ? SLASH_COMMANDS.filter((c) => c.name.startsWith(m[1].toLowerCase())) : []
    if (sugg.length) {
      const sel = Math.min(cmdSel, sugg.length - 1)
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setCmdSel((s) => (Math.min(s, sugg.length - 1) + 1) % sugg.length)
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setCmdSel((s) => (Math.min(s, sugg.length - 1) - 1 + sugg.length) % sugg.length)
        return
      }
      if (e.key === 'Tab') {
        e.preventDefault()
        setInput('/' + sugg[sel].name + ' ')
        setCmdSel(0)
        return
      }
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        // Nom tapé exactement -> exécute ; sinon complète.
        if (m[1].toLowerCase() === sugg[sel].name) send()
        else {
          setInput('/' + sugg[sel].name + ' ')
          setCmdSel(0)
        }
        return
      }
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (!e.repeat && !e.nativeEvent.isComposing) send()
    }
  }

  const cmdMatch = !streaming ? /^\/(\w*)$/.exec(input) : null
  const cmdSuggestions = cmdMatch
    ? SLASH_COMMANDS.filter((c) => c.name.startsWith(cmdMatch[1].toLowerCase()))
    : []

  // Regroupe les appels d'outils par nom (évite le spam quand le même outil
  // est appelé plusieurs fois).
  const toolGroups = []
  const toolByName = new Map()
  for (const t of toolCalls) {
    let g = toolByName.get(t.name)
    if (!g) {
      g = { name: t.name, total: 0, done: 0, error: 0 }
      toolByName.set(t.name, g)
      toolGroups.push(g)
    }
    g.total++
    if (t.error) g.error++
    else if (t.done) g.done++
  }

  const welcome = !streaming && (!messages.length || (
    messages.length === 1 && messages[0].role === 'assistant' &&
    messages[0].content === activePersona.firstMessage && messages[0].content === 'Systèmes en ligne.'
  ))
  return (
    <div className="relative flex h-full chat-area">
      {showGallery && (
        <div className="chat-gallery">
          <Gallery onClose={() => setShowGallery(false)} />
        </div>
      )}
      {/* Panneau du personnage (coulissant à gauche) */}
      {showCharPanel && (
        <aside className="flex w-60 flex-col items-center gap-3 overflow-y-auto border-r border-lira-border bg-lira-panel/40 p-4">
          {activePersona.live2dModel ? (
            <div className="aspect-[3/4] w-full overflow-hidden rounded-xl border border-lira-border bg-lira-bg/40">
              <Live2DStage
                key={activePersona.live2dModel}
                modelPath={activePersona.live2dModel}
                scale={activePersona.live2dScale || 1}
                emotion={currentExpression}
                className="h-full w-full"
                onError={setLive2dError}
              />
            </div>
          ) : panelImage ? (
            <img
              src={panelImage}
              alt={activePersona.name}
              onClick={() => setLightbox(panelImage)}
              className="w-full cursor-pointer rounded-xl border border-lira-border object-cover transition-opacity"
            />
          ) : (
            <div className="flex aspect-square w-full items-center justify-center rounded-xl border border-lira-border bg-lira-accent/10 text-5xl font-semibold text-lira-accent">
              {(activePersona.name?.trim()[0] || '?').toUpperCase()}
            </div>
          )}
            <div className="text-center">
              <h2 className="text-sm font-semibold text-lira-text">{activePersona.name || t('Assistant')}</h2>
              <p className="text-xs text-lira-muted">
                {settings.model ? settings.provider + ' · ' + settings.model : t('Modèle à configurer')}
              </p>
              {activePersona.live2dModel && live2dError && (
                <p className="mt-1 text-xs text-red-400">{t('Live2D : {error}', { error: live2dError })}</p>
              )}
            </div>
        </aside>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
      {/* En-tête */}
      <header className="flex items-center justify-between border-b border-lira-border px-5 py-3">
        <div className="flex items-center gap-3">
          <Avatar
            src={headerAvatar}
            name={headerName}
            size={40}
            accent="accent"
            onClick={() => setShowCharPanel((s) => !s)}
          />
          <div>
            {personas.length > 1 ? (
              <select
                value={settings.activePersonaId}
                onChange={(e) => switchPersona(e.target.value)}
                className="-ml-1 cursor-pointer rounded border-none bg-lira-panel text-sm font-semibold text-lira-text focus:outline-none"
              >
                {personas.map((p) => (
                  <option key={p.id} value={p.id} className="bg-lira-panel text-lira-text">
                    {p.name}
                  </option>
                ))}
              </select>
            ) : (
              <h1 className="text-sm font-semibold text-lira-text">{headerName || t('Assistant')}</h1>
            )}
            <p className="text-xs text-lira-muted">
              {settings.model ? settings.provider + ' · ' + settings.model : t('Modèle à configurer')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <ConversationMenu
            convs={convs}
            activeId={activeConvId}
            onSwitch={switchConv}
            onNew={newConversation}
            onRename={renameConv}
            onDelete={deleteConv}
            onGallery={() => setShowGallery(true)}
            onExport={exportConversation}
            onClear={clearChat}
          />
          <button
            onClick={toggleVoice}
            title={voiceEnabled ? t('Voix activée — cliquer pour couper') : t('Voix coupée — cliquer pour activer')}
            className={`rounded-md px-3 py-1.5 text-sm ${
              voiceEnabled
                ? 'bg-lira-accent/15 text-lira-accent'
                : 'text-lira-muted hover:bg-lira-border/40 hover:text-lira-text'
            }`}
          >
            {voiceEnabled ? '🔊' : '🔇'}
          </button>
        </div>
      </header>

      {/* Messages (avec fond personnalisable derrière) */}
      <div className="relative flex-1 overflow-hidden">
        {settings.chatBackground && (
          <>
            <div
              className="pointer-events-none absolute inset-0 bg-cover bg-center"
              style={{ backgroundImage: `url(${settings.chatBackground})` }}
            />
            <div
              className="pointer-events-none absolute inset-0 bg-lira-bg"
              style={{ opacity: (Number(settings.chatBackgroundDim) || 70) / 100 }}
            />
          </>
        )}
        <div ref={scrollRef} className="relative h-full space-y-4 overflow-y-auto px-5 py-6">
        {welcome && (
          <section className="chat-welcome">
            <div className="voice-orbit" aria-hidden="true">{[8,14,25,12,32,46,22,55,34,17,31,16,10].map((h,i)=><i key={i} style={{height:h}} />)}</div>
            <p className="eyebrow">{messages[0]?.content || 'Conversation'}</p>
            <h2>{headerName || t('Assistant')}</h2>
            <p>{t('Écris un message ou utilise le micro pour commencer.')}</p>
            <div>
              {!settings.model && <button className="primary" onClick={onOpenSettings}>{t('Choisir un modèle')}</button>}
            </div>
          </section>
        )}
        {!welcome && messages.map((m, i) =>
          m.role === 'command' ? (
            <div key={i} className="flex justify-center">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs ${
                  m.ok === false
                    ? 'border-red-500/40 bg-red-500/10 text-red-300'
                    : 'border-lira-accent2/40 bg-lira-accent2/10 text-lira-accent2'
                }`}
              >
                <span>⚡</span>
                {m.ok === false ? t('Échec : ') : t('Commande : ')}
                {m.content}
              </span>
            </div>
          ) : m.role === 'system' ? (
            <div
              key={i}
              className="mx-auto max-w-[85%] whitespace-pre-wrap rounded-lg border border-lira-border bg-lira-panel/50 px-3 py-2 text-center text-xs text-lira-muted"
            >
              {m.content}
            </div>
          ) : m.role === 'image' ? (
            <div key={i} className="group flex items-end gap-2.5">
              <Avatar
                src={activePersona.avatar}
                name={activePersona.name}
                accent="accent"
                onClick={activePersona.avatar ? () => setLightbox(activePersona.avatar) : undefined}
              />
              <div className="max-w-[75%] overflow-hidden rounded-2xl border border-lira-border bg-lira-panel">
                <img
                  src={m.image}
                  alt={m.content || t('image générée')}
                  onClick={() => setLightbox(m.image)}
                  className="block max-h-96 w-full cursor-pointer object-contain"
                />
                {m.content && <div className="px-3 py-1.5 text-xs text-lira-muted">{m.content}</div>}
              </div>
              <button
                onClick={() => deleteMessage(i)}
                title={t("Supprimer l'image")}
                className="self-center text-xs text-lira-muted opacity-0 transition-opacity hover:text-red-400 group-hover:opacity-100"
              >
                ✕
              </button>
            </div>
          ) : editingIdx === i ? (
            <div key={i} className="flex flex-col gap-1">
              <textarea
                value={editingText}
                onChange={(e) => setEditingText(e.target.value)}
                rows={3}
                className="w-full resize-y rounded-lg border border-lira-accent bg-lira-panel px-3 py-2 text-sm text-lira-text focus:outline-none"
              />
              <div className="flex gap-2">
                <button onClick={commitEdit} className="rounded-md bg-lira-accent/20 px-3 py-1 text-xs text-lira-accent hover:bg-lira-accent/30">
                  {t('Enregistrer')}
                </button>
                <button onClick={() => setEditingIdx(null)} className="rounded-md px-3 py-1 text-xs text-lira-muted hover:text-lira-text">
                  {t('Annuler')}
                </button>
              </div>
            </div>
          ) : (
            <Bubble
              key={i}
              role={m.role}
              content={applyVars(
                applyRegex(m.content, m.role, 'display', settings.regexRules),
                settings.userName,
                activePersona.name
              )}
              streaming={!!m.live}
              persona={activePersona}
              userAvatar={settings.userAvatar}
              onAvatarClick={setLightbox}
              onSpeak={() =>
                speak(
                  applyVars(
                    applyRegex(m.content, m.role, 'display', settings.regexRules),
                    settings.userName,
                    activePersona.name
                  ),
                  voiceName
                ).catch(() => {})
              }
              onEdit={() => beginEdit(i)}
              onDelete={() => deleteMessage(i)}
            />
          )
        )}
        {toolGroups.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {toolGroups.map((g, i) => {
              const finished = g.done + g.error >= g.total
              return (
                <span
                  key={i}
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${
                    g.error
                      ? 'border-red-500/40 bg-red-500/10 text-red-300'
                      : finished
                        ? 'border-lira-accent/40 bg-lira-accent/10 text-lira-accent'
                        : 'border-lira-border bg-lira-panel text-lira-muted'
                  }`}
                  title={g.error ? t('{n} en erreur', { n: g.error }) : ''}
                >
                  <span>{g.error ? '⚠' : finished ? '✓' : '⏳'}</span>
                  🔧 {g.name}
                  {g.total > 1 && <span className="opacity-70">×{g.total}</span>}
                  {!finished && <span className="opacity-70">({g.done + g.error}/{g.total})</span>}
                </span>
              )
            })}
          </div>
        )}
        {error && (
          <div ref={errorRef} className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            <p className="font-medium">{t('Erreur')}</p>
            <p className="mt-1 text-red-300/80">{error}</p>
            <button onClick={error === t(noService) ? onMicSettings : onOpenSettings} className="mt-2 text-xs underline hover:text-red-200">
              {t('Ouvrir les réglages')}
            </button>
          </div>
        )}
        </div>
      </div>

      {/* Zone de saisie */}
      <div className="relative border-t border-lira-border px-5 py-4">
        {cmdSuggestions.length > 0 && (
          <div className="absolute bottom-full left-5 right-5 mb-1 overflow-hidden rounded-lg border border-lira-border bg-lira-panel shadow-lg">
            {cmdSuggestions.map((c, i) => (
              <button
                key={c.name}
                onMouseDown={(e) => {
                  e.preventDefault()
                  setInput('/' + c.name + ' ')
                  setCmdSel(0)
                }}
                className={`flex w-full items-center justify-between gap-4 px-3 py-1.5 text-left text-xs ${
                  i === Math.min(cmdSel, cmdSuggestions.length - 1)
                    ? 'bg-lira-accent/15 text-lira-accent'
                    : 'text-lira-text hover:bg-lira-border/40'
                }`}
              >
                <span className="font-mono">{c.usage || '/' + c.name}</span>
                <span className="text-lira-muted">{t(c.desc)}</span>
              </button>
            ))}
          </div>
        )}
        {settings.quickReplies?.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2">
            {settings.quickReplies.map((qr, i) => (
              <button
                key={qr.id || i}
                onClick={() => quickReply(qr)}
                disabled={streaming}
                title={qr.message}
                className="rounded-full border border-lira-border bg-lira-panel px-3 py-1 text-xs text-lira-text hover:border-lira-accent hover:text-lira-accent disabled:opacity-40"
              >
                {qr.label || qr.message || '—'}
              </button>
            ))}
          </div>
        )}
        {commandNotice && (
          <div className="mb-2 flex items-center gap-2 text-xs text-lira-accent2">
            <span>⚡</span>
            {commandNotice}
          </div>
        )}
        {(recording || transcribing || sttStatus) && (
          <div className="mb-2 flex items-center gap-2 text-xs">
            {recording && (
              <span className="flex items-center gap-1.5 text-lira-accent2">
                <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-lira-accent2" />
                {t('Écoute en cours…')}
              </span>
            )}
            {recording && <MicMeter level={() => recorderRef.current?.level()} />}
            {(transcribing || sttStatus) && (
              <span className="text-lira-muted">{sttStatus || t('Transcription…')}</span>
            )}
          </div>
        )}
        {/* Sélecteur d'émojis */}
        {showEmoji && (
          <div className="absolute bottom-full left-16 right-16 mb-1 max-h-48 overflow-y-auto rounded-lg border border-lira-border bg-lira-panel p-2 shadow-lg">
            <div className="flex flex-wrap gap-1">
              {EMOJIS.map((emo) => (
                <button
                  key={emo}
                  type="button"
                  onClick={() => insertEmoji(emo)}
                  className="rounded p-1 text-lg hover:bg-lira-border/50"
                >
                  {emo}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="flex items-end gap-2">
          <button
            {...micButton(settings.stt?.hold, toggleMic)}
            disabled={transcribing}
            title={
              settings.stt?.hold ? t('Maintenir pour parler, relâcher pour terminer') : recording
                ? t('Arrêter la dictée')
                : settings.stt?.globalKey
                  ? t('Parler (ou raccourci {key})', { key: micKeyLabel(settings.stt.globalKey, t) })
                  : t('Parler')
            }
            className={`rounded-lg px-4 py-3 text-sm transition-colors disabled:opacity-40 ${
              recording
                ? 'bg-lira-accent2/25 text-lira-accent2'
                : 'border border-lira-border bg-lira-panel text-lira-muted hover:border-lira-accent hover:text-lira-accent'
            }`}
          >
            {transcribing ? '⏳' : recording ? '⏺' : '🎤'}
          </button>
          <button
            type="button"
            onClick={() => setShowEmoji((s) => !s)}
            title={t('Émojis')}
            className={`rounded-lg px-4 py-3 text-sm transition-colors ${
              showEmoji
                ? 'bg-lira-accent/15 text-lira-accent'
                : 'border border-lira-border bg-lira-panel text-lira-muted hover:border-lira-accent hover:text-lira-accent'
            }`}
          >
            😊
          </button>
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => {
              setInput(e.target.value)
              setCmdSel(0)
            }}
            onKeyDown={onKeyDown}
            rows={1}
            placeholder={t('Écrire un message…')} title={t('Entrée pour envoyer · Maj + Entrée pour une nouvelle ligne')}
            className="flex-1 resize-none rounded-lg border border-lira-border bg-lira-panel px-4 py-3 text-sm text-lira-text placeholder:text-lira-muted focus:border-lira-accent focus:outline-none"
          />
          {streaming ? (
            <button
              onClick={stop}
              className="rounded-lg bg-lira-accent2/20 px-4 py-3 text-sm font-medium text-lira-accent2 hover:bg-lira-accent2/30"
            >
              {t('Stop')}
            </button>
          ) : (
            <button
              onClick={() => send()}
              disabled={!input.trim()}
              className="rounded-lg bg-lira-accent/20 px-4 py-3 text-sm font-medium text-lira-accent hover:bg-lira-accent/30 disabled:opacity-40"
            >
              {t('Envoyer')}
            </button>
          )}
        </div>
      </div>
      </div>

      {/* Lightbox : image agrandie (avatar ou image générée) */}
      {lightbox && (
        <div
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-8"
        >
          <img
            src={lightbox}
            alt={t('agrandissement')}
            className="max-h-full max-w-full rounded-lg object-contain shadow-2xl"
          />
          <button
            onClick={() => setLightbox(null)}
            className="absolute right-4 top-4 rounded-full bg-white/10 px-3 py-1 text-lg text-white hover:bg-white/20"
            title={t('Fermer (ou clique à côté)')}
          >
            ✕
          </button>
        </div>
      )}
    </div>
  )
}

function Bubble({ role, content, streaming, persona, userAvatar, onAvatarClick, onSpeak, onEdit, onDelete }) {
  const t = useT()
  const isUser = role === 'user'
  const avatar = isUser ? (
    <Avatar
      src={userAvatar}
      name={t('Toi')}
      accent="accent2"
      onClick={userAvatar ? () => onAvatarClick?.(userAvatar) : undefined}
    />
  ) : (
    <Avatar
      src={persona?.avatar}
      name={persona?.name}
      accent="accent"
      onClick={persona?.avatar ? () => onAvatarClick?.(persona.avatar) : undefined}
    />
  )
  const bubble = (
    <div
      className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
        isUser ? 'whitespace-pre-wrap bg-lira-accent/15 text-lira-text' : 'bg-lira-panel text-lira-text'
      }`}
    >
      {content ? (
        isUser ? (
          content
        ) : (
          <MarkdownText text={content} />
        )
      ) : streaming ? (
        <span className="text-lira-muted">…</span>
      ) : (
        ''
      )}
    </div>
  )
  // Actions au survol : lire (IA), éditer, supprimer.
  const actions = !streaming ? (
    <div className="flex items-center gap-1.5 self-center opacity-0 transition-opacity group-hover:opacity-100">
      {!isUser && content && (
        <button onClick={onSpeak} title={t('Lire à voix haute')} className="text-xs text-lira-muted hover:text-lira-accent">
          🔊
        </button>
      )}
      {content && (
        <button onClick={onEdit} title={t('Éditer')} className="text-xs text-lira-muted hover:text-lira-accent">
          ✎
        </button>
      )}
      <button onClick={onDelete} title={t('Supprimer')} className="text-xs text-lira-muted hover:text-red-400">
        ✕
      </button>
    </div>
  ) : null
  return (
    <div className={`group flex items-end gap-2.5 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
      {avatar}
      {bubble}
      {actions}
    </div>
  )
}

function ConversationMenu({ convs, activeId, onSwitch, onNew, onRename, onDelete, onGallery, onExport, onClear }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [editText, setEditText] = useState('')
  const current = convs.find((c) => c.id === activeId)
  const inputCls =
    'flex-1 rounded border border-lira-border bg-lira-bg px-2 py-1 text-xs text-lira-text focus:border-lira-accent focus:outline-none'
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        title={t('Conversations')}
        className="flex max-w-[200px] items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs text-lira-muted hover:bg-lira-border/40 hover:text-lira-text"
      >
        <span>💬</span>
        <span className="truncate">{current?.title || t('Conversation')}</span>
        <span className="text-[10px]">▾</span>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => { setOpen(false); setEditing(null) }} />
          <div className="absolute right-0 z-20 mt-1 max-h-80 w-72 overflow-y-auto rounded-lg border border-lira-border bg-lira-panel shadow-lg">
            <button
              onClick={() => { onNew(); setOpen(false) }}
              className="flex w-full items-center gap-2 border-b border-lira-border px-3 py-2 text-xs font-medium text-lira-accent hover:bg-lira-border/40"
            >
              + {t('Nouvelle conversation')}
            </button>
            {convs.map((c) => (
              <div
                key={c.id}
                className={`flex items-center gap-1 px-2 py-1.5 text-xs ${
                  c.id === activeId ? 'bg-lira-accent/10' : 'hover:bg-lira-border/30'
                }`}
              >
                {editing === c.id ? (
                  <input
                    autoFocus
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') { onRename(c.id, editText.trim() || c.title); setEditing(null) }
                      if (e.key === 'Escape') setEditing(null)
                    }}
                    className={inputCls}
                  />
                ) : (
                  <button
                    onClick={() => { onSwitch(c.id); setOpen(false) }}
                    className={`flex-1 truncate text-left ${c.id === activeId ? 'text-lira-accent' : 'text-lira-text'}`}
                  >
                    {c.title || t('Sans titre')}
                  </button>
                )}
                <button
                  onClick={() => { setEditing(c.id); setEditText(c.title || '') }}
                  title={t('Renommer')}
                  className="px-1 text-lira-muted hover:text-lira-accent"
                >
                  ✎
                </button>
                <button
                  onClick={() => onDelete(c.id)}
                  title={t('Supprimer')}
                  className="px-1 text-lira-muted hover:text-red-400"
                >
                  ✕
                </button>
              </div>
            ))}
            <div className="border-t border-lira-border py-1">
              {[
                [t('Images générées'), onGallery],
                [t('Exporter la conversation'), onExport],
                [t('Effacer la conversation'), onClear]
              ].map(([label, action]) => (
                <button
                  key={label}
                  onClick={() => { setOpen(false); action() }}
                  className="block w-full px-3 py-2 text-left text-xs text-lira-text hover:bg-lira-border/40"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

// Une image web ne part jamais seule : son adresse pourrait contenir un bout de la
// conversation, glissé par une page piégée lue pendant une recherche.
function WebImage({ src, alt }) {
  const t = useT()
  const [shown, setShown] = useState(null) // adresse acceptée, pas une autre
  // Seul https est proposé : une adresse sans protocole viserait un fichier ou un partage réseau.
  if (!/^https:\/\//i.test(src || '') || !URL.canParse(src)) return alt || null
  if (shown === src)
    return <img src={src} alt={alt || ''} referrerPolicy="no-referrer" className="max-w-full rounded-lg" />
  return (
    <button
      type="button"
      title={src}
      onClick={(e) => {
        e.preventDefault() // l'image peut être dans un lien
        e.stopPropagation()
        setShown(src)
      }}
      className="persona-btn break-all"
    >
      {t('Afficher l’image ({site})', { site: new URL(src).host })}
    </button>
  )
}

function MarkdownText({ text }) {
  return (
    <div className="space-y-2 break-words [&_a]:text-lira-accent [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-lira-border [&_blockquote]:pl-3 [&_blockquote]:text-lira-muted [&_code]:rounded [&_code]:bg-black/30 [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.85em] [&_h1]:text-base [&_h1]:font-bold [&_h2]:font-bold [&_h3]:font-semibold [&_li]:my-0.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-black/40 [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_strong]:font-semibold [&_table]:block [&_table]:overflow-x-auto [&_td]:border [&_td]:border-lira-border [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-lira-border [&_th]:px-2 [&_th]:py-1 [&_ul]:list-disc [&_ul]:pl-5">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ node, ...props }) => <a {...props} target="_blank" rel="noreferrer" />,
          img: WebImage
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  )
}
