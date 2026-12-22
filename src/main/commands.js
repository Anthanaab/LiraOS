// Ne pas réactiver de commandes obsolètes lors de l'import d'un ancien profil.
export function cleanSettings(settings) {
  // Les autorisations du cockpit ne sont jamais importées ni exportées.
  // L'ancien sélecteur de groupes partageait l'identifiant du personnage actif.
  // Les conversations existantes restent dans leur stockage séparé.
  delete settings.groups
  if (settings.personas?.[0]?.id && Array.isArray(settings.personas) &&
      !settings.personas.some(p => p?.id === settings.activePersonaId)) {
    settings.activePersonaId = settings.personas[0].id
  }
  delete settings.starCitizen
  delete settings.liraDeck
  delete settings.license
  delete settings.licensed
  delete settings.localApi // ancien serveur local, retiré
  settings.commands = Array.isArray(settings.commands)
    ? settings.commands.filter(command => voiceActionAllowed(command?.action))
    : []
  return settings
}

// SendKeys cible la fenêtre active, qui peut changer après vérification.
// Aucun envoi de touches, même en dehors d’une session de télémétrie.
export function voiceActionAllowed(action) {
  return ['text', 'url', 'app', 'tool'].includes(action?.type)
}

// Ne pas contourner le retrait des scripts via les associations de fichiers Windows.
export function canOpenPath(value) {
  return typeof value === 'string' && /\.(exe|pdf|txt|md|png|jpe?g|gif|webp|mp3|wav|flac|mp4|mkv|avi|docx|xlsx|pptx|odt|ods)$/i.test(value)
}
