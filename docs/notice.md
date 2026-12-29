# LiraOS · notice avant installation

## Version 0.1.76 · Windows

LiraOS est un assistant personnel gratuit. Les services externes facultatifs (modèle de conversation, transcription, images, musique) ont leurs propres tarifs et leurs propres règles de conservation.

## Star Citizen

LiraOS ne lit pas la télémétrie du jeu et ne lui envoie aucune commande.

**Star Citizen** (facultatif) consulte le [Star Citizen Wiki](https://api.star-citizen.wiki), un site communautaire, et la [page d’état de RSI](https://status.robertsspaceindustries.com). Ces sites reçoivent le mot cherché et ton adresse IP, puis leur réponse est envoyée au fournisseur de conversation que tu as choisi. LiraOS est un projet de fan, sans lien avec Cloud Imperium.

**Star Fleet** (facultatif) relie LiraOS à l’outil de gestion de flotte de ta corporation, à l’adresse que tu saisis. À la connexion, tu choisis entre la lecture seule et les changements dans ton hangar et tes routes (ajouter, modifier, retirer). LiraOS affiche chaque changement et attend ta confirmation avant de l’envoyer. Une suppression est définitive. Il ne touche ni aux données des autres membres ni à la gestion de la corporation. Ton mot de passe part une fois vers ce serveur et n’est pas enregistré, la session est chiffrée avec les autres clés. Quand l’IA consulte Star Fleet, les vaisseaux, les pseudos des membres et les routes lus sont envoyés au fournisseur de conversation que tu as choisi. Les liens d’invitation, les e-mails et l’identité des membres masqués ne lui sont pas transmis.

Si tu as utilisé LiraOS 0.1.67 ou une version antérieure, des fichiers devenus inutiles peuvent rester dans son dossier de données : `lira-screens.json`, `lira-flight-log.json` et `sc-telemetry.bin` (phrase de télémétrie chiffrée par Windows, si tu l’avais mémorisée). Tu peux les supprimer, LiraOS fermé.

## Voix et micro

Dans **Réglages → Voix**, **Windows** lit le chat sur le PC. Seules les voix signalées comme locales sont sélectionnables. En cas d’indisponibilité, Lira ne bascule pas vers Edge. **Voix de vaisseau** calcule la voix sur ton PC, en français ou en anglais. Elle demande un seul téléchargement de 132 Mo depuis le [dépôt GitHub de LiraOS](https://github.com/Anthanaab/LiraOS/releases/tag/voix-kokoro-v1) (175 Mo sur le disque), supprimable au même endroit. Le texte lu ne quitte pas ton PC. Avec **Edge TTS**, Microsoft reçoit les textes lus et le nom de la voix. En cas de refus HTTP 403, Lira suspend les demandes de synthèse pendant une minute et peut lire le texte avec une voix locale de même langue.

**Réglages → Micro** détermine le service, le modèle et la langue de la dictée. Lira ne transcrit pas la voix sur le PC. Aucun service n’est choisi à ta place. Avec Groq, OpenAI, OpenRouter ou un service personnalisé, chaque prise est envoyée à ce service. OpenRouter utilise un modèle audio pour cette transcription. Annuler une prise déjà transmise ne retire pas l’audio envoyé. Ne dicte aucun secret.

Pour changer la touche micro, ouvre **Réglages → Micro → Modifier** et presse ta combinaison, le clic molette, un bouton latéral de la souris ou un bouton de joystick ou de manette. Le jeu reçoit toujours ce bouton : choisis-en un qu’il n’utilise pas. Vérifie que le raccourci est indiqué comme actif. Sous Windows, LiraOS lit directement l’état de cette touche ou de ce bouton et de ses modificateurs, car un jeu peut couper les raccourcis globaux. Les joysticks sont lus par DirectInput, en partage avec le jeu : tous pendant le choix du bouton, puis seulement l’appareil choisi. Un appareil débranché est repris dès qu’il est rebranché. Aucune autre touche n’est lue et aucun journal n’est enregistré. Depuis une autre page, la touche ouvre le Chat et lance l’écoute, sauf pendant que tu écris dans LiraOS. Si tu lances ton jeu en administrateur, lance aussi LiraOS en administrateur. Pour vérifier l’ensemble, choisis le **Micro utilisé**, appuie sur ta touche dans **Réglages → Micro** et parle : la barre montre ton niveau, puis le texte reconnu ou la raison de l’échec s’affiche. Cet essai n’envoie rien à l’IA.

Composants des voix de vaisseau : modèle [Kokoro 82M](https://huggingface.co/hexgrad/Kokoro-82M) et moteur [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) (licence Apache 2.0), prononciation par [eSpeak NG](https://github.com/espeak-ng/espeak-ng) (licence GPL v3, code source joint au [modèle téléchargé](https://github.com/Anthanaab/LiraOS/releases/tag/voix-kokoro-v1)). La voix française du modèle vient du corpus SIWIS (licence CC BY 4.0).

## Commandes du chat

Une commande ouvre une application ou une adresse, déclenche un outil configuré ou envoie un message. LiraOS n’envoie aucune frappe clavier. Les anciens raccourcis clavier sont retirés.

## Données et suppression

Les conversations, les personnages, les réglages et les images sont enregistrés sur ce PC. Les clés API y sont chiffrées avec ton compte Windows. Les messages sont envoyés au fournisseur de conversation que tu as choisi. Une image web citée dans une réponse n’est chargée qu’après ton clic, son site voit alors ton adresse IP. **L’export complet contient les clés en clair** : garde-le en lieu sûr. Pour tout effacer, ferme LiraOS et supprime son dossier de données après avoir sauvegardé ce que tu veux garder.

La bêta **Groupes** est retirée. Les anciennes conversations de groupe restent stockées localement et figurent dans l’export complet.

## Assistance et confidentialité

Le point de contact public est https://github.com/Anthanaab/LiraOS/issues. N’y publie aucune donnée personnelle, clé ou conversation privée.
