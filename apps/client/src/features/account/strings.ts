// Textes français — parcours A/B/E/F côté compte (C-01→C-06, C-23/24/28/30).
// Copie fidèle des maquettes ; espace de noms i18n « account ».

export const accountFr = {
  splash: {
    slogan: "Vos trajets, vos repères",
    version: "v1.0 · Libreville",
  },
  onboarding: {
    passer: "Passer",
    slide1Titre: "Des repères, pas d'adresses",
    slide1Texte:
      "Indiquez la pharmacie, l'école ou le marché le plus proche — le chauffeur vous trouve.",
    slide2Titre: "Un prix ferme, connu d'avance",
    slide2Texte:
      "Le montant annoncé avant la course est celui que vous payez. En espèces ou Airtel Money.",
    slide3Titre: "Légère sur vos données",
    slide3Texte:
      "Compteur de consommation intégré et mode éco — Teko roule aussi sur les petits forfaits.",
  },
  email: {
    titre: "Votre adresse e-mail",
    texte:
      "Votre compte Teko suit votre adresse e-mail — pas de mot de passe. Vous pourrez changer de numéro sans perdre votre compte.",
    label: "Adresse e-mail",
    placeholder: "vous@exemple.com",
    helper: "Un code à 6 chiffres vous sera envoyé par e-mail.",
    cta: "Recevoir le code",
    avecNumero: "Se connecter avec mon numéro",
    google: "Continuer avec Google",
    ou: "ou avec un code reçu par e-mail",
    googleIndisponible: "Connexion Google indisponible. Utilisez le code par e-mail.",
    googleRefus:
      "Connexion Google refusée. Votre adresse doit être invitée ; essayez le code par e-mail.",
    googleRetour: "Revenir à la connexion",
    erreurFormat: "Adresse e-mail invalide.",
    erreurEnvoi:
      "Code non envoyé. Vérifiez l'adresse ; l'essai est réservé aux personnes invitées.",
    erreurInvitation:
      "Cette adresse n'est pas encore invitée. Demandez à l'équipe Teko de l'ajouter, puis réessayez.",
  },
  phone: {
    titre: "Votre numéro",
    texte: "Votre compte Teko suit votre numéro de téléphone — pas de mot de passe.",
    label: "Numéro de téléphone",
    placeholder: "06 12 34 56",
    helper: "Un code de vérification vous sera envoyé par SMS.",
    cta: "Recevoir le code",
    plusAcces: "Je n'ai plus accès à mon numéro",
    erreurFormat: "Numéro incomplet — 8 chiffres attendus.",
  },
  otp: {
    titre: "Code de vérification",
    envoyeAu: "Envoyé par SMS au {{phone}}.",
    envoyeParEmail: "Envoyé par e-mail à {{email}}.",
    modifier: "Modifier",
    renvoyerDans: "Renvoyer le code dans {{s}} s",
    renvoyer: "Renvoyer le code",
    ou: "ou",
    repliEmail: "Recevoir le code par e-mail",
    erreurCode: "Code incorrect. Vérifiez et réessayez.",
  },
  profil: {
    titre: "Votre profil",
    texte: "Le chauffeur verra votre prénom et votre photo.",
    prenom: "Prénom",
    prenomPlaceholder: "Votre prénom",
    nom: "Nom",
    nomOptionnel: "· optionnel",
    nomPlaceholder: "Votre nom",
    email: "E-mail",
    emailPlaceholder: "vous@exemple.com",
    emailHelper: "Recommandé : permet de récupérer votre compte si vous perdez votre numéro.",
    telephone: "Numéro de téléphone",
    telephoneHelper:
      "Pour que le chauffeur puisse vous joindre. Vous pourrez le changer plus tard.",
    cta: "Continuer",
  },
  location: {
    titre: "Autour de vous",
    texte:
      "Teko utilise votre position pour trouver les repères proches et suggérer le meilleur point de rencontre avec votre chauffeur.",
    autoriser: "Autoriser la localisation",
    plusTard: "Plus tard",
    sans: "Sans localisation, choisissez simplement un repère. Modifiable à tout moment dans les réglages.",
  },
  hub: {
    secCompte: "Mon compte",
    secPreferences: "Préférences",
    secAide: "Aide",
    secSortie: "Sortie",
    modifierProfil: "Modifier le profil",
    reperes: "Mes repères proposés",
    reperesValides_one: "{{count}} validé",
    reperesValides_other: "{{count}} validés",
    courses: "Mes courses",
    donnees: "Données & mode éco",
    donneesValeur: "{{quantite}} ce mois",
    langue: "Langue",
    langueValeur: "Français",
    notifications: "Notifications",
    contacter: "Contacter Teko",
    contacterTexte:
      "Appel ou WhatsApp — les coordonnées seront communiquées au lancement à Libreville.",
    deconnecter: "Se déconnecter",
    deconnecterTitre: "Se déconnecter ?",
    deconnecterTexte: "Vous pourrez vous reconnecter à tout moment avec votre adresse e-mail.",
    supprimer: "Supprimer mon compte",
  },
  modifierProfil: {
    titre: "Modifier le profil",
    changerNumero: "Changer de numéro",
    changerNumeroTexte:
      "Actuel : {{phone}} — vérification par code sur l'ancien puis le nouveau numéro.",
    bientotTitre: "Bientôt",
    bientotTexte: "Le changement de numéro (parcours E) arrive dans une prochaine version.",
    enregistrer: "Enregistrer",
  },
  suppression: {
    titre: "Supprimer mon compte",
    intro: "Avant de partir, voici exactement ce qui se passera.",
    supprimeTitre: "Supprimé définitivement",
    supprime1: "Votre profil, votre photo et votre e-mail",
    supprime2: "Vos lieux et repères favoris",
    supprime3: "Votre historique de courses visible",
    conserveTitre: "Conservé anonymisé (obligation légale)",
    conserve1: "Les écritures financières des paiements passés",
    conserve2: "Des statistiques agrégées, sans votre identité",
    graceFort: "30 jours pour changer d'avis",
    graceTexte: " : reconnectez-vous avant le {{date}} et tout sera restauré à l'identique.",
    garder: "Garder mon compte",
    supprimerCta: "Supprimer mon compte",
    confirmTitre: "Supprimer votre compte ?",
    confirmTexte:
      "Votre compte sera désactivé immédiatement. Vous aurez 30 jours pour changer d'avis.",
    confirmCta: "Supprimer",
    erreurCourse:
      "Impossible pour l'instant : une course est en cours. Terminez-la puis réessayez.",
    desactiveTitre: "Compte désactivé",
    desactiveTexte:
      "Rétractation possible pendant 30 jours : reconnectez-vous avant le {{date}} et tout sera restauré à l'identique.",
    restaureTitre: "Compte restauré",
    restaureTexte:
      "Bon retour ! Votre demande de suppression est annulée : votre compte est restauré à l'identique.",
  },
} as const;
