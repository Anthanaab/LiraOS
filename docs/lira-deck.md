# Personnaliser Lira Deck

[Premiers pas](../README.md) · [Notice et partage réseau](cockpit-local.md)

## Lira Deck Studio

Ouvre **Cockpit → Éditeur de cockpits · Studio** dans LiraOS ou **Studio ↗** dans une fenêtre de pilotage. Les huit miniatures restent visibles même si la fenêtre est basse. Une image montre le poste ouvert et un schéma représente sa disposition en l’absence d’image. Le numéro identifie le cockpit Lira et peut différer du numéro de l’écran dans Windows.

![Le Studio et ses huit postes en démonstration](lira-deck-studio.png)

- **Mes cockpits**, **Constructeurs**, **Métiers**, **Écran et rôle** et **Transférer** concernent le cockpit sélectionné. Les réglages de ces panneaux sont enregistrés immédiatement. Enregistre ou annule la disposition en cours avant de les ouvrir.
- **Mes vaisseaux** réunit les huit postes. Le raccourci **Mes configurations** sous **Écrans et réseau** ouvre le même panneau.
- **Tester** ouvre une copie temporaire de ta page. Essaie les boutons, change de MFD ou de page puis choisis **Retour à l’éditeur**. Tu retrouves ton brouillon. Les essais ne transmettent aucune action. La voix du jeu et les actions réseau du poste peuvent nécessiter une nouvelle autorisation.
- **Ouvrir le cockpit** lance une fenêtre de pilotage. **Démonstration** indique les valeurs fictives hors connexion. Connecte Lira au jeu depuis **Cockpit → Poste de pilotage**. Toutes les fenêtres locales suivent la connexion. Les mesures périmées disparaissent pendant une reconnexion. **Déconnecter** ramène la démonstration.


1. Sélectionne une miniature, puis **Identifier** pour afficher le numéro sur les vues déjà ouvertes. Choisis le profil dans la liste et la page en bas de l’éditeur. Pour créer un profil, utilise **Mes cockpits** dans le Studio.
2. Ouvre **Composants et images**. Glisse un bouton ou un instrument sur la page, ou dépose un instrument sur un MFD pour le remplacer. Ouvre **Style et son du bouton** pour choisir sa forme, doser le halo et rendre le fond transparent. Les trois couleurs différencient repos, activité et indisponibilité. Pour reprendre ces réglages, nomme le style, clique sur **Mémoriser**, puis sur **Appliquer** sur une autre touche. Le style ne change pas les affectations.
3. Dans **Disposition**, active **Sélection multiple** ou maintiens **Ctrl** en cliquant. **Rectangle** ou **Maj + glisser** sélectionne les cartes touchées. **Grouper** crée un groupe permanent. Un clic droit permet notamment de grouper ou dissocier. Pour transférer une carte, clique sur **Copier**, sélectionne un autre poste dans le Studio et clique sur **Coller**. Le transfert entre postes exclut les commandes et images privées. Déplace la sélection ou tire une poignée pour la redimensionner. La grille attire les bords et les centres proches. Aligne les bords, égalise les espaces ou modifie les plans. **Dégager** cherche des emplacements libres en préservant les cartes verrouillées. Si la place manque, réduis les cartes ou utilise une autre page. La loupe de l’éditeur va de 100 à 200 % et ne change jamais la taille du cockpit projeté.
4. L’éditeur utilise des instruments simulés. Les écrans locaux en pilotage et les navigateurs approuvés affichant ce cockpit prévisualisent la disposition avec leurs propres mesures. Les textes du brouillon deviennent visibles sur les écrans associés. Les images personnelles, les raccourcis et les affectations restent sur le PC hôte.
5. **Enregistrer** conserve le profil, sa disposition et la page du poste local. **Annuler** retire le brouillon. Une reconnexion en cours d’édition retrouve l’aperçu du même cockpit. Si le Studio disparaît sans se fermer normalement, le dernier aperçu expire après quelques secondes. L’aperçu ne lance aucune action en jeu. Vérifie les libellés, puis réactive explicitement les commandes vocales ou réseau si nécessaire.

**Historique local** conserve un brouillon par profil sur ce PC. Rouvre le même poste et le même profil, puis clique sur **Reprendre** pour revoir tes modifications. **Restaurer** ouvre une des huit versions précédentes dans l’éditeur. Vérifie le résultat avant de cliquer sur **Enregistrer**. **Annuler** supprime le brouillon. Une nouvelle modification remplace le brouillon précédent.

### Bibliothèque de cockpits

Dans **Cockpit → Éditeur de cockpits · Studio**, sélectionne le numéro du poste à équiper. Les modèles sont intégrés à LiraOS et disponibles hors connexion. Aucun téléchargement ni fichier JSON à préparer.

![Bibliothèque des constructeurs dans le Studio au format tablette](lira-deck-constructeurs.png)

| Rubrique | Contenu |
| --- | --- |
| **Mes cockpits** | Les profils personnels du poste sélectionné, avec un aperçu de leur dernière page et une coche sur le profil actif. |
| **Constructeurs** | 16 postes avec leurs couleurs, leurs instruments et leurs raccourcis MFD. Chaque poste comprend Vol, Approche, Systèmes et Console. |
| **Métiers** | Combat, Minage, Transport, Exploration, Récupération et Course. Chaque métier ajoute sa page dédiée aux quatre pages du constructeur. Le menu donne aussi accès aux 13 modèles de vaisseaux et aux 4 exemples. |
| **Mes vaisseaux** | Les configurations multi-écrans. Vérifie le profil et la page de chacun des huit postes avant de rappeler un ensemble. |

**Installer** active immédiatement une copie personnelle sur ce poste. Lira conserve tes autres profils, y compris les homonymes, et attribue un nom distinct à la copie. Le modèle ne fournit aucune action du jeu. Affecte les boutons aux actions autorisées et proposées par le jeu. Les libellés des boutons sont des suggestions.

**Aperçu** montre les pages avant installation. Tu peux modifier le nom ou annuler. Si le modèle est déjà installé, choisis **Installer une autre copie** pour repartir de l’original. Si tu veux garder tes modifications et tes affectations, choisis **Mes cockpits → Dupliquer**.

Pour revenir à ton ancienne disposition, sélectionne sa carte dans **Mes cockpits**. L’installation ne change pas les associations de vaisseaux. Pour modifier un ensemble déjà mémorisé, choisis les postes souhaités, puis actualise sa configuration dans **Mes vaisseaux**.

### Poste pilote

1. Sélectionne le cockpit dans le Studio. Ouvre **Métiers → Poste pilote** pour prévisualiser les trois pages. **Installer la copie** active une copie sur ce poste uniquement. Tu peux reprendre ton ancien profil dans **Mes cockpits**.
2. Choisis **Mes cockpits → Thème du cockpit** pour changer le style Drake ou suivre automatiquement le constructeur. Les commandes actives s’éclairent et le voyant indique l’état reçu. Un tiret indique une valeur inconnue. **À définir** indique une action à affecter, même quand son voyant est allumé.
3. Dans l’éditeur, clique sur **Composer**, puis choisis la zone et son nouvel instrument. Le symbole ⇄ signale un échange avec une autre zone visible. Chaque zone garde sa taille, sa teinte et sa luminosité. Pour afficher deux fois la même source, utilise **Donnée affichée** sur l’élément sélectionné. **Enregistrer** applique le brouillon. En pilotage local, le menu **MFD** mémorise le changement immédiatement.
4. Configure les actions dans le Studio. **Copier l’action vers…** propose les autres pages du poste dont le même bouton occupe exactement la même place, utilise le même mécanisme simple ou protégé et reste libre. La copie est facultative et ne remplace aucune affectation. Les boutons restent indépendants et modifiables. Changer de page ou de source ne transmet aucune commande.
5. Pour reprendre seulement le style sur une page existante, choisis **Disposition et cadres → Cadres des instruments → Poste pilote**. La disposition et les affectations sont conservées.

**Composer → + Page Console** ajoute un écran d’alimentation et huit commandes sans affectation. Tu peux modifier chacune d’elles, déplacer les cartes ou supprimer la page. Pour partir de zéro, choisis **+ Page libre** puis ouvre **Composants et images**. Essaie les changements avec **Tester**, puis clique sur **Enregistrer** pour les garder. Tes pages existantes restent en place.

Sur le PC hôte, trois touches sous chaque MFD permettent de choisir directement un instrument. Dans le Studio, sélectionne le panneau puis ouvre **Raccourcis du MFD**. Choisis les trois sources. Si une source est déjà affectée à une autre touche de cette rangée, les deux choix s’échangent. Si le cadre est trop petit, la rangée disparaît pour préserver la lisibilité. **MFD ▾** reste accessible et permet aussi de régler le rétroéclairage et le mode nuit de ce panneau. Ce réglage reste attaché à l’emplacement quand tu échanges deux instruments. Le bouton lune de la fenêtre agit sur tout le poste.

