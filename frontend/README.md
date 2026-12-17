# Agile Project — Frontend

Interface web de l'API Agile Project : Next.js 16 (App Router), TypeScript et Tailwind CSS 4. Formulaires avec react-hook-form et zod, glisser-déposer avec dnd-kit, graphiques avec Recharts.

Cette interface permet de :

- se connecter avec un compte de l'API ;
- garder la session dans un cookie httpOnly ;
- protéger les pages ;
- afficher l'utilisateur connecté et son rôle dans la barre latérale ;
- consulter les projets, leurs epics et leurs user stories ;
- créer des projets, des epics et des user stories ;
- modifier la priorité, la MoSCoW et le statut d'une user story ;
- prioriser le backlog d'un projet : filtres, tri, recherche, glisser-déposer et sélecteur MoSCoW ;
- suivre le sprint en cours sur un tableau de tâches déplaçables, créer un sprint et lui affecter des user stories ;
- consulter un tableau de bord par sprint : user stories par statut et vélocité.

## Démarrage

Prérequis :

- Node.js 22 ;
- l'API joignable, par exemple avec le port-forward minikube : `kubectl -n agile-project port-forward svc/agile-api 18080:80`.

```bash
cd frontend
cp .env.example .env.local   # API_URL=http://localhost:18080
npm install
npm run dev                  # http://localhost:3000
```

En production : `npm run build` puis `npm start`.

## Scripts

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run build` | Build de production (avec vérification TypeScript) |
| `npm start` | Démarre le build de production avec `next start`. Next avertit que cette commande n'est pas prévue pour `output: "standalone"` ; elle répond quand même. Le serveur de l'image est `node .next/standalone/server.js`. |
| `npm run lint` | ESLint |
| `npm run typecheck` | Génère les types des routes (`next typegen`) puis vérifie le typage (`tsc --noEmit`) |
| `npm test` | Tests unitaires et tests de composants (Vitest) |
| `npm run test:e2e` | Parcours de bout en bout (Playwright) sur la vraie API |
| `npm run generate:api` | Régénère `src/lib/api-schema.d.ts` depuis `http://localhost:18080/v3/api-docs` (API démarrée) |

## Variables d'environnement

| Variable | Exemple | Rôle |
|---|---|---|
| `API_URL` | `http://localhost:18080` | URL de l'API Spring Boot, sans slash final. Lue par le serveur Next à chaque requête, jamais envoyée au navigateur : une même image Docker sert donc partout. |
| `NEXT_PUBLIC_API_URL` | `http://localhost:18080` | Ancien nom, lu seulement si `API_URL` est absente. Next fige sa valeur au moment du build : à éviter dans une image. |
| `COOKIE_SECURE` | `false` | Force l'attribut `Secure` du cookie de session (`true` ou `false`). Par défaut, il est actif en production. À mettre à `false` si l'interface est servie en HTTP simple sur un autre hôte que `localhost`, sinon le navigateur refuse le cookie et la connexion échoue. |

## Authentification

```text
Navigateur ──(cookie httpOnly agile_session)──▶ Next.js ──(Authorization: Bearer <jwt>)──▶ API
```

1. **Connexion** (`/login`) : une Server Action appelle `POST /api/auth/login`. Le JWT renvoyé est stocké dans le cookie `agile_session`. Ce cookie est `httpOnly` : le JavaScript du navigateur ne peut pas le lire. Il est aussi `SameSite=Lax` et `Secure` en production (voir `COOKIE_SECURE`). Il expire en même temps que le jeton, c'est-à-dire après 1 h.
2. **Client API typé** (`src/lib/api.ts`) : ce client utilise `openapi-fetch` avec les types générés par `openapi-typescript`.
   - Dans le navigateur, `api` envoie ses requêtes à `/backend/...`.
   - La route `src/app/backend/[...path]/route.ts` lit le cookie, ajoute l'en-tête `Authorization: Bearer <jwt>` et transmet la requête à `API_URL`. Seuls les chemins `/api/...` sont relayés.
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
| `/projects/[id]/stories/suggest` | Suggestions de user stories à partir d'une description libre (PO). Chaque suggestion est modifiable et n'est enregistrée que si le PO l'ajoute au projet | `POST /api/user-stories/generate`, `POST /api/user-stories` |
| `/projects/[id]/backlog` | Vue Backlog : liste des user stories du projet (voir plus bas) | mêmes lectures que le détail, `PUT /api/user-stories/{id}/priority`, `PUT /api/user-stories/{id}/moscow` |
| `/projects/[id]/stories/[storyId]/edit` | Modification de la MoSCoW, de la priorité ou du statut | `PUT /api/user-stories/{id}/moscow`, `/priority`, `/status` |

