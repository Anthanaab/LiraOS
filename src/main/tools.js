// Registre d'outils exposés à l'IA (function calling).
// Deux sources : les outils UEX intégrés et les outils HTTP personnalisés.

import * as uex from './uex.js'
import * as starCitizen from './starcitizen.js'
import { starFleet } from './starfleet.js'
import * as spotify from './spotify.js'
import * as hue from './hue.js'
import * as ha from './ha.js'
import { generateImage } from './images.js'
import { tavilySearch } from './search.js'

// Outil de recherche web (Tavily). L'IA l'appelle pour des infos à jour.
function webSearchTool(settings) {
  return {
    name: 'web_search',
    description:
      "Recherche des informations À JOUR sur le web (actualités, événements récents, faits que tu ne connais pas ou dont tu n'es pas sûr, prix, météo, sorties…). Utilise-le dès que la question porte sur du récent ou du factuel vérifiable.",
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'La requête de recherche, concise et précise.' }
      },
      required: ['query']
    },
    execute: async ({ query }) => {
      const r = await tavilySearch(query, {
        apiKey: settings.webSearch?.apiKey,
        maxResults: settings.webSearch?.maxResults
      })
      return r
    }
  }
}

// Outil Spotify : l'IA contrôle la musique de l'utilisateur (compte Premium).
function spotifyTool() {
  return {
    name: 'spotify_control',
    description:
      "Contrôle la musique Spotify de l'utilisateur (compte Premium requis). Utilise-le quand on te demande de mettre, changer, mettre en pause ou régler la musique. Actions : 'search_play' (chercher ET lancer un titre/artiste/album/playlist — donne `query`), 'play' (reprendre), 'pause', 'next' (suivante), 'previous' (précédente), 'current' (ce qui joue actuellement), 'volume' (régler le volume, donne `volume` 0-100).",
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['search_play', 'play', 'pause', 'next', 'previous', 'current', 'volume'],
          description: "L'action à effectuer."
        },
        query: {
          type: 'string',
          description: "Pour 'search_play' : le nom du titre, artiste, album ou playlist à jouer (ex. « Daft Punk », « musique épique », « ma playlist chill »). Pour une playlist, donne juste son nom sans les mots « playlist »/« ma »."
        },
        type: {
          type: 'string',
          enum: ['track', 'artist', 'album', 'playlist'],
          description: "Pour 'search_play' : type de recherche. Mets 'playlist' dès que l'utilisateur parle d'une playlist (« joue ma playlist X », « lance la playlist Y »), 'artist' pour un artiste, 'album' pour un album, sinon 'track' (défaut)."
        },
        volume: {
          type: 'number',
          description: "Pour 'volume' : niveau de 0 à 100."
        }
      },
      required: ['action']
    },
    execute: async ({ action, query, type, volume }) => {
      try {
        switch (action) {
          case 'search_play':
            return await spotify.searchAndPlay(query, type)
          case 'play':
            return await spotify.play()
          case 'pause':
            return await spotify.pause()
          case 'next':
            return await spotify.next()
          case 'previous':
            return await spotify.previous()
          case 'current':
            return await spotify.current()
          case 'volume':
            return await spotify.setVolume(volume)
          default:
            return { error: `Action Spotify inconnue : ${action}` }
        }
      } catch (e) {
        return { error: e.message || String(e) }
      }
    }
  }
}

