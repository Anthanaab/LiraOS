// Icônes SVG "line art" style HUD cockpit spatial. Strokes fins,
// couleur héritée (currentColor) pour s'adapter à l'état actif/inactif.

const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round'
}

// Logo : réticule en losange avec noyau (vaisseau / viseur de cockpit).
export function LogoMark({ size = 26 }) {
  return (
    <svg width={size} height={size} {...base}>
      <path d="M12 2.5 20 12l-8 9.5L4 12l8-9.5Z" />
      <path d="M12 7.5 16 12l-4 4.5L8 12l4-4.5Z" opacity="0.5" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  )
}

// Chat : transmission / comms (bulle avec onde de signal).
export function IconComms({ size = 22 }) {
  return (
    <svg width={size} height={size} {...base}>
      <path d="M20 11.5a7.5 7.5 0 0 1-10.9 6.7L4 19.5l1.3-4.2A7.5 7.5 0 1 1 20 11.5Z" />
      <path d="M9 11.5h.01M12 11.5h.01M15 11.5h.01" />
    </svg>
  )
}

// Personnages : casque de pilote / astronaute avec visière.
export function IconHelmet({ size = 22 }) {
  return (
    <svg width={size} height={size} {...base}>
      <circle cx="12" cy="11" r="8" />
      <path d="M6.6 11a5.4 5.4 0 0 1 10.8 0c0 1.6-2.4 2.7-5.4 2.7S6.6 12.6 6.6 11Z" />
      <path d="M9 18.6h6" />
    </svg>
  )
}

// Outils : module hexagonal avec noyau (intégration / connecteur).
export function IconModule({ size = 22 }) {
  return (
    <svg width={size} height={size} {...base}>
      <path d="M12 2.8 19.5 7v10L12 21.2 4.5 17V7L12 2.8Z" />
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.8V7M12 17v4.2M4.5 7l3.3 2M16.2 15l3.3 2M19.5 7l-3.3 2M7.8 15 4.5 17" opacity="0.5" />
    </svg>
  )
}

// Commandes : déclencheur / éclair (action rapide).
export function IconBolt({ size = 22 }) {
  return (
    <svg width={size} height={size} {...base}>
      <path d="M13.5 2.5 5 13h6l-1.5 8.5L18 11h-6l1.5-8.5Z" />
    </svg>
  )
}

// Avancé : chevrons de code / regex.
export function IconCode({ size = 22 }) {
  return (
    <svg width={size} height={size} {...base}>
      <path d="M8.5 8 4.5 12l4 4M15.5 8l4 4-4 4M13.5 6l-3 12" />
    </svg>
  )
}

// Lore : base de données / archives (livre-mémoire).
export function IconLore({ size = 22 }) {
  return (
    <svg width={size} height={size} {...base}>
      <path d="M5 4.5h9a2.5 2.5 0 0 1 2.5 2.5v12.5H7.5A2.5 2.5 0 0 1 5 17V4.5Z" />
      <path d="M16.5 19.5H8a2.5 2.5 0 0 0-2.5 2.5" opacity="0.5" />
      <path d="M8.5 8.5h5M8.5 11.5h5" />
    </svg>
  )
}

// Galerie : cadre photo avec montagne + soleil (images générées).
export function IconGallery({ size = 22 }) {
  return (
    <svg width={size} height={size} {...base}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
      <circle cx="8.5" cy="9" r="1.4" />
      <path d="m4 17 4.5-4.5L12 16l3-3 5 5" />
    </svg>
  )
}

// Réglages : panneau de contrôle (curseurs / sliders).
export function IconSliders({ size = 22 }) {
  return (
    <svg width={size} height={size} {...base}>
      <path d="M4 7h8M17 7h3" />
      <circle cx="14.5" cy="7" r="2.2" />
      <path d="M4 17h3M12 17h8" />
      <circle cx="9.5" cy="17" r="2.2" />
    </svg>
  )
}