L'API ne propose pas d'endpoint qui filtre les epics ou les stories par projet. La page de détail charge donc les listes complètes, puis garde les éléments dont `productBacklog.id` correspond au projet.

Chaque page gère trois états :

- **chargement** : un indicateur s'affiche ;
- **erreur** : le message de l'API s'affiche avec un bouton « Réessayer ». Une règle métier de l'API (400) est affichée telle quelle, par exemple « Impossible de passer à DONE sans tâches » ;
- **liste vide** : un message s'affiche, qui indique qui peut créer l'élément.

### Vue Backlog

- **Recherche** : dans le titre, la description et les critères d'acceptation, sans tenir compte de la casse ni des accents.
- **Filtres** : par statut, par priorité MoSCoW (« Non définie » compris) et par epic (« Sans epic » compris). Les filtres se combinent, et le compteur indique le nombre de stories affichées sur le total.
- **Tri** : ordre du backlog (priorité croissante), titre, statut ou MoSCoW.
- **Glisser-déposer** (dnd-kit), à la souris avec la poignée ⠿ ou au clavier (Espace, flèches, Espace) :
  - l'API n'a pas de champ « ordre ». Le nouvel ordre est donc enregistré dans la **priorité numérique** : les stories sont renumérotées de 1 à n, et un appel `PUT /priority` part pour chaque story dont la priorité change, car l'API n'a pas d'endpoint de mise à jour groupée ;
  - le glisser-déposer n'est proposé qu'en « Ordre du backlog », sans filtre ni recherche. Sur une liste partielle, la position n'aurait pas de sens.
