# Ce qu’il reste à configurer — lots R1 à R5

Rédigé le 23 novembre 2026, complété le 24 par le contrôle sur téléphone (section 6), après le développement des six suggestions de l’essai du 20 novembre ([plan](21-plan-retours-essai-20-novembre.md)). **Déployé sur le VPS le 29 novembre 2026**, APK publiés sur le portail : le compte rendu est dans la [notice d’exploitation](12-exploitation-alpha-vps.md#déploiement-des-lots-r1-à-r5--29-novembre-2026). Ce document liste ce que le porteur doit fournir ou décider, puis ce qui se règle ensuite sur le VPS et dans la console.

Aucun secret ne s’écrit dans le dépôt : les identifiants vont dans le coffre Infisical du porteur (décision du 29 novembre, [règles d’ingénierie](../architecture/10-regles-ingenierie.md)) ou, à défaut, dans les fichiers privés de `.local/`.

## 1. À fournir par le porteur

| N° | Élément | Pour quoi | Où il sera rangé |
| --- | --- | --- | --- |
| 1 | **Relais SMTP** : hôte, port, identifiant, mot de passe, adresse d’expédition (par exemple `ne-pas-repondre@tekomove.com`) | Envoyer le code à 6 chiffres. Sans lui, aucun compte par e-mail ne peut s’ouvrir. | Coffre Infisical, projet « Teko », environnement `staging` : `TEKO_SMTP_HOST`, `TEKO_SMTP_PORT`, `TEKO_SMTP_USER`, `TEKO_SMTP_PASS`, `TEKO_SMTP_SENDER`. Relais retenu : Resend |
| 2 | **Enregistrements DNS d’expédition** (SPF, DKIM) demandés par le relais, sur `tekomove.com` | Éviter que le code arrive en indésirables | Chez le registraire du domaine |
| 3 | **Client OAuth Google de type « application Web »** : identifiant et secret, avec l’adresse de retour `https://alpha.tekomove.com/auth/v1/callback` autorisée | Bouton « Continuer avec Google » | Coffre Infisical, même environnement : `TEKO_GOOGLE_CLIENT_ID`, `TEKO_GOOGLE_SECRET` |
| 4 | **Adresse e-mail de l’administrateur principal** (fournie le 29 novembre) et **mot de passe de la passerelle** pour l’accès `superadmin` à la console | Compte d’équipe du porteur, connecté par code reçu par e-mail. Les 17 comptes existants sont des comptes d’essai pré-créés : ils ne sont rattachés à aucune adresse et seront supprimés plus tard, sur accord | Coffre Infisical : `TEKO_ADMIN_EMAIL` ; mot de passe choisi par le porteur au déploiement, jamais écrit |
| 5 | **Adresses à inviter** : les testeurs s’inscrivent eux-mêmes dans l’app, sur invitation (décision du 29 novembre) | Seule une adresse invitée peut ouvrir un compte | Saisies par le porteur dans la console, Utilisateurs → Invitations alpha ; aucune liste à transmettre |
| 6 | **Avis du cabinet juridique** sur la livraison : responsabilité, valeur maximale, objets interdits | Condition d’ouverture de la livraison (arbitrage A18) | Consigné dans le registre produit |
| 7 | **Texte de la charte chauffeur** pour le covoiturage, dont la règle « aucune prise en charge hors application » (A14) | Affichée au chauffeur avant activation | À intégrer aux textes de l’app |
| 8 | **Accord explicite** pour chaque déploiement sur le VPS et chaque publication d’APK | Règle du projet | — |

## 2. À décider par le porteur

| N° | Décision | Valeur posée par défaut | Où la changer |
| --- | --- | --- | --- |
| 1 | **Grille de livraison** | Voiture : 500 FCFA + 200 FCFA/km, minimum 1 000. Moto : 300 FCFA + 150 FCFA/km, minimum 700. **Valeurs provisoires, choisies sans consigne.** | Table `pricing_rules` : la console n’a pas d’écran de tarifs, la modification se fait par une requête d’exploitation sur demande |
| 2 | **Ouverture du covoiturage** | **Ouvert pour l’alpha** (décision du 29 novembre), au déploiement | Console, Paramètres → `shared_ride`, `"enabled": true` |
| 3 | **Ouverture de la livraison** | **Ouverte pour l’alpha** (décision du 29 novembre), au déploiement, pour essai entre testeurs invités ; l’avis juridique reste requis avant toute ouverture au public | Console, Paramètres → `delivery`, `"enabled": true` |
| 4 | **Blocage des frais d’annulation dus** : un passager avec des frais dus ne peut plus commander | **Actif, confirmé le 29 novembre** | Console, Paramètres → `cancellation_fee`, `"block_orders": false` pour revenir en arrière |
| 5 | **Proximité en covoiturage** | 400 m de l’itinéraire, 5 minutes de détour, vitesse de calcul 25 km/h | Console, Paramètres → `shared_ride` |
| 6 | **Limites de modification de trajet** | 2 arrêts, 3 modifications, 30 secondes de réponse, 3 minutes d’attente gratuite | Console, Paramètres → `route_change` |
| 7 | **Durée de conservation des coordonnées du destinataire** d’un colis | 30 jours après la fin de la livraison | Console, Paramètres → `delivery` ; à reporter dans la notice données personnelles |
| 8 | **Prestataire SMS** pour l’option « code par SMS » gardée pour plus tard (A1) | Aucun | Hors périmètre de ces lots |
| 9 | **Durée de conservation des photos de remise** | Non fixée : conservées sans limite | Décision à consigner, puis tâche d’effacement à ajouter |
| 10 | **Page publique de suivi** (`teko.ga/t/…`) : le lien de partage d’un trajet ou d’une livraison pointe vers une page qui n’existe pas encore | Non créée | Domaine et hébergement à choisir |

## 3. Réglages du VPS, une fois les éléments reçus

Dans cet ordre, hors course active, après une sauvegarde de la base. Le détail des commandes est dans la [notice d’exploitation](12-exploitation-alpha-vps.md#déploiement-des-lots-r1-à-r5--29-novembre-2026).

1. **Migrations** `20261123090000` à `20261128090000` (six fichiers) : compte par e-mail, frais dus bloquants, modification de trajet, covoiturage, livraison, lecture de l’ouverture des services.
2. **Fonction de devis** `price-quote` : cinq fichiers à copier ensemble (`index.ts`, `trip.ts`, `change.ts`, `route.ts`, `metrics.ts`), puis redémarrage du service des fonctions.
3. **Configuration Auth** : blocs `[auth.email]`, modèle de message `supabase/templates/code.html`, relais SMTP, garde `[auth.hook.before_user_created]`, puis `enable_signup = true`. La garde s’active **avant** l’ouverture de l’inscription, jamais après.
4. **Google** : bloc `[auth.external.google]` et adresses de retour `teko-client-alpha://auth`, `teko-driver-alpha://auth`. À vérifier sur place : la passerelle Caddy doit laisser passer `/auth/v1/callback`, et l’adresse publique déclarée à Auth doit être `https://alpha.tekomove.com`.
5. **Redémarrage** de la pile Supabase pour relire la configuration.
6. **Stockage** : le dossier privé `delivery-proofs` (photos de remise) est créé par la migration ; vérifier sa présence.
7. **Tâches planifiées** ajoutées par les migrations : expiration des modifications de trajet (toutes les 10 secondes), effacement des coordonnées de destinataires (03 h 20). Vérifier qu’elles apparaissent.
8. **Portail d’installation** : nouveau `access.mjs` et `"emailSignup": true` dans `alpha-admin.json`.
9. **Console** reconstruite.
10. **Administrateur principal** : `TEKO_ADMIN_EMAIL=… node tools/alpha-remote/add-admin.mjs superadmin`, ligne `superadmin` dans le fichier de mots de passe de la passerelle, redémarrage de la passerelle. Puis invitations par adresse, saisies par le porteur. Les comptes d’essai existants restent en l’état.
11. **Ouverture des services** décidée pour l’alpha : `shared_ride` et `delivery` passés à `"enabled": true` dans les paramètres, après les contrôles de la section 5.
12. **APK** des deux rôles, avec les variables de construction de la section 4, puis publication sur le portail.

## 4. Variables de construction des APK

| Variable | Effet | Valeur pour l’alpha |
| --- | --- | --- |
| `EXPO_PUBLIC_PHONE_LOGIN` | Affiche aussi la connexion par SMS | `0` tant qu’aucun prestataire SMS n’est choisi |
| `EXPO_PUBLIC_GOOGLE_LOGIN` | Affiche « Continuer avec Google » | `1` seulement quand l’élément 3 de la section 1 est en place |

## 5. Contrôles à faire après déploiement

| Contrôle | Résultat attendu |
| --- | --- |
| Adresse non invitée | Refus, aucun compte créé |
| Adresse invitée | Code reçu en moins d’une minute, hors indésirables |
| Compte existant rattaché | Mêmes courses et même solde après connexion par e-mail |
| Devis Éco et Confort | Inchangés par rapport au 20 novembre |
| Modification de trajet sur une course d’essai | Nouveau prix affiché, réponse du chauffeur en 30 secondes, reçu au dernier prix |
| Covoiturage et livraison | Proposés dans l’app passager après l’ouverture ; une livraison n’est offerte qu’à un chauffeur qui a activé « Livraisons » dans ses réglages |
| Sauvegarde de 03 h 30 | Présente le lendemain |

## 6. Contrôle sur OPPO A15 — 24 novembre 2026

Deux réglages du banc ont dû être remis d’aplomb avant le contrôle : le serveur de tuiles, qui redémarrait en boucle faute du dossier des pastilles, et la pile Supabase du banc, relancée pour relire la configuration d’authentification.

Les deux APK du banc local ont été installés sur l’OPPO A15 et les parcours déroulés à la main, passager et chauffeur sur le même téléphone, contre le banc isolé (covoiturage et livraison ouverts sur le banc seulement, refermés ensuite).

| Parcours | Résultat |
| --- | --- |
| Accueil, entrée « Envoyer un colis » service fermé | « Service bientôt disponible » affiché, aucun parcours ouvert |
| Choix de catégorie avec la carte Covoiturage et le choix des places | Tient dans l’écran ; 1 place 500 FCFA, 2 places 1 000 FCFA |
| Modification de trajet avec un arrêt | Nouveau prix 1 850 FCFA au lieu de 1 000 ; sans réponse en 30 secondes, la course continue inchangée ; rejouée et acceptée, prix mis à jour des deux côtés |
| Arrêt côté chauffeur | « Arrivé à l’arrêt », décompte de l’attente gratuite, « Repartir » ; « Terminer la course » reste bloqué tant que l’arrêt est ouvert |
| Fin de course | Encaissement et reçu à 1 850 FCFA |
| Panneau de course passager avec arrêt, prix modifié et bandeau d’alerte | Tient dans l’écran |
| Covoiturage, deux passagers | Offre « 1 place déjà prise sur 3 », panneau chauffeur à deux passagers, ordre indicatif des arrêts côté passager |
| Livraison | Formulaire, offre « Livraison · Colis petit », code de prise en charge, code de remise visible par l’expéditeur, photo prise avec l’appareil du téléphone, mauvais code refusé (« Il reste 4 essais »), bon code accepté |
| Fin de livraison côté expéditeur | Écran « Colis remis », rappel du montant réglé au retrait (vu après correction) |
| Connexion par e-mail | Message « Votre code Teko », code à 6 chiffres saisi dans l’app, retour sur le même compte (boîte de test du banc) |
| Permission caméra de l’app chauffeur | Demandée au premier « Prendre la photo », sans le micro |

Écarts corrigés pendant le contrôle :

- la précision d’un repère répétait son nom côté chauffeur quand le passager n’avait rien saisi : elle ne s’affiche plus dans ce cas ;
- « 2 place(s) occupée(s) sur 3 » s’accorde maintenant ;
- le numéro du destinataire s’affichait « +074… » côté chauffeur : le « + » n’est plus ajouté devant un numéro local ;
- à la fin d’une livraison, l’expéditeur aurait vu « Payez votre course » : l’écran annonce maintenant « Colis remis » et rappelle le montant réglé au retrait ;
- la confirmation de déconnexion parlait encore du numéro de téléphone : elle parle de l’adresse e-mail.

Constats laissés en l’état :

- à l’acceptation d’un deuxième passager, le panneau chauffeur bascule sur lui alors que le premier reste à prendre ;
- le libellé « Chercher le repère de départ… » est coupé sur deux lignes dans le champ de recherche ;
- le panneau expéditeur dit « La course démarre » pour une livraison, et la notification de fin dit « Course terminée — Merci d’avoir voyagé avec Teko » ;
- sur le banc, un téléphone immobile n’envoie pas de battement GPS : la présence du chauffeur expire après 5 minutes et aucune offre ne lui arrive. Limite du banc, à surveiller en voiture à l’arrêt prolongé.

## 7. Ce qui n’est pas vérifié

- Aucun parcours Maestro n’a été écrit pour ces lots.
- La connexion Google n’a jamais été exécutée de bout en bout, faute de client OAuth.
- Le code par e-mail a été vérifié sur une instance jetable avec une boîte de test, pas avec un vrai relais.
- La connexion par e-mail du portail d’installation est écrite mais n’a jamais tourné.
- La connexion de l’administrateur principal par e-mail a été essayée à travers la passerelle contre le banc local (adresse étrangère ignorée, mauvais code refusé, bon code accepté), pas sur le VPS ni derrière Caddy ; l’écran de connexion de la console n’est couvert que par ses tests.
- Le covoiturage n’a pas été essayé à trois passagers réels ni conduit jusqu’aux descentes ; la règle de proximité est une estimation à vol d’oiseau sur l’itinéraire devisé, pas un recalcul d’itinéraire.
- Les arrêts ne peuvent pas être saisis dès la commande : ils s’ajoutent par une modification une fois la course acceptée.
- Covoiturage côté chauffeur : version minimale, un passager affiché à la fois ; la carte ne montre pas tous les arrêts.
- Historique, reçu et notation n’ont rien d’autre de propre au covoiturage ni à la livraison.
- La console n’a pas d’écran dédié aux livraisons et à leurs litiges : les colis se lisent en base, les photos dans le stockage.
