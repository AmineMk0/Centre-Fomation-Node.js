// Exemples locaux, sans authentification, requête API ou persistance.
const sessionsTrainerId = "demo-jawad";
const sessionListModuleExamples = [
  {
    id: "list-javascript",
    name: "JavaScript",
    trainerId: "demo-jawad",
    domain: { id: "informatique", name: "Informatique" },
    chapters: [
      {
        id: "list-js-intro",
        title: "Introduction à JS",
        elements: [{ id: "list-js-basics", title: "Fondamentaux" }],
      },
      {
        id: "list-js-dom",
        title: "Manipulation du DOM",
        elements: [{ id: "list-js-events", title: "Événements" }],
      },
    ],
  },
  {
    id: "list-mongodb",
    name: "MongoDB",
    trainerId: "demo-jawad",
    domain: { id: "informatique", name: "Informatique" },
    chapters: [
      {
        id: "list-mongo-intro",
        title: "Introduction",
        elements: [
          { id: "list-mongo-docs", title: "Documents et collections" },
        ],
      },
    ],
  },
  {
    id: "list-python",
    name: "Python",
    trainerId: "demo-jawad",
    domain: { id: "informatique", name: "Informatique" },
    chapters: [
      {
        id: "list-python-basics",
        title: "Bases de Python",
        elements: [{ id: "list-python-syntax", title: "Syntaxe" }],
      },
    ],
  },
];
const sessionListExamples = [
  {
    id: "list-session-13",
    title: "Séance 13",
    trainerId: "demo-jawad",
    moduleId: "list-javascript",
    chapterIds: ["list-js-intro"],
    elementIds: ["list-js-basics"],
    date: "2026-12-30",
    startTime: "14:00",
    endTime: "16:00",
    mode: "presentiel",
    capacity: 20,
    price: 500,
    actions: { canView: true, canEdit: true, canDelete: true },
  },
  {
    id: "list-session-12",
    title: "Séance 12",
    trainerId: "demo-jawad",
    moduleId: "list-javascript",
    chapterIds: ["list-js-dom"],
    elementIds: ["list-js-events"],
    date: "2026-12-28",
    startTime: "10:00",
    endTime: "12:00",
    mode: "distance",
    capacity: 30,
    price: 450,
    actions: { canView: true, canEdit: true, canDelete: true },
  },
  {
    id: "list-session-5",
    title: "Séance 5",
    trainerId: "demo-jawad",
    moduleId: "list-mongodb",
    chapterIds: ["list-mongo-intro"],
    elementIds: ["list-mongo-docs"],
    date: "2026-12-25",
    startTime: "14:00",
    endTime: "17:00",
    mode: "hybride",
    capacity: 25,
    price: 600,
    actions: { canView: true, canEdit: true, canDelete: true },
  },
  {
    id: "list-session-4",
    title: "Séance 4",
    trainerId: "demo-jawad",
    moduleId: "list-python",
    chapterIds: ["list-python-basics"],
    elementIds: ["list-python-syntax"],
    date: "2026-12-20",
    startTime: "09:00",
    endTime: "12:00",
    mode: "presentiel",
    capacity: 20,
    price: 550,
    actions: { canView: true, canEdit: true, canDelete: true },
  },
];
const sessionModeLabels = {
  presentiel: "Présentiel",
  distance: "À distance",
  hybride: "Les deux",
};
const sessionsPerPage = 10;
let trainerSessionRecords = [];
let trainerSessionModules = sessionListModuleExamples;
let sessionStatusLabels = {}; // Aucun statut de séance confirmé dans les modèles disponibles.
let currentSessionsPage = 1;

