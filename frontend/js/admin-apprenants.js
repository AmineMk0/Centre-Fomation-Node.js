// Adaptateur de présentation pour les futures réponses Fetch, sans inventer d’URL d’API.
// Les profils, inscriptions, séances, modules et formateurs restent des données séparées.
const adminLearnersPageSize = 5;
let adminLearnerRecords = [];
let adminLearnerEnrollments = [];
let adminLearnerSessions = new Map();
let adminLearnerModules = new Map();
let adminLearnerTrainers = new Map();
let adminLearnerDomains = new Map();
let adminLearnersPage = 1;
let selectedAdminLearnerId = null;
let adminLearnerOpener = null;
let learnerBackdropPointer = false;
const learnerSearch = document.getElementById("admin-learners-search");
const learnerDomain = document.getElementById("admin-learners-domain");
const learnerBody = document.getElementById("admin-learners-list");
const learnerPagination = document.getElementById("admin-learners-pagination");
const learnerDialog = document.getElementById("admin-learner-dialog");
const adminParticipationLabels = {
  presentiel: "Présentiel",
  distance: "À distance",
};

function normalizeAdminLearnerSearch(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr");
}
function adminLearnerRegistrations(learnerId) {
  const sessions = new Set();
  // Compter les séances distinctes, sans ajouter d’attribut au profil de l’apprenant.
  return adminLearnerEnrollments.filter((enrollment) => {
    if (
      enrollment.learnerId !== learnerId ||
      !adminLearnerSessions.has(enrollment.sessionId) ||
      sessions.has(enrollment.sessionId)
    )
      return false;
    sessions.add(enrollment.sessionId);
    return true;
  });
}
function adminEnrollmentDomainId(enrollment) {
  const session = adminLearnerSessions.get(enrollment.sessionId);
  return adminLearnerModules.get(session?.moduleId)?.domainId;
}
function populateAdminLearnerDomains() {
  const previous = learnerDomain.value;
  const learners = new Set(adminLearnerRecords.map((learner) => learner.id));
  const domains = new Set(
    adminLearnerEnrollments
      .filter(
        (enrollment) =>
          learners.has(enrollment.learnerId) &&
          adminLearnerSessions.has(enrollment.sessionId),
      )
      .map(adminEnrollmentDomainId),
  );
  learnerDomain.replaceChildren(new Option("Tous les domaines", ""));
  domains.forEach((id) => {
    const domain = adminLearnerDomains.get(id);
    if (domain) learnerDomain.add(new Option(domain.name, id));
  });
  if ([...learnerDomain.options].some((option) => option.value === previous))
    learnerDomain.value = previous;
}
function filteredAdminLearners() {
  const query = normalizeAdminLearnerSearch(learnerSearch.value.trim());
  return adminLearnerRecords.filter(
    (learner) =>
      normalizeAdminLearnerSearch(
        `${learner.fullName} ${learner.email}`,
      ).includes(query) &&
      (!learnerDomain.value ||
        adminLearnerRegistrations(learner.id).some(
          (enrollment) =>
            adminEnrollmentDomainId(enrollment) === learnerDomain.value,
        )),
  );
}
function createAdminLearnerIcon(classes) {
  const icon = document.createElement("i");
  icon.className = classes;
  icon.setAttribute("aria-hidden", "true");
  return icon;
}
function createAdminLearnerRow(learner, index) {
  const row = document.createElement("tr");
  row.dataset.learnerId = learner.id;
  row.insertCell().textContent = String(index);
  const name = document.createElement("th");
  name.scope = "row";
  name.textContent = learner.fullName;
  row.append(name);
  row.insertCell().textContent = learner.email || "Non renseigné";
  row.insertCell().textContent = learner.phone || "Non renseigné";
  const count = document.createElement("span");
  count.className = "admin-learner-session-count";
  count.textContent = String(adminLearnerRegistrations(learner.id).length);
  row.insertCell().append(count);
  const actions = document.createElement("div");
  actions.className = "dashboard-table-actions";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "dashboard-icon-action";
  button.dataset.learnerId = learner.id;
  button.title = "Consulter les détails";
  button.setAttribute(
    "aria-label",
    `Consulter les détails de ${learner.fullName}`,
  );
  button.setAttribute("aria-haspopup", "dialog");
  button.setAttribute("aria-controls", "admin-learner-dialog");
  button.append(createAdminLearnerIcon("fa-regular fa-eye"));
  actions.append(button);
  row.insertCell().append(actions);
  return row;
}
function renderAdminLearnerPagination(pages) {
  learnerPagination.replaceChildren();
  const append = (page, label, icon, disabled = false) => {
    const item = document.createElement("li"),
      button = document.createElement("button");
    button.type = "button";
    button.dataset.page = String(page);
    button.setAttribute("aria-label", label);
    button.disabled = disabled;
    if (icon) button.append(createAdminLearnerIcon(icon));
    else {
      button.textContent = String(page);
      if (page === adminLearnersPage)
        button.setAttribute("aria-current", "page");
    }
    item.append(button);
    learnerPagination.append(item);
  };
  append(
    adminLearnersPage - 1,
    "Page précédente",
    "fa-solid fa-chevron-left",
    adminLearnersPage === 1,
  );
  const wanted = new Set([
    1,
    pages,
    adminLearnersPage - 1,
    adminLearnersPage,
    adminLearnersPage + 1,
  ]);
  if (adminLearnersPage === 1) wanted.add(3);
  let last = 0;
  [...wanted]
    .filter((page) => page >= 1 && page <= pages)
    .sort((a, b) => a - b)
    .forEach((page) => {
      if (last && page - last > 1) {
        const item = document.createElement("li"),
          dots = document.createElement("span");
        dots.className = "pagination-ellipsis";
        dots.textContent = "…";
        dots.setAttribute("aria-hidden", "true");
        item.append(dots);
        learnerPagination.append(item);
      }
      append(page, `Page ${page}`);
      last = page;
    });
  append(
    adminLearnersPage + 1,
    "Page suivante",
    "fa-solid fa-chevron-right",
    adminLearnersPage === pages,
  );
}
function renderAdminLearners() {
  const filtered = filteredAdminLearners();
  const pages = Math.max(1, Math.ceil(filtered.length / adminLearnersPageSize));
  adminLearnersPage = Math.max(1, Math.min(adminLearnersPage, pages));
  const start = (adminLearnersPage - 1) * adminLearnersPageSize,
    visible = filtered.slice(start, start + adminLearnersPageSize);
  learnerBody.replaceChildren(
    ...visible.map((learner, index) =>
      createAdminLearnerRow(learner, start + index + 1),
    ),
  );
  document.getElementById("admin-learners-table-scroll").hidden =
    !filtered.length;
  document.getElementById("admin-learners-empty").hidden = Boolean(
    filtered.length,
  );
  document.getElementById("admin-learners-count").textContent =
    `Affichage de ${filtered.length ? start + 1 : 0} à ${filtered.length ? start + visible.length : 0} sur ${filtered.length} ${filtered.length === 1 ? "apprenant" : "apprenants"}`;
  renderAdminLearnerPagination(pages);
}
function formatAdminLearnerSessionDate(value) {
  if (!value) return "Non renseignée";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value))
    return value.split("-").reverse().join("/");
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Non renseignée"
    : new Intl.DateTimeFormat("fr-FR").format(date);
}
function fillAdminLearnerDetails(learner) {
  const registrations = adminLearnerRegistrations(learner.id);
  document.getElementById("admin-learner-name").textContent = learner.fullName;
  const personal = document.getElementById("admin-learner-personal");
  personal.replaceChildren();
  for (const [label, value] of [
    ["Email", learner.email],
    ["Téléphone", learner.phone],
    ["Séances inscrites", String(registrations.length)],
  ]) {
    const group = document.createElement("div"),
      term = document.createElement("dt"),
      detail = document.createElement("dd");
    term.textContent = label;
    detail.textContent = value || "Non renseigné";
    group.append(term, detail);
    personal.append(group);
  }
  const body = document.getElementById("admin-learner-enrollments-list");
  body.replaceChildren();
  registrations.forEach((enrollment) => {
    const session = adminLearnerSessions.get(enrollment.sessionId),
      module = adminLearnerModules.get(session.moduleId),
      trainer = adminLearnerTrainers.get(session.trainerId);
    const row = document.createElement("tr");
    row.dataset.enrollmentId = enrollment.id;
    const title = document.createElement("th");
    title.scope = "row";
    title.textContent = module?.name || "Module non disponible";
    row.append(title);
    row.insertCell().textContent = session.title || "Séance non renseignée";
    row.insertCell().textContent = trainer?.fullName || "Non renseigné";
    const time = document.createElement("time");
    time.dateTime = session.date || "";
    time.textContent = formatAdminLearnerSessionDate(session.date);
    row.insertCell().append(time);
    row.insertCell().textContent =
      adminParticipationLabels[enrollment.participationMode] || "Non renseigné";
    body.append(row);
  });
  document.getElementById("admin-learner-enrollments-scroll").hidden =
    !registrations.length;
  document.getElementById("admin-learner-enrollments-empty").hidden = Boolean(
    registrations.length,
  );
}
function showAdminLearnerDetails(id, opener) {
  const learner = adminLearnerRecords.find((record) => record.id === id);
  if (!learner) return;
  selectedAdminLearnerId = id;
  adminLearnerOpener = opener || null;
  fillAdminLearnerDetails(learner);
  learnerDialog.showModal();
  learnerDialog.scrollTop = 0;
}
// À appeler après avoir adapté une vraie réponse Fetch. Aucune route ou requête fictive.
function setAdminLearnersData(records, options = {}) {
  if (learnerDialog.open) learnerDialog.close();
  const text = (value) => (typeof value === "string" ? value : "");
  // Liste blanche explicite : aucun mot de passe, hash, permission ou compteur stocké.
  adminLearnerRecords = (Array.isArray(records) ? records : []).map(
    (record) => ({
      id: text(record.id),
      fullName:
        text(record.fullName) ||
        [text(record.firstName), text(record.lastName)]
          .filter(Boolean)
          .join(" "),
      email: text(record.email),
      phone: text(record.phone),
    }),
  );
  if (Array.isArray(options.enrollments))
    adminLearnerEnrollments = options.enrollments.map((record) => ({
      id: text(record.id),
      learnerId: text(record.learnerId),
      sessionId: text(record.sessionId),
      participationMode: text(record.participationMode),
    }));
  if (Array.isArray(options.sessions))
    adminLearnerSessions = new Map(
      options.sessions.map((record) => [
        record.id,
        {
          id: text(record.id),
          title: text(record.title),
          moduleId: text(record.moduleId),
          trainerId: text(record.trainerId),
          date: text(record.date),
        },
      ]),
    );
  if (Array.isArray(options.modules))
    adminLearnerModules = new Map(
      options.modules.map((record) => [
        record.id,
        {
          id: text(record.id),
          name: text(record.name),
          domainId: text(record.domainId),
        },
      ]),
    );
  if (Array.isArray(options.trainers))
    adminLearnerTrainers = new Map(
      options.trainers.map((record) => [
        record.id,
        { id: text(record.id), fullName: text(record.fullName) },
      ]),
    );
  if (Array.isArray(options.domains))
    adminLearnerDomains = new Map(
      options.domains.map((record) => [
        record.id,
        { id: text(record.id), name: text(record.name) },
      ]),
    );
  adminLearnersPage = 1;
  populateAdminLearnerDomains();
  renderAdminLearners();
}
function filterAdminLearners() {
  adminLearnersPage = 1;
  renderAdminLearners();
}
document
  .getElementById("admin-learners-filters")
  .addEventListener("submit", (event) => {
    event.preventDefault();
    filterAdminLearners();
  });
