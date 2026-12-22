# Développer et publier LiraOS

Electron + electron-vite · React 18 + Tailwind · electron-updater (mises à jour auto) ·
PIXI.js + Cubism (Live2D) · Whisper / synthèse Windows ou Edge TTS (voix).

## Démarrage local

Avec Node.js 22, lancer `npm ci`, `node scripts/restore-live2d.mjs`, puis `npm run dev`.
Le script récupère le moteur propriétaire Live2D depuis le dernier installateur stable,
sans l’exécuter. Il compare le SHA-256 de l’installateur à celui de GitHub et celui du moteur à une valeur fixe du dépôt. Le moteur reste couvert par les [conditions Live2D](https://www.live2d.com/eula/live2d-proprietary-software-license-agreement_en.html)
et ne fait pas partie du code libre du dépôt.

## Tests et publication

Lance `node --test` puis `npm run build` avant de proposer tes changements. Termine les tests unitaires avant de lancer le parcours Electron, car les deux utilisent le même port de télémétrie.

Le profil des boutons est partagé entre la fenêtre principale et le Deck par `src/renderer/public/deck/profiles.js`. Vérifie **Commandes → Boutons du cockpit** hors jeu, la synchronisation avec un Deck déjà ouvert et le verrouillage pendant l’édition. Le parcours Electron simule aussi un refus HTTP 403 dans **Réglages → Voix**, avec et sans voix locale compatible. Il ne valide ni le service Microsoft réel ni les voix installées sur Windows.

Pour tester le parcours complet, ferme le jeu, utilise une session graphique avec `playwright-core` disponible pour Node et lance `node scripts/check-cockpit.cjs`. Définis la variable `LIRA_TEST_BROWSER` avec le chemin de Chromium pour inclure les navigateurs tactiles. Tant que `NETWORK_LIVE` vaut `false` dans `src/main/starcitizen/network.js`, le test vérifie le refus du partage avec le flux du jeu, puis un écran de simulation en lecture seule. Le parcours complet à deux navigateurs avec commandes reprend si cette valeur passe à `true`. Le test démarre un serveur synthétique sur 127.0.0.1:2942 et utilise un profil Electron temporaire. Il vérifie la migration des groupes, le raccourci micro, les autorisations API, la reprise après coupure et la révocation des écrans. Le parcours vocal utilise un micro synthétique, remplace les réponses du worker Whisper et teste un serveur de transcription temporaire sur la boucle locale. Il vérifie le modèle, la langue, les erreurs, les résultats tardifs et l’absence de repli sur Whisper. Le test des voix simule Windows et Edge. Il vérifie le débit, l’exclusion des voix distantes, la dictée annulée, les variantes, la restauration des extraits et la coupure de la lecture avant le micro avec deux cockpits ouverts. Sur Windows, vérifie aussi la liste réelle des voix, la lecture, le débit et la capture physique. Le parcours du cockpit vérifie le choix de lecture seule, le catalogue automatique et le verrouillage après reconnexion. Il teste la capture, la conversion audio, les phrases complètes, le verrouillage pendant la transcription et l’isolement du chat et du pont externe. Le test du chat remplace le fournisseur de conversation et la synthèse vocale. Il vérifie le bandeau du Deck vocal avant et après activation, le mot déclencheur par défaut et personnalisé en début ou fin de phrase, le rejet des répétitions, la sélection du son selon la réponse de l’API, le refus des messages tapés ou externes et l’annulation des résultats tardifs. Le parcours teste aussi l’export et l’import des variantes, les confirmations personnalisées, le maintien du bouton micro, la simulation d’un refus, le retour sur la tuile du Deck et la restauration des réglages des deux écrans. Les tests de la touche globale simulent ses transitions. Sur Windows, vérifie séparément le maintien et le relâchement physiques dans **Entraînement avec le personnage**. La dépendance native Koffi sert uniquement à lire l’état de la touche micro configurée pendant un maintien. Pour vérifier la précision du modèle, utilise **Tester au micro** avec ton matériel. Les délais mesurés en boucle locale ne prédisent pas ceux du Wi-Fi.

Pour vérifier le HUD du personnage, lance le parcours Electron avec `LIRA_TEST_CHARACTER=1`. Le test ouvre deux postes. Il referme la démonstration avec **Cockpit** puis **Échap**, relance le même scénario, passe en EVA et vérifie que la préférence de jeu est conservée. Il contrôle ensuite le gel et le retour du flux simulé sans envoi de commande.

Pour vérifier la bibliothèque de la 0.1.65, lance séparément le parcours Electron avec `LIRA_TEST_LIBRARY=1`. Il ouvre deux cockpits temporaires, vérifie les aperçus et la recherche, installe un modèle homonyme par double clic, crée volontairement une seconde copie et simule un conflit de stockage. Le second poste doit rester intact. `LIRA_TEST_PILOT=1` isole les essais du poste pilote. Définis `LIRA_SHOTS` avec un dossier temporaire si tu veux conserver les captures de ces parcours.

Pour isoler le rappel multi-écrans, exécute une deuxième fois le même script avec la variable d’environnement `LIRA_TEST_RIGS=1`. Le jeu doit rester fermé. Ce parcours ouvre deux cockpits dans Electron, vérifie les huit miniatures à 1 060 × 670, duplique un profil depuis le deuxième poste, teste un brouillon sans commande, crée une configuration depuis le Studio, récupère le fichier JSON en mémoire puis le réimporte. Il duplique les huit profils pour le second modèle. Il alterne les modèles Mustang et Vulture depuis le chat avec la télémétrie synthétique et vérifie les pages, les huit profils actifs, la cadence et l’absence de demandes d’action. Le test standard contrôle aussi l’ouverture ciblée du Studio depuis une carte, le catalogue, les commandes suspendues pendant **Tester**, les brouillons, la restauration, le mode nuit et la reconnexion d’un navigateur pendant l’édition.

Pour la 0.1.54, vérifie aussi le MFD **Atterrissage** sur les quatre phases du scénario, le rappel de deux postes, l’aperçu portrait, le transfert d’un MFD entre pages et les questions au copilote sans action. Le test accepte `LIRA_LANDING_SCREENSHOT` et `LIRA_SCENE_SCREENSHOT` comme chemins de capture facultatifs. Sur Windows, complète les essais avec des moniteurs physiques, le retour de veille, une voix locale installée et une vraie tablette sur ton réseau privé.

- Développer sur `dev`, vérifier les tests et la compilation Windows, puis intégrer sur `main`.
- Avant chaque nouvelle version, mettre à jour le numéro dans package.json et package-lock.json
  avec `npm version patch --no-git-tag-version` si nécessaire et intégrer les deux fichiers.
- Après validation Windows et vérification des droits de diffusion, ouvrir
  [Actions → LiraOS Windows](https://github.com/Anthanaab/LiraOS/actions/workflows/windows.yml),
  choisir **Run workflow**, sélectionner **main** et saisir la version sans le préfixe v.
  Cette opération publie automatiquement une version stable après validation.
  Les simples push et pull requests exécutent les contrôles sans publication.
- Le jeton GitHub temporaire du workflow suffit. Aucun jeton personnel à ajouter.