- **Sélecteur MoSCoW** (Must, Should, Could, Won't) sur chaque ligne : il appelle `PUT /api/user-stories/{id}/moscow`.
- **Mise à jour optimiste** :
  - le changement s'affiche avant la réponse de l'API, et le sélecteur reste verrouillé pendant l'appel ;
  - si l'API refuse, l'ancienne valeur ou l'ancien ordre revient à l'écran, avec un message d'erreur ;
  - pour un réordonnancement refusé en partie, les stories déjà modifiées côté API reçoivent à nouveau leur ancienne priorité.
- **Rôles** : le PO peut glisser-déposer et changer la MoSCoW. Le Scrum Master voit le backlog en lecture seule. Le rôle DEV n'y a pas accès.

### Sprint en cours (`/sprint`)

Le sprint en cours est celui dont les dates de début et de fin encadrent la date du jour. L'API accepte des sprints qui se chevauchent : dans ce cas, c'est celui qui a commencé le plus tard qui est retenu.

- **Tableau** : trois colonnes, À faire, En cours et Terminé.
  - Une tâche appartient au sprint par son sprint backlog, ou à défaut par la user story à laquelle elle est rattachée.
  - Une tâche sans statut s'affiche dans « À faire ».
- **Déplacement d'une carte** : à la souris avec la poignée ⠿, ou avec les boutons « → En cours », « → Terminé », etc., utilisables au clavier. Chaque déplacement appelle `PUT /api/tasks/{id}/status`.
  - Le déplacement est optimiste : la carte change de colonne avant la réponse de l'API.
  - En cas d'échec, la carte revient à sa place et un message s'affiche avec un bouton « Réessayer ».
- **Indicateur d'avancement** :
  - part des tâches terminées (barre de progression, avec le nombre de tâches en cours) ;
  - temps écoulé du sprint (jour n sur N).
- **Création de sprint** (Scrum Master) : formulaire zod qui demande un nom, une date de début et une date de fin, la fin ne pouvant pas précéder le début.
  - Le formulaire appelle `POST /api/sprints`, puis `POST /api/sprint-backlogs`, car l'affectation des stories exige un sprint backlog.
  - Si le sprint backlog manque, un bouton permet de le créer.
- **Affectation des user stories** (Scrum Master) : choisir un projet, puis « Ajouter au sprint » sur chaque story qui n'est dans aucun sprint. L'appel est `PUT /api/user-stories/{id}/assign-to-sprint`.
- **Erreurs réseau** :
  - requête impossible à envoyer : « Erreur réseau… » ;
  - navigateur hors ligne : un bandeau s'affiche et les déplacements sont suspendus jusqu'au retour de la connexion ;
  - API injoignable : le relais `/backend` répond `502` ;
  - API trop lente, au-delà de 15 s : le relais répond `504`.
  
  Chaque cas a son propre message.

Droits sur cette page, d'après l'API :

| Action | PO | Scrum Master | DEV |
|---|:-:|:-:|:-:|
| Voir le tableau | ❌ | ✅ | ✅ |
| Déplacer une tâche (changer son statut) | ❌ | ❌ | ✅ |
| Créer un sprint, affecter des stories | ❌ | ✅ | ❌ |

Le rôle DEV n'a pas accès à `/api/sprints`. Le sprint lui est donc déduit des tâches, dont le JSON contient le sprint et ses dates. Après la connexion, le DEV arrive directement sur `/sprint`.

### Tableau de bord (`/dashboard`)

Les chiffres viennent de `GET /api/user-stories` et de `GET /api/sprints/{id}/burndown`. Le Scrum Master lit aussi `GET /api/sprints`.

- **Sélecteur de sprint** : le sprint en cours est choisi par défaut.
- **User stories par statut** : le nombre de stories du sprint à faire, en cours et terminées, avec la part de chaque statut.
- **Vélocité par sprint** :
  - graphique en barres Recharts, avec une infobulle au survol et un tableau « Voir les données » ;
  - la vélocité est le **nombre de stories au statut « Terminée »** dans chaque sprint, d'après leur statut actuel. Les story points ne sont pas encore pris en compte ici.
- **Burndown** (sprint sélectionné, accessible au PO et au Scrum Master) :
  - courbe Recharts du **restant réel** en fin de journée et **ligne idéale** en pointillés, avec légende, infobulle au survol et tableau « Voir les données » ;
  - les valeurs sont celles renvoyées par l'API, sans recalcul côté interface. Les jours futurs n'ont pas de restant réel, la courbe s'arrête donc à aujourd'hui ;
  - l'unité affichée est celle de l'API : story points (une story sans estimation compte pour 1) ou nombre de stories ;
  - les stories terminées sans historique (`excludedStoryIds`) sont signalées par un avertissement, car l'API les exclut du calcul ;
  - un sprint sans story affiche un état vide au lieu d'une courbe à zéro ; une erreur de l'API (sprint sans dates : `400`) s'affiche avec un bouton « Réessayer ».

Différences selon le rôle :

- **PO** : il n'a pas accès à `/api/sprints`, donc ses sprints sont déduits des stories. Un sprint sans aucune story n'apparaît pas pour lui.
- **DEV** : il n'a pas accès au tableau de bord, car l'API lui refuse les user stories.

### Validation des formulaires

Les schémas zod sont dans `src/lib/schemas.ts` :

- les champs texte sont limités à 255 caractères, la taille des colonnes `VARCHAR(255)` de l'API, sauf la description (1000) et les critères d'acceptation (2000) d'une user story ;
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

## Image Docker

Le `Dockerfile` construit l'image en trois étapes :

1. `deps` : `npm ci` ;
2. `build` : `npm run build`, en sortie `standalone` (`output: "standalone"` dans `next.config.ts`) ;
3. `runner` : `node:22-alpine` avec seulement `.next/standalone` et `.next/static`. Le serveur est lancé par `node server.js`, sous l'utilisateur `node` (uid 1000), sur le port 3000.

L'URL de l'API n'est pas figée dans l'image : `API_URL` est lue au démarrage.

```bash
docker build -t agile-frontend:1.0 .
docker run --rm -p 3000:3000 -e API_URL=http://host.docker.internal:18080 agile-frontend:1.0
```

L'image fait 305 Mo. Les 11 parcours Playwright passent contre ce conteneur (`E2E_BASE_URL=http://localhost:3200`, API minikube par port-forward).

Pour lancer l'interface avec l'API et MySQL, voir `docker compose` et Kubernetes dans le README racine.

## Tests

### Tests unitaires et de composants (Vitest)

`npm test` lance 127 tests répartis en deux projets Vitest :

- `unit` (environnement Node, fichiers `*.test.ts`) : logique pure, 90 tests ;
- `components` (jsdom et React Testing Library, fichiers `*.test.tsx`) : 37 tests de composants.

Tests unitaires :

- `src/lib/__tests__/session.test.ts` : décodage du JWT, expiration, attribut `Secure` du cookie ;
- `src/lib/__tests__/api.test.ts` :
  - ajout de l'en-tête `Authorization` ;
  - appel de `onUnauthorized` sur une réponse `401`, mais pas sur une réponse `403` ;
  - lecture de `API_URL`, avec repli sur `NEXT_PUBLIC_API_URL` ;
- `src/lib/__tests__/backend-proxy.test.ts` : réponse `401` sans session ou avec une session expirée, transmission de la requête avec le Bearer, refus des chemins hors `/api` ;
- `src/proxy.test.ts` : redirections de protection des pages ;
- `src/lib/__tests__/permissions.test.ts` : droits par rôle ;
- `src/lib/__tests__/schemas.test.ts` : validation des formulaires et corps envoyé pour une user story ;
- `src/lib/__tests__/api-errors.test.ts` : messages d'erreur ;
- `src/lib/__tests__/project-data.test.ts` : filtrage des epics et des stories d'un projet ;
- `src/lib/__tests__/backlog.test.ts` : recherche, filtres, tris, calcul du réordonnancement et mise à jour MoSCoW optimiste ;
- `src/lib/__tests__/sprint.test.ts` : sprint en cours, tâches du sprint, colonnes, avancement, durée ;
- `src/lib/__tests__/dashboard.test.ts` : sprints affichés, décompte par statut, vélocité, lecture de la réponse du burndown (scénario de référence du backend), libellés et unité.

Le fichier `backend-proxy.test.ts` couvre aussi les réponses `502` et `504` du relais.

Tests de composants (l'API est simulée avec `vi.mock`) :

- `src/components/__tests__/states-and-form.test.tsx` : rôles ARIA des états (chargement, erreur, vide), bouton « Réessayer » au clavier, libellés et erreurs des champs ;
- `src/components/__tests__/nav-links.test.tsx` : liens selon le rôle, `aria-current` sur la page courante ;
- `src/app/login/login-form.test.tsx` : champs étiquetés, saisie au clavier, erreur renvoyée, nom conservé, comptes de démonstration ;
- `src/app/login/api-status.test.tsx` : message pendant le réveil de l'API ;
- `src/app/(app)/projects/[id]/stories/suggest/story-suggestions.test.tsx` : suggestions modifiables, création d'une seule suggestion, messages 429 et 503 ;
- `src/app/(app)/sprint/sprint-form.test.tsx` : date de fin antérieure refusée sans appel à l'API, création du sprint puis du sprint backlog, erreur de l'API ;
- `src/app/(app)/sprint/sprint-board.test.tsx` : colonnes, déplacement par bouton avec appel `PUT /api/tasks/{id}/status`, retour arrière si l'API refuse, lecture seule ;
- `src/app/(app)/dashboard/burndown-chart.test.tsx` : description du graphique, légende, tableau des données.

### Parcours de bout en bout (Playwright)

Les parcours tournent sur la **vraie API**, sans simulation : elle doit répondre sur `API_URL` (par défaut `http://localhost:18080`). Chaque test crée ses propres utilisateurs PO, SM et DEV, un projet, un sprint qui commence le jour même, une story et une tâche, via l'API (`e2e/fixtures.ts`). Playwright construit le frontend puis le sert sur le port 3100, qui doit être libre, avec le serveur standalone (`node .next/standalone/server.js`) qui tourne aussi dans l'image Docker.

```bash
npm run test:e2e                                  # utilise le Chrome installé
npx playwright install chromium && E2E_CHANNEL=chromium npm run test:e2e   # sans Chrome
E2E_BASE_URL=http://localhost:3000 npm run test:e2e   # frontend déjà démarré (Docker, compose, Ingress) : rien n'est construit
```

| Fichier | Parcours |
|---|---|
| `e2e/connexion.spec.ts` | page protégée renvoyée vers la connexion, mauvais mot de passe, connexion au clavier avec redirection selon le rôle, déconnexion, arrivée du DEV sur le sprint |
| `e2e/creation-story.spec.ts` | le PO crée une story depuis la page du projet ; validation du titre ; story vérifiée dans l'API |
| `e2e/deplacement-carte.spec.ts` | glisser-déposer d'une carte à la souris, puis déplacement au clavier ; statut vérifié dans l'API et après rechargement |
| `e2e/accessibilite.spec.ts` | analyse axe-core (WCAG 2.1 A et AA) de toutes les pages pour chaque rôle, en thème clair et sombre ; absence de défilement horizontal à 375 px ; lien d'évitement, focus visible, `aria-current` |

Dernière exécution : 11 parcours, 11 réussis.

## Accessibilité et responsive

Vérifié par `e2e/accessibilite.spec.ts`, les tests de composants et les règles ESLint `jsx-a11y` (règles recommandées, en erreur) :

- **Libellés** : chaque champ a un libellé associé ; les boutons-icônes (poignées de déplacement) ont un `aria-label` ; les graphiques ont une description et un tableau « Voir les données ».
- **Contraste** : aucune violation axe en thème clair ni en thème sombre du système. L'interface est volontairement en thème clair seul (`color-scheme: light`) : avant ce choix, le thème sombre du système rendait le texte des cartes blanches illisible (contraste 1,17:1). Les textes gris trop pâles ont été foncés.
- **Clavier** : lien « Aller au contenu » en premier arrêt de tabulation ; contour de focus de 2 px sur tous les éléments interactifs ; une carte du tableau de sprint se déplace sans souris avec ses boutons « → statut » (vérifié de bout en bout ; le glisser-déposer au clavier, Espace puis flèches, est disponible mais n'est pas testé automatiquement) ; le lien de la page courante porte `aria-current="page"`.
- **Responsive** : sous 768 px, la barre latérale devient un bandeau en haut de page ; les colonnes du sprint, les filtres du backlog et les tuiles du tableau de bord s'empilent ; aucune page ne défile horizontalement à 375 px.

Cette vérification est automatique et partielle : elle ne remplace pas un test avec un lecteur d'écran réel.

## Limites

- L'API ne propose aucune modification du nom d'un projet, d'un epic, ni du titre, de la description ou des critères d'une user story. Seules la priorité, la MoSCoW et le statut d'une story sont modifiables.
- L'ordre du backlog et la MoSCoW partagent le même champ `priority` de l'API. Choisir une MoSCoW fixe la priorité à 1, 2, 3 ou 4, ce qui peut déplacer la story dans l'ordre du backlog ou la mettre à égalité avec une autre. À égalité, la story la plus ancienne passe en premier.
- Le rôle DEV n'a accès à aucun projet : l'API lui renvoie `403` sur les product backlogs, les epics et les user stories.
- L'API ne permet ni de supprimer un sprint ni de retirer une user story d'un sprint.
- Vélocité en nombre de stories seulement : le champ `storyPoints` n'est ni saisi ni utilisé par l'interface.
- Le DEV voit les tâches de tous les développeurs, car `GET /api/tasks` les renvoie toutes ; le tableau prend le sprint en cours parmi elles.
- L'interface ne crée pas de tâches. Le DEV, seul autorisé à en créer, n'a pas accès en lecture aux user stories ni aux sprint backlogs, et ne peut donc pas choisir à quoi rattacher une tâche.