// Outil lumières connectées (Philips Hue). L'IA allume/colore/anime les lampes.
function lightsTool() {
  return {
    name: 'control_lights',
    description:
      "Contrôle les lumières connectées Philips Hue de l'utilisateur. action 'set' pour allumer/éteindre, changer la couleur, la luminosité ou lancer un effet. Exemple « mode alerte rouge » = color 'rouge' + effect 'flash'. action 'list' pour lister les lumières et pièces disponibles (sers-t'en si tu ne connais pas les noms exacts). `target` = nom d'une lampe ou d'une pièce, ou 'all' pour toutes.",
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['set', 'list'],
          description: "'set' pour agir sur les lumières, 'list' pour voir les lampes/pièces."
        },
        target: {
          type: 'string',
          description: "Nom de la lampe ou de la pièce à contrôler, ou 'all' pour toutes. Défaut : all."
        },
        on: { type: 'boolean', description: 'Allumer (true) ou éteindre (false).' },
        brightness: { type: 'number', description: 'Luminosité de 0 à 100.' },
        color: {
          type: 'string',
          description: "Couleur : un nom (rouge, bleu, vert, blanc, chaud, froid…) ou un code hex (#ff0000)."
        },
        effect: {
          type: 'string',
          enum: ['none', 'flash', 'colorloop'],
          description: "'flash' = clignote (alerte), 'colorloop' = cycle de couleurs, 'none' = arrêter l'effet."
        }
      },
      required: ['action']
    },
    execute: async ({ action, target, on, brightness, color, effect }) => {
      try {
        if (action === 'list') return await hue.listAll()
        return await hue.setLights({ target, on, brightness, color, effect })
      } catch (e) {
        return { error: e.message || String(e) }
      }
    }
  }
}

// Outil Home Assistant : contrôle de toute la domotique de l'utilisateur.
function homeAssistantTool() {
  return {
    name: 'home_assistant',
    description:
      "Contrôle la domotique Home Assistant de l'utilisateur (lumières, prises, scènes, volets, chauffage, médias…). action 'control' = allumer/éteindre/régler une entité (donne `target` = nom de l'appareil/pièce, `on` true/false, et pour les lampes `brightness` 0-100 et `color`). action 'scene' = activer une scène (`target` = nom de la scène, ex. « mode cinéma »). action 'list' = lister les appareils disponibles (sers-t'en si tu ne connais pas les noms). action 'state' = voir l'état d'une entité. action 'service' = appel avancé (`domain`, `service`, `data`).",
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['control', 'scene', 'list', 'state', 'service'],
          description: "L'action à effectuer."
        },
        target: {
          type: 'string',
          description: "Nom de l'appareil, de la pièce, de la scène, ou entity_id à viser."
        },
        on: { type: 'boolean', description: 'Allumer (true) ou éteindre (false).' },
        toggle: { type: 'boolean', description: "Basculer l'état (inverse on/off)." },
        brightness: { type: 'number', description: 'Pour une lampe : luminosité 0 à 100.' },
        color: { type: 'string', description: 'Pour une lampe : nom de couleur ou code hex.' },
        domain: { type: 'string', description: "Pour 'list' (filtre) ou 'service' (ex. 'light')." },
        service: { type: 'string', description: "Pour 'service' : nom du service (ex. 'turn_on')." },
        data: { type: 'object', description: "Pour 'service' : paramètres bruts du service." }
      },
      required: ['action']
    },
    execute: async ({ action, target, on, toggle, brightness, color, domain, service, data }) => {
      try {
        switch (action) {
          case 'control':
            return await ha.control({ target, on, toggle, brightness, color })
          case 'scene':
            return await ha.activateScene(target)
          case 'list':
            return await ha.listEntities({ domain, query: target })
          case 'state':
            return await ha.getState(target)
          case 'service':
            return await ha.callService({ domain, service, target, data })
          default:
            return { error: `Action Home Assistant inconnue : ${action}` }
        }
      } catch (e) {
        return { error: e.message || String(e) }
      }
    }
  }
}

// ---- Outils UEX intégrés ----
function uexTools(settings) {
  const apiKey = settings.uex?.apiKey || ''
  return [
    {
      name: 'uex_ship_specs',
      description:
        "Spécifications d'un vaisseau Star Citizen (capacité cargo en SCU, équipage, taille, rôles). Fournir le nom du vaisseau.",
      parameters: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Nom du vaisseau, ex. "Caterpillar"' }
        },
        required: ['name']
      },
      execute: (args) => uex.shipSpecs(args, apiKey)
    },
    {
      name: 'uex_commodity_prices',
      description:
        "Meilleurs prix d'achat et de vente d'une commodité Star Citizen, par terminal (données UEX temps réel).",
      parameters: {
        type: 'object',
        properties: {
          commodity: { type: 'string', description: 'Nom de la commodité, ex. "Laranite"' }
        },
        required: ['commodity']
      },
      execute: (args) => uex.commodityPrices(args, apiKey)
    },
    {
      name: 'uex_trade_routes',
      description:
        "Meilleures routes commerciales rentables pour une commodité (origine, destination, marge, profit par trajet).",
      parameters: {
        type: 'object',
        properties: {
          commodity: { type: 'string', description: 'Nom de la commodité à transporter' },
          limit: { type: 'number', description: 'Nombre de routes à retourner (défaut 5, max 10)' }
        },
        required: ['commodity']
      },
      execute: (args) => uex.tradeRoutes(args, apiKey)
    }
  ]
}

