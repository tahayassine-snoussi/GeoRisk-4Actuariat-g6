# GeoRisk Habitat — client web (Angular)

Front-end unique de GeoRisk Habitat (côté client, pas d'interface admin).
Il ne parle **qu'à l'API Gateway** (Spring Cloud Gateway, port 8086), jamais directement à un microservice.

> État actuel : **template + point d'entrée**. Aucune logique métier n'est branchée.
> Toutes les données viennent de **mocks** cachés derrière des interfaces ; on les remplacera service par service.

---

## 1. Lancer le projet

Prérequis : **Node.js 22.22+ ou 24.15+** (exigé par Angular 22) et npm.

```bash
cd Frontend/georisk-web
npm install          # première fois seulement (≈ 1 à 2 min)
npm start            # = ng serve -> http://localhost:4200
```

Compte de démonstration (mock) : `demo@georisk.tn` / `Demo1234!`, ou créez un compte via « Devenir membre »
(il est enregistré dans le `localStorage` du navigateur).

| Commande | Rôle |
|---|---|
| `npm start` | serveur de dev + proxy vers la gateway |
| `npm run build` | build de production dans `dist/` |
| `npm run lint` / `lint:fix` | ESLint (angular-eslint + règles d'accessibilité) |
| `npm run format` / `format:check` | Prettier |
| `npm run api:<service>` | génère un client OpenAPI (voir §5) |

## 2. Stack

- Angular 22 : composants standalone, signals, nouveau control flow (`@if`, `@for`), zoneless, TypeScript strict.
- Angular Material 3 avec thème personnalisé (`shared/styles/_material-theme.scss`).
- Charte reprise de la présentation : bleu marine `#1E3A5F`, orange `#D9774B`, turquoise `#2BB3B1`, fond crème `#F5F0EA`,
  polices **Noto Serif Display italique** (titres) et **Public Sans** (texte), auto-hébergées via `@fontsource` (aucun CDN).
- SCSS mobile-first, tokens CSS `--gr-*` (`shared/styles/_tokens.scss`) : aucune couleur codée en dur dans les composants.
- ESLint + Prettier.

## 3. Arborescence

```
src/
├── environments/                 apiBaseUrl, useMockBackend, latence des mocks
├── app/
│   ├── app.config.ts             router, HttpClient + intercepteurs, providers des API, locale fr
│   ├── app.routes.ts             routes publiques / espace membre (lazy)
│   ├── core/                     singletons, aucun composant visuel
│   │   ├── config/               API_ROUTES (préfixes de la gateway), APP_CONFIG
│   │   ├── models/               interfaces TypeScript = entités des microservices
│   │   ├── api/                  XxxApi (abstraction) + MockXxxApi, api.providers.ts, generated/
│   │   ├── auth/                 AuthService (signals), AuthApi + MockAuthApi, stockage de session
│   │   ├── interceptors/         auth (Bearer), apiBaseUrl, gestion d'erreurs
│   │   ├── guards/               authGuard, guestGuard
│   │   ├── notifications/        NotifyService (snackbar), NotificationsStore + NotificationApi (cloche)
│   │   └── mock/                 jeu de données de démo cohérent + helpers
│   ├── shared/                   réutilisable partout
│   │   ├── styles/               tokens, mixins, thème Material
│   │   ├── ui/                   logo, page-header, section-heading, coming-soon
│   │   ├── forms/                validateurs + messages d'erreur
│   │   ├── pipes/                tnd (montants en dinars)
│   │   └── directives/           autofocus
│   ├── layout/                   le « template » commun
│   │   ├── public-layout/        navbar publique + footer
│   │   ├── app-layout/           navbar connectée + footer compact
│   │   ├── app-navbar/, notification-bell/, user-menu/, public-navbar/, site-footer/
│   │   └── nav-items.ts          liens de navigation (1 ligne par feature)
│   └── features/                 1 dossier = 1 zone fonctionnelle, chargée à la demande
│       ├── landing/              page d'accueil (sections séparées)
│       ├── auth/                 connexion, inscription, mot de passe oublié
│       ├── dashboard/            accueil de l'espace membre
│       ├── properties/           MS1 property-service       -> /espace/proprietes
│       ├── quotes/               MS3 pricing-service        -> /espace/devis
│       ├── policies/             MS2 policy-service         -> /espace/contrats
│       ├── claims/               MS4 claims-service         -> /espace/sinistres
│       ├── risk-zones/           MS5 risk-engine (FastAPI)  -> /espace/risques
│       ├── notifications/, profile/, not-found/
```

Alias TypeScript : `@core/*`, `@shared/*`, `@layout/*`, `@features/*`, `@env/*`.

### Correspondance microservices ↔ front

| Microservice | Routes gateway | Modèles (`core/models`) | Feature |
|---|---|---|---|
| MS1 property-service | `/api/proprietes/**`, `/api/proprietaires/**` | `Propriete`, `Proprietaire` | `properties`, `profile` |
| MS2 policy-service | `/api/policies/**` | `Policy`, `PolicyAlertFlag` | `policies` |
| MS3 pricing-service | `/api/quotes/**`, `/api/zone-scores/**` | `Quote`, `ZoneRiskCache` | `quotes` |
| MS4 claims-service | `/api/claims/**`, `/api/expertises/**` | `Claim`, `Expertise` | `claims` |
| MS5 risk-engine (FastAPI) | `/zones/**` | `RiskZone`, `RiskAlert` (snake_case) | `risk-zones` |

## 4. Ajouter une feature pour un microservice

Exemple : remplir la page « Mes devis » (MS3).

1. **Modèle** : vérifier/compléter `core/models/pricing.models.ts` (doit suivre l'entité Java).
2. **API** : ajouter la méthode dans `core/api/pricing.api.ts` (classe abstraite **et** mock).
3. **Pages** : créer les composants dans `features/quotes/` (ex. `quote-list.page.ts`, `quote-detail.page.ts`).
4. **Routes** : les déclarer dans `features/quotes/quotes.routes.ts` (déjà chargé en lazy sous `/espace/devis`).
5. Les composants injectent `PricingApi` (jamais `HttpClient` directement) et utilisent les tokens/mixins pour le style.

Pour un **nouveau** microservice : créer `features/<nom>/<nom>.routes.ts`, l'ajouter dans `app.routes.ts`
sous `espace`, ajouter une ligne dans `layout/nav-items.ts`, et le préfixe dans `core/config/api-routes.ts`.

## 5. Brancher la gateway et la génération OpenAPI

**Gateway.** En dev, `proxy.conf.json` redirige `/api/**` et `/zones/**` de `localhost:4200` vers `localhost:8086`
(pas de problème CORS). En prod, renseigner `apiBaseUrl` dans `src/environments/environment.ts` :
l'intercepteur `apiBaseUrlInterceptor` préfixe automatiquement les appels.

**Clients OpenAPI.** Microservices démarrés, puis (Java requis par openapi-generator) :

```bash
npm run api:pricing    # lit http://localhost:8083/v3/api-docs (springdoc)
npm run api:risk       # lit http://localhost:8085/openapi.json (FastAPI)
```

Le client arrive dans `src/app/core/api/generated/<service>/`. Ensuite :

1. créer `HttpPricingApi extends PricingApi` qui délègue au client généré ;
2. dans `core/api/api.providers.ts`, remplacer `MockPricingApi` par `HttpPricingApi` ;
3. mettre `useMockBackend: false` dans l'environnement quand tous les services sont branchés.

Les composants ne changent pas : ils ne connaissent que `PricingApi`.

> Les scripts lisent les specs sur les ports directs des services (génération uniquement, en local).
> À l'exécution, l'application passe toujours par la gateway.

## 6. Remplacer l'authentification mock

L'auth est déjà découpée comme en production :

- `AuthService` : état (signals `user`, `isAuthenticated`), `login`, `register`, `logout` ;
- `authInterceptor` : ajoute `Authorization: Bearer <token>` sur les appels gateway ;
- `errorInterceptor` : 401 → déconnexion, 0/503 → message « service indisponible » ;
- `authGuard` / `guestGuard` : protègent `/espace/**` et les pages de connexion.

Pour la vraie auth :

- **JWT émis par la gateway** : écrire `HttpAuthApi extends AuthApi` (endpoints à définir), la brancher dans
  `api.providers.ts`, supprimer le bloc « Mode démo » de la page de connexion.
- **Keycloak** : utiliser `keycloak-angular`, faire lire le token à `AuthService.accessToken()`,
  remplacer les pages login/register par la redirection Keycloak, et remplir `Proprietaire.keycloakUserId` (MS1).

## 7. Points d'extension (TODO dans le code)

Rechercher `TODO(` dans `src/` : `TODO(auth)`, `TODO(backend)`, `TODO(gateway)`, `TODO(feature)`, `TODO(content)`, `TODO(MS1)`…
