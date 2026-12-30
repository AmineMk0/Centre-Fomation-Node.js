// Exemples fournis par le brief. Aucune requête, authentification ou persistance simulée.
const enrollmentsTrainerId = "demo-jawad";
const enrollmentModuleExamples = [
  { id: "list-javascript", name: "JavaScript" },
  { id: "list-mongodb", name: "MongoDB" },
  { id: "list-python", name: "Python" },
];
const enrollmentSessionExamples = [
  {
    id: "list-session-13",
    title: "Séance 13",
    moduleId: "list-javascript",
    trainerId: "demo-jawad",
  },
  {
    id: "list-session-5",
    title: "Séance 5",
    moduleId: "list-mongodb",
    trainerId: "demo-jawad",
  },
  {
    id: "list-session-12",
    title: "Séance 12",
    moduleId: "list-javascript",
    trainerId: "demo-jawad",
  },
  {
    id: "list-session-4",
    title: "Séance 4",
    moduleId: "list-python",
    trainerId: "demo-jawad",
  },
];
const enrollmentLearnerExamples = [
  { id: "demo-amine", fullName: "Amine Moutaki", email: "amine@email.com" },
  { id: "demo-yahya", fullName: "Yahya Mouhim", email: "yahya@email.com" },
  { id: "demo-manal", fullName: "Manal Nessah", email: "manal@email.com" },
  {
    id: "demo-ahid",
    fullName: "Mohamed Ahid Isselmou",
    email: "ahid@email.com",
  },
];
const enrollmentExamples = [
  {
    id: "demo-enrollment-1",
    learnerId: "demo-amine",
    sessionId: "list-session-13",
    registeredAt: "2026-12-30",
  },
  {
    id: "demo-enrollment-2",
    learnerId: "demo-yahya",
    sessionId: "list-session-5",
    registeredAt: "2026-12-25",
  },
  {
    id: "demo-enrollment-3",
    learnerId: "demo-manal",
    sessionId: "list-session-12",
    registeredAt: "2026-12-28",
  },
  {
    id: "demo-enrollment-4",
    learnerId: "demo-ahid",
    sessionId: "list-session-4",
    registeredAt: "2026-12-20",
  },
];
const enrollmentsPerPage = 10;
let trainerEnrollmentRecords = [];
let enrollmentModules = new Map();
let enrollmentSessions = new Map();
let enrollmentLearners = new Map();
let currentEnrollmentPage = 1;

const enrollmentsFilters = document.getElementById("enrollments-filters");
const enrollmentsSearch = document.getElementById("enrollments-search");
const enrollmentsModule = document.getElementById("enrollments-module");
const enrollmentsSession = document.getElementById("enrollments-session");
const enrollmentsBody = document.getElementById("trainer-enrollments-list");
const enrollmentsPrevious = document.getElementById("enrollments-previous");
const enrollmentsNext = document.getElementById("enrollments-next");

function ownedEnrollmentSessions() {
  return [...enrollmentSessions.values()].filter(
    (session) =>
      session.trainerId === enrollmentsTrainerId &&
      enrollmentModules.has(session.moduleId),
  );
}
function ownedTrainerEnrollments() {
  const ownedIds = new Set(
    ownedEnrollmentSessions().map((session) => session.id),
  );
  // On conserve chaque inscription : un apprenant peut être inscrit à plusieurs séances.
  return trainerEnrollmentRecords.filter(
    (enrollment) =>
      ownedIds.has(enrollment.sessionId) &&
      enrollmentLearners.has(enrollment.learnerId),
  );
}
function normalizeEnrollmentSearch(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr");
}
function enrollmentDateLabel(value) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split("-");
    return `${day}/${month}/${year}`;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("fr-FR").format(date);
}
function filteredTrainerEnrollments() {
  const query = normalizeEnrollmentSearch(enrollmentsSearch.value.trim());
  return ownedTrainerEnrollments().filter((enrollment) => {
    const learner = enrollmentLearners.get(enrollment.learnerId);
    const session = enrollmentSessions.get(enrollment.sessionId);
    return (
      normalizeEnrollmentSearch(
        `${learner.fullName} ${learner.email}`,
      ).includes(query) &&
      (!enrollmentsModule.value ||
        session.moduleId === enrollmentsModule.value) &&
      (!enrollmentsSession.value || session.id === enrollmentsSession.value)
    );
  });
}

function populateEnrollmentSessions() {
  const previous = enrollmentsSession.value;
  enrollmentsSession.replaceChildren(new Option("Toutes les séances", ""));
  const sessions = ownedEnrollmentSessions().filter(
    (session) =>
      !enrollmentsModule.value || session.moduleId === enrollmentsModule.value,
  );
  sessions.forEach((session) =>
    enrollmentsSession.add(new Option(session.title, session.id)),
  );
  if (sessions.some((session) => session.id === previous))
    enrollmentsSession.value = previous;
}
function populateEnrollmentModules() {
  const previous = enrollmentsModule.value;
  const moduleIds = new Set(
    ownedEnrollmentSessions().map((session) => session.moduleId),
  );
  enrollmentsModule.replaceChildren(new Option("Tous les modules", ""));
  moduleIds.forEach((id) =>
    enrollmentsModule.add(new Option(enrollmentModules.get(id).name, id)),
  );
  if (moduleIds.has(previous)) enrollmentsModule.value = previous;
  populateEnrollmentSessions();
}