// ---- Outils Star Citizen (Star Citizen Wiki, actus et état des serveurs) ----
function starCitizenTools(lang) {
  const text = (description) => ({ type: 'string', description })
  const tool = (name, description, properties, run, required = []) => ({
    name,
    description,
    parameters: { type: 'object', properties, required },
    execute: (args) => run(args, lang)
  })
  return [
    tool(
      'sc_ship',
      "Fiche d'un vaisseau ou véhicule Star Citizen : rôle, équipage, cargo, dimensions, vitesse, bouclier, armes, prix et lieux d'achat ou de location en jeu. Pour comparer, appelle-le une fois par vaisseau. Si le nom est vague (« Cutlass »), précise le modèle choisi et cite `other_models`. Le Wiki peut être en retard sur le jeu : `game_version` donne sa version.",
      { name: text('Nom du modèle, ex. "Cutlass Black".') },
      starCitizen.ship,
      ['name']
    ),
    tool(
      'sc_item',
      "Fiche d'un objet Star Citizen (arme, armure, composant de vaisseau, équipement) : taille, grade, description et lieux d'achat en jeu.",
      { name: text('Nom de l\'objet en anglais, ex. "Omnisky III".') },
      starCitizen.item,
      ['name']
    ),
    tool(
      'sc_missions',
      'Missions de Star Citizen : donneur, récompense, légalité, combat et systèmes. Tous les critères sont facultatifs.',
      {
        query: text('Mot anglais à chercher dans le titre ou la description.'),
        system: { type: 'string', enum: ['Stanton', 'Pyro', 'Nyx'], description: 'Système stellaire.' },
        type: {
          type: 'string',
          enum: ['Bounty Hunter', 'Hauling', 'Mining', 'Salvage', 'Security', 'Assassination', 'Investigation', 'Recovery', 'Other'],
          description: 'Type de mission.'
        },
        illegal: { type: 'boolean', description: 'true = illégales seulement, false = légales seulement.' },
        limit: { type: 'number', description: 'Nombre de missions (défaut 8, max 15).' }
      },
      starCitizen.missions
    ),
    tool(
      'sc_place',
      "Fiche d'un lieu de Star Citizen (planète, lune, station, avant-poste, ville) : système, description, services et juridiction. Pour un système entier, préfère sc_lore.",
      { name: text('Nom du lieu, ex. "Daymar".') },
      starCitizen.place,
      ['name']
    ),
    tool(
      'sc_lore',
      "Article de la Galactapedia officielle sur l'univers de Star Citizen : espèces, entreprises, personnages, histoire, systèmes.",
      { subject: text('Sujet en anglais, un ou deux mots, ex. "Banu".') },
      starCitizen.lore,
      ['subject']
    ),
    tool(
      'sc_news',
      "Dernières annonces officielles de Star Citizen (Comm-Link). Résume-les dans la langue de l'utilisateur.",
      { limit: { type: 'number', description: "Nombre d'annonces (défaut 5, max 10)." } },
      starCitizen.news
    ),
    tool(
      'sc_server_status',
      'État officiel des serveurs de Star Citizen en ce moment (panne, maintenance) et derniers incidents.',
      {},
      starCitizen.serverStatus
    )
  ]
}

