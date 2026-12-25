// Voix de vaisseau : timbre Kokoro calculé sur ce PC, puis effet de cabine ou de radio.
export const shipVoices = {
  ordinateur: ['Ordinateur de bord', 'Nette, avec un léger écho de cabine'],
  intercom: ['Intercom', 'Comme une radio de vaisseau'],
  synthetique: ['Synthétique', 'La plus robotique'],
  doux: ['Vaisseau doux', 'Calme, avec un écho plus ample']
}
export const defaultShipVoice = 'ordinateur'
export const shipVoice = (id) => (Object.hasOwn(shipVoices, id ?? '') ? id : defaultShipVoice)

export const shipDownloadMB = 132
export const shipDiskMB = 175
