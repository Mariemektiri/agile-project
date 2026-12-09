# Agile Project — Frontend

Interface web de l'API Agile Project : Next.js 16 (App Router), TypeScript et Tailwind CSS 4.

Pour l'instant, cette interface sait faire :

- se connecter avec un compte de l'API ;
- garder la session dans un cookie httpOnly ;
- protéger les pages ;
- afficher l'utilisateur connecté et son rôle dans la barre latérale ;
- lister les product backlogs à travers le client API typé.

## Démarrage

Prérequis :

- Node.js 22 ;
- l'API joignable, par exemple avec le port-forward minikube : `kubectl -n agile-project port-forward svc/agile-api 18080:80`.

```bash
cd frontend
cp .env.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:18080
npm install
npm run dev                  # http://localhost:3000
```

En production : `npm run build` puis `npm start`.

## Scripts

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run build` | Build de production (avec vérification TypeScript) |
| `npm start` | Démarre le build de production |
| `npm run lint` | ESLint |
| `npm test` | Tests unitaires (Vitest) |
| `npm run generate:api` | Régénère `src/lib/api-schema.d.ts` depuis `http://localhost:18080/v3/api-docs` (API démarrée) |

## Variables d'environnement

| Variable | Exemple | Rôle |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:18080` | URL de l'API Spring Boot, sans slash final |

## Authentification

```text
Navigateur ──(cookie httpOnly agile_session)──▶ Next.js ──(Authorization: Bearer <jwt>)──▶ API
```

1. **Connexion** (`/login`) : une Server Action appelle `POST /api/auth/login`. Le JWT renvoyé est stocké dans le cookie `agile_session`. Ce cookie est `httpOnly` : le JavaScript du navigateur ne peut pas le lire. Il est aussi `SameSite=Lax` et `Secure` en production. Il expire en même temps que le jeton, c'est-à-dire après 1 h.
2. **Client API typé** (`src/lib/api.ts`) : ce client utilise `openapi-fetch` avec les types générés par `openapi-typescript`.
   - Dans le navigateur, `api` envoie ses requêtes à `/backend/...`.
   - La route `src/app/backend/[...path]/route.ts` lit le cookie, ajoute l'en-tête `Authorization: Bearer <jwt>` et transmet la requête à `NEXT_PUBLIC_API_URL`. Seuls les chemins `/api/...` sont relayés.
   - Côté serveur, `createServerApi(token)` appelle directement l'API.
3. **Session expirée** : sans cookie ou avec un jeton expiré, le relais répond `401` sans appeler l'API. À la réception d'un `401`, le client redirige vers `/login?expired=1`. Cette page efface le cookie et affiche « Votre session a expiré ».
4. **Protection des pages** (`src/proxy.ts`, l'ancien « middleware » renommé en Next.js 16) :
   - toute page demandée sans session valide redirige vers `/login` ;
   - un utilisateur connecté qui ouvre `/login` est renvoyé vers l'accueil.
5. **Barre latérale** : elle affiche le nom (`sub`) et le rôle (`role`) lus dans le JWT, puis un bouton de déconnexion.

Les claims sont décodés sans vérifier la signature. Ce décodage sert seulement à l'affichage et aux redirections. C'est l'API qui vérifie le jeton à chaque appel.

## Tests

`npm test` lance 29 tests Vitest :

- `src/lib/__tests__/session.test.ts` : décodage du JWT et expiration ;
- `src/lib/__tests__/api.test.ts` :
  - ajout de l'en-tête `Authorization` ;
  - appel de `onUnauthorized` sur une réponse `401`, mais pas sur une réponse `403` ;
  - lecture de `NEXT_PUBLIC_API_URL` ;
- `src/lib/__tests__/backend-proxy.test.ts` : réponse `401` sans session ou avec une session expirée, transmission de la requête avec le Bearer, refus des chemins hors `/api` ;
- `src/proxy.test.ts` : redirections de protection des pages.

## Limites

- Le rôle DEV reçoit `403` sur `GET /api/product-backlogs`, à cause du `@PreAuthorize` de l'API. La page affiche alors « Accès refusé pour votre rôle. »
- L'API répond `500`, et non `401`, à un jeton expiré ou invalide. Le relais vérifie lui-même l'expiration avant d'appeler l'API. En revanche, un jeton dont la signature est fausse mais qui n'est pas expiré obtient toujours ce `500` de l'API.
