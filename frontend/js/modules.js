// Données de démonstration : à remplacer par les modules retournés par l’API.
const modulesTrainerId = "demo-jawad";
const moduleExamples = [
  {
    id: "list-javascript",
    name: "JavaScript",
    trainerId: "demo-jawad",
    domain: { id: "informatique", name: "Informatique" },
    subdomain: { id: "web", name: "Développement Web" },
    status: "valide",
    chapters: [
      {
        title: "Introduction à JavaScript",
        elements: [
          { title: "Fondamentaux", durationMinutes: 180 },
          { title: "Mise en pratique", durationMinutes: 180 },
        ],
      },
      {
        title: "Applications web",
        elements: [
          { title: "Manipulation du DOM", durationMinutes: 180 },
          { title: "Projet pratique", durationMinutes: 180 },
        ],
      },
    ],
  },
  {
    id: "list-mongodb",
    name: "MongoDB",
    trainerId: "demo-jawad",
    domain: { id: "informatique", name: "Informatique" },
    subdomain: { id: "web", name: "Développement Web" },
    status: "en_attente",
    chapters: [
      {
        title: "Bases de données documentaires",
        elements: [{ title: "Collections et documents", durationMinutes: 240 }],
      },
      {
        title: "Manipulation des données",
        elements: [{ title: "Requêtes et agrégations", durationMinutes: 240 }],
      },
    ],
  },
  {
    id: "list-python",
    name: "Python",
    trainerId: "demo-jawad",
    domain: { id: "informatique", name: "Informatique" },
    subdomain: { id: "data-science", name: "Data Science" },
    status: "refuse",
    chapters: [
      {
        title: "Fondamentaux de Python",
        elements: [
          { title: "Syntaxe et structures de données", durationMinutes: 450 },
        ],
      },
      {
        title: "Analyse des données",
        elements: [
          { title: "Traitement et visualisation", durationMinutes: 450 },
        ],
      },
    ],
  },
];
const moduleStatusLabels = {
  en_attente: "En attente",
  valide: "Validé",
  refuse: "Refusé",
};
const modulesPerPage = 10;
let trainerModuleRecords = [];
let currentModulePage = 1;

const modulesFilters = document.getElementById("modules-filters");
const modulesSearch = document.getElementById("modules-search");
const modulesDomain = document.getElementById("modules-domain");
const modulesStatus = document.getElementById("modules-status");
const modulesBody = document.getElementById("trainer-modules-list");
const modulesPrevious = document.getElementById("modules-previous");
const modulesNext = document.getElementById("modules-next");
const modulesActionFeedback = document.getElementById(
  "modules-action-feedback",
);

function ownedTrainerModules() {
  return trainerModuleRecords.filter(
    (module) => module.trainerId === modulesTrainerId,
  );
}
function normalizedModuleName(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr");
}
function moduleTotalMinutes(module) {
  return module.chapters.reduce(
    (total, chapter) =>
      total +
      chapter.elements.reduce((sum, element) => {
        const duration = Number(element.durationMinutes);
        return sum + (Number.isFinite(duration) && duration > 0 ? duration : 0);
      }, 0),
    0,
  );
}
function formatModuleListDuration(minutes) {
  const hours = Math.floor(minutes / 60);
  const remainder = Number((minutes % 60).toFixed(6));
  const parts = [];
  if (hours) parts.push(`${hours} h`);
  if (remainder || !hours)
    parts.push(
      `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 6 }).format(remainder)} min`,
    );
  return parts.join(" ");
}
function filteredTrainerModules() {
  const query = normalizedModuleName(modulesSearch.value.trim());
  return ownedTrainerModules().filter(
    (module) =>
      normalizedModuleName(module.name).includes(query) &&
      (!modulesDomain.value || module.domain.id === modulesDomain.value) &&
      (!modulesStatus.value || module.status === modulesStatus.value),
  );
}
function clearModuleListFeedback() {
  modulesActionFeedback.hidden = true;
  modulesActionFeedback.textContent = "";
}