**Vol** réunit le cadran de vitesse en m/s, l’altitude mer, la vitesse verticale, le cap, l’hologramme et les réserves. Le cadran passe de 400 à 2 000 m/s au-delà de 400 m/s. La valeur centrale reste numérique au-delà de l’échelle. Glisse sur le vaisseau pour le faire pivoter et appuie sur **Recentrer** pour revenir à la vue initiale. **Impact** est réservé à la démonstration. La face indiquée avec un point d’interrogation reste une estimation.

**Approche** place la hauteur radar au centre. Elle mesure le terrain sous le vaisseau. L’altitude mer reste à gauche et ne remplace jamais le radar. Le quadrillage est un repère graphique. En démonstration, essaie **Train** pour changer son état à 12 m du terrain. En jeu, seul le flux renseigne l’état du train et le contact au sol.

**Systèmes** réunit l’alimentation, l’hologramme et l’intégrité. Le nombre de faces suit les données du vaisseau. Les circuits sont manipulables en démonstration et en lecture seule en jeu. Les six boutons du bas utilisent uniquement les actions API autorisées et affectées par le joueur.

Pour importer ces nouveaux instruments, utilise LiraOS 0.1.65 ou une version ultérieure. La police Chakra Petch est incluse localement sous licence SIL Open Font License 1.1.

### Retrouver ses écrans en changeant de vaisseau

1. Place tes fenêtres Windows, choisis les profils et les pages. Donne un nom distinct à chaque navigateur dans ses préférences. Termine les modifications ouvertes.
2. Dans **Studio → Mes vaisseaux**, saisis un nom puis choisis **Mémoriser**. Tu peux rappeler une configuration hors jeu. Pour compléter une ancienne disposition limitée aux fenêtres, rappelle-la, vérifie les huit profils et mémorise-la à nouveau.
3. Quand le jeu fournit le modèle, clique sur **Associer à…**. Un seul rappel est actif par modèle, prioritaire sur les profils individuels. Il attend la fin de l’édition et une télémétrie valide. Le prochain passage à ce modèle rappelle les huit postes. Les moniteurs absents et navigateurs déconnectés, non approuvés ou sans nom unique sont ignorés. Reconnecte-les puis clique sur **Rappeler**. Le rappel ne ferme pas les autres fenêtres, n’ouvre aucun partage, n’envoie rien au jeu et laisse les commandes réseau et vocales à réactiver.
4. Le rappel utilise la dernière version de chaque profil. Pour modifier un vaisseau indépendamment, sélectionne la configuration source, saisis un autre nom et choisis **Dupliquer les 8 profils**. Rappelle la copie, adapte-la et mémorise-la sous son nom avant de l’associer au nouveau modèle. **Dissocier** conserve la disposition et les profils. **Retirer** supprime uniquement la disposition.
5. **Exporter** crée un fichier JSON avec huit dispositions et les emplacements. Vérifie ses libellés avant de le transmettre. **Importer un fichier** vérifie le contenu et propose huit nouveaux profils (8 Mio maximum). Les écrans sont repérés par ordre local et les fenêtres importées suivent la connexion du PC destinataire. Vérifie les positions et affectations avant de mémoriser. Les images, affectations API, noms réseau, associations au vaisseau, autorisations, historiques et secrets restent sur le PC source.

### Piloter plusieurs écrans

**Lumière** et **Hz** agissent immédiatement sur le cockpit sélectionné. Une cadence basse limite les rafraîchissements sur un PC chargé. **Hz auto** laisse le Deck lire les instruments à 10 Hz sur le PC et adapte la projection aux navigateurs, jusqu’à 16 images par seconde. La fréquence des mesures du jeu et la qualité du réseau peuvent être inférieures.

**Mes vaisseaux** regroupe profils, pages, luminosités et cadences des huit postes avec les positions des fenêtres, leurs rôles et les réglages des navigateurs nommés. La disparition d’un profil ou d’une page bloque le rappel. **Nuit · tous** baisse la luminosité des huit postes. **Rétablir le jour** retrouve les valeurs précédentes. Un rappel applique les luminosités de la configuration choisie.

**Écrans** montre les miniatures disponibles pour le poste et les dimensions de chaque vue en pixels logiques. Clique sur les dimensions pour vérifier le rendu à ce format. Les indications de latence et d’images par seconde concernent les navigateurs connectés. Les postes fermés conservent un schéma de leur page. L’aperçu à l’échelle est une image fixe sans commande.

Avec les effets activés, chaque thème dispose d’un démarrage visuel et les pages apparaissent progressivement. Le réglage système de réduction des animations est respecté. Dans **Style et son du bouton**, choisis un timbre et un volume ou **Muet**. **Écouter** joue un échantillon local. Les sons en pilotage dépendent du réglage général des sons mécaniques du Deck sur PC.

Dans **Réseau**, visible quand un navigateur est approuvé pour les cockpits, choisis son poste, sa page et sa cadence. La latence et le débit d’images sont indiqués par appareil. **Page libre** laisse le navigateur retrouver sa propre page après l’aperçu. Une page imposée revient après l’aperçu. Le mode **Jauges** seul ne montre pas le cockpit. Change de poste uniquement après avoir vérifié l’appareil destinataire.

### Agrandir un instrument et interroger le copilote

En pilotage, double-clique ou touche deux fois la surface d’un instrument, en dehors de ses commandes. Utilise **Retour au cockpit** ou répète le geste pour revenir. Le navigateur agrandit son image localement. Les zones d’action sont retirées pendant le zoom. Les autres écrans conservent leur vue.

Active **Chat → Options du Deck vocal → Questions au copilote**, puis utilise le micro avec ton mot déclencheur au début ou à la fin de la phrase.

- « Lira, combien de temps je peux encore voler ? » utilise la consommation mesurée d’hydrogène.
- « Lira, quel est l’état de mon vaisseau ? » donne un bilan des instruments disponibles.
- « Lira, résume-moi les derniers impacts. » utilise au plus la dernière minute observée. La dernière face probable reste une estimation. Une donnée absente ne vaut jamais zéro.
- « Lira, affiche l’ingénierie sur l’écran deux. » demande le panneau pendant 30 secondes sur les vues ouvertes du cockpit 2, hors édition. Utilise un numéro de 1 à 8. La demande change uniquement l’affichage de Lira.

## Préparer les boutons hors jeu

![Affectation du bouton Phares et accès à sa phrase vocale](lira-deck-commandes.png)

1. Dans **Commandes → Boutons du cockpit**, choisis le cockpit, le profil et la page.
2. Recherche un bouton par nom ou identifiant. Saisis un identifiant API connu hors jeu. En jeu, après autorisation, choisis une action proposée par la session. Une molette a deux affectations et un sélecteur en a une par cran. Un voyant seul indique un état.
3. Clique sur **Enregistrer l’affectation** pour actualiser le profil sur ce PC sans exécuter l’action. Le Deck en pilotage récupère les affectations du profil ouvert. Termine d’abord toute édition ouverte dans le Studio. Pour retirer une affectation, efface le champ puis enregistre.
4. Clique sur **Ajouter une phrase vocale** ou sur la phrase existante pour ouvrir la fiche de la même action dans **Voix du jeu**. La sélection du cockpit de travail ne change pas la touche micro ni le poste vocal du chat.
5. Dans **Cockpit → Éditeur de cockpits · Studio**, sélectionne directement un bouton pour modifier son libellé, son voyant et son action. Clique sur **Enregistrer** pour appliquer le brouillon.

Si **Boutons du cockpit** reste ouvert, enregistrer dans le Deck conserve le profil, la page et le bouton que tu consultes, même après un renommage. Si tu supprimes ce bouton, Lira sélectionne le suivant ou, en fin de liste, le précédent. Le brouillon reste sur son bouton tant que le mécanisme et les affectations ne changent pas.

Les commandes de **Commandes du chat** continuent de gérer les outils, applications et textes du chat indépendamment du jeu.

### Éditeur et test local

- L’éditeur signale les autres boutons du profil qui utilisent la même action API.
- **Dupliquer le bouton** crée une copie sur la page en cours. **Copier** puis **Coller** permet aussi de passer sur une autre page. La copie reste dans la fenêtre et dans le même mode. Elle conserve l’affectation sans donner d’autorisation supplémentaire.
- **Tester les boutons** affiche une fiche par bouton de la page, même quand les commandes sont verrouillées. Appuie sur **Essayer**, un sens ou un cran pour consulter l’affectation. Le voyant passe de l’état inconnu à ON puis OFF. Les tests ne déclenchent aucune frappe ni requête de commande et ne modifient pas les mesures.
- Le diagnostic distingue un bouton vide, un flux absent, des commandes verrouillées ou une action absente du catalogue. Le jeu peut encore refuser une action selon le contexte.

## Activer les commandes locales

Un voyant **ON** ou **OFF** affiche ce que le jeu transmet. **À définir** indique que le bouton attend une affectation. Un bouton peut donc être allumé sans pouvoir encore agir.

### Depuis le Deck sur le PC de jeu

