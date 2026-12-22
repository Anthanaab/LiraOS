// Écran réseau réservé à la simulation tant que CIG/RSI n’a pas confirmé son usage en jeu.
// Avec l’accord de CIG, passer cette seule valeur à true rétablit les mesures et les
// commandes réelles (adapter aussi le premier test de test/network.test.js).
// Voir « Question à clarifier avec CIG » dans docs/cockpit-local.md.
export const NETWORK_LIVE = false

// Point de passage unique entre la session de jeu et le serveur réseau.
export function networkGate(session, live = NETWORK_LIVE) {
  const allowed = () => live || session.snapshot().simulation === true
  return {
    live,
    // La source actuelle peut-elle alimenter un écran réseau ?
    allowed,
    // Des mesures partageables arrivent-elles en ce moment ?
    active: () => allowed() && session.snapshot().status === 'Flux actif',
    // Autorisation de commande transmise aux navigateurs, toujours nulle sans accord.
    remote: () => (live ? session.remote() : null)
  }
}
