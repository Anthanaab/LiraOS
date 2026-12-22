# LiraOS

**Un assistant personnel et un cockpit personnalisable pour Windows 10 et 11 x64.** Discute avec un personnage, dicte un message ou transforme un écran tactile en poste de pilotage pour Star Citizen. Lira Deck fonctionne sans modèle d’IA.

[**Télécharger la dernière version pour Windows**](https://github.com/Anthanaab/LiraOS/releases/latest) · [Guide Lira Deck](docs/lira-deck.md) · [Assistance](https://github.com/Anthanaab/LiraOS/issues)

> **Avant l’installation**, lis la [notice sur les données, les limites et la confidentialité](docs/cockpit-local.md). LiraOS est gratuit. Certains services externes facultatifs peuvent être payants. LiraOS et Lira Deck sont des projets indépendants et non officiels, sans affiliation à Cloud Imperium Games (CIG), Roberts Space Industries (RSI) ou l’équipe de Star Citizen. Ces organisations ne les ont pas approuvés.

## Lira Deck · Correctif 0.1.66

**Tu peux relancer la démo du personnage après avoir fermé le HUD.** Dans **Cockpit → Poste de pilotage → Démonstration**, clique de nouveau sur **À pied** ou **EVA**, même si ce mode est déjà sélectionné. Les réglages de bascule en jeu de chaque écran restent inchangés.

### Cockpits et hologrammes

![Poste Drake en démonstration avec cadran de vitesse, hologramme industriel, boucliers et réservoirs](docs/lira-deck-drake.png)

- **Bibliothèque du Studio** — Installe en un clic une copie personnelle parmi 16 postes de constructeurs ou choisis un métier parmi Combat, Minage, Transport, Exploration, Récupération et Course. Tes anciens profils et les autres postes restent en place.
- **Poste pilote** — Retrouve les six boutons au même endroit sur les pages Vol, Approche et Systèmes. Personnalise les trois touches sous chaque écran multifonction (MFD). La page Console regroupe leviers, molettes et interrupteurs protégés.
- **Hologrammes 3D** — Le personnage et les quatre silhouettes de vaisseaux partagent le même balayage lumineux. Les coques reprennent les couleurs du cockpit. Le mode à pied et les sorties dans l’espace (EVA) ont leur propre tableau de bord.

## Installer et essayer sans le jeu

Télécharge `LiraOS-Setup-0.1.66.exe` dans les [fichiers de la version](https://github.com/Anthanaab/LiraOS/releases/tag/v0.1.66), ferme LiraOS et lance l’installateur. Si LiraOS est déjà installé, tu peux utiliser la mise à jour intégrée.

1. Dans la fenêtre principale, ouvre **Cockpit → Éditeur de cockpits · Studio**. Choisis l’une des huit miniatures.
2. Ouvre **Constructeurs → Drake · Console**. **Aperçu** montre les pages sans modifier le poste. **Installer** active une copie sur ce poste. Retrouve ta disposition précédente dans **Mes cockpits**.
3. Utilise **Composer** pour échanger deux instruments. Un clic droit ou un appui long donne accès aux options d’une carte. **Tester** essaie ton brouillon sans envoyer de commande au jeu. Reviens à l’éditeur et clique sur **Enregistrer**.
4. Clique sur **Ouvrir le cockpit**. Hors connexion, la fenêtre affiche des données de démonstration. Fais tourner la coque au doigt ou à la souris. **Impact** simule une alerte.

Pour changer de vaisseau, sélectionne le panneau **Hologramme 3D** dans le Studio, puis **Silhouette 3D → Chasseur, Transport, Vaisseau mère ou Industriel**. Les maquettes sont génériques. L’inclinaison est estimée et le jeu ne donne pas la position exacte des dégâts. [Comprendre les boucliers et les impacts](docs/lira-deck.md#hologramme-3d-et-impacts)

### À pied et en EVA

![HUD local du personnage à pied en simulation, avec pouls, santé, oxygène sanguin, hydratation, nutrition et environnement](docs/lira-deck-pieton.png)

Laisse le Deck ouvert. Dans **Cockpit → Poste de pilotage → Démonstration**, choisis **À pied** ou **EVA**. **En vol** rétablit le vaisseau. Après **Cockpit** ou **Échap**, utilise **Personnage** dans la fenêtre du Deck pour rouvrir le HUD sur ce seul écran.

En jeu, chaque poste local peut suivre automatiquement l’activité du personnage. **Cockpit** suspend la bascule sur ce poste, **Personnage** la réactive.

Le tracé cardiaque est simulé à partir du pouls transmis par le jeu. **VFX** suspend l’animation et laisse les chiffres à jour. Un tiret indique une valeur absente. Les constantes restent sur le PC hôte et le partage du cockpit est suspendu à pied et en EVA. [Détails du HUD et des mesures](docs/lira-deck.md#personnage-à-pied-et-en-eva)

## Connecter Star Citizen

1. Dans le jeu, règle **Local Services Access** sur **Local Only** et active **Game Telemetry**. Pour rester en lecture seule, laisse **Game Telemetry Actions** désactivé.
2. Dans **Cockpit → Poste de pilotage**, saisis la **Game Telemetry Passphrase** et clique sur **Connecter au jeu**. N’utilise jamais le mot de passe de ton compte. **Mémoriser la nouvelle phrase** permet de conserver la phrase chiffrée avec ton compte Windows.
3. Pour agir depuis le Deck, active **Game Telemetry Actions** dans le jeu. Lira charge par défaut les actions API locales disponibles à la connexion. Pour désactiver ce comportement, décoche **Activer les actions API locales à la connexion** avant de te connecter.
4. Sélectionne un bouton dans le Studio ou ouvre **Commandes → Boutons du cockpit**. Associe une action proposée par le jeu. Un voyant allumé indique un état reçu. **À définir** signifie que le bouton attend une affectation. Les modèles sont livrés sans commande de jeu.

Les boutons de jeu passent exclusivement par l’API officielle. Les anciens raccourcis clavier de jeu restent désactivés. Le raccourci micro de Lira se règle dans **Réglages → Micro**. [Préparer les boutons hors jeu](docs/lira-deck.md#préparer-les-boutons-hors-jeu) · [Vérifier la connexion](docs/lira-deck.md#vérifier-la-connexion)

## Organiser plusieurs écrans

| Besoin | Où aller |
| --- | --- |
| Deuxième écran ou écran tactile du PC | **Cockpit → Ouvrir Lira Deck**. Choisis un numéro différent pour chaque fenêtre, puis déplace-la sur son écran. |
| Retrouver la disposition en changeant de vaisseau | **Studio → Mes vaisseaux**. Mémorise les huit postes, les fenêtres et les écrans nommés, puis associe l’ensemble au modèle détecté. |
| Tablette ou autre PC sur le réseau privé | **Cockpit → Écrans et réseau**. Associe le navigateur par URL ou QR code et confirme l’appareil sur le PC hôte. Chaque écran démarre en lecture seule. |

> **Partage réseau expérimental** — Son utilisation en jeu reste à confirmer auprès de CIG. Dans l’attente, Lira le réserve à la simulation, sans mesures du jeu ni commandes. [Précautions et procédure d’association](docs/cockpit-local.md#deuxième-écran-et-confidentialité)

[Visiter le Studio](docs/lira-deck.md#lira-deck-studio) · [Configurer le rappel par vaisseau](docs/lira-deck.md#retrouver-ses-écrans-en-changeant-de-vaisseau) · [Approche et copilote](docs/lira-deck.md#approche-et-copilote) · [Ingénierie et boîte noire](docs/lira-deck.md#ingénierie-et-relecture)

## Chat, voix et outils

- **Personnages** — Choisis Ollama sur ton PC ou configure un fournisseur en ligne. Personnalise l’avatar Live2D, les expressions et la voix dans **Personas**.
- **Micro et lecture** — Dans **Réglages → Micro**, choisis Whisper local ou un service en ligne qui recevra tes prises audio. **Réglages → Voix** propose les voix Windows sur le PC ou Edge TTS en ligne. [Configurer les annonces de vol](docs/lira-deck.md#annonces-de-vol)
- **Outils** — Configure Spotify, Philips Hue, Home Assistant ou une API HTTP. Tape `/help` dans le chat pour découvrir les commandes.

### Commander le jeu dans une conversation

Associe par exemple « allume les phares » à une action dans **Commandes → Voix du jeu**. Essaie-la avec **Entraînement avec le personnage**, jeu fermé. Une fois connecté, vérifie que le bandeau indique **Commandes actives**. Tu peux dire ou écrire « On arrive à la station, allume les phares, et on va où ? ».

**Vérifie l’action affichée avant d’envoyer un message**, y compris après un collage. **Entrée** ou **Envoyer** valide le message. **Pause** permet de parler des commandes sans agir. Chaque envoi manuel ou prise micro volontaire autorise au plus une demande API. Le modèle conversationnel ne pilote jamais le vaisseau.

Cette fonction expérimentale reste à confirmer auprès de CIG. [Phrases, variantes et réponses vocales](docs/lira-deck.md#commander-le-jeu-à-la-voix) · [Commandes écrites](docs/lira-deck.md#écrire-une-commande-dans-le-chat)

## Aide et développement

- [Signaler un problème](https://github.com/Anthanaab/LiraOS/issues) en indiquant la version et les étapes pour le reproduire. Retire les clés, phrases de télémétrie, codes d’association et données personnelles. Garde l’export complet privé, il contient les clés en clair.
- [Lire la notice et les conditions applicables](docs/cockpit-local.md) · [Installer les dépendances, tester et publier avec GitHub Actions](docs/developpement.md)