const sessionsFilters = document.getElementById("sessions-filters");
const sessionsSearch = document.getElementById("sessions-search");
const sessionsDomain = document.getElementById("sessions-domain");
const sessionsModule = document.getElementById("sessions-module");
const sessionsStatus = document.getElementById("sessions-status");
const sessionsBody = document.getElementById("trainer-sessions-table-body");
const sessionsPrevious = document.getElementById("sessions-previous");
const sessionsNext = document.getElementById("sessions-next");
const sessionsActionFeedback = document.getElementById(
  "sessions-action-feedback",
);

function ownedSessionModules() {
  return trainerSessionModules.filter(
    (module) => module.trainerId === sessionsTrainerId,
  );
}
function sessionModuleRecord(session) {
  return ownedSessionModules().find((module) => module.id === session.moduleId);
}
function ownedTrainerSessions() {
  return trainerSessionRecords.filter(
    (session) =>
      session.trainerId === sessionsTrainerId && sessionModuleRecord(session),
  );
}
function sessionStatusesEnabled() {
  return Object.keys(sessionStatusLabels).length > 0;
}
function normalizedSessionSearch(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr");
}
function sessionListDate(date) {
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}
function sessionContentLabel(session) {
  const module = sessionModuleRecord(session);
  if (!module) return "";
  const elementIds = new Set(session.elementIds || []);
  return module.chapters
    .flatMap((chapter, index) =>
      (session.chapterIds || []).includes(chapter.id) ||
      chapter.elements.some((element) => elementIds.has(element.id))
        ? [`Chapitre ${index + 1} : ${chapter.title}`]
        : [],
    )
    .join(" · ");
}
function sessionListDuration(session) {
  const toMinutes = (time) => {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
  };
  const duration = toMinutes(session.endTime) - toMinutes(session.startTime);
  if (!Number.isFinite(duration) || duration <= 0) return "—";
  const hours = Math.floor(duration / 60),
    minutes = duration % 60;
  return [hours ? `${hours} h` : "", minutes ? `${minutes} min` : ""]
    .filter(Boolean)
    .join(" ");
}
function filteredTrainerSessions() {
  const query = normalizedSessionSearch(sessionsSearch.value.trim());
  return ownedTrainerSessions().filter((session) => {
    const module = sessionModuleRecord(session);
    const searchable = `${session.title} ${module.name} ${sessionContentLabel(session)} ${sessionListDate(session.date)}`;
    return (
      normalizedSessionSearch(searchable).includes(query) &&
      (!sessionsDomain.value || module.domain.id === sessionsDomain.value) &&
      (!sessionsModule.value || session.moduleId === sessionsModule.value) &&
      (!sessionStatusesEnabled() ||
        !sessionsStatus.value ||
        session.status === sessionsStatus.value)
    );
  });
}
function clearSessionListFeedback() {
  sessionsActionFeedback.hidden = true;
  sessionsActionFeedback.textContent = "";
}

function populateSessionListModules() {
  const previous = sessionsModule.value;
  sessionsModule.replaceChildren(new Option("Tous les modules", ""));
  const modules = ownedSessionModules().filter(
    (module) =>
      !sessionsDomain.value || module.domain.id === sessionsDomain.value,
  );
  modules.forEach((module) =>
    sessionsModule.add(new Option(module.name, module.id)),
  );
  if (modules.some((module) => module.id === previous))
    sessionsModule.value = previous;
}
function populateSessionListDomains() {
  const previous = sessionsDomain.value;
  const domains = new Map(
    ownedSessionModules().map((module) => [
      module.domain.id,
      module.domain.name,
    ]),
  );
  sessionsDomain.replaceChildren(new Option("Tous les domaines", ""));
  domains.forEach((name, id) => sessionsDomain.add(new Option(name, id)));
  if (domains.has(previous)) sessionsDomain.value = previous;
  populateSessionListModules();
}
function configureSessionStatusFilter() {
  const enabled = sessionStatusesEnabled();
  const previous = sessionsStatus.value;
  sessionsStatus.replaceChildren(new Option("Tous les statuts", ""));
  Object.entries(sessionStatusLabels).forEach(([id, label]) =>
    sessionsStatus.add(new Option(label, id)),
  );
  if (Object.hasOwn(sessionStatusLabels, previous))
    sessionsStatus.value = previous;
  sessionsStatus.disabled = !enabled;
  document.getElementById("sessions-status-field").hidden = !enabled;
  document.getElementById("sessions-status-heading").hidden = !enabled;
  sessionsFilters.classList.toggle("sessions-filters--with-status", enabled);
}