document
  .getElementById("admin-learners-filters")
  .addEventListener("reset", (event) => {
    event.preventDefault();
    learnerSearch.value = "";
    learnerDomain.value = "";
    filterAdminLearners();
    learnerSearch.focus();
  });
learnerSearch.addEventListener("input", filterAdminLearners);
learnerDomain.addEventListener("change", filterAdminLearners);
learnerBody.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-learner-id]");
  if (button) showAdminLearnerDetails(button.dataset.learnerId, button);
});
learnerPagination.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-page]");
  if (!button || button.disabled) return;
  adminLearnersPage = Number(button.dataset.page);
  renderAdminLearners();
  learnerPagination.querySelector('[aria-current="page"]').focus();
});
document
  .getElementById("admin-learner-dialog-x")
  .addEventListener("click", () => learnerDialog.close());
document
  .getElementById("admin-learner-dialog-close")
  .addEventListener("click", () => learnerDialog.close());
function isOutsideAdminLearnerDialog(event) {
  const bounds = learnerDialog.getBoundingClientRect();
  return (
    event.clientX < bounds.left ||
    event.clientX > bounds.right ||
    event.clientY < bounds.top ||
    event.clientY > bounds.bottom
  );
}
learnerDialog.addEventListener("pointerdown", (event) => {
  learnerBackdropPointer =
    event.target === learnerDialog && isOutsideAdminLearnerDialog(event);
});
learnerDialog.addEventListener("click", (event) => {
  if (
    learnerBackdropPointer &&
    event.target === learnerDialog &&
    isOutsideAdminLearnerDialog(event)
  )
    learnerDialog.close();
  learnerBackdropPointer = false;
});
learnerDialog.addEventListener("close", () => {
  if (adminLearnerOpener?.isConnected) adminLearnerOpener.focus();
  else {
    const replacement = [
      ...learnerBody.querySelectorAll("button[data-learner-id]"),
    ].find((button) => button.dataset.learnerId === selectedAdminLearnerId);
    if (replacement) replacement.focus();
    else learnerSearch.focus();
  }
  selectedAdminLearnerId = null;
  adminLearnerOpener = null;
  learnerBackdropPointer = false;
});
learnerDialog.addEventListener("keydown", (event) => {
  if (event.key !== "Tab") return;
  const fields = [
      ...learnerDialog.querySelectorAll(
        'button:not(:disabled), [tabindex="0"]',
      ),
    ].filter((field) => field.getClientRects().length),
    first = fields[0],
    last = fields.at(-1);
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});
setAdminLearnersData(adminLearnerExamples, {
  enrollments: adminLearnerEnrollmentExamples,
  sessions: adminLearnerSessionExamples,
  modules: adminLearnerModuleExamples,
  trainers: adminLearnerTrainerExamples,
  domains: adminLearnerDomainExamples,
});
[
  learnerSearch,
  learnerDomain,
  document.getElementById("admin-learners-reset"),
].forEach((field) => {
  field.disabled = false;
});
