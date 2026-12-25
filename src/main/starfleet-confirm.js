// Texte de la fenêtre qui montre un changement Star Fleet avant son envoi.
const TEXT = {
  fr: {
    buttons: ['Annuler', 'Envoyer'],
    ship: 'Ajouter ce vaisseau à ton hangar Star Fleet ?',
    route: 'Enregistrer cette route dans Star Fleet ?',
    updateShip: 'Modifier ce vaisseau dans ton hangar Star Fleet ?',
    removeShip: 'Retirer ce vaisseau de ton hangar Star Fleet ?',
    deleteRoute: 'Supprimer cette route de Star Fleet ?',
    remove: 'Supprimer',
    empty: 'vide',
    permanent: 'La suppression est définitive.',
    fields: {
      name: 'Vaisseau', quantity: 'Quantité', acquired_via: 'Obtention', custom_name: 'Surnom', notes: 'Notes',
      commodity: 'Marchandise', origin: 'Départ', destination: 'Arrivée', scu: 'SCU',
      buy_price: 'Achat (aUEC / SCU)', sell_price: 'Vente (aUEC / SCU)', visibility: 'Visible par'
    },
    values: { real: 'argent réel', ingame: 'acheté en jeu', loaner: 'prêté', private: 'toi seulement', corpo: 'toute ta corporation' },
    announced: 'Star Fleet l’annoncera aussi sur le bot de la corporation.'
  },
  en: {
    buttons: ['Cancel', 'Send'],
    ship: 'Add this ship to your Star Fleet hangar?',
    route: 'Save this route in Star Fleet?',
    updateShip: 'Change this ship in your Star Fleet hangar?',
    removeShip: 'Remove this ship from your Star Fleet hangar?',
    deleteRoute: 'Delete this route from Star Fleet?',
    remove: 'Delete',
    empty: 'empty',
    permanent: 'This cannot be undone.',
    fields: {
      name: 'Ship', quantity: 'Quantity', acquired_via: 'Obtained', custom_name: 'Nickname', notes: 'Notes',
      commodity: 'Commodity', origin: 'From', destination: 'To', scu: 'SCU',
      buy_price: 'Buy (aUEC / SCU)', sell_price: 'Sell (aUEC / SCU)', visibility: 'Visible to'
    },
    values: { real: 'real money', ingame: 'bought in game', loaner: 'loaner', private: 'only you', corpo: 'your whole corporation' },
    announced: 'Star Fleet will also announce it on the corporation bot.'
  }
}

// `before` : valeurs actuelles, affichées à côté des nouvelles (« 1 → 2 »).
export function confirmText({ kind, details, before, announced, permanent }, language) {
  const text = TEXT[language === 'en' ? 'en' : 'fr']
  const colon = language === 'en' ? ': ' : ' : '
  const show = (key, value) =>
    value === undefined || value === null || value === '' ? text.empty : text.values[value] && ['acquired_via', 'visibility'].includes(key) ? text.values[value] : value
  const lines = Object.entries(text.fields)
    .filter(([key]) => (before && key in before ? key in details : ![undefined, null, ''].includes(details[key])))
    .map(([key, label]) =>
      label + colon + (before && key in before ? `${show(key, before[key])} → ` : '') + show(key, details[key])
    )
  if (announced) lines.push('', text.announced)
  if (permanent) lines.push('', text.permanent)
  return {
    type: permanent ? 'warning' : 'question',
    message: text[kind],
    detail: lines.join('\n'),
    buttons: permanent ? [text.buttons[0], text.remove] : text.buttons
  }
}
