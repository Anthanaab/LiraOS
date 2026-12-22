# LiraOS — Contexte projet

## Qu'est-ce que LiraOS ?
Application desktop Windows **tout-en-un** pour créer et utiliser un assistant IA personnel inspiré de LIRA (l'IA de bord Star Citizen qu'on a construite ensemble). Distribuable à des amis, sans Docker ni serveur externe.

## Fonctionnalités LiraOS (MVP)

### 1. Interface de configuration
- Nom et personnalité de l'IA (persona)
- Lore / scénario / world info (zones de texte)
- Premier message de l'IA
- Gestion multi-personas

### 2. Connexion LLM
- OpenRouter (clé API)
- Anthropic direct (clé API)
- OpenAI (clé API)
- Ollama local (URL configurable)
- Sélection du modèle

### 3. Chat
- Interface de conversation
- Historique persistant
- Tool calling (appels d'outils externes)

### 4. Voix
- TTS : Edge TTS embarqué (voix naturelles Microsoft, gratuit)
- STT : Web Speech API (Chrome/Edge)
- Push to Talk configurable (touche clavier)
- Sons d'activation/désactivation
- Sélection de la voix TTS

### 5. Outils / API externes
- Interface pour ajouter des outils personnalisés
- Chaque outil = nom + description + URL endpoint + paramètres
- L'IA appelle les outils automatiquement via function calling
- Exemples : UEX Corp (Star Citizen), Home Assistant, météo, etc.

### 6. Commandes vocales
- Créer des commandes déclenchées par mots-clés
- Chaque commande = mot-clé + action (texte envoyé à l'IA, raccourci clavier, URL...)
- Exemples : "LIRA status" → envoie "Donne-moi le statut de la flotte"

## Architecture technique retenue
```
Electron + React (UI)
    └── Backend Node.js embarqué
        ├── LLM API (OpenRouter, Anthropic, OpenAI, Ollama)
        ├── Tool calling natif
        ├── edge-tts (TTS)
        └── Gestion historique / personas
```
- **Package final** : `.exe` Windows installable (Electron Builder)
- **Pas de Docker**, pas de serveur externe requis
- **Tout embarqué** dans l'application

## Outils déjà construits (réutilisables)
Le serveur `lira-tools` (Node.js) expose ces endpoints UEX Corp :
- `GET /market/:commodity` → prix achat/vente temps réel
- `GET /ship/:name` → specs d'un vaisseau
- `GET /routes/:ship` → meilleures routes commerciales

Ces endpoints peuvent être intégrés comme outils natifs dans LiraOS pour Star Citizen.

## Stack technique
- **Frontend** : Electron + React + Tailwind CSS
- **Backend** : Node.js (embarqué dans Electron main process)
- **TTS** : package `edge-tts` npm
- **LLM** : appels fetch directs aux APIs
- **Persistance** : JSON local ou SQLite
- **Build** : Electron Builder → `.exe` Windows

## Ce que l'utilisateur ne doit PAS avoir à faire
- Installer Node.js, Python, Docker
- Configurer des serveurs
- Toucher à la ligne de commande

## Prochaines étapes suggérées
1. Scaffold du projet Electron + React
2. Interface de chat basique avec connexion OpenRouter
3. Ajout TTS Edge
4. Ajout STT + Push to Talk
5. Interface de configuration persona/lore
6. Système d'outils (tool calling)
7. Module commandes vocales
8. Packaging `.exe`
