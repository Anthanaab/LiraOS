# LiraOS

**Ton assistant IA personnel pour Windows 10 et 11 x64.** Discute avec lui par écrit ou à la voix, donne-lui une personnalité et laisse-le agir sur ta musique, tes lumières ou ta maison. Si tu joues à Star Citizen, il peut aussi devenir l’IA de bord de ton vaisseau.

[**Télécharger pour Windows**](https://github.com/Anthanaab/LiraOS/releases/latest) · [Notice et confidentialité](docs/notice.md) · [Signaler un problème](https://github.com/Anthanaab/LiraOS/issues)

![Conversation avec Lira en IA de bord, réponses d’exemple](docs/liraos-chat.png)

*Conversation d’exemple. Les réponses dépendent du modèle et du personnage que tu choisis.*

## LiraOS ou Lira Deck ?

Ce sont deux applications gratuites et indépendantes. Tu peux installer l’une, l’autre ou les deux.

| | **LiraOS** (ici) | [**Lira Deck**](https://github.com/Anthanaab/LiraDeck) |
| --- | --- | --- |
| **C’est quoi ?** | Un assistant IA | Un tableau de bord pour Star Citizen |
| **Ça sert à** | Discuter, jouer un rôle, piloter tes services | Afficher la télémétrie de ton vaisseau |
| **IA conversationnelle** | Oui, avec le modèle de ton choix | Non |
| **Lit les données du jeu en direct** | Non | Oui, par l’interface officielle locale |
| **Agit dans le jeu** | Non | Oui, si tu l’autorises |
| **Utile sans Star Citizen** | Oui | Non |

## Ce que fait LiraOS

- **Discuter** : choisis Ollama sur ton PC, OpenRouter, Anthropic ou OpenAI. Tes conversations sont enregistrées sur ton PC.
- **Parler et écouter** : dicte tes messages avec un raccourci micro et écoute les réponses avec quatre voix de vaisseau calculées sur ton PC, les voix Windows ou Edge TTS.
- **Créer des personnages** : chacun a sa personnalité, sa voix, ses expressions, son avatar en image ou en Live2D et ses propres conversations.
- **Agir** : Spotify, Philips Hue, Home Assistant, recherche web, génération d’images ou ta propre API HTTP.
- **Gagner du temps** : associe un mot-clé à un message, un outil, une application ou une adresse. Tape `/help` dans le chat pour voir les commandes écrites.

L’interface existe en français et en anglais.

## Option jeu de rôle, pensée pour Star Citizen

Le jeu de rôle est facultatif. Sans réglage, Lira reste un assistant classique. Pour en faire l’IA de bord de ton vaisseau, ou n’importe quel autre personnage :

1. Dans **Personnages → Personnalités**, écris qui elle est et comment elle te parle.
2. Dans **Bibliothèques de lore**, décris ton univers : ton équipage, tes vaisseaux, ton organisation. Une entrée peut servir seulement quand un mot-clé apparaît dans la conversation.
3. Dans **Réglages → Général**, présente ton propre personnage.
4. Dans **Réglages → Connexions**, active **UEX Corp** pour interroger les prix, les vaisseaux et les routes commerciales de Star Citizen. Si ta corporation utilise **Star Fleet**, active-le à la place : il contient déjà les prix et les routes UEX, en plus de la flotte de tes membres. Active aussi **Star Citizen**, sans compte ni clé, pour les vaisseaux, les objets, les missions, les lieux, le lore, les actus et l’état des serveurs.

Tu peux aussi importer une carte de personnage SillyTavern.

![Écran Personnages avec la personnalité d’une IA de bord](docs/liraos-personnages.png)

> LiraOS ne lit pas ta partie et n’envoie aucune commande au jeu. Les données UEX et celles du [Star Citizen Wiki](https://api.star-citizen.wiki) viennent de sites communautaires. LiraOS est un projet de fan, sans lien avec Cloud Imperium. Pour voir ta vitesse, tes boucliers ou ton carburant en direct, utilise [Lira Deck](https://github.com/Anthanaab/LiraDeck).

## Démarrer

1. Télécharge `LiraOS-Setup-x.y.z.exe` dans la [dernière version](https://github.com/Anthanaab/LiraOS/releases/latest) et lance l’installateur. Les mises à jour se font ensuite depuis l’application.
2. Au premier lancement, choisis un fournisseur d’IA, saisis sa clé si nécessaire, puis sélectionne un modèle.
3. Pour dicter, choisis un service de transcription dans **Réglages → Micro**. Sans service choisi, le micro reste inactif.

## Prix et données

- LiraOS est gratuit. Les services en ligne que tu choisis peuvent être payants.
- Tes messages vont au fournisseur d’IA choisi et ta voix au service de transcription choisi. Avec Edge TTS, Microsoft reçoit les textes lus.
- Tes clés sont chiffrées avec ton compte Windows. **L’export complet les contient en clair** : garde-le privé.

Tous les détails sont dans la [notice](docs/notice.md).

## Aide et développement

- [Signaler un problème](https://github.com/Anthanaab/LiraOS/issues) : indique la version et les étapes pour le reproduire. Retire tes clés et tes données personnelles.
- [Installer les dépendances, tester et publier](docs/developpement.md)

LiraOS est un projet indépendant et non officiel, sans affiliation à Cloud Imperium Games, Roberts Space Industries ou aux services cités.