// ---- Outils Star Fleet (flotte de la corporation et commerce UEX) ----
// `write` : changements autorisés. L'app demande elle-même confirmation avant l'envoi.
function starFleetTools(write) {
  const text = (description) => ({ type: 'string', description })
  const number = (description) => ({ type: 'number', description })
  const role = text('Catégorie : Combat, Industrie, Cargo, Exploration, Support ou Autres.')
  const manufacturer = text('Constructeur exact, ex. "Drake Interplanetary".')
  const tool = (name, description, properties, execute, required = []) => ({
    name,
    description,
    parameters: { type: 'object', properties, required },
    execute
  })
  return [
    tool(
      'starfleet_fleet',
      "Vaisseaux possédés dans Star Fleet, avec leurs propriétaires et quantités. scope 'corp' = flotte de la corporation (« qui a un Hercules ? », « combien de vaisseaux avons-nous ? »), 'mine' = hangar de l'utilisateur. Ne dit PAS qui est en ligne ou disponible.",
      {
        scope: { type: 'string', enum: ['corp', 'mine'], description: "'corp' (défaut) ou 'mine'." },
        query: text('Modèle, constructeur, rôle ou pseudo du propriétaire.'),
        role,
        manufacturer,
        acquired: { type: 'string', enum: ['real', 'ingame', 'loaner'], description: 'Acheté en argent réel, acheté en jeu ou prêté.' },
        min_scu: number('Capacité cargo minimale, en SCU.')
      },
      (args) => starFleet.fleet(args)
    ),
    tool(
      'starfleet_ships',
      "Catalogue des vaisseaux Star Citizen : constructeur, rôle, taille, cargo en SCU, état de sortie, et nombre possédé par l'utilisateur et sa corporation.",
      {
        query: text('Nom du vaisseau, ex. "Caterpillar".'),
        role,
        manufacturer,
        size: text('Taille exacte : Small, Medium, Large ou Capital.'),
        min_scu: number('Capacité cargo minimale, en SCU.'),
        max_scu: number('Capacité cargo maximale, en SCU.'),
        owned: { type: 'string', enum: ['all', 'mine', 'corp'], description: "Tout le catalogue (défaut), les siens ou ceux de la corporation." },
        sort: { type: 'string', enum: ['name_asc', 'scu_desc', 'owned_desc', 'manufacturer_asc'], description: 'Ordre des résultats.' }
      },
      (args) => starFleet.ships(args)
    ),
    tool(
      'starfleet_corporation',
      "Présentation de la corporation de l'utilisateur : membres, rôles et totaux de la flotte. Un membre « Masqué » a choisi de rester anonyme.",
      {},
      () => starFleet.corporation()
    ),
    tool(
      'starfleet_commodity_prices',
      "Meilleurs prix d'achat et de vente d'une commodité Star Citizen et meilleures routes pour elle (données UEX).",
      {
        commodity: text('Nom de la commodité, ex. "Laranite".'),
        scu: number('Capacité cargo du vaisseau, en SCU (défaut 96).')
      },
      (args) => starFleet.prices(args),
      ['commodity']
    ),
    tool(
      'starfleet_trade_routes',
      'Routes commerciales les plus rentables, toutes commodités confondues, selon le cargo et le budget (données UEX).',
      {
        scu: number('Capacité cargo du vaisseau, en SCU (défaut 96).'),
        budget: number('Budget en aUEC. Absent = sans limite.'),
        system: text('Système, ex. "Stanton" ou "Pyro".'),
        illegal: { type: 'boolean', description: 'Inclure les marchandises illégales (défaut : non).' },
        limit: number('Nombre de routes (défaut 5, max 10).')
      },
      (args) => starFleet.routes(args)
    ),
    tool(
      'starfleet_saved_routes',
      "Routes commerciales enregistrées dans Star Fleet par l'utilisateur et sa corporation.",
      { scope: { type: 'string', enum: ['all', 'private', 'corpo'], description: 'Toutes (défaut), personnelles ou de la corporation.' } },
      (args) => starFleet.savedRoutes(args)
    ),
    ...(write ? starFleetChanges({ tool, text, number }) : [])
  ]
}