function createSessionListAction(
  session,
  action,
  iconClass,
  label,
  futurePage,
) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "dashboard-icon-action";
  button.dataset.action = action;
  button.dataset.sessionId = session.id;
  button.setAttribute("aria-label", `${label} ${session.title}`);
  button.setAttribute("aria-describedby", "sessions-actions-help");
  if (action === "view-session") {
    button.disabled = session.actions?.canView !== true;
    button.title = button.disabled
      ? "Consultation non autorisée"
      : "Consulter les détails de la séance";
    button.setAttribute("aria-controls", "session-details-view");
  } else if (futurePage) {
    button.disabled = true;
    button.dataset.futureHref = futurePage;
    button.title = `${label} la séance — page à venir`;
  } else {
    button.disabled = session.actions?.canDelete !== true;
    button.title = button.disabled
      ? "Suppression non autorisée pour cette séance"
      : "Supprimer la séance";
  }
  const icon = document.createElement("i");
  icon.className = iconClass;
  icon.setAttribute("aria-hidden", "true");
  button.append(icon);
  return button;
}
function createTrainerSessionRow(session, number) {
  const module = sessionModuleRecord(session);
  const row = document.createElement("tr");
  row.dataset.sessionId = session.id;
  row.dataset.moduleId = module.id;
  row.insertCell().textContent = String(number);
  const titleCell = document.createElement("th");
  titleCell.scope = "row";
  const title = document.createElement("span");
  title.className = "session-list-title";
  title.textContent = session.title;
  const content = document.createElement("span");
  content.className = "session-list-content";
  content.textContent = sessionContentLabel(session);
  titleCell.append(title, content);
  row.append(titleCell);
  row.insertCell().textContent = module.name;
  const dateLine = document.createElement("span");
  dateLine.className = "session-list-date";
  const calendar = document.createElement("i");
  calendar.className = "fa-regular fa-calendar";
  calendar.setAttribute("aria-hidden", "true");
  const date = document.createElement("time");
  date.dateTime = session.date;
  date.textContent = sessionListDate(session.date);
  dateLine.append(calendar, date);
  row.insertCell().append(dateLine);
  const hours = document.createElement("span");
  hours.className = "session-list-hours";
  const clock = document.createElement("i");
  clock.className = "fa-regular fa-clock";
  clock.setAttribute("aria-hidden", "true");
  hours.append(
    clock,
    document.createTextNode(`${session.startTime} – ${session.endTime}`),
  );
  row.insertCell().append(hours);
  row.insertCell().textContent = sessionListDuration(session);
  const mode = document.createElement("span");
  mode.className = "session-mode-tag";
  mode.textContent = sessionModeLabels[session.mode] || session.mode;
  row.insertCell().append(mode);
  row.insertCell().textContent = String(session.capacity);
  if (sessionStatusesEnabled()) {
    const status = document.createElement("span");
    status.className = "dashboard-status session-list-status";
    status.dataset.status = session.status || "";
    status.textContent = sessionStatusLabels[session.status] || "Non défini";
    row.insertCell().append(status);
  }
  const actions = document.createElement("div");
  actions.className = "dashboard-table-actions";
  actions.append(
    createSessionListAction(
      session,
      "view-session",
      "fa-regular fa-eye",
      "Consulter",
    ),
    createSessionListAction(
      session,
      "edit-session",
      "fa-solid fa-pen",
      "Modifier",
      "modifier-seance.html",
    ),
    createSessionListAction(
      session,
      "delete-session",
      "fa-regular fa-trash-can",
      "Supprimer",
    ),
  );
  row.insertCell().append(actions);
  return row;
}
function renderTrainerSessions() {
  const owned = ownedTrainerSessions(),
    filtered = filteredTrainerSessions();
  const pages = Math.max(1, Math.ceil(filtered.length / sessionsPerPage));
  currentSessionsPage = Math.min(Math.max(1, currentSessionsPage), pages);
  const start = (currentSessionsPage - 1) * sessionsPerPage,
    visible = filtered.slice(start, start + sessionsPerPage);
  sessionsBody.replaceChildren(
    ...visible.map((session, index) =>
      createTrainerSessionRow(session, start + index + 1),
    ),
  );
  document.getElementById("sessions-table-scroll").hidden = !filtered.length;
  document.getElementById("sessions-no-results").hidden =
    !owned.length || filtered.length > 0;
  document.getElementById("sessions-empty").hidden = owned.length > 0;
  document.getElementById("sessions-pagination-row").hidden = !owned.length;
  sessionsFilters.hidden = !owned.length;
  const first = filtered.length ? start + 1 : 0,
    last = filtered.length ? start + visible.length : 0;
  document.getElementById("sessions-results-count").textContent =
    `Affichage de ${first} à ${last} sur ${filtered.length} ${filtered.length === 1 ? "séance" : "séances"}`;
  const page = document.getElementById("sessions-current-page");
  page.textContent = String(currentSessionsPage);
  page.setAttribute("aria-label", `Page ${currentSessionsPage}`);
  sessionsPrevious.disabled = currentSessionsPage === 1;
  sessionsNext.disabled = currentSessionsPage === pages;
  clearSessionListFeedback();
}

