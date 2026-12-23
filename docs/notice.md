# LiraOS · notice avant installation

## Version 0.1.70 · Windows

LiraOS est un assistant personnel gratuit. Les services externes facultatifs (modèle de conversation, transcription, images, musique) ont leurs propres tarifs et leurs propres règles de conservation.

## Star Citizen

LiraOS ne lit pas la télémétrie du jeu et ne lui envoie aucune commande.

Si tu as utilisé LiraOS 0.1.67 ou une version antérieure, des fichiers devenus inutiles peuvent rester dans son dossier de données : `lira-screens.json`, `lira-flight-log.json` et `sc-telemetry.bin` (phrase de télémétrie chiffrée par Windows, si tu l’avais mémorisée). Tu peux les supprimer, LiraOS fermé.

## Voix et micro

Dans **Réglages → Voix**, **Windows** lit le chat sur le PC. Seules les voix signalées comme locales sont sélectionnables. En cas d’indisponibilité, Lira ne bascule pas vers Edge. Avec **Edge TTS**, Microsoft reçoit les textes lus et le nom de la voix. En cas de refus HTTP 403, Lira suspend les demandes de synthèse pendant une minute et peut lire le texte avec une voix locale de même langue.

**Réglages → Micro** détermine le service, le modèle et la langue de la dictée. Lira ne transcrit pas la voix sur le PC. Aucun service n’est choisi à ta place. Avec Groq, OpenAI, OpenRouter ou un service personnalisé, chaque prise est envoyée à ce service. OpenRouter utilise un modèle audio pour cette transcription. Annuler une prise déjà transmise ne retire pas l’audio envoyé. Ne dicte aucun secret.

Pour changer la touche micro, ouvre **Réglages → Micro → Modifier** et presse ta combinaison. Vérifie que le raccourci est indiqué comme actif. En mode **Maintien**, Lira vérifie sous Windows si la touche principale de ce raccourci reste enfoncée après son activation. Aucun journal de touches n’est enregistré.

## Commandes du chat

Une commande ouvre une application ou une adresse, déclenche un outil configuré ou envoie un message. LiraOS n’envoie aucune frappe clavier. Les anciens raccourcis clavier sont retirés.

## Données et suppression

Les conversations, les personnages, les réglages et les images sont enregistrés sur ce PC. Les clés API y sont chiffrées avec ton compte Windows. Les messages sont envoyés au fournisseur de conversation que tu as choisi. Une image web citée dans une réponse n’est chargée qu’après ton clic, son site voit alors ton adresse IP. **L’export complet contient les clés en clair** : garde-le en lieu sûr. Pour tout effacer, ferme LiraOS et supprime son dossier de données après avoir sauvegardé ce que tu veux garder.

La bêta **Groupes** est retirée. Les anciennes conversations de groupe restent stockées localement et figurent dans l’export complet.

## Assistance et confidentialité

Le point de contact public est https://github.com/Anthanaab/LiraOS/issues. N’y publie aucune donnée personnelle, clé ou conversation privée.