function createEnrollmentRow(enrollment, number) {
  const learner = enrollmentLearners.get(enrollment.learnerId);
  const session = enrollmentSessions.get(enrollment.sessionId);
  const module = enrollmentModules.get(session.moduleId);
  const row = document.createElement("tr");
  row.dataset.enrollmentId = enrollment.id;
  row.dataset.learnerId = learner.id;
  row.dataset.sessionId = session.id;
  row.insertCell().textContent = String(number);
  const name = document.createElement("th");
  name.scope = "row";
  name.textContent = learner.fullName;
  row.append(name);
  row.insertCell().textContent = learner.email;
  row.insertCell().textContent = module.name;
  row.insertCell().textContent = session.title;
  const registeredAt = document.createElement("time");
  registeredAt.dateTime = enrollment.registeredAt;
  registeredAt.textContent = enrollmentDateLabel(enrollment.registeredAt);
  row.insertCell().append(registeredAt);
  const actions = document.createElement("div");
  actions.className = "dashboard-table-actions";
  const view = document.createElement("button");
  view.type = "button";
  view.className = "dashboard-icon-action";
  view.disabled = true;
  view.title = "Consulter les détails";
  view.setAttribute(
    "aria-label",
    `Consulter les détails de l’inscription de ${learner.fullName}`,
  );
  view.setAttribute("aria-describedby", "enrollments-actions-help");
  view.dataset.action = "view-enrollment";
  view.dataset.enrollmentId = enrollment.id;
  view.dataset.learnerId = learner.id;
  view.dataset.futureHref = "detail-inscription.html";
  const eye = document.createElement("i");
  eye.className = "fa-regular fa-eye";
  eye.setAttribute("aria-hidden", "true");
  view.append(eye);
  actions.append(view);
  row.insertCell().append(actions);
  return row;
}

function renderTrainerEnrollments() {
  const owned = ownedTrainerEnrollments();
  const filtered = filteredTrainerEnrollments();
  const pages = Math.max(1, Math.ceil(filtered.length / enrollmentsPerPage));
  currentEnrollmentPage = Math.min(Math.max(1, currentEnrollmentPage), pages);
  const start = (currentEnrollmentPage - 1) * enrollmentsPerPage;
  const visible = filtered.slice(start, start + enrollmentsPerPage);
  enrollmentsBody.replaceChildren(
    ...visible.map((enrollment, index) =>
      createEnrollmentRow(enrollment, start + index + 1),
    ),
  );
  document.getElementById("enrollments-table-scroll").hidden = !filtered.length;
  document.getElementById("enrollments-no-results").hidden =
    !owned.length || filtered.length > 0;
  document.getElementById("enrollments-empty").hidden = owned.length > 0;
  document.getElementById("enrollments-pagination-row").hidden = !owned.length;
  enrollmentsFilters.hidden = !owned.length;
  const first = filtered.length ? start + 1 : 0,
    last = filtered.length ? start + visible.length : 0;
  document.getElementById("enrollments-results-count").textContent =
    `Affichage de ${first} à ${last} sur ${filtered.length} ${filtered.length === 1 ? "inscrit" : "inscrits"}`;
  const page = document.getElementById("enrollments-current-page");
  page.textContent = String(currentEnrollmentPage);
  page.setAttribute("aria-label", `Page ${currentEnrollmentPage}`);
  enrollmentsPrevious.disabled = currentEnrollmentPage === 1;
  enrollmentsNext.disabled = currentEnrollmentPage === pages;
}

// Adaptateur d’affichage local, sans création d’API ni de schéma Mongoose.
function setTrainerEnrollmentsData(records, options = {}) {
  trainerEnrollmentRecords = Array.isArray(records) ? records : [];
  if (Array.isArray(options.modules))
    enrollmentModules = new Map(
      options.modules.map((module) => [module.id, module]),
    );
  if (Array.isArray(options.sessions))
    enrollmentSessions = new Map(
      options.sessions.map((session) => [session.id, session]),
    );
  if (Array.isArray(options.learners))
    enrollmentLearners = new Map(
      options.learners.map((learner) => [learner.id, learner]),
    );
  currentEnrollmentPage = 1;
  populateEnrollmentModules();
  renderTrainerEnrollments();
}
function filterEnrollments() {
  currentEnrollmentPage = 1;
  renderTrainerEnrollments();
}
enrollmentsSearch.addEventListener("input", filterEnrollments);
enrollmentsModule.addEventListener("change", () => {
  populateEnrollmentSessions();
  filterEnrollments();
});
enrollmentsSession.addEventListener("change", filterEnrollments);
enrollmentsFilters.addEventListener("submit", (event) => {
  event.preventDefault();
  filterEnrollments();
});
enrollmentsPrevious.addEventListener("click", () => {
  currentEnrollmentPage -= 1;
  renderTrainerEnrollments();
});
enrollmentsNext.addEventListener("click", () => {
  currentEnrollmentPage += 1;
  renderTrainerEnrollments();
});

setTrainerEnrollmentsData(enrollmentExamples, {
  modules: enrollmentModuleExamples,
  sessions: enrollmentSessionExamples,
  learners: enrollmentLearnerExamples,
});
[enrollmentsSearch, enrollmentsModule, enrollmentsSession].forEach((field) => {
  field.disabled = false;
});