1. Dans les options de Star Citizen, active **Game Telemetry Actions**. Dans Lira, choisis **Cockpit → Connecter au jeu**, puis ouvre le Studio.
2. Par défaut, le catalogue local se charge dès que le jeu fournit des instruments valides. Si tu as verrouillé les commandes, touche **Activer les actions**, puis **Activer les actions API**.
3. Choisis une action proposée par le jeu pour chaque bouton souhaité, puis **Enregistrer**. Par exemple, pour le train, cherche `v_deploy_landing_system` si le jeu le propose. Aucun envoi ne se produit pendant le réglage.
4. Appuie sur un bouton affecté pour demander l’action. Une tuile simple **À définir** ouvre le Studio sur le bon bouton. **Jeu · actif** donne accès au Studio et au verrouillage des commandes.

Les voyants seuls restent en lecture seule. Configure les molettes et les sélecteurs dans le Studio. Sur un [écran réseau](cockpit-local.md#deuxième-écran-et-confidentialité), tu peux feuilleter les pages du cockpit partagé et lire ses voyants, en simulation uniquement. Les commandes réseau sont désactivées tant que CIG n’a pas donné son accord. La procédure suivante s’appliquera ensuite. Sur le PC, dans **Écran réseau**, utilise **Activer l’API et autoriser cet écran** sur la ligne de l’écran confirmé. Les poussoirs et leviers associés à une action proposée par le jeu apparaissent encadrés sur cet écran. Si aucun bouton n’apparaît, vérifie le numéro du cockpit partagé, le profil commun enregistré et les affectations API. Si le cockpit est ouvert sur le PC hôte, vérifie aussi que le jeu est connecté et que le Studio a terminé son aperçu. Les boutons masqués ou recouverts sont exclus. L’édition reste sur le PC hôte.

### Depuis la fenêtre principale

1. Active **Game Telemetry Actions** dans le jeu puis ouvre **Cockpit** dans Lira.
2. Laisse **Activer les actions API locales à la connexion** coché et clique sur **Connecter au jeu**. Pour une connexion en lecture seule, décoche cette option avant de te connecter. Lira mémorise ton choix sur ce PC. Si le catalogue est indisponible, vérifie le réglage côté jeu puis utilise **Activer les commandes** pour réessayer. Dans **Cockpit → Éditeur de cockpits · Studio**, sélectionne un bouton, puis **Action du jeu**. Choisis une action disponible et enregistre. **Aucune affectation** efface ton choix.
3. En pilotage, un appui manuel envoie au plus une demande. **Verrouiller les commandes** coupe les envois. Le verrouillage manuel reste prioritaire après une coupure, jusqu’à une nouvelle activation ou une nouvelle connexion manuelle.

## Commander le jeu à la voix

Ouvre **Commandes → Voix du jeu**, **Cockpit → Phrases vocales** ou **Chat → Gérer les phrases**. Les associations existantes sont conservées dans le profil commun. Choisis le **Poste vocal** que tu pilotes. Le profil de ce cockpit remplace les actions que tu personnalises. Le profil du modèle exact sur ce poste est prioritaire. Les autres actions restent héritées. Si tu supprimes une personnalisation, la version héritée revient. Le poste sélectionné est aussi proposé dans le chat.

Pour préparer un vaisseau hors jeu, sélectionne **Ce cockpit et ce vaisseau** et saisis son identifiant de modèle exact. En jeu, le modèle détecté est proposé dans la liste. Une action de bascule inverse l’état actuel. Vérifie le sens de chaque action.

1. Pour charger le catalogue, active **Game Telemetry Actions** dans le jeu, connecte le vaisseau et vérifie **Commandes actives** dans **Cockpit**. Hors jeu, tu peux saisir un identifiant connu, par exemple `v_deploy_landing_system`, ou modifier une phrase existante.
2. Choisis **Action API** et saisis ta **Phrase vocale** ou clique sur **Dicter ma commande**. Clique sur **Démarrer la dictée**, parle sans le mot d’appel puis clique sur **Terminer la dictée** avant dix secondes. Relis le texte, corrige-le et choisis la phrase principale ou **Ajouter une variante**. Ce brouillon ne déclenche aucune action en jeu. Le micro suit **Réglages → Micro**, y compris si tu as choisi la transcription en ligne. Dans **Autres formulations**, écris jusqu’à onze variantes supplémentaires, une par ligne. Ajoute jusqu’à six réponses en cas d’acceptation et six en cas de refus. Les variantes alternent à chaque résultat du même type pendant la session. Les champs vides gardent les messages standard. Clique sur **Enregistrer la phrase**. Une même formulation ne peut désigner deux actions du profil actif.
3. Vérifie la correspondance avec **Essai écrit sans envoi** ou **Tester au micro** puis **Terminer le test**. Attends **Écoute en cours** avant de parler. Le chat, le Deck et les essais utilisent le moteur, la langue et le modèle enregistrés dans **Réglages → Micro**. En local, le premier essai peut télécharger le modèle Whisper. En ligne, l’audio est transmis au service choisi, y compris pour les essais hors jeu. En cas d’erreur, vérifie ces réglages. Lira ne lance pas Whisper à la place du service.
4. Pour une session réelle, ferme les éditeurs du Deck et vérifie les lignes **Disponible**. Seules celles-ci participent à **Activer la voix du jeu**. Garde le panneau ouvert dans la fenêtre principale de Lira sur le PC hôte.
5. Dans **Réglages → Micro**, choisis **Bascule** pour commencer et terminer par deux appuis ou **Maintien** pour parler en gardant le bouton enfoncé. Le réglage s’applique aussi au chat et au raccourci micro global sous Windows. En maintien, relâche la touche principale de la combinaison pour terminer. Si tu relâches avant que le micro soit prêt, recommence. **Annuler l’écoute** interrompt la prise. La limite de dix secondes annule la prise du Deck sans envoi. Un résultat reçu plus de six secondes après l’arrêt est refusé.

### Préparer et essayer son profil hors jeu

- **Entraînement avec le personnage** utilise la même voix et les mêmes formulations. Prononce une phrase avec ou sans le mot déclencheur du personnage. Coche **Simuler un refus** pour entendre ce cas. Tu peux aussi saisir une formulation dans **Essai écrit sans envoi** puis écouter la réponse. Décoche **Réponses vocales du personnage** avant de démarrer si tu préfères garder seulement le retour visuel. L’entraînement ne demande aucune autorisation de commande et ne transmet rien au jeu.
- **Afficher le diagnostic local** montre la dernière transcription, l’action reconnue et le délai entre la fin de la prise et le résultat de la transcription. Le diagnostic est temporaire. Aucun historique de ces commandes n’est écrit.
- **Exporter le profil** crée un JSON lisible contenant uniquement les associations propres au niveau choisi. Son contenu inclut les identifiants API, les phrases et les réponses. Les associations héritées, le mot déclencheur, les droits et la phrase de connexion en sont exclus. **Importer** montre un aperçu avant remplacement du niveau sélectionné. Vérifie les textes avant de confirmer. L’import ne donne aucune autorisation. Un profil actif peut utiliser jusqu’à 96 textes de réponse distincts.

Dans le panneau de commande directe, Lira compare la transcription complète, en conservant les accents et en ignorant les majuscules, les espaces répétés et la ponctuation finale courante. « Sors le train si… » ne correspond pas à « sors le train ». Une transcription erronée peut néanmoins correspondre à une autre phrase. Évite les phrases proches et teste dans le bruit habituel du simulateur.

Changer d’onglet ou de rubrique, passer en édition du Deck ou perdre l’autorisation des commandes désactive la voix du jeu. Les commandes générales de Lira, le pont VoiceAttack et le navigateur réseau ne peuvent pas lancer ces phrases. Aucune action n’est choisie par une IA de conversation, déclenchée par la télémétrie ou répétée automatiquement. L’utilisation en jeu reste à confirmer auprès de CIG.

### Écrire une commande dans le chat

Utilise les phrases et variantes enregistrées dans **Commandes → Voix du jeu**. Par exemple, tape « allume les phares ». Le bandeau indique quelle action tu t’apprêtes à demander. Appuie sur **Entrée** ou clique sur **Envoyer**. **Maj + Entrée** ajoute une ligne. Si le jeu autorise la demande, le bandeau affiche le résultat. Les confirmations vocales suivent les réglages du personnage.

Dans « On approche, allume les phares, et on va où ? », le personnage reçoit « On approche et on va où ? ». Une commande seule reste dans le bandeau. Une demande ambiguë peut être bloquée. Pour parler de tes commandes, utilise **Pause** avant d’envoyer ton texte. Les réponses automatiques, les messages externes et la modification de l’historique ne déclenchent aucune action du jeu.

### Parler au personnage et au Deck dans le chat

1. Dans **Commandes → Voix du jeu**, associe « Allume les phares » à l’action des phares, sans mettre « Lira » dans la phrase. Un seul enregistrement suffit. Tu peux essayer les deux ordres hors jeu avec **Entraînement avec le personnage**.
2. Connecte le jeu dans **Cockpit** et vérifie **Commandes actives**. Garde chaque Deck en pilotage. Le micro du personnage reconnaît automatiquement les phrases disponibles pour ton poste et ton vaisseau.
3. Utilise le bouton micro du chat ou ton raccourci habituel. Dans une prise de dix secondes maximum, dis les mots exacts de ta commande, seuls ou au milieu de ta phrase. Choisis des formulations que tu ne risques pas de dire par hasard. Le mot d’appel reste facultatif pour les actions.

Par exemple, « On arrive à la station, **allume les phares**, et tu en penses quoi ? » déclenche une demande pour les phares. Si les confirmations vocales sont cochées, ton personnage confirme le résultat avec sa voix. « On arrive à la station et tu en penses quoi ? » suit ensuite les réglages du chat. Sans envoi automatique, le texte reste dans le champ de saisie. La commande et le résultat du jeu ne sont pas ajoutés au message du modèle.

Privilégie une commande de plusieurs mots. Pour un seul mot au milieu d’une phrase, il faut que la transcription indique une pause de chaque côté par la ponctuation. Les commandes multiples, certaines négations, conditions et citations sont bloquées. Ces filtres peuvent manquer une ambiguïté ou refuser une demande. Utilise **Pause** pour discuter de tes commandes et teste tes formulations avec **Entraînement avec le personnage**.

| Exemple de dictée | Résultat |
| --- | --- |
| « Lira, allume les phares » | Une demande si l’action est disponible |
| « Allume les phares, Lira » | La même demande |
| « Lira, allume les phares si tu veux » | Aucune demande |
| « Lira, allume les phares, Lira » | Aucune demande |
| « Comment tu vas, Lira ? » | Conversation normale |
| « Allume les phares » | Une demande si l’action est disponible |

Dans **Options du Deck vocal**, choisis ton poste, ton mot d’appel et les confirmations sonores. Windows les lit localement. Avec Edge TTS, coche **Réponses vocales via Edge TTS** pour autoriser la préparation des confirmations en ligne dès la première commande écrite ou prise micro. Ton mot d’appel reste sur ce PC.

Si le jeu accepte la demande, le personnage utilise l’une des confirmations prévues ou « Commande acceptée ». Un refus explicite utilise la réponse de refus. En cas de doute, le personnage indique « Commande non confirmée ». Un blocage local donne « Commande non envoyée ». Le résultat reste visible si le son est indisponible. Sur le bouton affecté, un micro accompagne le symbole ✓ pour une acceptation, × pour une demande refusée ou bloquée, ou ? pour une réponse incertaine. Vérifie toujours le voyant pour connaître l’état réel.

**Pause** suspend les commandes écrites et vocales du chat sur ce PC jusqu’à **Reprendre**. Changer de personnage, quitter le chat, passer en édition ou perdre l’autorisation interrompt la prise de commande. Les phrases reconnues comme commandes du Deck ne sont pas ajoutées à la conversation. Les autres suivent les réglages ordinaires du chat, y compris les commandes générales et l’envoi automatique.

## Vérifier la connexion

Dans **Cockpit**, la fréquence en Hz compte les nouvelles trames sur les deux dernières secondes. L’âge de la dernière trame mesure le temps écoulé depuis sa réception. La latence locale mesure l’aller-retour entre l’interface et le processus de Lira. Le ping du serveur de jeu reste inconnu.

Après une coupure temporaire, la télémétrie peut reprendre seule. Aucune commande ne sera rejouée. Si l’activation automatique est cochée, Lira redemande le catalogue local, sauf après un verrouillage manuel. Réactive séparément la voix et les droits des écrans réseau. **Déconnecter** annule toute reconnexion.

## Lire les instruments

Dans la fenêtre des jauges, **Configurer** permet de choisir les instruments, de toucher deux cartes pour les permuter et de régler le nombre de colonnes. **Terminer** verrouille la disposition.

Les jauges de carburant et les boucliers conservent les décimales pour le dessin et évoluent
progressivement entre les mesures. Les chiffres et les alertes suivent la dernière mesure reçue.
Une valeur absente ou périmée efface le remplissage immédiatement.

Même sur une petite tuile, **Voyant** indique une simple lecture, **À définir** une commande
sans affectation. **Jeu · API** indique une action du jeu. **Bloqué** indique une action indisponible.

## Approche et copilote

**Sans le jeu.** Dans la fenêtre principale, sélectionne **Cockpit → Poste de pilotage → Approche**. Le chat peut lire cette démonstration. Dans une fenêtre du Deck hors connexion, choisis **MFD ▾ → Atterrissage**. Chaque démonstration tourne indépendamment sur douze secondes.

| Temps | Altitude mer | Radar terrain | Vitesse verticale | Train | Indication |
| --- | --- | --- | --- | --- | --- |
| 0 s | 1 250 m | 12 m | −6 m/s | En sortie | Terrain proche |
| 3 s | 1 250 m | 12 m | −6 m/s | Sorti | Terrain proche |
| 6 s | 1 250 m | — | −6 m/s | Sorti | Fin de l’alerte de proximité |
| 9 s | 1 250 m | — | 0 m/s | Sorti | Posé, signal indépendant |

La hauteur radar mesure le terrain sous le vaisseau. Une plateforme peut être plus haute. L’altitude mer ne remplace jamais le radar. L’alerte de proximité suppose une hauteur radar de 0 à 30 m et une descente supérieure à 0,5 m/s. La mention **Verticale stable** concerne uniquement la vitesse verticale, entre −0,5 et +0,5 m/s en vol. Lira n’évalue ni la sécurité du terrain ni la position d’une plateforme et ne pilote jamais l’approche.

Dans **Cockpit → Approche**, règle le seuil de descente rapide de 1 à 20 m/s (5 par défaut). Sous **Annonces de vol**, active les annonces puis coche séparément **Terrain à 30 m ou moins en descente** et **Descente rapide · train sorti**. Modifie le texte ou utilise **Écouter** pour le tester. Ces deux annonces facultatives utilisent une voix Windows locale. Le scénario de simulation n’émet pas d’annonce automatique.

### Interroger le copilote

Dans **Chat → Options du Deck vocal**, coche **Questions au copilote**. Appuie sur ton bouton micro habituel et utilise le mot déclencheur du persona au début ou à la fin de la question. Les commandes vocales de jeu peuvent rester désactivées.

| Question au micro | Réponse |
| --- | --- |
| « Lira, fais-moi un rapport de situation » | Intégrité, bouclier global et réservoirs |
| « Combien de carburant il me reste, Lira ? » | Hydrogène et carburant quantique |
| « Lira, état des boucliers » | Niveau global et faces reçues |
| « Lira, quelle est notre autonomie ? » | Estimation sur l’hydrogène après au moins 30 secondes de consommation mesurable, réinitialisée au plein ou à la coupure |
| « Lira, rapport d’approche » | Train, hauteur radar et mouvement vertical |

Les formulations reconnues ont priorité sur une commande homonyme dans le chat. La réponse apparaît au-dessus du micro et Windows la lit si une voix locale compatible est disponible. La télémétrie ne rejoint ni l’historique de conversation, ni le modèle, ni Edge TTS. La dictée suit **Réglages → Micro**. Choisis Whisper local pour garder aussi ta prise de parole sur ce PC. Une phrase non reconnue suit le parcours habituel du chat.

### Revoir les vols

Dans **Cockpit → Boîte noire**, coche **Conserver mes 20 derniers vols sur ce PC**. Choisis un vol pour afficher la durée, la vitesse maximale, la consommation de chaque réservoir, les dégâts cumulés, les courbes et les alertes horodatées. Les baisses sont comptées en points de pourcentage. Les pleins et réparations n’annulent pas les pertes précédentes. Les coupures interrompent la courbe et le calcul des écarts. La déconnexion, le changement de vaisseau ou l’arrêt de l’enregistrement clôt le bilan. Les simulations sont exclues. **Effacer les vols** demande une confirmation. Décoche également l’enregistrement pour éviter de créer un nouveau bilan.

Sélectionne le bouclier global, la vitesse, l’altitude mer, la consommation cumulée d’hydrogène ou de carburant quantique, ou les dégâts cumulés. La courbe va du début à la fin du vol. Chaque bilan garde au plus 360 points et les 160 derniers événements. Les bilans antérieurs gardent leurs mesures d’origine. Un tiret indique une valeur indisponible.

**Comparer ce vol à** juxtapose les durées, vitesses maximales et pertes de deux vols. **Totaux par modèle** regroupe les vols conservés, y compris le vol en cours. Les totaux ne comprennent que les mesures disponibles.

## Ingénierie et relecture

Pour essayer les trois panneaux ensemble, ouvre **Studio → Métiers → Exemples → Ingénierie · Suivi de vol** et choisis **Installer la copie**. En simulation, touche **Impact** sous le vaisseau, puis explore les courbes à droite.

- **MFD ▾ → Ingénierie** affiche la coque, les boucliers, l’hydrogène et le carburant quantique. Les courbes vont de 0 à 100 % et défilent sur une minute. Un tiret indique une valeur inconnue. Zéro reste une mesure.
- **%/min** indique la baisse du niveau en points de réservoir par minute, sur les cinq dernières secondes disponibles. L’autonomie **≈** suppose que la consommation récente se poursuit. Il faut au moins 30 secondes continues et une consommation mesurable. Un plein ou une valeur manquante réinitialise l’estimation de ce réservoir. Un saut quantique ponctuel ne permet pas de prédire une distance.
- **MFD ▾ → Boîte noire** affiche la dernière minute disponible dans ce Deck. Les traits orange indiquent des impacts signalés. Sur le PC, glisse le curseur pour relire les niveaux au même instant, puis touche **Direct**. Le repère blanc suit la sélection. Le « ? » signale une face probable. La relecture ne change ni les autres instruments ni les commandes. Elle revient au direct quand le point sort de la fenêtre.
- La fenêtre conserve en mémoire les niveaux et les impacts récents pendant la réception, même si tu changes de page. Les données disparaissent à la perte de signal, au changement de modèle, au changement de mode ou à la fermeture. Le journal de 20 vols dans **Cockpit → Boîte noire** reste facultatif et indépendant. La projection affiche une image de son propre suivi en direct, sans curseur distant.
- En démonstration, une minute d’exemple permet d’essayer la relecture jeu fermé. L’exemple ne provient d’aucun profil ou vol réel.

## Équipage et mode ingénieur

Dans **Studio → Écran et rôle → Équipage et profils du PC**, sélectionne Pilote, Copilote ou Ingénieur,
puis **Créer le poste de ce rôle**. Les rôles proposent des dispositions et ne donnent
aucun droit de commande. Le poste Ingénieur regroupe les courbes d’Ingénierie, les neuf circuits,
la gestion d’énergie et six voyants indépendants. Les données absentes sont marquées —.

Dans le Studio, choisis un rôle et **Copier pour les fenêtres locales**. Reviens à l’éditeur, choisis le poste destinataire, retrouve le même rôle et sélectionne **Charger la copie locale**. Les images et commandes sont exclues. La copie temporaire disparaît à la fermeture du Studio.

Dans le menu **MFD**, **Maintenance** affiche la coque, les boucliers, le boost et les
circuits. Le poste Copilote propose des checklists interactives, les mesures de vol et
l’historique d’hydrogène des deux dernières minutes. Après au moins 30 secondes de
consommation mesurable, l’autonomie extrapole le rythme observé. Un plein, une rupture
du flux ou un changement de modèle redémarre la mesure. Le **Débit H₂** indique la consommation récente en points de réservoir par minute. La mesure porte sur les cinq dernières secondes disponibles et demande au moins deux échantillons espacés d’une seconde. Un débit nul est distinct d’une valeur manquante.

**Navigation** regroupe la vitesse, le cap, l’altitude, la vitesse verticale et la pente estimée. Les angles absolus nécessaires à un horizon artificiel manquent dans
[les instruments de vol RSI](https://developers.robertsspaceindustries.com/sc/sdk/5.0.0/api/sc-game-telemetry-v1/messages/vehicleflightinstruments/).

## Atelier et immersion

### Modifier un panneau

Dans le cockpit sur le PC hôte, fais un **clic droit** ou un **appui long** puis choisis **Modifier dans le Studio**. Le Studio ouvre le poste, la page et la carte visés. Un clic droit dans le Studio ouvre toutes les options de la carte. Tu peux aussi la sélectionner dans **Élément** puis ouvrir **Options du panneau**. **Échap** ou un appui en dehors du menu le ferme.

- **Modifier** ouvre les réglages de l’élément. **Changer de panneau** remplace l’instrument à cet emplacement.
- **Dupliquer** ajoute une copie à la page. Pour réutiliser un élément ailleurs, choisis **Copier**, puis ouvre le menu de la page de destination et choisis **Coller**. Pour un MFD, choisis la cible ou **Ajouter sans remplacer**.
- **Masquer** garde la configuration. Pour retrouver un élément masqué, sélectionne-le dans **Élément** et choisis **Afficher cet élément**.
- **Supprimer** retire un élément de la page, y compris les jauges et le vaisseau de départ. Un élément verrouillé doit d’abord être déverrouillé. Utilise **↶ Annuler** ou **Ctrl+Z** pour le récupérer avant d’enregistrer.
- Sur une zone vide, ouvre le même menu pour ajouter un panneau, un bouton ou réafficher les éléments masqués. Une page peut rester entièrement vide.

**Enregistrer** conserve la disposition et la page. **Annuler** près d’**Enregistrer** abandonne les modifications du brouillon. Les écrans associés retrouvent alors la disposition enregistrée. L’édition reste sur le PC hôte.

### Composer la page

- Dans **Disposition et cadres**, choisis **Grille de la page → Appliquer la grille**. Les formats disponibles sont 4 × 3, 6 × 4, 8 × 6, 12 × 8 et 16 × 12. Par défaut, les instruments utilisent plusieurs cases si possible. Coche **Une case par carte** pour la densité maximale. Les cartes masquées gardent leur place. La réorganisation est bloquée si une position est verrouillée. Tu peux annuler immédiatement ou enregistrer la page.
- L’aimantation aligne les déplacements et les tailles sur les cases. Désactive-la pour ajuster librement. **Libre · garder les positions** conserve les dimensions actuelles et quitte le placement par cases. Sur un petit écran tactile, essaie 6 × 4 ou 8 × 6. Les grands instruments ont besoin de place pour leurs courbes et leurs commandes.
- Sélectionne une source puis **+ MFD / décor**. La page accepte jusqu’à 96 instruments ou décors et 96 boutons. En grille, un ajout prend une place libre. En mode libre, le Deck cherche un espace libre puis, si nécessaire, partage un emplacement non verrouillé. Vérifie la taille des cibles au format de ton écran.
- Choisis **Texte**, **Séparateur** ou **Zone** pour délimiter tes groupes. Règle la teinte, la police et la luminosité de chaque instrument ou décor.
- Choisis **Disposition et cadres → Touches physiques** pour ajouter cinq touches en bas de chaque MFD. En pilotage sur le PC, les flèches changent d’instrument, les touches − et + règlent sa luminosité et **Nuit** l’atténue sans perdre le réglage de jour.
- **Diagnostic** affiche le schéma du vaisseau, la coque, le bouclier global et six circuits. **Checklist** passe du démarrage au décollage puis à l’atterrissage en touchant le titre. Les étapes automatiques suivent les données disponibles et peuvent repasser en attente. Seul un signal de contact confirme le posé. Coche les étapes manuelles, comme l’autorisation reçue. **Réinitialiser** efface les coches manuelles de cette phase. Les coches sont temporaires et propres à la fenêtre locale. Le navigateur distant reçoit une image indépendante, sans les commandes des MFD.
- **Verrouiller la position** protège la taille et la position d’un bouton ou d’un HUD. Un groupe qui en contient un reste fixe. Déverrouille toutes les positions pour réorganiser la page. Les repères montrent les bords et les centres alignés lorsque **Grille 2 %** est active.
- **Copier**, **Coller** et **Dupliquer** fonctionnent aussi avec Ctrl+C, Ctrl+V et Ctrl+D hors des champs de saisie. Pour le HUD, choisis explicitement le MFD de destination. Tu peux aussi choisir **Ajouter sans remplacer** pour créer un emplacement. Les copies entre pages restent dans le même mode de jeu.
- **Disposition et cadres → Aperçu par résolution** montre une copie statique du panneau sans commandes actives. Choisis l’un des cinq formats, du portrait à l’ultralarge.
- Dans **Studio → Écran et rôle → Mode nuit, sons et immersion**, règle l’intensité des effets et des sons mécaniques. La veille facultative des MFD suit le signal de coupure des réacteurs. Les commandes et menus restent accessibles. Le mode d’édition lève la veille.

- Dans **Studio → Composants et images**, glisse un instrument sur un MFD pour le remplacer. Un appui remplace le MFD sélectionné. Si un bouton est sélectionné, le Deck remplace le MFD central sur une page classique ou ajoute un panneau sur une page dont tu as retiré un MFD d’origine.
- Dans **Disposition et cadres**, choisis **Portrait** ou **Ultralarge** pour réorganiser la page, puis ajoute des équerres ou un double filet. Le choix du format de projection réseau est indépendant.
- Sélectionne un bouton, un instrument ou un décor, choisis **Déplacer avec le groupe** et répète sur les éléments à réunir. Quand tu en déplaces un, les autres gardent leur espacement. Chaque bouton conserve sa taille et son action. **Indépendant** retire un bouton du groupe. La grille peut aussi aligner les bords et les centres sur les éléments visibles.
- Les silhouettes sont des schémas originaux par famille de vaisseaux. Le modèle ou le nom reçu détermine le dessin. Si le modèle est inconnu, Lira garde son vaisseau générique. Les alertes d’impact suivent les mêmes règles que sur l’hologramme. Le mode nuit change progressivement la luminosité. La préférence système de réduction des animations est respectée.

Chaque instrument dispose de sa propre luminosité de 20 à 100 % dans l’éditeur. Pour un bouton, règle **Au repos** et **Actif** ou restaure les **Couleurs du thème**. Le rétroéclairage suit le voyant choisi quand le jeu en fournit l’état. Le contour bref d’une commande en cours ne confirme pas son exécution.

Dans **Studio → Composants et images**, touche un composant ou dépose-le à la position
souhaitée. Un voyant affiche un état sans envoyer d’action. Le sélecteur possède 3, 5 ou
7 crans. Touche à gauche ou à droite pour choisir le cran précédent ou suivant. En jeu,
affecte chaque cran séparément. La position indique la sélection locale. Les images PNG,
JPEG et WebP jusqu’à 5 Mo sont réduites et enregistrées sur l’appareil. Les poussoirs
et voyants acceptent une icône personnelle. Les flèches Annuler et Rétablir conservent
jusqu’à 24 modifications pendant l’édition.

Dans **Studio → Écran et rôle → Mode nuit, sons et immersion**, règle **Accent de cet écran** et la luminosité pour chaque numéro de cockpit. **Suivre le thème** rétablit la couleur du constructeur. L’éditeur de boutons propose 30 icônes, dont le micro, la balise, le sas et l’intercom.

Dans **Studio → Écran et rôle → Mode nuit, sons et immersion**, active les sons mécaniques et les effets
visuels. Les transitions d’allumage suivent le style du constructeur. Les dégâts provoquent
un assombrissement bref au seuil de coque choisi (75 % par défaut), puis à 30 % d’intégrité. Le réglage système de réduction
des animations est respecté. Depuis une fenêtre Deck de Lira, active le HUD transparent
en lecture seule sur le moniteur principal, de préférence avec le jeu en mode fenêtré
sans bordure. Le HUD laisse passer les clics. Désactive-le au même endroit.

## Personnage à pied et en EVA

Dans **Cockpit → Poste de pilotage**, ouvre un Deck local et choisis **À pied** ou **EVA** dans Démonstration. **En vol** rétablit la vue du vaisseau. Une fois connecté, le mode dépend de l’[état de déplacement](https://developers.robertsspaceindustries.com/sc/sdk/5.0.0/api/sc-game-telemetry-v1/enums/actorlocomotionstate/) explicite du personnage. Un réservoir absent ou vide ne déclenche jamais cette vue. Une perte du flux efface les constantes. Les commandes de vol restent verrouillées à pied.

En démonstration, **Cockpit** ou **Échap** ferme le HUD sur ce poste pour cet essai. **Personnage** le rouvre sur cette fenêtre. Un nouveau clic sur **À pied** ou **EVA** dans LiraOS relance la démonstration sur les postes locaux, même si tu sélectionnes le même mode. Le choix de bascule en jeu reste inchangé.

En jeu, **Cockpit** ou **Échap** suspend la vue automatique sur ce poste. Appuie sur **Personnage** lorsque tu es à pied ou en EVA pour la rétablir. Cette préférence est mémorisée séparément pour chaque fenêtre. Les postes peuvent ainsi avoir des vues différentes. Lira conserve la disposition du cockpit, mais efface les valeurs du vaisseau que le jeu cesse de transmettre.

Le jeu transmet uniquement la fréquence cardiaque. **Tracé simulé** illustre 3,2 secondes au rythme actuel, avec un pic par seconde à 60 BPM et deux à 120. Le cœur et la lueur du torse battent au même rythme. À zéro, le chiffre reste visible et la courbe disparaît. Sans mesure, le pouls affiche un tiret.

**VFX** permet de figer ces effets sur le poste tout en suivant les chiffres. La réduction des animations du système est prioritaire. Tu peux toujours faire tourner la silhouette manuellement.

La silhouette humaine en 3D est une illustration originale de Lira. Le balayage bleu suit le relief du corps. Tourne-la au doigt, à la souris ou avec les flèches. **Recentrer** et la touche Début rétablissent la vue. Le souffle et la posture sont illustratifs. Le modèle ne représente ni l’équipement porté ni les blessures par membre. Les [constantes](https://developers.robertsspaceindustries.com/sc/sdk/5.0.0/api/sc-game-telemetry-v1/messages/actorvitals/) concernent le personnage du jeu. L’oxygène mesure la saturation sanguine. L’[environnement](https://developers.robertsspaceindustries.com/sc/sdk/5.0.0/api/sc-game-telemetry-v1/messages/actorenvironment/) décrit notamment la respirabilité et la température ressentie à l’extérieur. Le jeu ne précise pas d’unité pour le taux de rayonnement.

## Hologramme 3D et impacts

Sur le PC hôte, choisis **MFD ▾ → Hologramme 3D**. Tu peux conserver le panneau **Vaisseau** sur une autre tuile. En pilotage, glisse le doigt ou la souris sur la vue pour tourner autour du modèle. **Dessus** place le nez en haut et **3D** rétablit la perspective. Au clavier, sélectionne la vue avec Tab puis utilise les flèches et la touche Début. Les écrans réseau conservent leur point de vue initial. La rotation manuelle reste locale et temporaire.

Dans le Studio, sélectionne ce MFD puis **Silhouette 3D**. Choisis **Chasseur**, **Transport**, **Vaisseau mère** ou **Industriel**. Le choix reste propre à cet instrument. Les anciens profils gardent le chasseur. Le même balayage lumineux suit le relief du personnage et des quatre coques. Le thème Lira utilise le bleu de la silhouette humaine. Les autres palettes conservent la teinte du poste. Les faisceaux de projection et la lueur des tuyères sont décoratifs. Les arcs extérieurs indiquent les charges de bouclier reçues.

**Inclinaison → Estimée** illustre les virages d’après la variation de cap et la vitesse. La montée et la descente sont estimées avec la vitesse verticale et la vitesse totale. Le jeu ne transmet pas les angles réels. Cette animation s’arrête à très basse vitesse, à l’arrêt, sur perte de données ou avec la réduction des animations. La vue libre suspend le suivi. Utilise **Recentrer**, la touche Début ou **Dessus** puis **3D** pour le reprendre. **Fixe** désactive le suivi pour ce panneau.

Chaque maquette reprend la teinte du poste et vire à l’orange puis au rouge quand l’intégrité globale diminue. La télémétrie ne fournit ni modèle 3D ni carte des dommages. Les arcs représentent les charges reçues pour une bulle, deux faces ou quatre faces. **Total seul** indique une charge globale sans détail. Un tiret signifie que la valeur manque.

Pour essayer l’effet hors jeu, choisis le nombre de faces sur l’hologramme dans le Studio puis ouvre **Tester** et touche **Impact**. Ce bouton est réservé à la simulation. Il modifie brièvement le dessin de ce panneau.

- En jeu, Lira détecte le début d’une alerte du [voyant d’impact de projectile](https://developers.robertsspaceindustries.com/sc/sdk/5.0.0/api/sc-game-telemetry-v1/messages/vehicleannunciator/). Une baisse de charge seule ne produit aucune alerte d’impact.
- Pour estimer une face, Lira compare les [charges de bouclier](https://developers.robertsspaceindustries.com/sc/sdk/5.0.0/api/sc-game-telemetry-v1/messages/vehicleshields/) autour de l’alerte, jusqu’à 250 ms avant et 100 ms après. Une seule face doit perdre au moins un demi-point, la charge totale doit baisser et aucune face ne doit remonter. Une perte simultanée sur plusieurs faces, une redistribution détectable, une bulle ou un bouclier épuisé laissent le côté inconnu.
- Un arc rouge et un point d’interrogation indiquent une estimation. Une alerte globale entoure le vaisseau si le côté est inconnu. Même une estimation peut se tromper, notamment si plusieurs événements surviennent entre deux trames. La direction du tir et la pièce touchée restent inconnues.
- La réduction des animations ou la désactivation des effets laisse un marquage fixe pendant l’alerte. Aucun de ces affichages n’envoie de commande.

## Écrans multifonctions et commandes

- En pilotage, touche **MFD ▾** sur un instrument pour changer son contenu.
  Le choix est enregistré pour cette page du profil. En jeu, les boucliers sont en lecture seule.
- Dans le **Studio**, sélectionne un bouton puis son **Mécanisme**. Le levier déclenche
  une action à chaque appui. Sur la molette, touche la moitié gauche pour diminuer
  ou la droite pour augmenter. Affecte les deux sens séparément. Pour une commande
  protégée, soulève le capot puis confirme par un deuxième appui distinct sous quatre secondes.
  Laisse le capot finir son mouvement. Si tu changes de page, quittes la fenêtre ou si la mesure
  devient périmée, il se referme. Une molette ou un capot se manipule sur le PC hôte.
  Sur un écran réseau autorisé, seuls les leviers et les poussoirs affectés peuvent agir sur le jeu.
- Les MFD **Énergie** et **Alimentation** sont en lecture seule en jeu.
  Les répartitions et les commutateurs de circuit sont disponibles en simulation.
- Dans **Studio → Écran et rôle → Mode nuit, sons et immersion**, règle la luminosité de 20 à 100 %
  par emplacement de cockpit local. Le bouton Jour / nuit rappelle tes deux niveaux, initialement 100 et 35 %.
  Les sons sont facultatifs par écran. Les clics mécaniques et les alertes suivent le constructeur choisi.
  Pour écouter un bouton, sélectionne-le dans le Studio et utilise **Son du bouton → Écouter**.
  Tu peux choisir un timbre ou le rendre muet. Après le son de test, une alerte retentit
  à l’apparition d’un risque en jeu (par défaut, carburant ≤ 15 %, bouclier ou face ≤ 25 %,
  intégrité ≤ 75 %). Un risque persistant ne déclenche pas de boucle sonore.

## Thèmes par constructeur

Dans **Studio → Mes cockpits**, laisse le thème en automatique pour utiliser le constructeur du vaisseau,
puis son modèle ou son nom si nécessaire. Si aucun des 16 constructeurs ne correspond,
le Deck conserve la palette Lira. Tu peux aussi imposer un thème par profil.

[Voir les cockpits de référence des constructeurs](cockpits.md)

## Profils, édition et partage

**Mes cockpits** contient tes configurations personnelles. La coche indique le profil actif. Sélectionne une carte pour changer de profil. Tu peux renommer, dupliquer ou supprimer la sélection. Une duplication locale conserve les boutons et leurs affectations. Chaque numéro de cockpit possède sa propre bibliothèque. Le Studio, les fenêtres de pilotage et **Commandes → Boutons du cockpit** utilisent tous cette bibliothèque.

**Préparer un vol.** Choisis ton profil et ta page dans le Studio. Enregistre la disposition puis ouvre le cockpit. Le thème, les MFD, les boutons et leurs affectations suivent le profil. En jeu, un bouton nécessite une action disponible et autorisée. La connexion seule ne déclenche aucune action.

**Migration depuis la 0.1.55 ou une version antérieure.** Lira reprend le profil de jeu actif s’il existe et ajoute les anciens profils de simulation. En cas de nom identique, la copie de simulation reçoit le suffixe « · Simulation ». Les deux restent modifiables et utilisables hors connexion et en jeu. Si tu avais seulement des profils de simulation, leur sélection est conservée. Le premier enregistrement fixe la nouvelle liste. Renommer ou supprimer un profil modifie la bibliothèque commune de ce cockpit. Pour expérimenter, choisis **Dupliquer**.

La [bibliothèque de cockpits](#bibliothèque-de-cockpits) propose des modèles à installer ou à prévisualiser. Pour rechercher une coque précise, ouvre **Métiers → Par vaisseau**.

**Rappel du profil**. Essaie **C.O. Mustang Gamma** pour la course, **Drake Cutlass Black** pour le transport polyvalent ou **Drake Caterpillar** pour le transport avec Ingénierie. Chaque copie reprend le thème du constructeur. Pour une base de vaisseau, coche la case de rappel dans l’aperçu, même hors connexion. Lors de la connexion, le rappel associé au modèle peut remplacer la sélection manuelle. Pour toute configuration existante, **Associer au vaisseau actuel** enregistre le modèle exact détecté. Ce lien a priorité sur la reconnaissance d’un modèle générique. **Dissocier ce vaisseau** retire le lien. Décoche **Charger le profil associé au changement de vaisseau** pour désactiver le rappel individuel. Une disposition complète associée séparément reste prioritaire.

**Transférer** permet d’exporter ou d’importer une copie JSON de 4 Mo maximum, avec toutes les pages, positions, groupes, MFD, boutons et styles. Les images WebP du profil et son fond sont facultatifs à l’export. Vérifie tes textes et tes droits sur les images avant de transmettre le fichier. Les anciens fichiers restent lisibles. Pour importer un profil contenant les nouvelles grilles ou les MFD Ingénierie et Boîte noire, utilise LiraOS 0.1.59 ou une version ultérieure. Un profil dont tu as supprimé au moins un MFD d’origine utilise le format `lira-deck-3` et nécessite LiraOS 0.1.57 ou une version ultérieure. Les actions, commandes vocales, réglages d’écran, autorisations, codes, relevés et associations de vaisseaux sont exclus. L’import crée une copie après aperçu et confirmation.

- Dans le **Studio**, utilise **+ Bouton** et **Retirer**. En placement libre, la grille magnétique
  se désactive avec **Grille 2 %**. **Replacer** répartit les éléments sur la page.
  En pilotage, **Immersion** masque les menus. Touche **Menu** ou presse
  **Échap** pour les retrouver.

## Instruments de vol

**Chronomètre** affiche la durée de la session depuis la première trame et le temps en mouvement. Seules comptent pour le mouvement deux mesures consécutives du même modèle, espacées de moins de deux secondes, toutes deux au-dessus de 1 m/s. La durée de session inclut les coupures temporaires. Une nouvelle connexion manuelle remet ces compteurs à zéro. En démonstration, le compteur illustre un vol continu.

**Communications** indique la capture micro sur le PC hôte, l’état du Deck vocal et le dernier résultat de commande vocale de la session active. Ce panneau n’affiche ni le son ni la transcription.

Choisis **MFD ▾ → Trajectoire**. Le variomètre affiche la vitesse verticale en mètres par seconde. La flèche représente la pente du déplacement dans le plan vertical, calculée à partir de la vitesse totale et de la vitesse verticale. Par exemple, à 100 m/s avec une montée de 50 m/s, la pente atteint +30°. À l’arrêt ou si les données sont incohérentes, la flèche et l’angle disparaissent. Le flux ne donne ni roulis ni tangage. La variation de vitesse par seconde est estimée localement et reste visible si le panneau est assez grand.

## Choisir la voix de Lira

Dans **Réglages → Voix**, choisis le moteur de synthèse. Le changement s’applique aux réponses du chat, aux confirmations du Deck et aux annonces du persona. Le choix du micro reste indépendant.

- **Windows** utilise les voix installées que le système propose à Lira comme locales. La liste peut différer des voix disponibles dans le Narrateur Windows. Sélectionne une voix, ajuste son débit de 75 à 125 %, choisis une phrase d’essai (salutation, conversation ou alerte fictive) puis clique sur **Tester** et **Enregistrer**. Si la liste est vide, ajoute une voix dans les paramètres vocaux de Windows et relance Lira. Aucun texte n’est transmis à Edge quand une voix manque.
- **Edge TTS** reste le moteur par défaut. Il reçoit le texte à lire et le nom de la voix. Si le service échoue, Lira essaie une voix locale de la même langue. Pour revenir de Windows à Edge, enregistre le changement avant le test.

Tu peux choisir une voix particulière dans **Personas**. Les sélections Windows et Edge sont mémorisées séparément. La lecture Windows passe par le système audio, sans fichier à fournir au **Test sans micro** ni à l’analyse des mouvements de bouche Live2D. Le test avec une vraie prise micro reste disponible.

## Annonces de vol

Dans la fenêtre principale, ouvre **Cockpit → Poste de pilotage → Annonces de vol**. **Essayer la voix locale** fonctionne jeu fermé. Pour les annonces en vol, coche **Activer les annonces de vol**. Les événements et les seuils sont communs aux personas. Avec **Windows · annonces simples**, les marqueurs `{niveau}` et `{face}` insèrent la valeur en pourcentage et la face mesurée. Une alerte sur la bulle commune indique un niveau global.

Quand le jeu identifie un vaisseau, **Personnaliser pour** crée une copie des réglages communs pour ce modèle. **Revenir aux réglages communs** supprime cette copie après confirmation. Le choix de la voix et les répliques du persona restent communs.

Les annonces d’entrée à bord, d’allumage des réacteurs, de rentrée du train, d’intégrité faible et de contact au sol sont facultatives. Modifie leurs textes sous **Approche et vie à bord**. Pour la coque, règle le seuil et utilise `{niveau}` pour lire le pourcentage. Ces annonces utilisent une voix Windows locale, même si les autres extraits du persona ont été préparés avec Edge. Le micro est prioritaire. Aucun événement ne déclenche de commande de jeu.

Les seuils vocaux sont indépendants des alertes visuelles. Par défaut, le carburant est signalé à 15 % et les boucliers à 25 %. Un seuil se réarme après une remontée de cinq points. Deux annonces identiques sont espacées d’au moins 30 secondes pour un même vaisseau. Le train est annoncé au passage de rentré à sorti. Le retour du signal peut également être annoncé.

**Recharge des boucliers** est facultative. Lira surveille une hausse durable de la charge globale. Une redistribution entre faces à charge globale constante ne déclenche aucune annonce. Active cette option avant de préparer les extraits Edge. Les textes prédéfinis et les variantes du persona sont préparés sans mesures du jeu.

### Donner la parole au persona

1. Dans **Voix des annonces**, sélectionne **Persona actif**. La voix vient de la fiche du personnage ou, si elle est vide, de **Réglages → Voix**.
2. Choisis **Complice**, **Officier de bord**, **Calme**, **Technique** ou **Concise**. Changer de style remplace les répliques principales et conserve tes variantes. Tu peux écrire ou dicter les textes sans demander à une IA de les inventer. Utilise `{face}` pour les boucliers ou écris une phrase commune à toutes les faces.
3. Clique sur **Dicter / ajouter**, saisis ton texte ou dicte-le, puis clique sur **Remplacer la réplique** ou **Ajouter une variante**. Lira alterne jusqu’à six répliques par alerte, indépendamment des autres alertes. Tu peux modifier ou retirer une variante à tout moment. Les essais ne décalent pas l’ordre de lecture en vol.
4. Avec Windows, clique directement sur **Écouter**. Avec Edge TTS, relis d’abord les textes puis clique sur **Préparer la voix**. Lira envoie les nouvelles répliques et l’identifiant de la voix à Microsoft. Les versions avant, arrière, gauche, droite et globale sont préparées ensemble. N’inclus aucun secret. La préparation ne lit ni le chat ni les données du vaisseau. Une fois la voix prête, clique sur **Écouter** pour essayer chaque réplique.
5. Coche **Activer les annonces de vol**. Si tu coches **Ajouter le pourcentage exact**, Windows lit le niveau après la réplique. Le test utilise le seuil choisi comme exemple. Les répliques et le style suivent le persona actif. Avec Edge, prépare à nouveau les extraits après modification. **Supprimer les extraits** efface les enregistrements du persona sur ce PC.

Une seule fenêtre parle sur le PC hôte, même avec plusieurs écrans. En cas d’échec de la préparation, Lira garde les annonces Windows si une voix française locale est disponible. L’ouverture du micro ou une réponse vocale de la conversation interrompt la lecture. Les annonces manquées ne sont pas rejouées. Aucun événement ne déclenche de commande ni d’appel à Edge TTS ou à un modèle.

## Alimentation, voyants et alertes

Dans **Studio → Écran et rôle → Seuils visuels de cet écran**, règle les niveaux de chacune des quatre jauges de 1 à 95 %. Ces réglages s’appliquent au bandeau, aux bips et à Ingénierie. Les seuils de la voix et du journal de vol sont indépendants.

Un impact éclaire les quatre bords de l’écran. Le bord clair indique la face probable quand elle est connue. Les impacts rapprochés prolongent la lueur sans répéter les flashs en rafale. Le contour pulse en orange dès qu’un bouclier passe sous le seuil et devient rouge si la coque atteint 30 % ou moins. Dans **Mode nuit, sons et immersion**, règle l’intensité, désactive le contour ou coupe les animations. Lira respecte la réduction des animations du système. Le bouton **☾** du Deck bascule entre deux luminosités mémorisées par numéro de cockpit. Le seuil entre nuit et jour se situe à 45 %. Dans le navigateur déporté, utilise **Jour / nuit** dans les options, puis **Terminer**. Ses réglages restent propres au navigateur.

Dans une jauge latérale, choisis **Donnée affichée → Alimentation**. Le panneau
indique les états des [neuf circuits RSI](https://developers.robertsspaceindustries.com/sc/sdk/5.0.0/api/sc-game-telemetry-v1/messages/vehiclepowerstate/).
Les circuits sont en lecture seule en jeu. Le jeu transmet des états de
marche et d’arrêt. Aucun pourcentage de puissance n’est déduit de ces états.

Chaque bouton peut suivre un **Voyant en jeu** indépendant de sa commande.
Un tiret indique une valeur indisponible ou en transition. Par défaut, les alertes visuelles
apparaissent à 25 % de bouclier global ou par face, à 15 % d’hydrogène ou de
carburant quantique et à 75 % d’intégrité, ou sous ces seuils. Elles restent
visibles en immersion et ne déclenchent aucune action.

## Répartition tactile des boucliers en simulation uniquement

En pilotage, touche la face à renforcer ou le cercle au centre du vaisseau
pour rééquilibrer. Un bouclier à deux faces propose uniquement l’avant et l’arrière.
Avec quatre faces, la gauche et la droite sont également disponibles. Une bulle unique reste en lecture seule. En jeu, Lira affiche les niveaux fournis par le vaisseau. Une mesure de bouclier ne garantit pas la disponibilité d’une action API de répartition. La simulation permet d'essayer les trois
configurations en sélectionnant le vaisseau dans le **Studio**.

## Plusieurs écrans et pages

1. Place tes fenêtres et sélectionne tes profils, pages et rôles. Pour les navigateurs associés au cockpit, choisis un nom unique par appareil et fixe la page si nécessaire.
2. Dans **Studio → Mes vaisseaux**, nomme la configuration puis clique sur **Mémoriser**. Jusqu’à 16 configurations locales peuvent être conservées. Termine les modifications avant de mémoriser les postes.
3. **Rappeler** rouvre les fenêtres locales sur les moniteurs disponibles avec la dernière version de chaque profil enregistré. Les fenêtres supplémentaires restent ouvertes. Un moniteur absent ou un profil supprimé doit être reconfiguré.
4. Pour automatiser le rappel, choisis **Associer à** quand le modèle est détecté. Une seule disposition est associée à un modèle à la fois. À la prochaine entrée, les profils et pages indiqués, la luminosité, la teinte et l’intensité des effets sont rappelés. Le rappel attend la fin de l’édition. **Dissocier** conserve la disposition et désactive son rappel automatique.
5. Le rappel ne lance aucun partage et verrouille les commandes réseau. Les navigateurs doivent déjà être connectés, approuvés et identifiables par un nom unique. Le format, la cadence, la qualité, le cockpit et la page imposée ou libre sont rappelés. Contrôle les écrans avant de réautoriser une commande.

Dans **Cockpit**, choisis **Cockpit 1** puis **Ouvrir Lira Deck**. Recommence avec
**Cockpit 2** pour ouvrir une deuxième fenêtre. Chaque numéro ouvre ou rappelle
une fenêtre indépendante, jusqu’à huit. Lira répartit les fenêtres sur les écrans
secondaires disponibles. Tu peux aussi les déplacer, puis utiliser **F11** ou le
bouton plein écran. **Échap** quitte le plein écran.

- Dans le **Studio**, déplace un bouton ou un HUD avec le doigt ou la souris. Tire
  la poignée en bas à droite pour le redimensionner. **Replacer** rétablit les
  positions et tailles de la page en conservant les affectations.
- **Dupliquer** crée une page à partir de la page active, jusqu’à 24 par cockpit.
  Donne-lui un nom et masque les éléments inutiles. Le menu **Élément** permet de
  retrouver un bouton masqué ou recouvert. Chaque page accepte jusqu’à 96 boutons et
  96 instruments ou décors. **Enregistrer** valide les changements de toutes
  les pages. **Annuler** restaure la dernière disposition enregistrée.
- Le PC de jeu conserve les dispositions par numéro de cockpit. Dans **Cockpit → Écrans et réseau**, démarre un partage avec cockpit et confirme chaque écran. Choisis un numéro de cockpit pour chacun, puis **Fixer la page** si nécessaire. Changer de cockpit remet la navigation en mode libre et retire l’autorisation des commandes de cet appareil. Un partage limité aux jauges reste limité aux jauges. **Navigation libre** lui rend le choix de la page. **Immersion** masque la barre du navigateur Lira Deck. **☰** la rétablit.
- La miniature présente la dernière image envoyée. Le délai réseau est indicatif. Choisis le format du cockpit projeté (paysage 16:9, portrait 9:16 ou ultralarge 21:9). Les jauges seules restent au format paysage. Le mode **Économique** réduit la résolution et la qualité JPEG. Le mode **Automatique** passe en économique à 8 images/s maximum après quatre mesures lissées au-dessus de 160 ms. Il rétablit la qualité standard et la cadence choisie après douze mesures sous 85 ms. L’indicateur de chaque écran montre la latence et le nombre d’images effectivement dessinées par seconde. Une image inchangée peut faire baisser ce compteur. Essaie 8 ou 12 images/s si le réseau sature. Le réglage 16 images/s fixe une limite supérieure, sans garantir la cadence.
- Sur l’appareil distant, **Écran** ouvre les préférences du navigateur. Donne un nom au poste, règle la teinte et la luminosité, et sélectionne les jauges, une page ou la dernière page utilisée. Une page imposée par le PC reste prioritaire. Seules les demandes d’image sont relancées après une interruption. La lecture reprend tant que le PC reconnaît la session. Vérifie l’autorisation des boutons après une coupure.
  Le PC hôte retient la dernière page du profil. Les écrans distants gardent leur propre navigation et voient les modifications enregistrées dans le Studio.
- Pour vérifier les [mesures de bouclier](https://developers.robertsspaceindustries.com/sc/sdk/5.0.0/api/sc-game-telemetry-v1/messages/vehicleshields/), regarde **Cockpit → Poste de pilotage → Boucliers**. Lira indique le vaisseau, le total et le nombre de valeurs reçues du jeu. Le nombre de générateurs ne détermine pas celui des faces.
- Sur les écrans **Vaisseau** et **Boucliers**, une seule mesure donne **Bulle commune**. Dans **Studio → Vaisseau → Affichage d’une bulle unique**, choisis **Anneau** ou **4 arcs liés**. Ces quatre arcs partagent une seule mesure et évoluent ensemble.
- Avec deux ou quatre mesures, Lira affiche automatiquement les niveaux individuels, même si le total ne change pas. **AV** et **AR** indiquent l’avant et l’arrière, **G** et **D** la gauche et la droite. **Total seul** indique que le détail manque. Un tiret indique une valeur indisponible.
