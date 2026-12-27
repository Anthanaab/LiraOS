// Internationalisation légère (FR/EN) pour l'interface.
//
// Principe : le **texte français d'origine est la CLÉ**. Le dictionnaire ci-dessous
// ne contient que les traductions ANGLAISES. En français, `t(x)` renvoie la clé
// telle quelle (rien à maintenir). En anglais, on cherche la traduction ; si elle
// manque, on retombe proprement sur le français.
//
// Interpolation : t('Erreur {n}', { n: 42 }) → remplace {n}. Les constantes de
// module (libellés dans des tableaux) restent en français et sont traduites au
// rendu via t(label).

import { createContext, useContext, useMemo } from 'react'

// Dictionnaire EN : { "texte français": "english text" }. Clés en français.
export const EN = {
  'Tu joues à Star Citizen ? Affiche la télémétrie de ton vaisseau avec une autre application gratuite :': 'Playing Star Citizen? Show your ship’s telemetry with another free app:',
  'Associe un mot-clé à une application, une adresse web, un outil ou un message.': 'Link a keyword to an app, a web address, a tool or a message.',
  'Le chat et les répliques du personnage sont lus sur ce PC, sans Edge TTS. Le micro et le modèle de chat gardent leurs propres réglages.': 'Chat and character lines are read on this PC, without Edge TTS. The microphone and the chat model keep their own settings.',
  'Ce choix s’applique au chat et aux essais. Chaque prise audio est envoyée au service choisi.': 'This applies to chat and tests. Each recording is sent to the chosen service.',
  'Lira ne transcrit plus la voix sur ce PC. Pour parler au chat, choisis un service en ligne.': 'Lira no longer transcribes speech on this PC. To talk to the chat, choose an online service.',
  // — Démarrage / global / navigation —
  'Démarrage de LiraOS…': 'Starting LiraOS…',
  Chat: 'Chat',
  Lore: 'Lore',
  Commandes: 'Commands',
  Avancé: 'Advanced',
  Réglages: 'Settings',
  'Personnages': 'Characters',
  'Connexions': 'Connections',
  'Général': 'General',
  'Modèle d’IA': 'AI model',
  'Sauvegarde et version': 'Backup and version',
  'Services et outils que ton IA peut utiliser.': 'Services and tools your AI can use.',
  'Raccourcis de message et transformations de texte.': 'Message shortcuts and text transformations.',
  'Annuler mes changements': 'Undo my changes',
  'Revenir à l’état d’ouverture de cet écran': 'Go back to how this screen was when opened',
  'Supprimer « {name} » ?': 'Delete "{name}"?',
  '+ Nouveau': '+ New',
  'Pas encore attachée à un personnage.': 'Not attached to a character yet.',
  'Choisir un personnage': 'Choose a character',
  'Retour au chat': 'Back to chat',
  'Images générées': 'Generated images',
  'Exporter la conversation': 'Export conversation',
  'Effacer la conversation': 'Clear conversation',
  'Effacer tous les messages de cette conversation ?': 'Clear all messages in this conversation?',
  '{label} (bêta — en construction)': '{label} (beta — under construction)',
  Enregistrer: 'Save',
  'Enregistré ✓': 'Saved ✓',
  Annuler: 'Cancel',
  Supprimer: 'Delete',
  Retirer: 'Remove',
  Modifier: 'Change',
  Modèle: 'Model',
  'Clé API': 'API key',
  'clé du service': 'service key',
  'Chargement…': 'Loading…',
  Rafraîchir: 'Refresh',
  Vider: 'Clear',
  Erreur: 'Error',
  'Erreur : ': 'Error: ',
  'Échec : ': 'Failed: ',
  'Échec : {error}': 'Failed: {error}',
  'Échec : {e}': 'Failed: {e}',
  'URL de l\'endpoint (base)': 'Endpoint URL (base)',
  Spotify: 'Spotify',
  OpenRouter: 'OpenRouter',
  OpenAI: 'OpenAI',
  Personnalités: 'Personalities',
  'Charger les voix': 'Load voices',
  '▶ Tester': '▶ Test',
  inconnu: 'unknown',

  // — Mises à jour (App + Settings) —
  'Mise à jour {version} prête à installer.': 'Update {version} ready to install.',
  'Redémarrer pour mettre à jour': 'Restart to update',
  'Téléchargement de la mise à jour… {progress}%': 'Downloading update… {progress}%',
  "Échec de la mise à jour : {error}. Un antivirus (BitDefender…) bloque peut-être l'installeur — télécharge la dernière version manuellement.":
    'Update failed: {error}. An antivirus (BitDefender…) may be blocking the installer — download the latest version manually.',
  Télécharger: 'Download',
  'Voir les nouveautés': "View what's new",
  'Masquer les nouveautés': "Hide what's new",
  'Tu es à jour ✓': "You're up to date ✓",
  'Mise à jour {version} disponible — téléchargement…': 'Update {version} available — downloading…',
  'Vérification…': 'Checking…',
  'Indisponible en mode développement (uniquement en version installée).':
    'Unavailable in development mode (installed version only).',

  // — Langue —
  Langue: 'Language',
  "Langue de l'interface": 'Interface language',
  Français: 'French',

  // — Chat —
  'Afficher l’image ({site})': 'Show image ({site})',
  'Commande exécutée : {phrase}': 'Command run: {phrase}',
  'Commande « {phrase} » : {error}': 'Command "{phrase}": {error}',
  'Rien à régénérer.': 'Nothing to regenerate.',
  'Commandes disponibles :': 'Available commands:',
  'Personnage : {name}': 'Character: {name}',
  'Fournisseur : {provider}': 'Provider: {provider}',
  'Modèle : {model}': 'Model: {model}',
  '(non défini)': '(not set)',
  'Messages : {count}': 'Messages: {count}',
  'Voix : {state}': 'Voice: {state}',
  activée: 'on',
  coupée: 'off',
  'Version : v{version}': 'Version: v{version}',
  'Compteur de tokens remis à zéro.': 'Token counter reset.',
  'Aucun token compté pour l’instant (envoie au moins un message).':
    'No tokens counted yet (send at least one message).',
  'Tokens — dernier échange : {in} entrée + {out} sortie':
    'Tokens — last exchange: {in} input + {out} output',
  'Session : {in} entrée + {out} sortie = {total} (sur {turns} échanges)':
    'Session: {in} input + {out} output = {total} (over {turns} exchanges)',
  'Coût — dernier : {last} · session : {session} USD':
    'Cost — last: {last} · session: {session} USD',
  '(Coût non disponible pour {provider} — dispo via OpenRouter)':
    '(Cost unavailable for {provider} — available via OpenRouter)',
  'Personnages :': 'Characters:',
  'Personnage actif : {name}': 'Active character: {name}',
  'Personnage « {arg} » introuvable.': 'Character "{arg}" not found.',
  'Voix {state}.': 'Voice {state}.',
  'Usage : /image <description>': 'Usage: /image <description>',
  'Génération de l’image…': 'Generating image…',
  'Échec de la génération : {error}': 'Generation failed: {error}',
  'Commande inconnue : /{cmd}. Tape /help pour la liste.':
    'Unknown command: /{cmd}. Type /help for the list.',
  Toi: 'You',
  Assistant: 'Assistant',
  'image générée': 'generated image',
  'commande : {content}': 'command: {content}',
  Conversation: 'Conversation',
  'Micro inaccessible : {error}': 'Microphone unavailable: {error}',
  'Micro inaccessible : ': 'Microphone unavailable: ',
  'Transcription…': 'Transcribing…',
  'Transcription échouée : {error}': 'Transcription failed: {error}',
  'Voix activée — cliquer pour couper': 'Voice on — click to mute',
  'Voix coupée — cliquer pour activer': 'Voice off — click to enable',
  Exporter: 'Export',
  'Live2D : {error}': 'Live2D: {error}',
  'Commande : ': 'Command: ',
  "Supprimer l'image": 'Delete image',
  '{n} en erreur': '{n} failed',
  'Ouvrir les réglages': 'Open settings',
  'Écoute en cours…': 'Listening…',
  'Arrêter la dictée': 'Stop dictation',
  'Parler (ou raccourci {key})': 'Speak (or shortcut {key})',
  Parler: 'Speak',
  Émojis: 'Emojis',
  Stop: 'Stop',
  Envoyer: 'Send',
  agrandissement: 'enlarged view',
  'Fermer (ou clique à côté)': 'Close (or click outside)',
  'Lire à voix haute': 'Read aloud',
  Éditer: 'Edit',
  Conversations: 'Conversations',
  'Nouvelle conversation': 'New conversation',
  'Sans titre': 'Untitled',
  Renommer: 'Rename',
  'Conso de tokens (reset pour remettre à zéro)': 'Token usage (reset to clear)',
  'Lit un texte à voix haute': 'Read a text aloud',
  'Génère une image': 'Generate an image',
  'Régénère la dernière réponse': 'Regenerate the last reply',
  'Arrête la génération': 'Stop generation',
  'Affiche cette aide': 'Show this help',
  'Infos sur la session': 'Session info',
  'Efface la conversation': 'Clear the conversation',
  'Change de personnage': 'Switch character',
  'Active/coupe la voix': 'Toggle voice on/off',

  // — Settings —
  'Aucun modèle retourné.': 'No models returned.',
  'Moteur de synthèse': 'Speech engine',
  'Tu sais quoi ? On a encore le temps de faire un détour.': 'You know what? We still have time for a detour.',
  'Bonjour, voici ma voix.': 'Hello, this is my voice.',
  '(rien reconnu)': '(nothing recognized)',
  'Bonjour, ceci est un test de reconnaissance vocale.': 'Hello, this is a speech recognition test.',
  'Génération de la voix…': 'Generating voice…',
  'TTS indisponible': 'TTS unavailable',
  Réessayer: 'Try again',
  'Le service de transcription vient de changer. Réessaie.': 'The transcription service just changed. Try again.',
  Fournisseur: 'Provider',
  'Anthropic (direct)': 'Anthropic (direct)',
  'Ollama (local)': 'Ollama (local)',
  'Clé API {provider}': '{provider} API key',
  'URL Ollama': 'Ollama URL',
  'ex. anthropic/claude-3.7-sonnet': 'e.g. anthropic/claude-3.7-sonnet',
  'Charger les modèles': 'Load models',
  '— {count} modèles disponibles, choisis… —': '— {count} models available, choose… —',
  'Tarif : {price}': 'Price: {price}',
  'Tape directement le nom, ou clique « Charger les modèles » pour la liste à jour.':
    'Type the name directly, or click "Load models" for the up-to-date list.',
  'Messages gardés dans le contexte (0 = illimité)': 'Messages kept in context (0 = unlimited)',
  "Seuls les N derniers messages sont envoyés à l'IA. Réduit le coût et évite de dépasser la limite sur les longues conversations (l'historique complet reste affiché).":
    'Only the last N messages are sent to the AI. Reduces cost and avoids exceeding the limit on long conversations (the full history stays visible).',
  'Limite de tokens par réponse (0 = illimité)': 'Token limit per response (0 = unlimited)',
  "Plafonne la longueur de chaque réponse de l'IA (max_tokens). Utile pour limiter le coût et obtenir des réponses plus courtes. 0 = laisse le fournisseur décider.":
    'Caps the length of each AI response (max_tokens). Useful to limit cost and get shorter answers. 0 = let the provider decide.',
  Voix: 'Voice',
  'Lire les réponses à voix haute automatiquement': 'Read responses aloud automatically',
  'Commencer à parler avant la fin': 'Start speaking before the end',
  "Génère et lit l'audio phrase par phrase, sans attendre la fin de la réponse (latence réduite).":
    'Generates and plays audio sentence by sentence, without waiting for the full response (reduced latency).',
  "Ignorer la mise en forme à l'oral": 'Skip formatting when speaking',
  'Ne lit pas les symboles markdown (« astérisque », « dièse »…) ; garde uniquement le texte.':
    'Doesn\'t read out markdown symbols ("asterisk", "hash"…); keeps only the text.',
  'Voix (par défaut)': 'Voice (default)',
  Micro: 'Microphone',
  'Parle à ton IA. Un service en ligne transcrit ta voix.':
    'Talk to your AI. An online service transcribes your voice.',
  'Appuie sur une touche, un bouton de souris ou de joystick…': 'Press a key, a mouse button or a joystick button…',
  'Clic molette': 'Middle click',
  'Souris bouton {number}': 'Mouse button {number}',
  'Joystick': 'Joystick',
  '{name} · bouton {number}': '{name} · button {number}',
  '{name} · chapeau {number} {arrow}': '{name} · hat {number} {arrow}',
  '⚠ « {key} » : appareil débranché. Le raccourci reviendra dès que tu le rebrancheras.':
    '⚠ "{key}": device unplugged. The shortcut will come back as soon as you plug it in again.',
  'Clic molette, boutons latéraux de la souris, joystick et manette conviennent aussi. Le jeu reçoit toujours ce bouton : choisis-en un qu’il n’utilise pas.':
    'Middle click, side mouse buttons, joysticks and gamepads work too. The game still receives that button: pick one it does not use.',
  '(désactivé)': '(disabled)',
  Désactiver: 'Disable',
  '✓ Raccourci micro « {key} » actif': '✓ Mic shortcut "{key}" active',
  '⚠ Échec d\'enregistrement de « {key} » — déjà utilisé par une autre appli ? Essaie une autre combinaison.':
    '⚠ Failed to register "{key}" — already used by another app? Try a different combination.',
  "1er appui = démarre la dictée, 2e appui = arrête et envoie. Fonctionne partout, même quand un jeu est au premier plan. Privilégie une combinaison ou une touche F (ex. Alt+Q, F4) que le jeu n'utilise pas — évite une lettre seule (elle serait captée même en écrivant). Tu peux aussi cliquer le bouton 🎤 dans le chat.":
    "1st press = starts dictation, 2nd press = stops and sends. Works everywhere, even when a game is in the foreground. Prefer a combination or an F key (e.g. Alt+Q, F4) the game doesn't use — avoid a single letter (it would be captured even while typing). You can also click the 🎤 button in the chat.",
  'Moteur de reconnaissance': 'Recognition engine',
  'Choisir un service…': 'Choose a service…',
  'Groq — Whisper turbo (rapide, niveau gratuit) ⭐': 'Groq — Whisper turbo (fast, free tier) ⭐',
  'OpenAI — Whisper (payant)': 'OpenAI — Whisper (paid)',
  'OpenRouter — via un modèle audio (ex. Gemini)': 'OpenRouter — via an audio model (e.g. Gemini)',
  'Personnalisé (compatible API OpenAI)': 'Custom (OpenAI API compatible)',
  'Clé API Groq': 'Groq API key',
  'Clé gratuite sur': 'Free key at',
  '. Défaut : whisper-large-v3-turbo (rapide et précis en français).':
    '. Default: whisper-large-v3-turbo (fast and accurate in French).',
  'Modèle (optionnel)': 'Model (optional)',
  'Utilise ta clé OpenAI (Réglages → Modèle d’IA). Facturé à la minute (~0,006 $/min).':
    'Uses your OpenAI key (Settings → AI model). Billed per minute (~$0.006/min).',
  'Modèle audio': 'Audio model',
  "Utilise ta clé OpenRouter. Choisis un modèle qui accepte l'audio en entrée (ex. Gemini). Tous les modèles ne transcrivent pas.":
    'Uses your OpenRouter key. Choose a model that accepts audio input (e.g. Gemini). Not all models transcribe.',
  'Langue parlée': 'Spoken language',
  'Détection automatique': 'Automatic detection',
  'Envoyer automatiquement après la dictée': 'Send automatically after dictation',
  "Bips d'activation / désactivation du micro": 'Mic on/off beeps',
  '⏹ Arrêter et transcrire': '⏹ Stop and transcribe',
  '🎤 Parler': '🎤 Speak',
  'Voix de synthèse → reconnaissance (ne teste pas ta voix réelle)':
    'Synthesized voice → recognition (doesn\'t test your real voice)',
  'Test sans micro': 'Test without mic',
  'Ton avatar et ton personnage dans la conversation.': 'Your avatar and your character in the conversation.',
  'Ton avatar': 'Your avatar',
  'Ton nom (remplace {{user}})': 'Your name (replaces {{user}})',
  'Ex. Antha': 'E.g. Antha',
  'Description de ton personnage (optionnel)': 'Your character description (optional)',
  "Qui tu es pour l'IA : ton rôle, ton apparence, ton histoire… (injecté dans le contexte)":
    "Who you are to the AI: your role, your appearance, your story… (injected into the context)",
  "Injecté dans le contexte pour que l'IA sache à qui elle parle. Tu peux utiliser":
    'Injected into the context so the AI knows who it\'s talking to. You can use',
  et: 'and',
  'dans les instructions des personnages (compat cartes SillyTavern).':
    'in character prompts (SillyTavern card compatible).',
  'Apparence du chat': 'Chat appearance',
  'Image de fond derrière la conversation.': 'Background image behind the conversation.',
  'Ouvrir le panneau du personnage pendant les réponses': 'Open the character panel during responses',
  "Le portrait du perso apparaît à gauche quand l'IA répond. Tu peux aussi l'ouvrir/fermer en cliquant son avatar en haut du chat.":
    'The character\'s portrait appears on the left when the AI replies. You can also open/close it by clicking its avatar at the top of the chat.',
  "Changer l'image": 'Change image',
  'Choisir une image': 'Choose an image',
  'Voile sombre : {dim}%': 'Dark overlay: {dim}%',
  'Plus le voile est élevé, plus le fond est assombri — pratique pour garder le texte lisible.':
    'The higher the overlay, the darker the background — handy to keep text readable.',
  'Sauvegarde / transfert': 'Backup / transfer',
  'Exporte tous tes réglages et conversations pour les importer sur une autre machine.':
    'Export all your settings and conversations to import them on another machine.',
  'Exporter la configuration': 'Export configuration',
  'Importer une configuration': 'Import configuration',
  '✓ Configuration exportée.': '✓ Configuration exported.',
  '✓ Import réussi — rechargement…': '✓ Import successful — reloading…',
  'Importer remplacera ta configuration actuelle (réglages + conversations). Continuer ?':
    'Importing will replace your current configuration (settings + conversations). Continue?',
  "Inclut réglages, personnages, outils, commandes et conversations. ⚠️ Le fichier contient tes clés API en clair — garde-le en lieu sûr. L'import remplace la configuration actuelle.":
    'Includes settings, characters, tools, commands, and conversations. ⚠️ The file contains your API keys in clear text — keep it safe. Import replaces the current configuration.',
  'À propos': 'About',
  'Vérifier les mises à jour': 'Check for updates',
  "Les mises à jour s'installent automatiquement.": 'Updates install automatically.',
  'Voir les versions': 'View releases',

  // — Tools —
  'Test de connexion…': 'Testing connection…',
  '✓ Connecté — {n} entité(s) détectée(s)': '✓ Connected — {n} entity(ies) detected',
  'vérifie URL et token': 'check URL and token',
  'Recherche du pont sur le réseau…': 'Searching for the bridge on the network…',
  '✓ Pont trouvé : {ip}': '✓ Bridge found: {ip}',
  "Aucun pont détecté automatiquement. Saisis l'IP du pont à la main (visible dans l'appli Hue > Paramètres > Mes ponts).":
    'No bridge detected automatically. Enter the bridge IP manually (found in the Hue app > Settings > My bridges).',
  'Liaison en cours…': 'Linking…',
  '✓ Pont lié !': '✓ Bridge linked!',
  '✓ {n} samplers': '✓ {n} samplers',
  ', {n} schedulers': ', {n} schedulers',
  ' (schedulers : non fournis par ce backend)': ' (schedulers: not provided by this backend)',
  'Recherche…': 'Searching…',
  '✓ {n} résultats — ex. « {title} »': '✓ {n} results — e.g. "{title}"',
  'données OK ({name} : {scu} SCU)': 'data OK ({name}: {scu} SCU)',
  'données indisponibles': 'data unavailable',
  'Recherche web': 'Web search',
  "L'IA cherche des infos à jour sur le web (via Tavily) quand c'est utile.":
    'The AI looks up current info on the web (via Tavily) when useful.',
  "Autoriser l'IA à faire des recherches web": 'Allow the AI to perform web searches',
  'Clé API Tavily': 'Tavily API key',
  'Clé gratuite (1000 recherches/mois) sur': 'Free key (1000 searches/month) at',
  'Tavily est pensé pour les IA (résultats propres).': 'Tavily is designed for AI (clean results).',
  'Nombre de résultats par recherche': 'Number of results per search',
  '▶ Tester (« actualité du jour »)': '▶ Test ("today\'s news")',
  "L'IA appelle l'outil": 'The AI calls the',
  'toute seule quand la question porte sur du récent/factuel. Nécessite un modèle qui gère le « function calling ».':
    'tool on its own when the question is about recent/factual topics. Requires a model that supports function calling.',
  "L'IA contrôle ta musique (lecture, pause, recherche…). Compte Premium requis.":
    'The AI controls your music (play, pause, search…). Premium account required.',
  "Autoriser l'IA à contrôler Spotify": 'Allow the AI to control Spotify',
  'Client ID Spotify': 'Spotify Client ID',
  'ex. 4f8a2b…': 'e.g. 4f8a2b…',
  'Crée une app gratuite sur': 'Create a free app at',
  '(« Create app »), puis ajoute exactement cette': '("Create app"), then add exactly this',
  'Copie ensuite le': 'Then copy the',
  'ci-dessus. (Pas besoin du « Client secret ».)': 'above. (No need for the "Client secret".)',
  '— compte {p} (contrôle limité, Premium requis)': '— {p} account (limited control, Premium required)',
  Déconnecter: 'Disconnect',
  'Connexion… (vérifie ton navigateur)': 'Connecting… (check your browser)',
  '▶ Connecter mon compte Spotify': '▶ Connect my Spotify account',
  "toute seule (« mets de la musique épique », « pause », « chanson suivante »…). La lecture nécessite Spotify ouvert quelque part (appli ou web) et un compte":
    'tool on its own ("play some epic music", "pause", "next song"…). Playback requires Spotify open somewhere (app or web) and a',
  'Lumières (Philips Hue)': 'Lights (Philips Hue)',
  "L'IA contrôle tes lumières connectées (« mode alerte rouge », « tamise le salon »…).":
    'The AI controls your smart lights ("red alert mode", "dim the living room"…).',
  "Autoriser l'IA à contrôler les lumières Hue": 'Allow the AI to control Hue lights',
  'Adresse IP du pont Hue': 'Hue bridge IP address',
  Détecter: 'Detect',
  "« Détecter » cherche le pont sur ton réseau. Sinon, l'IP est dans l'appli Hue → Paramètres → Mes ponts.":
    '"Detect" looks for the bridge on your network. Otherwise, the IP is in the Hue app → Settings → My bridges.',
  'Appuie sur le': 'Press the',
  'gros bouton rond': 'big round button',
  'au centre du pont Hue.': 'in the center of the Hue bridge.',
  'Dans les 30 s, clique « Lier ».': 'Within 30 s, click "Link".',
  '✓ Pont lié — {lights} lampe(s), {rooms} pièce(s)': '✓ Bridge linked — {lights} light(s), {rooms} room(s)',
  '✓ Pont lié (injoignable pour le moment)': '✓ Bridge linked (unreachable for now)',
  'Re-tester': 'Re-test',
  Délier: 'Unlink',
  '🔗 Lier le pont': '🔗 Link the bridge',
  "Le pont est lié mais injoignable ({e}). Vérifie qu'il est allumé et sur le même réseau — pas besoin de le relier, clique « Re-tester ».":
    'The bridge is linked but unreachable ({e}). Check that it is powered on and on the same network — no need to re-link, click "Re-test".',
  "toute seule. Elle peut allumer/éteindre, changer la couleur, la luminosité, et lancer des effets (clignotement d'alerte, cycle de couleurs) sur une lampe, une pièce, ou tout d'un coup.":
    'tool on its own. It can turn lights on/off, change color and brightness, and run effects (alert flashing, color cycling) on a light, a room, or all at once.',
  "L'IA contrôle toute ta domotique (appareils, prises, scènes, volets, chauffage, médias…).":
    'The AI controls your whole smart home (devices, plugs, scenes, blinds, heating, media…).',
  "Autoriser l'IA à contrôler Home Assistant": 'Allow the AI to control Home Assistant',
  'URL de ton instance Home Assistant': 'URL of your Home Assistant instance',
  "Jeton d'accès longue durée": 'Long-lived access token',
  'colle ici le token': 'paste the token here',
  'Dans Home Assistant : clique sur ton': 'In Home Assistant: click your',
  profil: 'profile',
  '(en bas à gauche) → onglet': '(bottom left) → tab',
  Sécurité: 'Security',
  '→ tout en bas,': '→ at the very bottom,',
  "« Jetons d'accès longue durée »": '"Long-lived access tokens"',
  "→ Créer un jeton → copie-le ici (il ne s'affiche qu'une fois).":
    '→ Create token → copy it here (it is shown only once).',
  '▶ Tester la connexion': '▶ Test connection',
  '✓ Connecté — {n} entité(s)': '✓ Connected — {n} entity(ies)',
  "toute seule. Elle peut allumer/éteindre des appareils, régler des lampes, activer des scènes (« mode cinéma »), et piloter tout ce que ton Home Assistant expose. Elle liste tes appareils elle-même si besoin.":
    'tool on its own. It can turn devices on/off, adjust lights, activate scenes ("movie mode"), and control anything your Home Assistant exposes. It lists your devices itself if needed.',
  // Star Citizen (Wiki, actus, état des serveurs)
  'Vaisseaux, objets, missions, lieux, lore, actus et état des serveurs.':
    'Ships, items, missions, places, lore, news and server status.',
  'Activer les outils Star Citizen': 'Enable Star Citizen tools',
  'Sans compte ni clé. Demande par exemple « Compare le Cutlass Black et le Freelancer », « Quelles missions il y a dans Pyro ? », « Les serveurs sont en panne ? » ou « Quoi de neuf sur Star Citizen ? ».':
    'No account or key needed. Ask for example "Compare the Cutlass Black and the Freelancer", "What missions are there in Pyro?", "Are the servers down?" or "What\'s new in Star Citizen?".',
  '{site} ne répond pas. Réessaie plus tard.': '{site} is not responding. Try again later.',
  '{site} : trop de demandes. Réessaie dans une minute.': '{site}: too many requests. Try again in a minute.',
  '{site} : erreur HTTP {status}.': '{site}: HTTP error {status}.',
  'La page d’état de RSI': 'The RSI status page',
  '✓ Wiki : {name}, {scu} SCU': '✓ Wiki: {name}, {scu} SCU',
  '✓ Serveurs : {state}': '✓ Servers: {state}',
  'tout fonctionne': 'all working',
  'annonce en cours': 'notice posted',
  perturbés: 'disrupted',
  'en panne': 'down',
  'Données :': 'Data:',
  et: 'and',
  'LiraOS est un projet de fan, sans lien avec Cloud Imperium. Ta recherche est envoyée à ces sites, puis leur réponse à l’IA choisie dans LiraOS.':
    'LiraOS is a fan project, not affiliated with Cloud Imperium. Your search is sent to these sites, then their answer to the AI chosen in LiraOS.',
  // Star Fleet
  'La flotte de ta corporation Star Citizen, avec les prix et routes UEX.':
    "Your Star Citizen corporation's fleet, with UEX prices and trade routes.",
  'Activer les outils Star Fleet': 'Enable Star Fleet tools',
  'UEX est déjà intégré à Star Fleet : pas besoin d’activer l’outil UEX Corp en plus. Il reste utile seulement pour l’équipage, les dimensions et la plateforme d’atterrissage des vaisseaux.':
    'UEX is already built into Star Fleet: no need to enable the UEX Corp tool as well. It is only still useful for ship crew, dimensions and landing pad size.',
  'Star Fleet est activé : il a déjà les prix et les routes UEX. Garde cet outil seulement pour l’équipage, les dimensions et la plateforme d’atterrissage des vaisseaux.':
    'Star Fleet is enabled: it already has UEX prices and routes. Keep this tool only for ship crew, dimensions and landing pad size.',
  'Adresse de l’API Star Fleet': 'Star Fleet API address',
  'Demande-la à la personne qui gère Star Fleet dans ta corporation.': 'Ask whoever runs Star Fleet in your corporation for it.',
  'Pseudo, e-mail ou handle RSI': 'Username, email or RSI handle',
  'Mot de passe': 'Password',
  'Se connecter': 'Sign in',
  'Le mot de passe sert une seule fois et n’est pas enregistré.': 'The password is used once and is not saved.',
  'Autoriser les changements dans ton hangar et tes routes (LiraOS te montre chacun avant de l’envoyer)':
    'Allow changes to your hangar and routes (LiraOS shows you each one before sending it)',
  'Changements autorisés : ajouter, modifier ou retirer tes vaisseaux et tes routes. LiraOS te demande toujours de confirmer.':
    'Changes allowed: add, edit or remove your ships and routes. LiraOS always asks you to confirm.',
  'Lecture seule. Pour changer ton hangar ou tes routes, déconnecte-toi puis reconnecte-toi en l’autorisant.':
    'Read-only. To change your hangar or routes, sign out, then sign in again and allow it.',
  '✓ Connecté': '✓ Connected',
  '✓ Connecté : {name}': '✓ Connected: {name}',
  'Ton hangar : {mine} vaisseau(x). Flotte de la corporation : {corp}.': 'Your hangar: {mine} ship(s). Corporation fleet: {corp}.',
  'Ton hangar : {mine} vaisseau(x).': 'Your hangar: {mine} ship(s).',
  'Déconnecté de ce PC, mais Star Fleet n’a pas confirmé. Vérifie les appareils connectés dans ton compte Star Fleet.':
    'Signed out on this PC, but Star Fleet did not confirm. Check the connected devices in your Star Fleet account.',
  'Connecte-toi pour que l’IA puisse utiliser Star Fleet.': 'Sign in so the AI can use Star Fleet.',
  'Les données lues (vaisseaux, pseudos des membres, routes) sont envoyées à l’IA choisie dans LiraOS. Avec Ollama sur ton PC, elles ne partent pas chez un service d’IA en ligne.':
    'The data read (ships, member names, routes) is sent to the AI chosen in LiraOS. With Ollama on your PC, it does not go to an online AI service.',
  'Session Star Fleet expirée. Reconnecte-toi dans Réglages → Connexions.':
    'Star Fleet session expired. Sign in again in Settings → Connections.',
  'Identifiant ou mot de passe incorrect.': 'Incorrect username or password.',
  'Saisis ton identifiant et ton mot de passe.': 'Enter your username and password.',
  'Trop de tentatives. Réessaie dans quelques minutes.': 'Too many attempts. Try again in a few minutes.',
  'Ce compte Star Fleet n’appartient à aucune corporation.': 'This Star Fleet account does not belong to any corporation.',
  'Adresse Star Fleet invalide.': 'Invalid Star Fleet address.',
  'L’adresse Star Fleet doit commencer par https://.': 'The Star Fleet address must start with https://.',
  'Serveur Star Fleet injoignable.': 'Star Fleet server unreachable.',
  'Star Fleet n’est pas connecté. Connecte-toi dans Réglages → Connexions.':
    'Star Fleet is not connected. Sign in under Settings → Connections.',
  'Réponse Star Fleet incomplète.': 'Incomplete Star Fleet response.',
  'UEX Corp (Star Citizen)': 'UEX Corp (Star Citizen)',
  'Prix, vaisseaux et routes commerciales en temps réel.': 'Real-time prices, ships, and trade routes.',
  'Activer les outils UEX Corp': 'Enable UEX Corp tools',
  "Token d'application UEX (optionnel)": 'UEX application token (optional)',
  "Laisse vide pour le mode public, ou colle ton token d'application":
    'Leave empty for public mode, or paste your application token',
  'Les outils marchent': 'The tools work',
  'sans clé': 'without a key',
  '(lecture seule). Une clé augmente tes quotas : crée un': '(read-only). A key increases your quotas: create an',
  "token d'application": 'application token',
  '(pas ta secret key) sur': '(not your secret key) at',
  '▶ Tester (specs du Caterpillar)': '▶ Test (Caterpillar specs)',
  "Outils fournis : prix d'une commodité, specs d'un vaisseau, meilleures routes commerciales. L'IA les appelle toute seule quand c'est pertinent.":
    'Tools provided: commodity prices, ship specs, best trade routes. The AI calls them on its own when relevant.',
  "Génération d'images": 'Image generation',
  "Commande /image et outil que l'IA peut appeler.": '/image command and a tool the AI can call.',
  "Activer la génération d'images": 'Enable image generation',
  Service: 'Service',
  'OpenRouter (ta clé OpenRouter)': 'OpenRouter (your OpenRouter key)',
  'Stable Diffusion local (AUTOMATIC1111 / Forge, LoRAs)': 'Local Stable Diffusion (AUTOMATIC1111 / Forge, LoRAs)',
  'Personnalisé (compatible API Images OpenAI)': 'Custom (OpenAI Images API compatible)',
  'URL du serveur (AUTOMATIC1111 / Forge)': 'Server URL (AUTOMATIC1111 / Forge)',
  'Ajout de prompt — LoRAs / style (appliqué à chaque image)':
    'Prompt addition — LoRAs / style (applied to every image)',
  '— Par défaut du backend —': '— Backend default —',
  'Charger samplers/schedulers depuis SD': 'Load samplers/schedulers from SD',
  'Auth (optionnel, user:pass si lancé avec --api-auth)': 'Auth (optional, user:pass if started with --api-auth)',
  "(laisser vide si pas d'authentification)": '(leave empty if no authentication)',
  "Lance ton WebUI avec l'API activée (argument": 'Start your WebUI with the API enabled (argument',
  '). Tes LoRAs vont dans « Ajout de prompt » (': '). Your LoRAs go in "Prompt addition" (',
  'nom du modèle': 'model name',
  '— {n} modèles d\'image —': '— {n} image models —',
  Taille: 'Size',
  "Modèle dédié à l'appel d'outil image (fiabilité — optionnel)":
    'Dedicated model for the image tool call (reliability — optional)',
  'Vide = le modèle de chat gère lui-même': 'Empty = the chat model handles it itself',
  '— Aucun (le modèle de chat gère) —': '— None (the chat model handles it) —',
  "Si ton modèle de chat appelle mal les outils (il décrit l'image au lieu de la générer), choisis ici un modèle fiable du même fournisseur. Il rattrape la génération quand une image est demandée. Laisse vide si ton modèle principal s'en sort bien.":
    'If your chat model calls tools poorly (it describes the image instead of generating it), pick a reliable model from the same provider here. It takes over generation when an image is requested. Leave empty if your main model does fine.',
  'Génération…': 'Generating…',
  '▶ Générer une image test': '▶ Generate a test image',
  test: 'test',
  'Journal des prompts envoyés': 'Sent prompts log',
  'Le prompt réellement envoyé (LoRAs + perso + négatif + params). Rafraîchis après une génération.':
    'The prompt actually sent (LoRAs + custom + negative + params). Refresh after a generation.',
  'Aucune entrée pour cette session. Génère une image puis clique « Rafraîchir ».':
    'No entries for this session. Generate an image then click "Refresh".',
  'négatif :': 'negative:',
  'Outils personnalisés': 'Custom tools',
  "Branche n'importe quelle API HTTP. L'IA l'appellera via function calling.":
    'Connect any HTTP API. The AI will call it via function calling.',
  'Aucun outil personnalisé. Ajoute-en un ci-dessous.': 'No custom tools. Add one below.',
  'Outil sans nom': 'Unnamed tool',
  'Activer cet outil': 'Enable this tool',
  'nom_outil (sans espace)': 'tool_name (no spaces)',
  "Description — explique à l'IA quand utiliser cet outil": 'Description — tell the AI when to use this tool',
  "URL de l'outil — ex. https://api.exemple.com/ressource/{param}":
    'Tool URL — e.g. https://api.exemple.com/ressource/{param}',
  Paramètres: 'Parameters',
  '+ Paramètre': '+ Parameter',
  nom: 'name',
  "description (pour l'IA)": 'description (for the AI)',
  requis: 'required',
  'En-têtes (optionnel)': 'Headers (optional)',
  '+ En-tête': '+ Header',
  '+ Nouvel outil': '+ New tool',
  "Utilise {param} dans l'URL pour les paramètres « path ». Les outils ne marchent qu'avec les modèles qui supportent le « function calling ».":
    'Use {param} in the URL for "path" parameters. Tools only work with models that support function calling.',

  // — Personas —
  'Nouvelle émotion': 'New emotion',
  'Nouvelle IA': 'New AI',
  ' (copie)': ' (copy)',
  'Export échoué : {error}': 'Export failed: {error}',
  'Personnage exporté ✓': 'Character exported ✓',
  'Import échoué : {error}': 'Import failed: {error}',
  '« {name} » importé ✓': '"{name}" imported ✓ (remember to Save)',
  'Crée plusieurs IA et bascule entre elles. Chacune garde sa propre conversation.':
    'Create several AIs and switch between them. Each keeps its own conversation.',
  '  ✓ actif': '  ✓ active',
  '+ Nouvelle': '+ New',
  Dupliquer: 'Duplicate',
  Importer: 'Import',
  'Personnage actif': 'Active character',
  'Rendre actif': 'Set as active',
  "Avatar de l'IA": 'AI avatar',
  Nom: 'Name',
  'Personnalité / instructions (system prompt)': 'Personality / instructions (system prompt)',
  'Lore général (toujours injecté)': 'General lore (always injected)',
  "Contexte de base toujours présent (ex. l'univers, le rôle…).":
    'Core context always present (e.g. the setting, the role…).',
  'World Info (lore à tags)': 'World Info (tagged lore)',
  'Entrées injectées seulement quand un mot-clé apparaît dans la conversation. Idéal pour un gros univers sans surcharger chaque message.':
    'Entries injected only when a keyword appears in the conversation. Ideal for a large setting without overloading every message.',
  '+ Entrée': '+ Entry',
  'Aucune entrée. Ajoute-en une pour enrichir le lore.': 'No entries. Add one to enrich the lore.',
  'Toujours actif': 'Always active',
  'Entrée sans mot-clé': 'Entry without keyword',
  'Activer cette entrée': 'Enable this entry',
  "Titre de l'entrée (ex. Vaisseaux Drake) — pour t'y retrouver":
    'Entry title (e.g. Drake Ships) — to find your way around',
  'Mots-clés, séparés par des virgules (ex. Drake, Buccaneer)':
    'Keywords, comma-separated (e.g. Drake, Buccaneer)',
  'Contenu injecté quand un mot-clé est détecté.': 'Content injected when a keyword is detected.',
  'Toujours actif (injecté en permanence, sans mot-clé)':
    'Always active (injected permanently, without a keyword)',
  'Bibliothèques de lore': 'Lore libraries',
  'Coche les bases d\'infos partagées (écran ': 'Check the shared info bases (',
  ') à activer pour ce perso. Leurs entrées s\'ajoutent au World Info ci-dessus.':
    ' screen) to enable for this character. Their entries add to the World Info above.',
  'Aucune bibliothèque. Crée-en dans l\'écran ': 'No library. Create one in the ',
  ' (barre de gauche).': ' screen (left bar).',
  '({count} entrées)': '({count} entries)',
  'Premier message': 'First message',
  'Voix de ce personnage (optionnel)': 'Voice for this character (optional)',
  '— Voix globale par défaut —': '— Global default voice —',
  'Vide = voix globale': 'Empty = global voice',
  'Expressions (panneau du perso)': 'Expressions (character panel)',
  "Images affichées à gauche selon l'émotion de la réponse. Vide = utilise l'avatar.":
    'Images shown on the left depending on the reply\'s emotion. Empty = uses the avatar.',
  "Nom de l'émotion": 'Emotion name',
  Image: 'Image',
  'Supprimer cette émotion': 'Delete this emotion',
  émotion: 'emotion',
  "Après chaque réponse, l'IA classe l'émotion (parmi cette liste) et le panneau affiche l'image correspondante. Tu peux ":
    'After each reply, the AI classifies the emotion (from this list) and the panel shows the matching image. You can ',
  renommer: 'rename',
  ' une émotion (champ texte), en': ' an emotion (text field),',
  ajouter: 'add',
  ' ou en ': ' or ',
  ' (✕). « Image » enlève juste la photo. Astuce : même cadrage/perso, expressions différentes, images légères.':
    ' one (✕). "Image" just removes the photo. Tip: same framing/character, different expressions, light images.',
  'Modèle Live2D': 'Live2D model',
  "Un personnage 2D animé (respiration, clignement) dans le panneau, à la place de l'image.":
    'An animated 2D character (breathing, blinking) in the panel, instead of the image.',
  'Fichier du modèle (.model3.json)': 'Model file (.model3.json)',
  'Aucun modèle — clique « Choisir »': 'No model — click "Choose"',
  Choisir: 'Choose',
  'Sélectionne le fichier ': 'Select the ',
  ' du modèle (les textures et le ': ' model file (textures and the ',
  " doivent être dans le même dossier). Quand un modèle est défini, il remplace l'image/les expressions dans le panneau du chat.":
    ' must be in the same folder). When a model is set, it replaces the image/expressions in the chat panel.',
  "Échelle d'affichage": 'Display scale',
  'Image / Stable Diffusion (optionnel)': 'Image / Stable Diffusion (optional)',
  'Ajouts de prompt propres à ce perso — ex. un LoRA dédié à ce personnage.':
    'Prompt additions specific to this character — e.g. a LoRA dedicated to this character.',
  'Ajout au prompt positif (LoRA / traits du perso)': 'Addition to the positive prompt (LoRA / character traits)',
  '<lora:monPerso:0.8>, monPerso, cheveux bruns, yeux verts…': '<lora:myChar:0.8>, myChar, brown hair, green eyes…',
  'Ajout au prompt négatif': 'Addition to the negative prompt',
  '(spécifique à ce perso, en plus du négatif global)':
    '(specific to this character, in addition to the global negative)',
  'Ces ajouts s\'': 'These additions ',
  additionnent: 'add up',
  ' aux réglages globaux (Réglages → Connexions → Génération d’images) quand ce perso est actif. Idéal pour un personnage avec son propre LoRA. Backend Stable Diffusion.':
    ' to the global settings (Settings → Connections → Images) when this character is active. Ideal for a character with its own LoRA. Stable Diffusion backend.',
  'Paramètres de génération (LLM)': 'Generation parameters (LLM)',
  'Le style des réponses de CE perso — créativité, répétitions… Neutre par défaut.':
    'The reply style of THIS character — creativity, repetition… Neutral by default.',
  Réinitialiser: 'Reset',
  Température: 'Temperature',
  'Créativité / aléatoire. Bas = factuel et stable, haut = créatif (Anthropic plafonné à 1).':
    'Creativity / randomness. Low = factual and stable, high = creative (Anthropic capped at 1).',
  'Top-p': 'Top-p',
  'Nucleus sampling. 1 = désactivé. Réduire = vocabulaire plus restreint.':
    'Nucleus sampling. 1 = disabled. Lower = more restricted vocabulary.',
  'Pénalité de fréquence': 'Frequency penalty',
  '↑ réduit les répétitions de mots (OpenAI-compatibles uniquement).':
    '↑ reduces word repetition (OpenAI-compatible only).',
  'Pénalité de présence': 'Presence penalty',
  '↑ pousse à aborder de nouveaux sujets (OpenAI-compatibles uniquement).':
    '↑ encourages bringing up new topics (OpenAI-compatible only).',

  // — Onboarding —
  'Recommandé : une seule clé donne accès à Claude, GPT, Gemini, Llama…':
    'Recommended: a single key gives access to Claude, GPT, Gemini, Llama…',
  'Accès direct aux modèles Claude.': 'Direct access to Claude models.',
  'Accès direct aux modèles GPT.': 'Direct access to GPT models.',
  'Modèles qui tournent sur ta machine, sans clé ni Internet.':
    'Models that run on your machine, no key or internet needed.',
  'Anthropic (Claude)': 'Anthropic (Claude)',
  'OpenAI (GPT)': 'OpenAI (GPT)',
  'Ollama (local, gratuit)': 'Ollama (local, free)',
  'Connexion OK, mais aucun modèle retourné.': 'Connected, but no model was returned.',
  'Connexion impossible. Vérifie la clé / l’URL.': "Couldn't connect. Check the key / URL.",
  'Bienvenue dans LiraOS': 'Welcome to LiraOS',
  'Configuration en 3 étapes — c’est rapide.': "Setup in 3 steps — it's quick.",
  'Quel fournisseur d’IA veux-tu utiliser ?': 'Which AI provider do you want to use?',
  'Clé API {label}': '{label} API key',
  'Pas encore de clé ?': "Don't have a key yet?",
  'En obtenir une ici': 'Get one here',
  '. Elle est stockée chiffrée sur ta machine.': '. It\'s stored encrypted on your machine.',
  'Ollama doit être installé et lancé sur ta machine.': 'Ollama must be installed and running on your machine.',
  'Passer pour l’instant': 'Skip for now',
  'Continuer →': 'Continue →',
  'Vérifions la connexion et choisissons un modèle.': "Let's check the connection and pick a model.",
  '⏳ Connexion…': '⏳ Connecting…',
  '↻ Recharger les modèles': '↻ Reload models',
  '⚡ Tester & charger les modèles': '⚡ Test & load models',
  'Modèle ({n} disponibles)': 'Model ({n} available)',
  '✓ Connexion réussie': '✓ Connected successfully',
  '← Retour': '← Back',
  'Tout est prêt 🎉': 'All set 🎉',
  'Fournisseur :': 'Provider:',
  'Modèle :': 'Model:',
  'Tu pourras tout ajuster plus tard dans': 'You can adjust everything later in',
  ' : voix, micro, personnages, connexions…': ': voice, mic, characters, connections…',
  'Enregistrement…': 'Saving…',
  'Commencer à discuter': 'Start chatting',

  // — Commands —
  'Enverrait à l\'IA : « {value} »': 'Would send to the AI: "{value}"',
  'Exécuté ✓ — {output}': 'Done ✓ — {output}',
  'Exécuté ✓': 'Done ✓',
  'Aucune commande. Ajoute-en une ci-dessous.': 'No commands. Add one below.',
  'Commande sans mot-clé': 'Command with no keyword',
  'Activer cette commande': 'Enable this command',
  'Mot-clé déclencheur (ex. LIRA status)': 'Trigger keyword (e.g. LIRA status)',
  "Envoyer un texte à l'IA": 'Send text to the AI',
  'Déclencher un outil (lumières, musique…)': 'Trigger a tool (lights, music…)',
  'Ouvrir une URL': 'Open a URL',
  'Ouvrir une appli / un fichier': 'Open an app / a file',
  '— Choisir un outil —': '— Choose a tool —',
  'Domotique (Home Assistant)': 'Home automation (Home Assistant)',
  'Arguments JSON, ex. {example}': 'JSON arguments, e.g. {example}',
  'Donne-moi le statut de la flotte': 'Give me the fleet status',
  '+ Nouvelle commande': '+ New command',

  // — Advanced (sync + quick replies + regex) —
  'Réponses rapides': 'Quick replies',
  'Des boutons au-dessus de la zone de saisie pour tes prompts récurrents.':
    'Buttons above the input area for your recurring prompts.',
  'Aucune réponse rapide. Ajoute-en une.': 'No quick replies. Add one.',
  'Réponse rapide': 'Quick reply',
  'Libellé du bouton (ex. Statut flotte)': 'Button label (e.g. Fleet status)',
  'Message envoyé (ou inséré) quand on clique': 'Message sent (or inserted) when clicked',
  'Modèle — utilise {{msg}} pour le message ciblé. Ex. « Traduis en anglais : {{msg}} »':
    'Template — use {{msg}} for the targeted message. E.g. "Translate to English: {{msg}}"',
  "S'applique à": 'Applies to',
  'Nouveau message (envoie le texte tel quel)': 'New message (sends the text as-is)',
  'Le dernier message utilisateur ({{msg}})': 'The last user message ({{msg}})',
  "La dernière réponse de l'IA ({{msg}})": 'The last AI reply ({{msg}})',
  'Envoyer directement (sinon : insère dans la zone de saisie)':
    'Send directly (otherwise: insert into the input area)',
  'Placeholders :': 'Placeholders:',
  'message ciblé': 'targeted message',
  '+ Nouvelle réponse rapide': '+ New quick reply',
  'Règles Regex': 'Regex rules',
  "Rechercher/remplacer. « Affichage » change ce que tu vois ; « Contexte » change ce qui part à l'IA.":
    'Find/replace. "Display" changes what you see; "Context" changes what goes to the AI.',
  'Aucune règle. Ajoute-en une.': 'No rules. Add one.',
  'Règle sans nom': 'Untitled rule',
  'Activer cette règle': 'Enable this rule',
  'Nom de la règle': 'Rule name',
  'Motif (regex), ex. <think>[\\s\\S]*?</think>': 'Pattern (regex), e.g. <think>[\\s\\S]*?</think>',
  'Flags regex (g, i, m, s…)': 'Regex flags (g, i, m, s…)',
  'Remplacement (vide = supprime ; $1, $2 pour les groupes)':
    'Replacement (empty = removes; $1, $2 for groups)',
  'Source :': 'Source:',
  'Message utilisateur': 'User message',
  "Réponse de l'IA": 'AI reply',
  'Applique à :': 'Applies to:',
  Affichage: 'Display',
  "Contexte envoyé à l'IA": 'Context sent to the AI',
  'Texte de test…': 'Test text…',
  Tester: 'Test',
  'Résultat : ': 'Result: ',
  '+ Nouvelle règle': '+ New rule',

  // — Lore —
  "Des bases d'infos (univers, faits, règles…) réutilisables. Attache-les à un ou plusieurs personnages.":
    'Reusable info databases (settings, facts, rules…). Attach them to one or more characters.',
  '— Aucune bibliothèque —': '— No library —',
  'Aucune bibliothèque. Crée-en une, ajoute des entrées, puis attache-la à tes personnages.':
    'No library. Create one, add entries, then attach it to your characters.',
  'Nom de la bibliothèque': 'Library name',
  'Utilisée par :': 'Used by:',
  'Nouvelle bibliothèque': 'New library',
  Entrées: 'Entries',
  'Aucune entrée. Ajoute-en une.': 'No entry. Add one.',

  // — Gallery —
  'Supprimer TOUTES les images de la galerie ? (irréversible)':
    'Delete ALL images from the gallery? (irreversible)',
  "Galerie d'images": 'Image gallery',
  "Toutes les images générées (via l'IA ou /image). Stockées sur ton disque, pas dans la configuration.":
    'All generated images (via the AI or /image). Stored on your disk, not in the configuration.',
  'Tout vider': 'Clear all',
  "Aucune image pour le moment. Demande une image à l'IA ou utilise /image dans le chat.":
    'No images yet. Ask the AI for an image or use /image in the chat.',
  image: 'image',

  // — Live2DStage —
  'Runtime Live2D (Cubism Core) introuvable.': 'Live2D runtime (Cubism Core) not found.',

  // — Commandes, voix et réglages associés —
  'Écoute annulée après 10 secondes. Aucun envoi.': 'Listening cancelled after 10 seconds. Nothing sent.',
  'Modèle à configurer': 'Model not configured',
  'Écris un message ou utilise le micro pour commencer.': 'Write a message or use the mic to get started.',
  'Choisir un modèle': 'Choose a model',
  'Écrire un message…': 'Write a message…',
  'Enregistrement impossible.': 'Could not save.',
  'Commandes du chat': 'Chat commands',
  'Mon personnage confirme les commandes': 'My character confirms commands',
  'Décoche cette option pour afficher uniquement une notification.': 'Uncheck this option to show only a notification.',
  'Limite de réponse en tokens': 'Response limit in tokens',
  'Les commandes vocales ne peuvent pas envoyer de frappes clavier. Les anciens raccourcis ont été retirés.':
    'Voice commands cannot send keystrokes. The old shortcuts have been removed.',
  '{percent} %': '{percent}%',
  retirer: 'remove',
  'Catégories de réglages': 'Settings categories',
  'Choisis le fournisseur et le modèle utilisés dans le chat.': 'Choose the provider and model used in the chat.',
  'Teste la voix par défaut et choisis comment lire les réponses.':
    'Test the default voice and choose how replies are read.',
  'Windows · voix installées sur ce PC': 'Windows · voices installed on this PC',
  'Microsoft Edge TTS · en ligne': 'Microsoft Edge TTS · online',
  'Débit de la voix Windows': 'Windows voice rate',
  'Phrase d’essai': 'Test phrase',
  'Un instant, le passage à Edge TTS s’enregistre.': 'One moment, the switch to Edge TTS is being saved.',
  'Edge TTS reçoit le texte à lire. En cas d’échec, Lira cherche une voix locale de la même langue sur ce PC.':
    'Edge TTS receives the text to read. If it fails, Lira looks for a local voice in the same language on this PC.',
  'Tu peux aussi choisir une voix par personnage dans Personnages.':
    'You can also choose a voice for each character in Characters.',
  'Mode du micro': 'Mic mode',
  'Bascule · appuyer pour démarrer puis pour terminer': 'Toggle · press to start, then press to finish',
  'Maintien · relâcher pour terminer': 'Hold · release to finish',
  'Niveau du micro':
    'Microphone level',
  'Micro utilisé':
    'Microphone in use',
  'Micro par défaut de Windows':
    'Windows default microphone',
  'Micro sans nom':
    'Unnamed microphone',
  'Micro débranché · celui de Windows le remplace':
    'Microphone unplugged · using the Windows one instead',
  'Windows ne signale aucun micro branché.':
    'Windows reports no microphone connected.',
  'Windows refuse l’accès au micro. Autorise les applications de bureau à l’utiliser.':
    'Windows is blocking microphone access. Allow desktop apps to use it.',
  'Ouverture du micro…':
    'Opening the microphone…',
  'Parle maintenant, la barre doit bouger.':
    'Speak now, the bar should move.',
  '« {mic} » n’a capté aucune voix. Choisis un autre micro dans la liste, ou vérifie son volume dans Windows.':
    '"{mic}" picked up no voice. Choose another microphone in the list, or check its volume in Windows.',
  'Ta voix est bien captée, mais le service n’a reconnu aucun mot.':
    'Your voice is picked up, but the service recognized no words.',
  'Tester le micro et sa touche':
    'Test the microphone and its key',
  'Micro : {mic}':
    'Microphone: {mic}',
  '✓ Voix captée et reconnue : « {text} »':
    '✓ Voice picked up and recognized: "{text}"',
  'Ouvrir l’accès au micro dans Windows':
    'Open microphone access in Windows',
  'Clique sur « Parler » et dis une phrase. Choisis une touche micro ci-dessous pour l’essayer aussi.':
    'Click "Speak" and say a phrase. Choose a mic key below to test it too.',
  'Si tu lances ton jeu en administrateur, lance aussi LiraOS en administrateur.':
    'If you run your game as administrator, run LiraOS as administrator too.',
  '« {mic} » n’a capté aucune voix. Vérifie ton micro dans Réglages → Micro.':
    '"{mic}" picked up no voice. Check your microphone in Settings → Microphone.',
  'Maintiens « {key} » ou clique sur « Parler », dis une phrase, puis relâche. Rien n’est envoyé à l’IA.':
    'Hold "{key}" or click "Speak", say a phrase, then release. Nothing is sent to the AI.',
  'Appuie sur « {key} » ou clique sur « Parler », dis une phrase, puis appuie de nouveau. Rien n’est envoyé à l’IA.':
    'Press "{key}" or click "Speak", say a phrase, then press again. Nothing is sent to the AI.',
  'Raccourci micro — marche partout, même en jeu': 'Mic shortcut — works everywhere, even in game',
  'Garde le bouton ou la touche micro enfoncé en parlant. Le maintien global est disponible sous Windows uniquement. Privilégie une touche F inutilisée.':
    'Hold the mic button or key while speaking. Global hold is available on Windows only. Prefer an unused F key.',
  'Liaison…': 'Linking…',
  'Voix Windows du personnage': 'Character Windows voice',
  'Voix Windows': 'Windows voice',
  'Voix Windows par défaut de Lira': "Lira's default Windows voice",
  Automatique: 'Automatic',
  français: 'French',
  anglais: 'English',
  'Voix absente de ce PC': 'Voice not found on this PC',
  'Voix indisponible. Choisis une voix locale ou ajoute une voix dans les paramètres de Windows, puis relance Lira.':
    'Voice unavailable. Choose a local voice or add one in Windows settings, then restart Lira.',
  'Aucun service de transcription choisi': 'No transcription service selected',
  'Choisis un service de transcription dans Réglages → Micro.':
    'Choose a transcription service in Settings → Mic.',
  'Régler le micro': 'Set up the mic',
  'Plus tard': 'Later',
  'Audio envoyé à {service}': 'Audio sent to {service}',

  // — Autres libellés —
  'ton serveur personnalisé': 'your custom server',

  'Maintenir pour parler, relâcher pour terminer': 'Hold to talk, release to finish',
  'Entrée pour envoyer · Maj + Entrée pour une nouvelle ligne': 'Enter to send · Shift + Enter for a new line',
  'Test sans micro · Edge TTS requis': 'Test without mic · Edge TTS required',

  // — État du flux et des commandes (processus principal) —

  // — Configurations multi-écrans (processus principal) —

  // — Journal de vol —

  // — Commandes vocales —

  // — Voix et transcription —
  'Transcription indisponible. Vérifie Réglages → Micro.': 'Transcription unavailable. Check Settings → Mic.',
  'Transcription refusée (HTTP {status}). Vérifie Réglages → Micro.':
    'Transcription refused (HTTP {status}). Check Settings → Mic.',
  'Transcription trop lente. Réessaie au micro.': 'Transcription too slow. Try the mic again.',
  'Clé API Groq manquante.': 'Groq API key missing.',
  'Clé API OpenAI manquante.': 'OpenAI API key missing.',
  'Clé API OpenRouter manquante.': 'OpenRouter API key missing.',
  "URL de l'endpoint personnalisé manquante.": 'Custom endpoint URL missing.',
  'Clé API personnalisée manquante.': 'Custom API key missing.',
  'Voix Windows indisponible. Choisis une voix installée sur ce PC.':
    'Windows voice unavailable. Choose a voice installed on this PC.',
  'Texte vide après nettoyage.': 'Text empty after cleanup.',
  'Texte vide.': 'Empty text.',
  'Aucun son': 'No sound',
  'Lecture indisponible.': 'Playback unavailable.',
  '{reason} Aucune voix locale compatible.': '{reason} No compatible local voice.',
  'Lecture avec la voix locale impossible.': 'Could not play the local voice.',
  'Lecture audio impossible.': 'Could not play audio.',
  'Lecture avec Edge TTS.': 'Played with Edge TTS.',
  'Lecture sur ce PC.': 'Played on this PC.',
  'Lecture annulée.': 'Playback cancelled.',
  'Télécharge d’abord les voix de vaisseau dans Réglages → Voix.': 'First download the ship voices in Settings → Voice.',
  'La voix de vaisseau s’est arrêtée. Réessaie.': 'The ship voice stopped. Try again.',
  'Fichier reçu incomplet ou modifié. Réessaie.': 'The downloaded file is incomplete or altered. Try again.',
  'Téléchargement annulé.': 'Download cancelled.',
  'Téléchargement refusé ({status}).': 'Download refused ({status}).',
  'Place insuffisante sur le disque.': 'Not enough disk space.',
  'Installation des voix impossible. Vérifie la connexion, puis réessaie.': 'Could not install the voices. Check the connection, then try again.',
  'Suppression des voix impossible. Ferme LiraOS, puis réessaie.': 'Could not remove the voices. Close LiraOS, then try again.',
  'Voix calculée sur ce PC. Edge TTS est désactivé.': 'Voice generated on this PC. Edge TTS is disabled.',
  'Voix de vaisseau · calculées sur ce PC': 'Ship voices · generated on this PC',
  'Voix de vaisseau': 'Ship voice',
  'Voix de vaisseau du personnage': 'Character ship voice',
  'Voix de vaisseau par défaut de Lira': "Lira's default ship voice",
  'Ordinateur de bord': 'Onboard computer',
  'Nette, avec un léger écho de cabine': 'Clear, with a slight cabin echo',
  'Intercom': 'Intercom',
  'Comme une radio de vaisseau': 'Like a ship radio',
  'Synthétique': 'Synthetic',
  'La plus robotique': 'The most robotic',
  'Vaisseau doux': 'Gentle ship',
  'Calme, avec un écho plus ample': 'Calm, with a wider echo',
  'À télécharger une seule fois : {size} Mo, puis {disk} Mo sur le disque. Ensuite, plus besoin d’Internet pour la voix.': 'One-time download: {size} MB, then {disk} MB on disk. After that, the voice needs no Internet.',
  'Télécharger les voix': 'Download the voices',
  'Téléchargement… {percent} %': 'Downloading… {percent}%',
  'Installation des voix, environ 20 secondes…': 'Installing the voices, about 20 seconds…',
  '✓ Voix installées': '✓ Voices installed',
  'Supprimer les voix': 'Remove the voices',
  'Le texte lu reste sur ce PC. La voix suit la langue de l’application, en français ou en anglais.': 'The text read stays on this PC. The voice follows the app language, French or English.',
  'Lecture locale avec {voice}.': 'Played locally with {voice}.',
  '{reason} Lecture locale avec {voice}.': '{reason} Played locally with {voice}.',
  'Edge TTS a refusé la connexion (403). Réessaie dans une minute.':
    'Edge TTS refused the connection (403). Try again in a minute.',
  'Edge TTS est indisponible. Vérifie la voix et la connexion.':
    'Edge TTS is unavailable. Check the voice and connection.',

  // — Annonces de vol : libellés et textes livrés avec Lira. {niveau} et {face} sont remplacés à la lecture —
  global: 'overall',
}