// Adaptateur d’affichage uniquement. Les statuts ne sont activés que sur déclaration explicite du modèle.
function setTrainerSessionsData(records, options = {}) {
  trainerSessionRecords = Array.isArray(records) ? records : [];
  if (Array.isArray(options.modules)) trainerSessionModules = options.modules;
  if (Object.hasOwn(options, "statusLabels"))
    sessionStatusLabels = options.statusLabels || {};
  currentSessionsPage = 1;
  populateSessionListDomains();
  configureSessionStatusFilter();
  renderTrainerSessions();
  document.dispatchEvent(new Event("trainer-sessions-updated"));
}
function filterSessionList() {
  currentSessionsPage = 1;
  renderTrainerSessions();
}
sessionsSearch.addEventListener("input", filterSessionList);
sessionsDomain.addEventListener("change", () => {
  populateSessionListModules();
  filterSessionList();
});
sessionsModule.addEventListener("change", filterSessionList);
sessionsStatus.addEventListener("change", filterSessionList);
sessionsFilters.addEventListener("submit", (event) => {
  event.preventDefault();
  filterSessionList();
});
sessionsPrevious.addEventListener("click", () => {
  currentSessionsPage -= 1;
  renderTrainerSessions();
});
sessionsNext.addEventListener("click", () => {
  currentSessionsPage += 1;
  renderTrainerSessions();
});
sessionsBody.addEventListener("click", (event) => {
  const button = event.target.closest('[data-action="delete-session"]');
  if (!button || button.disabled) return;
  const session = ownedTrainerSessions().find(
    (item) => item.id === button.dataset.sessionId,
  );
  if (!session || session.actions?.canDelete !== true) return;
  clearSessionListFeedback();
  if (!window.confirm(`Supprimer la séance « ${session.title} » ?`)) return;
  sessionsActionFeedback.textContent =
    "La suppression n’est pas encore disponible. Aucune séance n’a été supprimée.";
  sessionsActionFeedback.hidden = false;
});
setTrainerSessionsData(sessionListExamples);
[sessionsSearch, sessionsDomain, sessionsModule].forEach((field) => {
  field.disabled = false;
});
