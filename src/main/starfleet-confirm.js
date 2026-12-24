// Texte de la fenêtre qui montre un changement Star Fleet avant son envoi.
const TEXT = {
  fr: {
    buttons: ['Annuler', 'Envoyer'],
    ship: 'Ajouter ce vaisseau à ton hangar Star Fleet ?',
    route: 'Enregistrer cette route dans Star Fleet ?',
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
    fields: {
      name: 'Ship', quantity: 'Quantity', acquired_via: 'Obtained', custom_name: 'Nickname', notes: 'Notes',
      commodity: 'Commodity', origin: 'From', destination: 'To', scu: 'SCU',
      buy_price: 'Buy (aUEC / SCU)', sell_price: 'Sell (aUEC / SCU)', visibility: 'Visible to'
    },
    values: { real: 'real money', ingame: 'bought in game', loaner: 'loaner', private: 'only you', corpo: 'your whole corporation' },
    announced: 'Star Fleet will also announce it on the corporation bot.'
  }
}

export function confirmText({ kind, details, announced }, language) {
  const text = TEXT[language === 'en' ? 'en' : 'fr']
  const coded = ['acquired_via', 'visibility']
  const lines = Object.entries(text.fields)
    .filter(([key]) => details[key] !== undefined && details[key] !== '')
    .map(([key, label]) => `${label}${language === 'en' ? ':' : ' :'} ${coded.includes(key) ? text.values[details[key]] : details[key]}`)
  if (announced) lines.push('', text.announced)
  return { message: text[kind], detail: lines.join('\n'), buttons: text.buttons }
}