const I18nContext = createContext('fr')
export const I18nProvider = I18nContext.Provider

// Traduit `key` selon la langue ; remplace les {placeholders} par `params`.
export function translate(lang, key, params) {
  let s = lang === 'en' ? EN[key] ?? key : key
  if (params) {
    for (const k in params) s = s.split('{' + k + '}').join(String(params[k]))
  }
  return s
}

// Messages reçus tout prêts du processus principal ou des modules partagés, avec
// des valeurs déjà insérées. Ces modèles servent à les reconnaître.
const MESSAGE_TEMPLATES = [
  '{reason} Aucune voix locale compatible.',
  '{reason} Lecture locale avec {voice}.',
  'Lecture locale avec {voice}.',
  'Transcription refusée (HTTP {status}). Vérifie Réglages → Micro.',
  'Téléchargement refusé ({status}).',
  '{site} ne répond pas. Réessaie plus tard.',
  '{site} : trop de demandes. Réessaie dans une minute.',
  '{site} : erreur HTTP {status}.'
].map((key) => {
  const names = []
  const source = key
    .replace(/[.*+?^$()|[\]\\]/g, '\\$&')
    .replace(/\{(\w+)\}/g, (_, name) => (names.push(name), '(.+)'))
  return { key, names, pattern: new RegExp('^' + source + '$', 'u') }
})

// Traduit un message complet : texte exact, modèle connu, puis segments « a · b ».
// Un texte inconnu reste inchangé.
export function translateMessage(lang, text) {
  if (lang !== 'en' || typeof text !== 'string' || !text) return text
  if (Object.hasOwn(EN, text)) return EN[text]
  for (const { key, names, pattern } of MESSAGE_TEMPLATES) {
    const values = text.match(pattern)
    if (values) return translate(lang, key, Object.fromEntries(names.map((name, i) => [name, translateMessage(lang, values[i + 1])])))
  }
  if (!text.includes(' · ')) return text
  return text
    .split(' · ')
    .map((part) => translateMessage(lang, part))
    .join(' · ')
}

// Fonction t(key, params?) pour une langue donnée. t.message traduit un texte reçu.
export function makeT(lang) {
  const t = (key, params) => translate(lang, key, params)
  t.lang = lang === 'en' ? 'en' : 'fr'
  t.locale = lang === 'en' ? 'en-US' : 'fr-FR'
  t.message = (text) => translateMessage(lang, text)
  return t
}

// Hook : renvoie la fonction t liée à la langue courante.
export function useT() {
  const lang = useContext(I18nContext)
  return useMemo(() => makeT(lang), [lang])
}
