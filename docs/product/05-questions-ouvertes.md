# Teko — Questions ouvertes & décisions à arrêter

Points à trancher pour finaliser le produit. Regroupés par thème. Les décisions arrêtées sont déplacées dans la section « Décisions tranchées » avec leur date — on ne supprime jamais une question, on la clôt.

**Dernière mise à jour : 18 octobre 2026** (périmètre alpha confirmé par le porteur ; arbitrages précédents du 2 septembre conservés ci-dessous).

## Décisions du porteur du 18 octobre 2026 pour l’alpha

Réponses enregistrées dans [le suivi](../plan/04-suivi-client.md).
Le [plan alpha](../plan/08-plan-alpha.md) décrit les travaux et les preuves
attendues. Ces décisions définissent une cible à implémenter et à vérifier.

| Sujet | Décision |
|---|---|
| Public et territoire | Alpha fermée à Libreville avec de vraies courses et des utilisateurs invités. |
| Taille | Environ 20 chauffeurs. Nombre de passagers, durée, créneaux et responsables Finance/SOS encore ouverts. |
| Paiements | Cash uniquement. Paiements Airtel réels désactivés côté serveur. Règlements en cash ou versement externe : Ops prépare, Finance ou superadmin valide ; référence unique et justificatif joint obligatoires. |
| Planification | Courses immédiates uniquement pour l’alpha. Les courses programmées restent prévues au MVP ultérieur. |
| Hors réseau | Historique en cache et GPS conservé temporairement. Commandes et annulations confirmées uniquement par le serveur, sans rejeu tardif automatique. Cette décision amende, pour l’alpha, la file automatique de ces actions décrite au §4 des règles d’ingénierie. |
| Audit | Audit technique et tests adversariaux, puis revue indépendante avant les premières courses réelles. |
| Critères bloquants | Aucun risque critique ou élevé ouvert ; tous les scénarios critiques réussis sur build signé ; tests de sécurité éprouvés par fautes injectées ; restauration de sauvegarde vérifiée ; procédures Finance/SOS prêtes ; revue indépendante terminée. |
| Gouvernance | Soumettre tout nouvel arbitrage au porteur avant application. Une proposition ou une absence de réponse ne vaut pas décision. |
| Devis | Enregistré en base, lié au passager et au trajet, usage unique avec répétition idempotente ; validité configurable de 5 minutes. Le serveur calcule les métriques et le prix. |
| Recherche | Retenter les nouveaux chauffeurs éligibles ; fin de recherche à 3 minutes configurables. |
| Confidentialité du PIN | Stockage privé et lecture réservée au passager. Cinq erreurs maximum, puis blocage de cinq minutes par course ; échecs tracés sans enregistrer le code saisi. |
| Frais d’annulation | Créance en attente, aucun crédit chauffeur avant encaissement complet et validation Finance. Part chauffeur figée à la création de la créance. |
| Clôture cash | À 4 h, un solde positif prépare un versement manuel en attente ; statut payé seulement après validation Finance du justificatif. |
| Distribution | Applications alpha séparées : « Teko Alpha » et « Teko Chauffeur Alpha », identifiants distincts. |
| SMS et push | Aucun compte SMS ni projet Firebase disponible. Comparer Twilio et un fournisseur régional sur devis et petits essais Airtel/Moov avant sélection. Aucun compte payant ni SMS facturé autorisé à ce stade. |
| Gravité de l’audit | Critique : prise de contrôle ou écriture financière non autorisée ; élevé : fuite de KYC/GPS/PIN, contournement des règles de course ou de l’alpha. Moyen/faible : impact limité, justifié pour chaque constat. |
| Invitations | Liste par numéro de téléphone vérifié par Auth, gérée par Ops/superadmin ; refus serveur des courses et de la mise en ligne pour les non-invités. Le champ téléphone du profil ne fait pas foi. |
| GPS | File locale : 24 h maximum. Positions précises de suivi sur le serveur : 7 jours, suppression automatique. Les traces anonymisées de cartographie restent un traitement distinct. |
| Arrière-plan chauffeur | Service Android au premier plan avec notification permanente, actif pendant la disponibilité ou une course ; arrêt hors ligne ou fin de course. |
| Signature alpha | Clé dédiée générée localement et conservée hors Git ; même clé nécessaire pour les mises à jour. Sauvegarde sécurisée à organiser. |
| Correction des règlements | Finance peut refuser avec motif ; nouvelle version sous la même référence, historique conservé, une seule validation financière pour le dossier. |
| Correctifs de dépendances | Mises à jour de sécurité compatibles autorisées ; MapLibre GL JS web migré vers 6.4.1 avec vérification des interactions. Moteur Android distinct. |

Les décisions antérieures restent applicables en dehors de ces adaptations
explicites. Commission, prix ferme, part chauffeur des frais et clôture à 4 h
ne sont pas modifiés par le choix du cash seul.

## Décisions déjà validées (5 juin 2026 — rappel)
Périmètre MVP = ride-hailing seul ; déploiement national progressif ; auth OTP SMS (Supabase) ; **modèle solde journalier** ; paiements client = **cash + Airtel Money** (Moov Money reporté en version future) ; tarif estimé distance/temps GPS ; carte custom complète dès le MVP ; courses immédiates + programmées ; sécurité SOS + partage trajet + code PIN ; français d'abord (i18n prête) ; widget data + mode économie ; KYC avec casier judiciaire obligatoire ; frais d'annulation sur no-show/no-answer.

## Décisions tranchées le 18 août 2026 (phase UX)