function starFleetChanges({ tool, text, number }) {
  const which = {
    ship: text('Modèle ou surnom actuel du vaisseau.'),
    current_acquired: { type: 'string', enum: ['real', 'ingame', 'loaner'], description: 'Obtention actuelle, pour choisir entre plusieurs lignes.' },
    current_nickname: text('Surnom actuel, pour choisir entre plusieurs lignes.')
  }
  return [
    tool(
      'starfleet_add_ship',
      "Ajoute un vaisseau au hangar Star Fleet de l'utilisateur, seulement s'il le demande. LiraOS lui affiche une fenêtre de confirmation : n'annonce l'ajout que si le résultat est ok.",
      {
        ship: text('Nom exact du modèle, ex. "Cutlass Black".'),
        acquired: { type: 'string', enum: ['real', 'ingame', 'loaner'], description: "Argent réel, acheté en jeu ou prêté. Demande-le s'il ne l'a pas dit." },
        quantity: number('Nombre, de 1 à 99 (défaut 1).'),
        custom_name: text('Surnom du vaisseau, facultatif.'),
        notes: text('Notes, facultatif.')
      },
      (args) => starFleet.addShip(args),
      ['ship', 'acquired']
    ),
    tool(
      'starfleet_save_route',
      "Enregistre une route commerciale dans Star Fleet, seulement si l'utilisateur le demande. LiraOS lui affiche une fenêtre de confirmation : n'annonce l'enregistrement que si le résultat est ok.",
      {
        origin: text('Terminal de départ.'),
        destination: text("Terminal d'arrivée."),
        commodity: text('Marchandise.'),
        buy_price: number("Prix d'achat par SCU, en aUEC."),
        sell_price: number('Prix de vente par SCU, en aUEC.'),
        scu: number('Quantité transportée, en SCU.'),
        visibility: { type: 'string', enum: ['private', 'corpo'], description: "'private' (défaut), ou 'corpo' seulement s'il demande de la partager avec la corporation." },
        notes: text('Notes, facultatif.')
      },
      (args) => starFleet.saveRoute(args),
      ['origin', 'destination', 'commodity']
    ),
    tool(
      'starfleet_update_ship',
      "Modifie un vaisseau du hangar de l'utilisateur, seulement s'il le demande : quantité, obtention, surnom ou notes. Sert aussi à en retirer une partie (« enlève un de mes 3 Cutlass » = quantity 2). Fenêtre de confirmation : n'annonce le changement que si le résultat est ok.",
      {
        ...which,
        quantity: number('Nouvelle quantité totale, de 1 à 99.'),
        acquired: { type: 'string', enum: ['real', 'ingame', 'loaner'], description: 'Nouvelle obtention.' },
        custom_name: text('Nouveau surnom. Vide pour l’effacer.'),
        notes: text('Nouvelles notes, qui remplacent les anciennes. Vide pour les effacer.')
      },
      (args) => starFleet.updateShip(args),
      ['ship']
    ),
    tool(
      'starfleet_remove_ship',
      "Retire définitivement un vaisseau du hangar de l'utilisateur, avec toute sa quantité, seulement s'il le demande. Fenêtre de confirmation : n'annonce le retrait que si le résultat est ok.",
      which,
      (args) => starFleet.removeShip(args),
      ['ship']
    ),
    tool(
      'starfleet_delete_route',
      "Supprime définitivement une route enregistrée par l'utilisateur, seulement s'il le demande. Les routes des autres membres sont hors d'atteinte. Fenêtre de confirmation : n'annonce la suppression que si le résultat est ok.",
      { commodity: text('Marchandise de la route.'), origin: text('Départ.'), destination: text('Arrivée.') },
      (args) => starFleet.deleteRoute(args)
    )
  ]
}

// ---- Outils HTTP personnalisés (définis par l'utilisateur) ----
function buildParamsSchema(params = []) {
  const properties = {}
  const required = []
  for (const p of params) {
    if (!p.name) continue
    properties[p.name] = {
      type: p.type || 'string',
      description: p.description || ''
    }
    if (p.required) required.push(p.name)
  }
  return { type: 'object', properties, required }
}

