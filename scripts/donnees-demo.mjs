#!/usr/bin/env node
/**
 * Données de démonstration fictives (personnes, projet, stories inventés).
 *
 * 1. Crée tout par l'API, avec les vrais rôles et les vraies règles métier.
 * 2. Antidate l'historique des statuts en SQL : l'API date chaque changement
 *    de l'instant présent, ce qui donnerait un burndown d'un seul jour.
 *    Les dates sont recalées sur trois sprints : deux terminés, un en cours.
 *
 * À lancer sur une base vide, depuis la racine du dépôt, pile docker compose démarrée :
 *   node scripts/donnees-demo.mjs
 * Variables : DEMO_API (défaut http://localhost:8080), DB_PASSWORD (défaut changeme).
 * Le SQL passe par « docker compose exec db » : COMPOSE_PROJECT_NAME et COMPOSE_FILE sont respectés.
 */
import { execFileSync } from "node:child_process";

const API = (process.env.DEMO_API ?? "http://localhost:8080").replace(/\/+$/, "");
const DB_PASSWORD = process.env.DB_PASSWORD ?? "changeme";
const DEMO_PASSWORD = "Demo#2026";

async function call(method, path, token, body) {
  const res = await fetch(API + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> HTTP ${res.status} ${text}`);
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Date locale AAAA-MM-JJ décalée de n jours (fuseau de la machine, comme le navigateur). */
function day(offset) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// ---- Équipe fictive ----
const USERS = [
  { username: "camille.po", role: "PO" },
  { username: "julien.sm", role: "SCRUM_MASTER" },
  { username: "sarah.dev", role: "DEV" },
  { username: "karim.dev", role: "DEV" },
];

// ---- Sprints (décalages en jours par rapport à aujourd'hui) ----
const SPRINTS = [
  { key: "S1", name: "Sprint 1 – Comptes", start: -34, end: -21 },
  { key: "S2", name: "Sprint 2 – Catalogue des salles", start: -20, end: -7 },
  { key: "S3", name: "Sprint 3 – Réservation", start: -6, end: 7 },
];

const EPICS = [
  { key: "COMPTES", title: "Comptes et accès", description: "Inscription, connexion et gestion du mot de passe." },
  { key: "RESA", title: "Réservation", description: "Recherche de salles, réservation et annulation." },
  { key: "NOTIF", title: "Notifications", description: "E-mails de confirmation et rappels." },
];

/**
 * Stories : sprint, statut final, et jours (décalage) de passage en cours / terminé.
 * Tâches : [titre, statut, développeur].
 */
const STORIES = [
  // Sprint 1 : tout est terminé
  { title: "Créer un compte avec une adresse e-mail", epic: "COMPTES", points: 3, moscow: "MUST", sprint: "S1", status: "DONE", started: -33, done: -30,
    criteria: "Un e-mail de validation est envoyé ; un compte non validé ne peut pas réserver.",
    tasks: [["Formulaire d'inscription", "DONE", "sarah.dev"], ["Envoi de l'e-mail de validation", "DONE", "karim.dev"]] },
  { title: "Se connecter et se déconnecter", epic: "COMPTES", points: 2, moscow: "MUST", sprint: "S1", status: "DONE", started: -30, done: -27,
    criteria: "Après 5 échecs, la connexion est bloquée 10 minutes.",
    tasks: [["Page de connexion", "DONE", "sarah.dev"], ["Expiration de la session", "DONE", "karim.dev"]] },
  { title: "Réinitialiser son mot de passe", epic: "COMPTES", points: 3, moscow: "SHOULD", sprint: "S1", status: "DONE", started: -27, done: -23,
    criteria: "Le lien reçu par e-mail expire au bout d'une heure.",
    tasks: [["Lien de réinitialisation", "DONE", "karim.dev"], ["Formulaire du nouveau mot de passe", "DONE", "sarah.dev"]] },

  // Sprint 2 : une story n'a pas été terminée
  { title: "Consulter la liste des salles disponibles", epic: "RESA", points: 5, moscow: "MUST", sprint: "S2", status: "DONE", started: -19, done: -15,
    criteria: "La liste affiche le nom, la capacité et l'étage de chaque salle.",
    tasks: [["Endpoint de liste des salles", "DONE", "karim.dev"], ["Page liste des salles", "DONE", "sarah.dev"], ["Pagination", "DONE", "sarah.dev"]] },
  { title: "Filtrer les salles par capacité et équipement", epic: "RESA", points: 3, moscow: "SHOULD", sprint: "S2", status: "DONE", started: -15, done: -10,
    criteria: "Les filtres se combinent ; un filtre sans résultat affiche un message clair.",
    tasks: [["Filtres côté API", "DONE", "karim.dev"], ["Barre de filtres", "DONE", "sarah.dev"]] },
  { title: "Afficher le plan d'accès d'une salle", epic: "RESA", points: 2, moscow: "COULD", sprint: "S2", status: "TODO",
    criteria: "Le plan indique l'étage et le chemin depuis l'accueil.",
    tasks: [["Intégrer les plans des étages", "TODO", "sarah.dev"]] },

  // Sprint 3 : en cours
  { title: "Réserver une salle sur un créneau", epic: "RESA", points: 8, moscow: "MUST", sprint: "S3", status: "DONE", started: -6, done: -4,
    criteria: "Un créneau déjà pris ne peut pas être réservé ; la réservation apparaît aussitôt dans le planning.",
    tasks: [["Modèle de réservation", "DONE", "karim.dev"], ["Choix du créneau", "DONE", "sarah.dev"], ["Contrôle des chevauchements", "DONE", "karim.dev"]] },
  { title: "Recevoir un e-mail de confirmation", epic: "NOTIF", points: 3, moscow: "SHOULD", sprint: "S3", status: "DONE", started: -4, done: -2,
    criteria: "L'e-mail rappelle la salle, la date et le créneau.",
    tasks: [["Modèle d'e-mail", "DONE", "sarah.dev"], ["Envoi après réservation", "DONE", "karim.dev"]] },
  { title: "Annuler une réservation", epic: "RESA", points: 3, moscow: "MUST", sprint: "S3", status: "DONE", started: -3, done: -1,
    criteria: "L'annulation libère le créneau ; elle est impossible une fois le créneau commencé.",
    tasks: [["Endpoint d'annulation", "DONE", "karim.dev"], ["Bouton Annuler", "DONE", "sarah.dev"]] },
  { title: "Voir mes réservations à venir", epic: "RESA", points: 5, moscow: "MUST", sprint: "S3", status: "IN_PROGRESS", started: -1,
    criteria: "Les réservations sont triées par date ; les réservations passées n'apparaissent pas.",
    tasks: [["Endpoint « mes réservations »", "DONE", "karim.dev"], ["Page Mes réservations", "IN_PROGRESS", "sarah.dev"], ["Tri et regroupement par jour", "TODO", "sarah.dev"]] },
  { title: "Être prévenu d'un conflit de créneau", epic: "NOTIF", points: 5, moscow: "SHOULD", sprint: "S3", status: "IN_PROGRESS", started: 0,
    criteria: "Un message explique le conflit et propose les créneaux libres les plus proches.",
    tasks: [["Détection du conflit", "IN_PROGRESS", "karim.dev"], ["Suggestion de créneaux libres", "TODO", null]] },
  { title: "Exporter mes réservations au format iCal", epic: "RESA", points: 2, moscow: "COULD", sprint: "S3", status: "TODO",
    criteria: "Le fichier s'importe dans un agenda standard.",
    tasks: [["Génération du fichier .ics", "TODO", null]] },

  // Product backlog : pas encore planifié
  { title: "Réserver une salle de façon récurrente", epic: "RESA", points: 5, moscow: "SHOULD",
    criteria: "Une réservation peut se répéter chaque semaine jusqu'à une date de fin." },
  { title: "Recevoir un rappel la veille d'une réservation", epic: "NOTIF", points: 3, moscow: "COULD",
    criteria: "Le rappel est envoyé à 18 h la veille ; il peut être désactivé." },
  { title: "Se connecter avec le compte de l'entreprise", epic: "COMPTES", points: 5, moscow: "COULD",
    criteria: "La connexion unique crée le compte au premier accès." },
  { title: "Tableau d'occupation des salles pour l'administrateur", points: 8, moscow: "WONT",
    criteria: "Taux d'occupation par salle et par semaine." },
];

function sql(statements) {
  const args = ["compose", "exec", "-T", "db", "mysql", "-uroot", `-p${DB_PASSWORD}`, "--default-character-set=utf8mb4", "agile_db"];
  execFileSync("docker", args, { input: statements, stdio: ["pipe", "inherit", "inherit"] });
}

async function main() {
  const existing = await fetch(`${API}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "camille.po", password: DEMO_PASSWORD }),
  });
  if (existing.ok) throw new Error("Les données de démo existent déjà : partir d'une base vide (docker compose down -v).");

  const token = {};
  for (const u of USERS) {
    await call("POST", "/api/auth/register", undefined, { username: u.username, email: `${u.username}@example.com`, password: DEMO_PASSWORD, role: u.role });
    token[u.username] = await call("POST", "/api/auth/login", undefined, { username: u.username, password: DEMO_PASSWORD });
  }
  const PO = token["camille.po"], SM = token["julien.sm"];
  const devIds = Object.fromEntries((await call("GET", "/api/users", SM)).map((u) => [u.username, u.id]));

  const backlog = await call("POST", "/api/product-backlogs", PO, { name: "Réservation de salles de réunion" });
  const epics = {};
  for (const e of EPICS) {
    epics[e.key] = await call("POST", "/api/epics", PO, { title: e.title, description: e.description, productBacklog: { id: backlog.id } });
  }

  const sprints = {};
  for (const s of SPRINTS) {
    const sprint = await call("POST", "/api/sprints", SM, { name: s.name, startDate: day(s.start), endDate: day(s.end) });
    const sb = await call("POST", "/api/sprint-backlogs", SM, { name: `Backlog ${s.name}`, sprint: { id: sprint.id } });
    sprints[s.key] = { ...s, id: sprint.id, backlogId: sb.id };
  }

  const updates = [];
  for (const [i, st] of STORIES.entries()) {
    const story = await call("POST", "/api/user-stories", PO, {
      title: st.title,
      description: `En tant qu'utilisateur, je veux ${st.title.charAt(0).toLowerCase()}${st.title.slice(1)}.`,
      acceptanceCriteria: st.criteria,
      storyPoints: st.points,
      status: "TODO",
      productBacklog: { id: backlog.id },
      ...(st.epic ? { epic: { id: epics[st.epic].id } } : {}),
    });
    await call("PUT", `/api/user-stories/${story.id}/moscow?priority=${st.moscow}`, PO);
    await call("PUT", `/api/user-stories/${story.id}/priority?priority=${i + 1}`, PO);

    // Création antidatée : avant le début du premier sprint
    updates.push([story.id, "TODO", day(SPRINTS[0].start - 3), "09:00:00"]);
    if (!st.sprint) continue;

    const sp = sprints[st.sprint];
    await call("PUT", `/api/user-stories/${story.id}/assign-to-sprint`, SM, { sprintId: sp.id, sprintBacklogId: sp.backlogId });
    for (const [title, status, dev] of st.tasks) {
      const devToken = token[dev ?? "sarah.dev"];
      const task = await call("POST", "/api/tasks", devToken, { title, status: "TODO", userStory: { id: story.id }, sprintBacklog: { id: sp.backlogId } });
      if (dev) await call("PUT", `/api/tasks/${task.id}/assign/${devIds[dev]}`, SM);
      if (status !== "TODO") await call("PUT", `/api/tasks/${task.id}/status?status=${status}`, devToken);
    }
    if (st.status !== "TODO") {
      await call("PUT", `/api/user-stories/${story.id}/status?status=IN_PROGRESS`, SM);
      updates.push([story.id, "IN_PROGRESS", day(st.started), "10:00:00"]);
    }
    if (st.status === "DONE") {
      await call("PUT", `/api/user-stories/${story.id}/status?status=DONE`, SM);
      updates.push([story.id, "DONE", day(st.done), "16:30:00"]);
    }
  }

  sql(
    updates
      .map(([id, status, date, time]) => `UPDATE status_history SET changed_at = '${date} ${time}' WHERE user_story_id = ${id} AND new_status = '${status}';`)
      .join("\n") + "\n",
  );

  console.log(`Données de démo créées : ${STORIES.length} stories, ${SPRINTS.length} sprints, ${updates.length} changements de statut antidatés.`);
  console.log(`Comptes (mot de passe ${DEMO_PASSWORD}) : ${USERS.map((u) => `${u.username} (${u.role})`).join(", ")}`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