| # | Question d'origine | Décision |
|---|---|---|
| 1 | Base de code frontend : adapter le template Taxido ou construire ? *(ex-§9)* | **Construction neuve** dans le monorepo `apps/` ; les templates Taxido restent une référence de flux uniquement. |
| 2 | Direction visuelle : dark néon du cahier des charges ? *(ex-§9)* | **Light-first violet→magenta** conformément à `design-tokens.json` ; le dark néon est définitivement abandonné. |
| 3 | Catégories MVP | **3 catégories : Éco, Moto-taxi, Confort.** Le covoiturage sort du MVP (reporté en vision future — règle de partage du prix à concevoir à ce moment-là). |
| 4 | Canal OTP de secours | **E-mail, MVP uniquement** (collecté en optionnel au profil, présenté comme filet de récupération). Sera retiré après le MVP. |
| 5 | Frais d'annulation : forme | **Configurables par l'admin** : montant fixe et/ou pourcentage de l'estimation (formule « max des deux » possible), plus une **part chauffeur** (défaut maquetté : 70 % si le chauffeur était en route). L'UI n'affiche jamais la formule, seulement le montant calculé en XAF avant confirmation. |
| 6 | Courses programmées en v1 ? | **Oui**, conservées au MVP (écran C-18). |
| 7 | Numéros prépayés recyclés | **Vérification douce après 1 mois d'inactivité** à la reconnexion (prénom ou dernière course) avant réouverture de l'historique. |
| 8 | Suppression de compte : fenêtre de rétractation | **30 jours**, puis anonymisation (écritures financières conservées — grand livre append-only). Chauffeur : solde à zéro requis avant demande. |
| 9 | Rôles admin séparés dès le départ ? *(ex-§8)* | **Oui** : ops / carto / finance / superadmin (enum `admin_role` en base), matrice de permissions maquettée (A-09), anti-auto-élévation, dernier superadmin protégé. |
| 10 | Plateformes au lancement *(ex-§8)* | **Android d'abord** (ADR-09 confirmée par la phase UX — maquettes 360×800). |
| 11 | Destination visible du chauffeur avant acceptation ? | **Cachée** (anti-écrémage) — décision UX à réévaluer si l'offre de chauffeurs est trop faible au lancement (voir question 3.4). |

Valeurs **par défaut maquettées, à confirmer avant le go-live** (réglables en admin, A-07) : délai d'acceptation chauffeur **12 s** ; attente passager absent **5 min** ; seuil d'urgence solde **4 h avant clôture** ; frais d'annulation **max(300 FCFA, 20 %)** ; part chauffeur **70 %** ; commission **15 %**.

## Décisions client du 25 août 2026 (réponses au document du 18 août)

Les **26 questions** ont reçu réponse (`docs/plan/04-suivi-client.md` fait
foi du détail). **Les 6 bloquantes sont levées** — la Phase 0 démarre.

| N° | Décision |
|---|---|
| 1 | Commission **identique** espèces et Airtel Money |
| 2 | Clôture 04 h : **report du résiduel** + suspension automatique |
| 3 | **Versement quotidien automatique** à la clôture, **sans seuil** (config `payout_threshold = 0`) |
| 4 | Pas de plafond de dette intrajournalier au lancement |
| 5 | ⛔ Les six valeurs par défaut **validées** : commission 15 % · annulation max(300 F, 20 %) · part chauffeur 70 % · acceptation 12 s · no-show 5 min · urgence 4 h |
| 6 | **Prix ferme et garanti**, marge de prudence dans le calcul |
| 7 | ⛔ Grille tarifaire → **séance de travail dédiée** (simulateur + relevés terrain) — seul point encore ouvert |
| 8 | Taux d'acceptation : aucun effet en bêta, puis **priorité douce** |
| 9 | **Destination cachée** jusqu'à acceptation (réévaluée en bêta) |
| 10 | Règlements manuels validés par le rôle **Finance**, avant la clôture de la nuit |
| 11 | ⛔ Démarche compte marchand **Airtel lancée immédiatement** côté client |
| 12 | Route inconnue proposée à validation : **≥ 10 passages, ≥ 5 chauffeurs, 3 semaines** (config) |
| 13 | Ouverture de zone : axes principaux + repères clés validés ; **seuil chiffré à formaliser** ensemble |
| 14 | Traces GPS : **anonymisation immédiate, conservation 12 mois** (réserve juridique n° 16) |
| 15 | Doublon de repères : **50 m** (config `landmark_duplicate_m`) |
| 16 | ⛔ **Cabinet juridique gabonais mandaté dès maintenant** (protection des données) |
| 17 | SOS → **équipe opérations** avec engagement de rappel (permanence 24/7 plus tard) |
| 18 | **Vérification physique** des chauffeurs de la première vague à Libreville |
| 19 | Budget data confirmé : **100 Mo/mois, alerte 50 %, critique 80 %** |
| 20 | Mode économie : réglages maquettés **validés** (5 s, carte allégée, initiales) |
| 21 | ⛔ SMS OTP : **devis parallèles** Twilio/Vonage + acteur régional, décision sur **délivrabilité mesurée** Airtel/Moov |
| 22 | ⛔ Hébergeur carto : **Scaleway ou OVH (Paris)**, sous réserve d'une **mesure de latence réelle** depuis Libreville |
| 23 | Cartes de secours : **MapTiler** |
| 24 | Reconstruction des itinéraires : **chaque nuit + bouton manuel** dans la console |
| 25 | **Libreville** confirmée première zone |
| 26 | **Android uniquement** au lancement, iPhone ensuite |

## Arbitrages du 2 septembre 2026 (suite de la validation générale du 1ᵉʳ septembre)

Écarts code/produit relevés en validation de bout en bout, tranchés **dans le sens des décisions client déjà validées** (aucune règle nouvelle) :