async function executeHttp(def, args) {
  let url = def.url
  const query = []
  const bodyObj = {}
  const headers = {}
  for (const h of def.headers || []) {
    if (h.key) headers[h.key] = h.value
  }
  for (const p of def.params || []) {
    const val = args[p.name]
    if (val === undefined || val === null || val === '') continue
    const loc = p.location || 'query'
    if (loc === 'path') url = url.replaceAll(`{${p.name}}`, encodeURIComponent(val))
    else if (loc === 'query') query.push(`${encodeURIComponent(p.name)}=${encodeURIComponent(val)}`)
    else if (loc === 'header') headers[p.name] = String(val)
    else bodyObj[p.name] = val // body
  }
  if (query.length) url += (url.includes('?') ? '&' : '?') + query.join('&')

  const method = (def.method || 'GET').toUpperCase()
  const opts = { method, headers }
  if (method !== 'GET' && method !== 'DELETE' && Object.keys(bodyObj).length) {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json'
    opts.body = JSON.stringify(bodyObj)
  }

  const res = await fetch(url, opts)
  const text = await res.text()
  let data
  try {
    data = JSON.parse(text)
  } catch {
    data = text
  }
  if (!res.ok) return { error: `HTTP ${res.status}`, data }
  return data
}

function httpTool(def) {
  return {
    name: def.name,
    description: def.description || '',
    parameters: buildParamsSchema(def.params),
    execute: (args) => executeHttp(def, args)
  }
}

// Outil de génération d'image. `onImage(dataUrl, prompt)` envoie l'image à
// l'UI ; le résultat renvoyé à l'IA reste court (l'image ne pollue pas le contexte).
function imageTool(settings, onImage) {
  return {
    name: 'generate_image',
    description:
      "Génère une image et l'affiche à l'utilisateur. APPELLE TOUJOURS cet outil quand l'utilisateur demande de voir, montrer, générer, dessiner ou faire une image, une photo, un portrait, un rendu ou un visuel. N'affirme JAMAIS avoir montré/généré une image sans avoir réellement appelé cet outil.",
    parameters: {
      type: 'object',
      properties: {
        prompt: {
          type: 'string',
          description: "Description détaillée de l'image à générer (de préférence en anglais)."
        }
      },
      required: ['prompt']
    },
    execute: async ({ prompt }) => {
      const dataUrl = await generateImage(prompt, settings)
      onImage?.(dataUrl, prompt)
      return { ok: true, note: "Image générée et affichée à l'utilisateur." }
    }
  }
}

// Construit la liste d'outils actifs + un dispatcher pour les exécuter.
export function buildTools(settings, { onImage } = {}) {
  const list = []
  if (settings.uex?.enabled) list.push(...uexTools(settings))
  if (settings.starCitizenWiki?.enabled) list.push(...starCitizenTools(settings.language))
  if (settings.starFleet?.enabled && settings.starFleet?.accessToken) list.push(...starFleetTools(settings.starFleet.write))
  if (settings.webSearch?.enabled) list.push(webSearchTool(settings))
  // Outil proposé dès que Spotify est activé : s'il n'est pas connecté, l'outil
  // renvoie une erreur claire (« Spotify non connecté ») plutôt que rien.
  if (settings.spotify?.enabled) list.push(spotifyTool())
  if (settings.hue?.enabled && settings.hue?.username) list.push(lightsTool())
  if (settings.homeAssistant?.enabled && settings.homeAssistant?.url && settings.homeAssistant?.token)
    list.push(homeAssistantTool())
  if (settings.image?.enabled) list.push(imageTool(settings, onImage))
  for (const def of settings.tools || []) {
    if (def.enabled && def.name && def.url) list.push(httpTool(def))
  }

  const byName = new Map(list.map((t) => [t.name, t]))
  return {
    schemas: list.map(({ name, description, parameters }) => ({ name, description, parameters })),
    dispatch: async (name, args) => {
      const t = byName.get(name)
      if (!t) return { error: `Outil inconnu : ${name}` }
      return t.execute(args || {})
    }
  }
}
