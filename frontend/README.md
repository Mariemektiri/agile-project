# Agile Project — Frontend

Interface web de l'API Agile Project : Next.js 16 (App Router), TypeScript et Tailwind CSS 4. Formulaires avec react-hook-form et zod.

Cette interface permet de :

- se connecter avec un compte de l'API ;
- garder la session dans un cookie httpOnly ;
- protéger les pages ;
- afficher l'utilisateur connecté et son rôle dans la barre latérale ;
- consulter les projets, leurs epics et leurs user stories ;
- créer des projets, des epics et des user stories ;
- modifier la priorité, la MoSCoW et le statut d'une user story.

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

## Pages

Un « projet » correspond à un **product backlog** de l'API : c'est l'entité qui regroupe les epics et les user stories.

| Page | Contenu | Appels API |
|---|---|---|
| `/projects` | Liste des projets | `GET /api/product-backlogs` |
| `/projects/new` | Création d'un projet (nom) | `POST /api/product-backlogs` |
| `/projects/[id]` | Détail : les epics avec leurs user stories, puis les stories sans epic | `GET /api/product-backlogs/{id}`, `GET /api/epics`, `GET /api/user-stories` |
| `/projects/[id]/epics/new` | Création d'un epic (titre, description) | `POST /api/epics` |
| `/projects/[id]/stories/new` | Création d'une user story (titre, description, critères, epic facultatif), au statut « À faire » | `POST /api/user-stories` |
| `/projects/[id]/stories/[storyId]/edit` | Modification de la MoSCoW, de la priorité ou du statut | `PUT /api/user-stories/{id}/moscow`, `/priority`, `/status` |

L'API ne propose pas d'endpoint qui filtre les epics ou les stories par projet. La page de détail charge donc les listes complètes, puis garde les éléments dont `productBacklog.id` correspond au projet.

Chaque page gère trois états :

- **chargement** : un indicateur s'affiche ;
- **erreur** : le message de l'API s'affiche avec un bouton « Réessayer ». Une règle métier de l'API (400) est affichée telle quelle, par exemple « Impossible de passer à DONE sans tâches » ;
- **liste vide** : un message s'affiche, qui indique qui peut créer l'élément.

### Validation des formulaires

Les schémas zod sont dans `src/lib/schemas.ts` :

- les champs texte sont limités à 255 caractères, la taille des colonnes `VARCHAR(255)` de l'API ;
- le nom du projet et les titres sont obligatoires ;
- la priorité doit être un entier supérieur ou égal à 1 ;
- la MoSCoW et le statut se limitent aux valeurs des enums de l'API.

### Droits par rôle

Les règles sont recopiées de `SecurityConfig` et des `@PreAuthorize` de l'API, dans `src/lib/permissions.ts`. L'interface masque les actions interdites. Si l'utilisateur ouvre directement l'URL d'une page interdite, un message s'affiche à la place du formulaire.

| Action | PO | Scrum Master | DEV |
|---|:-:|:-:|:-:|
| Voir les projets, epics et user stories | ✅ | ✅ | ❌ |
| Créer un projet, un epic, une user story | ✅ | ❌ | ❌ |
| Modifier la MoSCoW ou la priorité d'une story | ✅ | ❌ | ❌ |
| Modifier le statut d'une story | ❌ | ✅ | ❌ |

## Tests

`npm test` lance 47 tests Vitest :

- `src/lib/__tests__/session.test.ts` : décodage du JWT et expiration ;
- `src/lib/__tests__/api.test.ts` :
  - ajout de l'en-tête `Authorization` ;
  - appel de `onUnauthorized` sur une réponse `401`, mais pas sur une réponse `403` ;
  - lecture de `NEXT_PUBLIC_API_URL` ;
- `src/lib/__tests__/backend-proxy.test.ts` : réponse `401` sans session ou avec une session expirée, transmission de la requête avec le Bearer, refus des chemins hors `/api` ;
- `src/proxy.test.ts` : redirections de protection des pages ;
- `src/lib/__tests__/permissions.test.ts` : droits par rôle ;
- `src/lib/__tests__/schemas.test.ts` : validation des formulaires et corps envoyé pour une user story ;
- `src/lib/__tests__/api-errors.test.ts` : messages d'erreur ;
- `src/lib/__tests__/project-data.test.ts` : filtrage des epics et des stories d'un projet.

## Limites

- L'API ne propose aucune modification du nom d'un projet, d'un epic, ni du titre, de la description ou des critères d'une user story. Seules la priorité, la MoSCoW et le statut d'une story sont modifiables.
- Le rôle DEV n'a accès à aucun projet : l'API lui renvoie `403` sur les product backlogs, les epics et les user stories.
- Un projet inexistant (`/projects/999`) affiche « Erreur HTTP 500 », parce que l'API répond `500` au lieu de `404`.
- L'API répond `500`, et non `401`, à un jeton expiré ou invalide. Le relais vérifie lui-même l'expiration avant d'appeler l'API. En revanche, un jeton dont la signature est fausse mais qui n'est pas expiré obtient toujours ce `500` de l'API.