| # | Écart constaté | Arbitrage |
|---|---|---|
| A | `cancel_ride` créditait **100 %** du frais d'annulation au chauffeur ; la décision n° 5 (25 août) fixe la **part chauffeur à 70 %**. | **Le code s'aligne sur la décision** (migration `20260902090000`) : le client doit le frais entier (C-21, notification, encaissement Airtel inchangés) ; le chauffeur est crédité de `driver_share_percent` (70 %, clé `cancellation_fee`, réglable A-07), arrondi à l'unité ; le reste revient à Teko. Appliqué à tous les frais (annulation client après acceptation, no-show, no-answer). Au passage : `confirm_payment` ne recréditait plus le frais Airtel une seconde fois (double crédit latent). |
| B | « Passager absent » partait en `cancelled_driver` avec motif texte : le frais no-show (1 000 F) **n'était jamais appliqué** (dette n° 3 du doc 12 — perte de paie chauffeur). | **Statut `no_show` exposé** dans `@teko/api-client` (`cancelRide(..., status)`) et utilisé par l'app chauffeur (D-11b). 1 000 F dus par le client, 700 F crédités au chauffeur. |
| C | Airtel Money proposé en C-10 alors que le compte marchand n'est pas ouvert hors sandbox (R1 signature des callbacks + idempotence rejouée non validées). | **Airtel masqué côté client, temporairement** (`apps/client/src/features/booking/payment-methods.ts`, une ligne à remettre). Pas une décision produit : le MVP reste « cash + Airtel Money » (5 juin). Le règlement chauffeur D-16 par Airtel n'est pas touché (fournisseur simulé en local). |
| D | Un compte purgé (J+30) restait **pleinement utilisable** : l'identité GoTrue survivait à l'anonymisation. | Edge Function `account-purge` (migration `20260902100000`) : soft-delete GoTrue (numéro libéré, sessions révoquées), déclenchée à la fin de la purge et par un job de rattrapage quotidien. |

## 1. Modèle financier
- La commission s'applique-t-elle **aussi** aux paiements mobile money, ou seulement au cash ? (Hypothèse actuelle : commission dans les deux cas ; le mobile crédite `P − C`.)
- **Clôture quotidienne** : remise du solde à zéro après règlement, ou **report** du résiduel non réglé ? *(Les maquettes D-15 illustrent un report — à confirmer.)*
- **Payout** : fréquence (quotidien / hebdo ?) et **seuil minimal** de décaissement ?
- **Plafond de dette intra-journée** : faut-il bloquer un chauffeur avant 4h si sa dette dépasse un seuil ? (Décision retenue : échéance quotidienne uniquement — à confirmer comme définitif.)
- **Fenêtre de rappel** d'échéance (combien de temps avant 4h ? Le seuil d'« urgence » maquetté est 4 h).

## 2. Mobile money — Airtel Money (MVP)
**Décision : le MVP intègre Airtel Money uniquement ; Moov Money est reporté à une version future.** Restent à confirmer côté Airtel :
- Cohérence des en-têtes **X-Country / X-Currency** (exemples doc semblant inversés : attendu pays GA, devise XAF).
- Comportement exact d'**idempotence** sur rejeu d'un même `transaction.id`.
- **Rate limits**, montants min/max, **frais** par transaction, délai d'**activation production**, format MSISDN gabonais.
- Sécurisation des **callbacks** (variante authentifiée + message signing) — **la vérification de signature est un pré-requis go-live** (voir `../plan/01-registre-risques.md`, R1).
- Procédure de **repli manuel** (versement + preuve) : qui valide, sous quel délai. *(Maquettée côté chauffeur D-16 et admin A-05 — procédure opérationnelle à écrire.)*

*Version future (Moov Money) :* lancer tôt l'**accord marchand B2B** avec Moov Africa Gabon (pas de portail self-service) ; conserver l'**abstraction paiement commune**.

## 3. Tarification & appariement
- **Prix ferme** affiché avant la course, ou **fourchette** ajustée à la fin ? *(Les maquettes affichent un prix ferme — « prix fixe, aucun marchandage » — à confirmer comme engagement produit.)*
- Valeurs par défaut : base, prix/km, prix/min, **minimum**, multiplicateurs par catégorie, suppléments (nuit, zone) ? *(Le seed contient des valeurs de travail.)*
- Effet des **refus répétés** côté chauffeur : le taux d'acceptation (affiché en D-18) influence-t-il la priorité de cascade ?
- Réévaluation éventuelle de la **destination cachée** avant acceptation (décision 11) selon la liquidité au lancement.
- **Plancher d'affichage d'une offre presque échue** (chauffeur, ajout 1ᵉʳ sept. 2026) : le repli au retour au premier plan peut présenter une offre à moins de 2 s de l'échéance — modal éclair, illisible et inacceptable à temps (cf. doc ingénierie 10, §8 Q1). Ne pas l'afficher sous un seuil (~2-3 s) et la compter « manquée » ? Seuil à trancher.

## 4. Cartographie
- Confirmation du **fond OSM** et des conditions d'utilisation/tuiles (auto-hébergement pour la sobriété data).
- **Seuils de détection** d'une route proposée (nb de passages, nb de chauffeurs distincts, fenêtre temporelle). *(Maquette A-04 : exemple à 14 traces / 9 chauffeurs / 3 semaines.)*
- **Seuil de couverture** pour ouvrir une zone au service.
- Politique de **conservation/anonymisation** des traces GPS.
- Seuil de l'**alerte doublon** de repères (maquette A-04 : 50 m) — à valider.

## 5. Sécurité & conformité
- Destinataire(s) du **SOS** : centrale Teko, contact de confiance, services d'urgence ? Procédure opérationnelle. *(Maquette C-27 : appel secours + partage live + signalement Teko.)*
- Exigences locales de **protection des données** (Gabon) : consentement, durées de conservation (dont la rétractation 30 j et la purge des documents KYC après suppression), droits des personnes — validation juridique requise.
- **KYC physique** : faut-il un point de vérification en personne des chauffeurs en complément de l'upload ?

