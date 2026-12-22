# Développer et publier LiraOS

Electron + electron-vite · React 18 + Tailwind · electron-updater (mises à jour auto) ·
PIXI.js + Cubism (Live2D) · transcription en ligne / synthèse Windows ou Edge TTS (voix).

## Démarrage local

Avec Node.js 22.12 ou plus récent, lancer `npm ci`, `node scripts/restore-live2d.mjs`, puis `npm run dev`.
Depuis Electron 42, `npm ci` ne télécharge plus Electron : `npm run dev` et `npm start` s’en chargent au premier lancement.
Le script récupère le moteur propriétaire Live2D depuis le dernier installateur stable,
sans l’exécuter. Il compare le SHA-256 de l’installateur à celui de GitHub et celui du moteur à une valeur fixe du dépôt. Le moteur reste couvert par les [conditions Live2D](https://www.live2d.com/eula/live2d-proprietary-software-license-agreement_en.html)
et ne fait pas partie du code libre du dépôt.

## Tests et publication

Lance `node --test` puis `npm run build` avant de proposer tes changements.

Pour tester l’application, utilise une session graphique et lance `node scripts/check-app.cjs` après `npm ci`, la restauration de Live2D et `npm run build`. Le workflow Windows lance ce parcours à chaque push et pull request. Un échec bloque la publication. Le test utilise un profil temporaire, un micro synthétique, un serveur de transcription sur la boucle locale et des réponses simulées à la place du fournisseur de conversation. Il vérifie la migration des anciens réglages, les voix Windows et Edge, la dictée, les commandes du chat, la réponse gardée en changeant d’écran et l’envoi des cockpits vers Lira Deck. Sur Windows, vérifie aussi la liste réelle des voix et le maintien physique du raccourci micro. Koffi sert uniquement à lire l’état de cette touche pendant un maintien.

`src/shared/transfer.js` doit rester identique dans LiraOS et dans Lira Deck. Pour vérifier l’envoi de bout en bout, donne à `LIRA_TRANSFER_FILE` le chemin d’un fichier produit par LiraOS et lance `node scripts/check-transfer.cjs` dans le dépôt Lira Deck.

- Développer sur `dev`, vérifier les tests et la compilation Windows, puis intégrer sur `main`.
- Avant chaque nouvelle version, mettre à jour le numéro dans package.json et package-lock.json
  avec `npm version patch --no-git-tag-version` si nécessaire et intégrer les deux fichiers.
- Après validation Windows et vérification des droits de diffusion, ouvrir
  [Actions → LiraOS Windows](https://github.com/Anthanaab/LiraOS/actions/workflows/windows.yml),
  choisir **Run workflow**, sélectionner **main** et saisir la version sans le préfixe v.
  Cette opération publie automatiquement une version stable après validation.
  Les simples push et pull requests exécutent les contrôles sans publication.
  Un push sur `dev` garde aussi l’installateur pendant 7 jours, dans **Artifacts** en bas de la page du passage GitHub Actions.
- Le jeton GitHub temporaire du workflow suffit. Aucun jeton personnel à ajouter.
