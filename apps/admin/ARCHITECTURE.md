# Console d’administration — architecture

Console Next.js (App Router) des administrateurs Teko : KYC, cartographie, finance, utilisateurs, équipe. Installable sur l’écran d’accueil (PWA). Règles générales : [doc 10](../../docs/architecture/10-regles-ingenierie.md). Ce fichier dit où ranger quoi **dans cette app** ; le mettre à jour dans la même PR que le code qui le contredit.

## Rôle

Une couche de confort au-dessus du backend. Toutes les gardes réelles (rôle admin, rôle carto, superadmin, RLS) sont dans Postgres. La console n’applique aucune règle métier sensible : elle affiche, filtre et appelle des RPC.

## Couches

| Couche | Où | Contient | Peut importer |
|---|---|---|---|
| Routes | `app/` | Pages Next minces (`page.tsx` qui rend un composant de `src/features`), `layout.tsx`, `manifest.ts` | `src/features`, `src/lib` |
| Domaine pur | `src/features/<domaine>/*.ts` sans hook ni JSX (ex. `proposals.ts`, `labels.ts`, `trace-messages.ts`) | Transformations de lignes en modèles d’affichage, libellés, messages d’erreur | `@teko/types`, `@teko/core`, `@teko/maps` (logique pure) |
| Services | `src/features/<domaine>/use-*.ts` | Hooks TanStack Query : lectures et mutations via `@teko/api-client` | domaine pur, `@teko/api-client`, `src/lib/supabase` |
| Interface | `src/features/<domaine>/*.tsx` | Composants React, sans appel réseau direct | domaine pur, services, `../shell` |
| Adaptateurs | `src/lib/` | Client Supabase, contrôleur de carte, fournisseurs React, service worker | packages du monorepo |

Règles :

- `@supabase/supabase-js` n’apparaît jamais ici : tout passe par `@teko/api-client` (ADR et doc 10).
- Un composant n’appelle pas `supabase` directement : il passe par un hook `use-*`. Exceptions héritées, à migrer quand on les touche (état au 1er décembre 2026) : `users/alpha-email-invite.tsx`, `users/alpha-invitations.tsx`, `shell/console-shell.tsx`, `settings/more-menu.tsx`, `kyc/vehicle-review.tsx`, `kyc/physical-verification.tsx`, `dashboard/incidents-content.tsx`.
- Une erreur backend se lit par `error.code` (`TekoApiError`), jamais par le texte du message.
- La carte (MapLibre) se charge par `next/dynamic` avec `ssr: false`, dans un fichier `*-map.tsx` exporté par défaut.
- Logique testable sans rendu : la placer dans un `.ts` pur, ou dans `packages/maps` / `packages/core` si une autre app peut en avoir besoin (ex. tri des relevés GPS dans `@teko/maps/trace`).

## Domaines (`src/features`)

| Dossier | Écrans |
|---|---|
| `auth` | Connexion par code e-mail, réclamation d’invitation |
| `shell` | Barre latérale, barre basse mobile, en-têtes, profil de l’admin |
| `dashboard` | Tableau de bord, incidents |
| `kyc` | File et dossier chauffeur |
| `carto` | File de revue (repères, routes détectées avec leur état), `trace/` : tracer une route en voiture |
| `finance` | Relevés, paiements (filtre statut et opérateur), reçus manuels, clôture |
| `users` | Utilisateurs, invitations de testeurs |
| `settings` | Équipe (invitations d’administrateurs), configuration, journal |

Un nouveau domaine = un nouveau dossier, avec ses tests à côté des fichiers (`*.test.ts(x)`).

## Limites vérifiées par la CI

Biome : 300 lignes par fichier, 60 par fonction, 4 paramètres, complexité cognitive bornée. Un fichier qui approche la limite se découpe par responsabilité (ex. `trace-page`, `trace-panel`, `trace-review`, `use-road-recorder`).

## Tests

Vitest + Testing Library en jsdom, carte neutralisée (`next/dynamic` simulé). Scénarios backend de référence dans `supabase/tests/e2e/` (lire le test du flux avant de coder un écran).

## PWA

`app/manifest.ts` (URLs relatives, valables avec le basePath `/admin`), `public/sw.js` (aucune donnée en cache, page hors connexion seulement), `src/lib/service-worker.tsx` (enregistrement en production). Au déploiement, copier `public/` avec le build autonome (cf. `tools/alpha-remote/README.md`). HTTPS obligatoire.