## 6. Données & sobriété
- Méthode de **mesure** de la consommation data affichée par le widget (app seule vs système) et précision attendue. *(Maquettes : budget indicatif 100 Mo/mois, alerte 50 %, critique 80 % — à calibrer.)*
- Réglages exacts du **mode économie** (fréquence GPS 1 s → 5 s, résolution carte, désactivations) — la table de la maquette C-25 fait foi comme point de départ.

## 7. Notifications & SMS
- **Fournisseur SMS** pour l'OTP au Gabon (coût, fiabilité, sender ID) — **bloquant lot 3** (0.3 du plan).
- Service push : FCM (Android) — confirmer la cible iOS au lancement (Android-only d'abord ?).

## 8. Plateforme & déploiement
- Ordre de **déploiement géographique** : quelle agglomération en premier (Libreville pressenti — les maquettes l'assument) ?
- **Hébergeur carto** (Scaleway / OVH / AWS) — bloquant lot 2 (0.2 du plan).
- **Tuiles managées de repli** (MapTiler vs Stadia) — 0.6 du plan.
- **Cadence de rebuild Valhalla** (B4 du plan).

## Compléments alpha confirmés — 18 octobre 2026

- KYC réservé au chauffeur concerné, à Ops et au superadmin ; grand livre et
  relevés globaux réservés à Finance/superadmin. Ops prépare les règlements.
- Activation après validation des sept pièces et vérification physique.
- GPS fictif à Libreville autorisé uniquement sur le banc USB, signalé dans
  l’app. Les essais GPS réels à Libreville restent bloquants avant ouverture.
- Après validation KYC, le chauffeur ne modifie plus véhicule, plaque ou
  catégories ; Ops traite le changement avec nouvelle vérification avant
  remise en ligne.

- SMS : comparaison Twilio et eSMS Africa confirmée, sans engagement, avec qualification, devis et essais Airtel/Moov avant choix. Notifications : comparaison FCM/Expo expliquée pour Android et iOS ; arbitrage encore ouvert.

## Décisions complémentaires du 18 octobre 2026 — notifications et conservation KYC

- **Clôturé :** Expo Push Service retenu pour la couche commune Android/iOS.
  Projets alpha passager/chauffeur dans l'organisation existante Teko `teko241` ;
  Firebase `teko-firebase` sur le compte Google confirmé. Projets créés, configurations Android reçues et clé du compte FCM dédié
  associée aux deux projets Expo. Premier push réel reçu sur l’OPPO ; essais
  chauffeur, écran éteint et terrain encore ouverts.
- **KYC :** attendre une durée de conservation fixée par le conseil juridique.
  Aucune suppression automatique des pièces KYC à J+30 n'est ajoutée avant cet
  arbitrage. La désactivation du compte reste distincte de la conservation des
  justificatifs, dont la règle juridique demeure un point bloquant à documenter.
- **SMS :** comparer Twilio et eSMS Africa sur devis et petits essais Airtel/Moov,
  sans engagement, création de compte payant ni envoi facturé autorisé ici.

Voir [SMS et notifications](../plan/10-sms-et-notifications-alpha.md).

## Décisions complémentaires — départ manuel et sécurité Expo

- Départ par recherche de repère autorisé sans GPS et accessible même si le GPS
  est accordé ; le choix manuel ne doit pas être remplacé automatiquement.
- Protection renforcée Expo approuvée. Le robot dédié `teko-alpha-push`, rôle
  minimal Viewer dans `teko241`, est explicitement autorisé : lecture des projets
  de cette organisation, sans publication ni gestion des membres. Secret serveur
  hors Git/APK ; activation et essais à consigner après vérification.

## Confirmation de la prise en charge et activation Expo — 19 octobre 2026

- Suggestions conservées : si le départ change vers un repère suggéré,
  recalcul serveur du trajet et nouveau devis à confirmer avant commande.
  « Garder ma position » conserve exactement le départ initial.
- Le robot Viewer Expo autorisé et son jeton serveur sont créés ; protection
  renforcée activée dans teko241, vérifiée après rechargement et par refus
  d'un envoi sans autorisation. Secret hors Git et hors APK.

## Indisponibilité des tarifs — 19 octobre 2026

Le porteur valide un message distinct « Tarifs temporairement indisponibles »
lorsque le service de devis ne répond pas. Le message « Pas de connexion »
reste réservé à une absence de réseau constatée. Le réessai est manuel ; une
reconnexion ne déclenche aucune commande et ne relance pas ces devis échoués.

## Arrondis cash confirmés — 19 octobre 2026

- **Clôturé :** pour les nouvelles courses, arrondir les prix, frais
  d’annulation/non-présentation et commissions au multiple de **25 FCFA**
  le plus proche. Une égalité va vers le multiple supérieur : 112,50 → 125.
  Cette décision remplace la première proposition d’arrondi au franc.
- La part chauffeur des frais encaissés suit la même règle :
  300 × 70 % = 210 → **200 FCFA**, après encaissement complet et validation
  Finance. La créance conserve la part ainsi calculée.
- Les devis, créances et écritures antérieurs restent conservés sans recalcul.
- **Clôturé par la décision ci-dessous :** contrainte du pas de 25 sur les nouveaux dossiers de règlement
  saisis par Ops, en cash et/ou versement externe. Aucun justificatif
  d’encaissement réel ne doit être arrondi silencieusement.

## Règlements au pas de 25 — décision du 19 octobre 2026

**Clôturé :** les nouveaux dossiers Ops, y compris les révisions, imposent un
montant positif multiple de 25 FCFA, en cash comme en versement externe.
Aucun montant de justificatif n’est arrondi automatiquement, même à deux
décimales. Les dossiers antérieurs restent conservés à leur montant exact.
La garde est commune à la préparation des règlements et des versements.

## Chiffrage du mois d’essai — décisions du 22 octobre 2026

- **SMS :** le porteur retient eSMS Africa. Ce choix remplace la comparaison
  encore ouverte avec Twilio ; les conditions commerciales et les essais
  réels Airtel/Moov restent à confirmer. Aucun compte payant ni envoi facturé
  n’est engagé par la préparation du budget.
- **Stockage :** conserver Supabase pour l’instant. Aucun abonnement de
  stockage externe n’est ajouté au chiffrage ; la copie et la restauration
  des objets Storage restent à prévoir.
- **Hypothèses validées pour le budget :** dix chauffeurs Android, cent
  passagers invités, 500 SMS sur un mois, renvois et essais compris. Chiffrer
  le coût total, Supabase et Vercel inclus. Google Play est déjà payé.
- Expo EAS Build/Update et SMTP sont inclus dans l’estimation. Les offres
  Starter et Resend Free servent d’hypothèses de calcul, sans abonnement
  autorisé par ce seul document. OVH reste un candidat à évaluer depuis les
  réseaux de Libreville ; aucun classement de latence n’est acquis.
- Le budget des services et du domaine atteint 88 759 FCFA avec provision
  globale de 30 %, soit une enveloppe proposée de 90 000 FCFA. Le pays de
  facturation, les frais eSMS non publiés et les prestations humaines restent
  à préciser. Cette estimation n’autorise pas l’ouverture aux vraies courses.

Document : [Budget Teko pour un mois de tests](../../livrables/budget-alpha-un-mois-2026-10-22.docx).

## Retours du jour 2 de l’alpha — décisions du 11 novembre 2026

Suite au retour du porteur du 10 novembre (interaction chauffeur-passager,
couverture, prise en charge partout au Gabon). Détail dans
[le plan du jour 2](../plan/14-plan-alpha-jour2.md).

- **Clôturé — prise en charge partout au Gabon :** demande du porteur. Le banc
  alpha reçoit une zone de service couvrant le pays ; Libreville reste une
  zone distincte. Les tarifs ne dépendent pas de la zone à ce stade.
- **Appliqué à l’alpha, à confirmer par le porteur — module d’acceptation chauffeur :** conservé. La fenêtre de
  proposition D-10 reste le seul moyen d’accepter ou de refuser.
- **Appliqué à l’alpha, à confirmer par le porteur — délai de réponse :**
  30 secondes au lieu de 12. Le compte à rebours de la maquette D-10 suit
  l’échéance du serveur. La valeur de lancement reste à arrêter.
- **Appliqué à l’alpha, à confirmer par le porteur — nouvelle proposition :**
  une offre expirée sans réponse est reproposée au même chauffeur quand aucun
  autre n’est disponible. Un refus explicite reste définitif. La règle
  antérieure (« jamais deux offres au même chauffeur ») bloquait toute
  course avec un seul chauffeur en ligne.
- **Appliqué à l’alpha, à confirmer par le porteur — repères OpenStreetMap :**
  les lieux nommés d’OSM sont publiés directement comme repères validés
  (source et provenance `osm`, ODbL). Ops peut les repasser en brouillon.
- **Banc uniquement — catégories :** les chauffeurs voiture de test reçoivent
  Éco et Confort. La règle d’attribution des catégories selon le véhicule
  n’est pas modifiée.
- **Ouvert :** destination de la copie hors serveur des sauvegardes ;
  diagnostic des erreurs 502/503 de la livraison push.

## Retours du jour 3 de l’alpha — décisions du 12 novembre 2026

Détail dans [le plan du jour 3](../plan/18-plan-corrections-jour3.md).

- **Clôturé — position du passager :** le porteur retient l’option A. Le
  chauffeur attribué voit la position du téléphone du passager au moment de
  la commande, en plus du point de rencontre. Elle est effacée à la prise en
  charge. L’adressage par repères reste la règle ; la position en direct
  (option B) n’est pas retenue à ce stade.
- **Appliqué à l’alpha, à confirmer par le porteur — précision GPS :** haute
  précision pendant une course, au prix d’une consommation de batterie plus
  élevée ; précision équilibrée hors course.
- **Clôturé — clôture automatique :** demande du porteur. Une course
  démarrée est terminée par le serveur après 3 heures, ou quatre fois la
  durée estimée si c’est plus long. Elle suit le circuit normal : prix
  annoncé et commission due par le chauffeur en cash. Le délai de 3 heures
  est une valeur de départ, à ajuster après les essais.
- **Ouvert :** guidage vocal intégré ou bouton vers Google Maps ; sort d’une
  course acceptée mais jamais démarrée.
- **Clôturé — marqueur des repères :** le porteur retient la « pastille
  Teko » (carré arrondi ambre, pictogramme violet nuit par catégorie, taille
  selon la saillance) à la place du cercle lettré. Le langage carte
  (`docs/design/08-carte-langage.md`) est mis à jour ; l’ambre reste la
  couleur réservée aux repères.

## Salve des 15 et 16 novembre — décisions du 17 novembre 2026

Détail dans [le rapport](../plan/19-rapport-test-jour4.md).

- **Clôturé — suspension pour solde en retard :** conservée pendant
  l’alpha ; elle fait partie de ce que les essais vérifient.
- **Clôturé — catégorie Moto :** masquée dans l’app passager pendant
  l’alpha. Le tarif et la catégorie restent en base.
- **Clôturé — alerte de course :** chantier lancé. Lot 1 : canal Android
  dédié avec sonnerie et vibration, vibration en appli. Lot 2 à décider.
- **Ouvert :** option de guidage vocal ; service de livraison à cadrer ;
  réécriture native à trancher après mesure sur l’OPPO A15.

## Essai du 20 novembre — réponse du porteur du 23 novembre 2026

Détail dans [le plan des retours](../plan/21-plan-retours-essai-20-novembre.md)
et [le rapport de test](../plan/22-rapport-test-20-novembre.md).

- **Clôturé — périmètre :** le porteur demande d’implémenter les six
  suggestions de l’essai (compte par e-mail ou Google, accueil avec options,
  changement de destination et arrêts, covoiturage à la place, livraison).
  Le covoiturage et la livraison, exclus du MVP, y entrent.
- **Clôturé — arbitrages A1 à A19 :** tranchés un par un par le porteur le
  23 novembre, voir la section suivante.
- **Clôturé — accueil (lot R2) :** options de service affichées dès
  l’accueil ; une destination récente préremplit la commande et ouvre le
  devis. Écart assumé avec la maquette C-07, à mettre à jour.
- **Ouvert :** identifiants Google et service d’envoi d’e-mails, à fournir
  par le porteur avant le lot R1 ; avis juridique avant toute livraison
  réelle (A18).

## Arbitrages des retours du 20 novembre — réponses du porteur du 23 novembre 2026

Réponses données question par question. Sauf mention, la recommandation du
[plan](../plan/21-plan-retours-essai-20-novembre.md) est retenue.

| N° | Sujet | Décision |
|---|---|---|
| A1 | SMS pour les chauffeurs | **Écart avec la recommandation.** Le code par SMS reste prévu comme option, proposée une fois un prestataire activé. D’ici là, la connexion se fait par e-mail, mis en avant, pour les passagers comme pour les chauffeurs. |
| A2 | Méthodes de connexion | Bouton Google en premier, code à 6 chiffres par e-mail en second. Pas de mot de passe. |
| A3 | Unicité du numéro | Aucune unicité bloquante : le numéro sert au contact, l’e-mail à l’identité. |
| A4 | Invitations alpha | Rattachées à l’e-mail vérifié. |
| A5 | Comptes multiples | Les frais dus restent bloquants pour tout compte déclarant le même numéro ou utilisant le même appareil. |
| A6 | Prix après modification du trajet | Distance parcourue + itinéraire restant recalculé par le serveur, jamais inférieur au prix accepté, confirmé par le passager. |
| A7 | Refus par le chauffeur | Oui, 30 secondes pour répondre ; sans réponse ou refus, la course initiale se poursuit. |
| A8 | Limites | 2 arrêts et 3 modifications par course ; attente gratuite 3 minutes puis facturée à la minute. |
| A9 | Places de covoiturage | 3 places par véhicule ; un client peut en prendre 1 à 3. |
| A10 | Distance facturée | Trajet direct du passager, calculé à la commande. |
| A11 | Zone limitrophe | 400 m de l’itinéraire restant et 5 minutes de détour au plus, réglables. |
| A12 | Commission covoiturage | 15 % par place. |
| A13 | Véhicules en covoiturage | **Écart avec la recommandation.** Toutes les voitures reçoivent le covoiturage d’office ; le chauffeur peut le désactiver. |
| A14 | Règle « passagère à bord » | Aucune prise en charge hors application ; engagement de la charte chauffeur, signalement possible. |
| A15 | Annulation en covoiturage | Règle classique, calculée sur le prix de la place. |
| A16 | Paiement de la livraison | L’expéditeur, en espèces, à la remise du colis au coursier. |
| A17 | Preuve de remise | **Écart avec la recommandation.** Code à 4 chiffres **et** photo du colis remis. |
| A18 | Cadre juridique de la livraison | Développement sur le banc ; ouverture aux vraies livraisons bloquée côté serveur jusqu’à l’avis du cabinet. |
| — | Véhicules de livraison | **Écart avec la recommandation.** Voitures et motos dès le départ ; tarif propre à chacun. |
| A19 | Ordre des lots | Compte par e-mail avant l’ouverture, modification de trajet pendant l’alpha, covoiturage puis livraison après les premières semaines de vraies courses. |

Conséquences à traiter dans les lots : la catégorie Moto, masquée le
17 novembre, redevient nécessaire côté chauffeur pour la livraison ; la photo
de remise ajoute un stockage et une durée de conservation à définir ; le
prestataire SMS reste à choisir pour l’option SMS.



### Mise en œuvre du compte par e-mail — décisions d’ingénierie du 23 novembre 2026

- **Inscription ouverte mais gardée.** L’invitation par e-mail suppose que
  l’invité crée lui-même son compte : l’inscription Auth est donc ouverte sur
  le banc distant, et une garde serveur exécutée avant toute création
  (`alpha_before_user_created`) refuse l’adresse ou le numéro sans invitation
  active. Un administrateur invité passe par son numéro. Les RPC continuent
  de vérifier l’invitation : la garde est une seconde barrière, pas la seule.
- **Garde désactivée en développement local**, où les numéros de test
  s’inscrivent librement ; elle est active dans la configuration du banc
  distant.
- **Code à 6 chiffres valable 10 minutes**, un envoi par minute au plus sur
  le banc distant. Pas de lien magique : le modèle de message ne contient que
  le code.
- **Restent ouverts :** bouton Google (client OAuth à créer par le porteur),
  rattachement des comptes existants, relais SMTP. Aucun déploiement fait.

### Frais d’annulation dus bloquants (A5) — mise en œuvre du 23 novembre 2026

- **Constat.** Avant ce lot, des frais d’annulation dus ne bloquaient rien :
  la créance attendait son encaissement et le passager pouvait recommander.
  L’arbitrage A5 suppose le blocage ; il est donc **introduit** ici, et non
  seulement étendu.
- **Règle.** Un passager ne peut plus commander tant qu’une créance
  d’annulation est en attente sur son compte, ou sur un compte **ouvert avant
  le sien** qui déclare le même numéro ou a utilisé le même appareil.
  L’encaissement validé par Finance lève le blocage.
- **Sens unique voulu.** Le lien ne joue que d’un compte ancien vers un
  compte récent : déclarer le numéro d’autrui ne bloque pas son compte déjà
  ouvert (risque relevé en A3). Reste possible : un débiteur déclare un numéro
  avant que son vrai titulaire n’ouvre un compte ; Ops lève alors le blocage
  en traitant la créance.
- **Appareil.** Reconnu par son jeton de notification, mémorisé à chaque
  enregistrement (`device_accounts`). Une réinstallation peut changer ce
  jeton : frein, non preuve. À durcir après l’alpha.
- **Réglage.** `cancellation_fee.block_orders` dans la configuration,
  actif par défaut. Le mettre à `false` rétablit l’ancien comportement.
- **Effet sur les essais.** Un testeur passager qui annule après acceptation
  (300 FCFA ou 20 %) ou qui est déclaré absent (1 000 FCFA) est bloqué
  jusqu’au règlement par le circuit Ops puis Finance, comme un chauffeur
  suspendu. À la notice données personnelles : l’historique compte-appareil
  est conservé jusqu’à la suppression du compte.

### Lots R3 à R5 — décisions d’ingénierie du 23 novembre 2026

- **Services fermés par défaut.** Le covoiturage et la livraison sont
  développés mais refusés par le serveur tant que `shared_ride.enabled` et
  `delivery.enabled` ne sont pas activés en console (A18, A19). Les apps
  lisent cet état et masquent l’option.
- **Modification de trajet réservée aux courses classiques** : ni
  covoiturage, ni livraison.
- **Arrêts ajoutés après l’acceptation seulement**, par une modification que
  le chauffeur accepte ; pas de devis à étapes dès la commande.
- **Covoiturage sans plan d’étapes calculé** : chaque passager garde sa
  course, l’ordre des arrêts est indicatif et laissé au chauffeur ; la
  proximité est estimée à vol d’oiseau. À revoir avant l’ouverture.
- **Grille de livraison provisoire**, posée sans consigne : voiture
  500 FCFA + 200 FCFA/km (minimum 1 000), moto 300 FCFA + 150 FCFA/km
  (minimum 700). **À confirmer par le porteur.**
- **Preuve de remise** : la photo est déposée dans un stockage privé, lisible
  de l’expéditeur, du coursier et des opérations ; aucune durée de
  conservation n’est encore fixée pour la photo elle-même.
- **Connexion Google par le navigateur du téléphone**, avec retour par code à
  usage unique : aucun module natif ajouté, client OAuth de type « application
  Web » et non lié à la clé de signature.

### Décisions du 29 novembre 2026 — comptes de l’essai et accès d’équipe

- **Les 17 comptes du VPS sont des comptes d’essai pré-créés** (15 identités « Essai Teko » prêtées aux testeurs, 2 comptes d’équipe) : ils ne sont rattachés à aucune adresse e-mail. Ils seront supprimés plus tard, sur accord explicite du porteur et après sauvegarde, car ils portent l’historique des essais.
- **Les testeurs s’inscrivent eux-mêmes, sur invitation** : la garde d’invitation reste active ; le porteur saisit les adresses dans la console.
- **Administrateur principal par adresse e-mail** : le porteur reçoit le rôle `superadmin` et se connecte à la console par code reçu par e-mail. La console accepte désormais un numéro ou une adresse ; la passerelle de l’essai n’envoie le code qu’à l’adresse déclarée de l’opérateur et ne crée aucun compte. L’adresse n’est pas écrite dans le dépôt.
- **Relais d’envoi** : Resend, identifiants dans le coffre Infisical du porteur (voir les règles d’ingénierie).
- **Covoiturage et livraison ouverts pour l’alpha** (porteur, 29 novembre) : les deux services sont activés au déploiement pour être essayés par les testeurs invités. Cela lève, pour l’alpha seulement, la condition posée par l’arbitrage A18 : l’avis juridique sur la livraison reste requis avant toute ouverture au public, de même que le texte de la charte covoiturage (A14), encore à fournir. La grille de livraison reste provisoire.
- **Blocage des frais d’annulation dus confirmé actif** (porteur, 29 novembre). Limite connue : le passager ne peut pas régler lui-même dans l’app, la levée passe par un encaissement validé par Finance.

### Décisions du 1er décembre 2026 — console d’équipe et invitations des testeurs

- **Vrais administrateurs, chacun avec son adresse** (porteur, 1er décembre) : les comptes partagés par rôle de la passerelle (`ops`, `finance`, `superadmin`…) sont remplacés par des personnes invitées par le superadmin dans **Paramètres → Équipe**, avec leur adresse e-mail et leur rôle. L’invitation vaut 7 jours ; elle est réclamée à la première connexion, après vérification du code. Le superadmin peut annuler une invitation ou retirer un membre, jamais lui-même. Un compte chauffeur n’est jamais converti en administrateur. Écart assumé avec la maquette A-08, qui invitait par numéro.
- **Page de connexion dédiée, sans mot de passe de passerelle** (porteur, 1er décembre) : `/admin/login` demande l’adresse puis le code reçu. La fenêtre de mot de passe du navigateur disparaît ; la page de connexion devient donc visible publiquement, les données restant gardées par le code, l’invitation et la RLS. Un compte vérifié sans rôle d’administration est déconnecté aussitôt. Les anciennes routes `/admin/alpha-api/*` sont fermées.
- **Testeurs sélectionnés par adresse** : dans **Utilisateurs → Invitations**, plusieurs adresses se collent d’un coup avec un rôle ; la liste se filtre par rôle ou par adresse, et des testeurs cochés se retirent ou se réactivent en une fois. L’invitation par numéro n’est plus proposée hors banc fictif, la connexion par numéro étant masquée dans les APK.
- **Comptes d’essai existants** (porteur, 1er décembre) : pas de rattachement à une adresse ; les testeurs repartent de comptes neufs par e-mail, les chauffeurs refont leur dossier.
- **Routes tracées par un admin depuis la console sur téléphone** (porteur, 1er décembre) : **Cartographie → Tracer une route** enregistre la position du navigateur pendant le trajet en voiture ; le tracé envoyé devient aussitôt un segment validé, provenance Teko (`record_admin_road`, rôles carto et superadmin). Préféré à un mode dans l’app chauffeur : pas de compte chauffeur pour les fondateurs, rien à republier. Les relevés imprécis (> 30 m) ou aberrants sont écartés ; l’écran reste allumé pendant le tracé quand le navigateur le permet.
- **États des routes détectées et seuils de l’alpha** (porteur, 1er décembre) : une route détectée est une « suggestion » (visible des admins seulement) tant que les seuils ne sont pas atteints, puis « en attente de validation » (tracé affiché en pointillé aux chauffeurs, sans compteurs). Pour l’alpha, seuils baissés à **3 passages par au moins 2 chauffeurs distincts sur 21 jours** ; retour aux seuils du client (10 passages, 5 chauffeurs, réponse n° 12) pour la bêta. Un admin peut valider ou rejeter quel que soit l’état.
- **Console installable en PWA** (porteur, 1er décembre) : manifeste, icônes (tuile en dégradé, emblème blanc, pour la distinguer des apps client et chauffeur) et service worker. Aucune donnée n’est mise en cache ; sans réseau, une page « Pas de connexion » s’affiche. PWA écartée pour l’app chauffeur (pas de GPS en arrière-plan dans un navigateur) ; une PWA passager reste possible plus tard, en complément de l’APK.
- **Photos des repères proposés, visibles des admins seuls jusqu’à validation** (porteur, 1er décembre) : le client prend la photo à l’appareil photo en proposant un repère ; elle est déposée dans un espace privé (`landmark-proposals`) que seuls le proposant et l’équipe voient. À la validation, la console la copie dans l’espace public des repères, et le backend refuse de valider tant que cette copie manque. Une proposition rejetée garde sa photo privée. Les lieux OpenStreetMap n’ont jamais de photo Teko. La photo demande un nouvel APK client (permission appareil photo).
- **Traces GPS des chauffeurs gardées 90 jours** (porteur, 1er décembre) : pour les chauffeurs qui ont donné leur accord, la trace d’une course terminée est conservée 90 jours (`app_config.gps_trace_retention_days`) pour la détection de routes, puis supprimée ; seuls les tronçons agrégés restent. Données internes, jamais publiées.

## Carte et licences — décisions du porteur du 1er décembre 2026

- **Clôturé — repères OpenStreetMap séparés des repères Teko :** les lieux
  nommés d’OSM (ODbL) vivent dans leur propre base (`osm_places`), les
  repères de la communauté Teko dans `teko_landmarks`. Aucune base ne comble
  les trous de l’autre ; la saillance, l’usage, les alias et les photos
  restent propres à Teko. Lève la réserve du 11 novembre sur les repères
  OSM publiés comme repères validés. Les routes Teko raccordées au graphe
  restent publiées sous ODbL (décision du 20 août, inchangée).
- **Clôturé — mise à jour automatique de la carte :** fond de carte, graphe
  d’itinéraires et lieux OSM sont rafraîchis chaque semaine depuis l’extrait
  Geofabrik du Gabon (dimanche 3 h à Libreville), avec contrôles avant
  bascule et retour automatique à la version précédente. Activation sur le
  VPS après un premier passage manuel réussi.
- **Clôturé — mention OpenMapTiles :** la carte affiche « © OpenMapTiles
  © les contributeurs OpenStreetMap » (schéma du fond sous CC-BY 4.0).
- **Ouvert :** écran « Mentions légales et licences » dans les deux apps
  (crédits OSM hors carte, licences MapLibre, accès à l’export ODbL de
  `teko_roads`) ; visibilité du bouton d’attribution sur Android sous les
  panneaux du bas, à vérifier sur l’OPPO A15.

## Repères de référence — décisions du porteur du 1er décembre 2026

- **Clôturé — le repère indique la destination, il ne l’impose pas :** après
  le choix d’un repère, le passager place son point exact en déplaçant la
  carte sous une épingle fixe (carte visible au-dessus du panneau). L’app
  calcule « À 250 m au nord-est de … · 3 min à pied » et trace le chemin à
  pied du repère au point (ligne droite pointillée si aucune route n’est
  connue). L’indication part au chauffeur avec la précision libre ; il voit
  le repère et le pointillé jusqu’au point. Départ et arrivée sont traités de
  la même façon ; le point de rencontre reste exactement sur le repère.
  Serveur : repère accepté jusqu’à 1 km du point du devis (au-delà, refus).
- **Clôturé — recherche avec carte :** la carte reste visible au-dessus de la
  liste, résultats numérotés dessus ; toucher une pastille choisit le repère.
- **Clôturé — couverture Grand Libreville :** Akanda, Cap Esterias, Owendo,
  Ntoum, Bambouchine et Nkok forment un seul ensemble avec Libreville. OSM y
  étant pauvre, le filtre des lieux OSM s’élargit aux quartiers, villages,
  administrations et petits commerces. Les données Google Maps ne sont pas
  réutilisables (conditions d’utilisation) : le complément viendra des
  propositions de repères dans l’app.
- **Écarté pour l’instant :** indications dictées au micro (pas d’IA sur le
  serveur, reconnaissance vocale inégale selon les téléphones).