function createModuleAction(module, action, icon, label, futurePage) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "dashboard-icon-action";
  button.dataset.action = action;
  button.dataset.moduleId = module.id;
  button.setAttribute("aria-label", `${label} ${module.name}`);
  button.setAttribute("aria-describedby", "modules-actions-help");
  button.title = futurePage
    ? `${label} le module — page à venir`
    : `${label} le module`;
  if (futurePage) {
    button.disabled = true;
    button.dataset.futureHref = futurePage;
  }
  const symbol = document.createElement("i");
  symbol.className = icon;
  symbol.setAttribute("aria-hidden", "true");
  button.append(symbol);
  return button;
}
function createTrainerModuleRow(module, number) {
  const row = document.createElement("tr");
  row.dataset.moduleId = module.id;
  row.insertCell().textContent = String(number);
  const name = document.createElement("th");
  name.scope = "row";
  name.textContent = module.name;
  row.append(name);
  row.insertCell().textContent = module.domain.name;
  row.insertCell().textContent = module.subdomain.name;
  row.insertCell().textContent = formatModuleListDuration(
    moduleTotalMinutes(module),
  );
  const status = document.createElement("span");
  status.className = "dashboard-status";
  status.dataset.status = module.status;
  status.textContent = moduleStatusLabels[module.status] || "Non défini";
  row.insertCell().append(status);
  const actions = document.createElement("div");
  actions.className = "dashboard-table-actions";
  actions.append(
    createModuleAction(
      module,
      "view-module",
      "fa-regular fa-eye",
      "Consulter",
      "detail-module.html",
    ),
    createModuleAction(
      module,
      "edit-module",
      "fa-solid fa-pen",
      "Modifier",
      "modifier-module.html",
    ),
    createModuleAction(
      module,
      "delete-module",
      "fa-regular fa-trash-can",
      "Supprimer",
    ),
  );
  row.insertCell().append(actions);
  return row;
}

function renderTrainerModules() {
  const owned = ownedTrainerModules();
  const filtered = filteredTrainerModules();
  const pages = Math.max(1, Math.ceil(filtered.length / modulesPerPage));
  currentModulePage = Math.min(Math.max(1, currentModulePage), pages);
  const start = (currentModulePage - 1) * modulesPerPage;
  const visible = filtered.slice(start, start + modulesPerPage);
  modulesBody.replaceChildren(
    ...visible.map((module, index) =>
      createTrainerModuleRow(module, start + index + 1),
    ),
  );
  document.getElementById("modules-table-scroll").hidden = !filtered.length;
  document.getElementById("modules-no-results").hidden =
    !owned.length || filtered.length > 0;
  document.getElementById("modules-empty").hidden = owned.length > 0;
  document.getElementById("modules-pagination-row").hidden = !owned.length;
  modulesFilters.hidden = !owned.length;
  const first = filtered.length ? start + 1 : 0;
  const last = filtered.length ? start + visible.length : 0;
  document.getElementById("modules-results-count").textContent =
    `Affichage de ${first} à ${last} sur ${filtered.length} ${filtered.length === 1 ? "module" : "modules"}`;
  const page = document.getElementById("modules-current-page");
  page.textContent = String(currentModulePage);
  page.setAttribute("aria-label", `Page ${currentModulePage}`);
  modulesPrevious.disabled = currentModulePage === 1;
  modulesNext.disabled = currentModulePage === pages;
  clearModuleListFeedback();
}

// Point d’entrée d’affichage pour les futurs résultats REST ; aucune requête n’est simulée.
function setTrainerModuleData(records) {
  trainerModuleRecords = Array.isArray(records) ? records : [];
  currentModulePage = 1;
  const previousDomain = modulesDomain.value;
  modulesDomain.replaceChildren(new Option("Tous les domaines", ""));
  const domains = new Map(
    ownedTrainerModules().map((module) => [
      module.domain.id,
      module.domain.name,
    ]),
  );
  domains.forEach((name, id) => modulesDomain.add(new Option(name, id)));
  if (domains.has(previousDomain)) modulesDomain.value = previousDomain;
  renderTrainerModules();
}

function filterModuleList() {
  currentModulePage = 1;
  renderTrainerModules();
}
modulesSearch.addEventListener("input", filterModuleList);
modulesDomain.addEventListener("change", filterModuleList);
modulesStatus.addEventListener("change", filterModuleList);
modulesFilters.addEventListener("submit", (event) => {
  event.preventDefault();
  filterModuleList();
});
modulesPrevious.addEventListener("click", () => {
  currentModulePage -= 1;
  renderTrainerModules();
});
modulesNext.addEventListener("click", () => {
  currentModulePage += 1;
  renderTrainerModules();
});
modulesBody.addEventListener("click", (event) => {
  const button = event.target.closest('[data-action="delete-module"]');
  if (!button) return;
  const module = ownedTrainerModules().find(
    (item) => item.id === button.dataset.moduleId,
  );
  if (!module) return;
  clearModuleListFeedback();
  if (!window.confirm(`Supprimer le module « ${module.name} » ?`)) return;
  // Aucun retrait de la liste ni changement de statut avant l’intégration du backend.
  modulesActionFeedback.textContent =
    "La suppression n’est pas encore disponible. Aucun module n’a été supprimé.";
  modulesActionFeedback.hidden = false;
});

setTrainerModuleData(moduleExamples);
[modulesSearch, modulesDomain, modulesStatus].forEach((field) => {
  field.disabled = false;
});
