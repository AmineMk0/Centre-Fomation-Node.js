// Présentation uniquement. Les exemples et la logique restent séparés ; aucun appel API.
const adminModuleStatusLabels = {
  en_attente: "En attente",
  valide: "Validé",
  refuse: "Refusé",
};
const adminModulesPageSize = 5;
let adminModuleRecords = [];
let adminModuleTrainers = new Map();
let adminModuleDomains = [];
let adminModulesPage = 1;
let adminModulesDemoMode = false;
let selectedAdminModuleId = null;
let adminModuleOpener = null;
const adminModuleDrafts = new Map();
const moduleSearch = document.getElementById("admin-modules-search");
const moduleDomain = document.getElementById("admin-modules-domain");
const moduleSubdomain = document.getElementById("admin-modules-subdomain");
const moduleStatus = document.getElementById("admin-modules-status");
const moduleBody = document.getElementById("admin-modules-list");
const modulePagination = document.getElementById("admin-modules-pagination");
const modulePanel = document.getElementById("admin-module-panel");
const moduleRefusal = document.getElementById("admin-module-refusal");
const moduleRefusalError = document.getElementById(
  "admin-module-refusal-error",
);

function normalizeAdminModuleSearch(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr");
}
function adminDurationMinutes(node, children) {
  // Les totaux fournis par le backend sont prioritaires ; aucun double comptage.
  if (
    typeof node.durationMinutes === "number" &&
    Number.isFinite(node.durationMinutes) &&
    node.durationMinutes >= 0
  )
    return node.durationMinutes;
  if (!Array.isArray(children)) return null;
  const durations = children.map((child) =>
    adminDurationMinutes(child, child.elements),
  );
  if (durations.some((value) => value === null)) return null;
  const total = durations.reduce((sum, value) => sum + value, 0);
  return Number.isFinite(total) ? total : null;
}
function adminModuleTotalMinutes(module) {
  return adminDurationMinutes(module, module.chapters);
}
function formatAdminModuleDuration(minutes) {
  if (minutes === null || !Number.isFinite(minutes)) return "Non disponible";
  const hours = Math.floor(minutes / 60);
  const remainder = Number((minutes % 60).toFixed(6));
  return (
    [
      hours ? `${hours} h` : "",
      remainder
        ? `${new Intl.NumberFormat("fr", { maximumFractionDigits: 6 }).format(remainder)} min`
        : "",
    ]
      .filter(Boolean)
      .join(" ") || "0 min"
  );
}
function adminModuleTrainerName(module) {
  return (
    adminModuleTrainers.get(module.trainerId)?.fullName || "Non disponible"
  );
}
function filteredAdminModules() {
  const query = normalizeAdminModuleSearch(moduleSearch.value.trim());
  return adminModuleRecords.filter(
    (module) =>
      normalizeAdminModuleSearch(
        `${module.name} ${adminModuleTrainerName(module)}`,
      ).includes(query) &&
      (!moduleDomain.value || module.domain.id === moduleDomain.value) &&
      (!moduleSubdomain.value ||
        module.subdomain.id === moduleSubdomain.value) &&
      (!moduleStatus.value || module.status === moduleStatus.value),
  );
}
function populateAdminModuleSubdomains() {
  moduleSubdomain.replaceChildren(new Option("Tous les sous-domaines", ""));
  const domain = adminModuleDomains.find(
    (entry) => entry.id === moduleDomain.value,
  );
  moduleSubdomain.disabled = !domain;
  (domain?.sousDomaines || []).forEach((subdomain) =>
    moduleSubdomain.add(new Option(subdomain.name, subdomain.id)),
  );
}
function createAdminModuleIcon(classes) {
  const icon = document.createElement("i");
  icon.className = classes;
  icon.setAttribute("aria-hidden", "true");
  return icon;
}
function createAdminModuleTrainer(module) {
  const trainer = adminModuleTrainers.get(module.trainerId);
  const line = document.createElement("div");
  line.className = "admin-module-trainer-line";
  let url;
  try {
    url = trainer?.photoUrl
      ? new URL(trainer.photoUrl, document.baseURI)
      : null;
  } catch {
    url = null;
  }
  if (url && ["file:", "http:", "https:"].includes(url.protocol)) {
    const photo = document.createElement("img");
    photo.className = "admin-trainer-photo";
    photo.src = url.href;
    photo.alt = "";
    photo.width = photo.height = 38;
    if (adminModulesDemoMode) photo.title = "Photo d’illustration";
    photo.addEventListener("error", () => photo.remove(), { once: true });
    line.append(photo);
  }
  line.append(document.createTextNode(adminModuleTrainerName(module)));
  return line;
}
function createAdminModuleStatus(status) {
  const badge = document.createElement("span");
  badge.className = "dashboard-status";
  badge.dataset.status = status;
  badge.textContent = adminModuleStatusLabels[status] || "Non défini";
  return badge;
}
function createAdminModuleRow(module, index) {
  const row = document.createElement("tr");
  row.dataset.moduleId = module.id;
  row.insertCell().textContent = String(index);
  const title = document.createElement("th");
  title.scope = "row";
  title.textContent = module.name;
  row.append(title);
  row.insertCell().append(createAdminModuleTrainer(module));
  for (const text of [module.domain.name, module.subdomain.name]) {
    const badge = document.createElement("span");
    badge.className = "admin-trainer-domain-tag";
    badge.textContent = text || "Non disponible";
    row.insertCell().append(badge);
  }
  row.insertCell().textContent = formatAdminModuleDuration(
    adminModuleTotalMinutes(module),
  );
  row.insertCell().append(createAdminModuleStatus(module.status));
  const button = document.createElement("button");
  button.type = "button";
  button.className = "admin-consult-button";
  button.dataset.moduleId = module.id;
  button.setAttribute("aria-label", `Consulter le module ${module.name}`);
  button.setAttribute("aria-haspopup", "dialog");
  button.setAttribute("aria-controls", "admin-module-panel");
  button.title = "Consulter le module";
  button.append(
    createAdminModuleIcon("fa-regular fa-eye"),
    document.createTextNode("Consulter"),
  );
  row.insertCell().append(button);
  return row;
}
function renderAdminModulePagination(pages) {
  modulePagination.replaceChildren();
  const append = (page, label, icon, disabled = false) => {
    const item = document.createElement("li"),
      button = document.createElement("button");
    button.type = "button";
    button.dataset.page = String(page);
    button.setAttribute("aria-label", label);
    button.disabled = disabled;
    if (icon) button.append(createAdminModuleIcon(icon));
    else {
      button.textContent = String(page);
      if (page === adminModulesPage)
        button.setAttribute("aria-current", "page");
    }
    item.append(button);
    modulePagination.append(item);
  };
  append(
    adminModulesPage - 1,
    "Page précédente",
    "fa-solid fa-chevron-left",
    adminModulesPage === 1,
  );
  const wanted = new Set([
    1,
    pages,
    adminModulesPage - 1,
    adminModulesPage,
    adminModulesPage + 1,
  ]);
  if (adminModulesPage === 1) wanted.add(3);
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
        modulePagination.append(item);
      }
      append(page, `Page ${page}`);
      last = page;
    });
  append(
    adminModulesPage + 1,
    "Page suivante",
    "fa-solid fa-chevron-right",
    adminModulesPage === pages,
  );
}
function renderAdminModules() {
  const filtered = filteredAdminModules();
  const pages = Math.max(1, Math.ceil(filtered.length / adminModulesPageSize));
  adminModulesPage = Math.max(1, Math.min(adminModulesPage, pages));
  const start = (adminModulesPage - 1) * adminModulesPageSize,
    visible = filtered.slice(start, start + adminModulesPageSize);
  moduleBody.replaceChildren(
    ...visible.map((module, index) =>
      createAdminModuleRow(module, start + index + 1),
    ),
  );
  document.getElementById("admin-modules-table-scroll").hidden =
    !filtered.length;
  document.getElementById("admin-modules-empty").hidden = Boolean(
    filtered.length,
  );
  document.getElementById("admin-modules-count").textContent =
    `Affichage de ${filtered.length ? start + 1 : 0} à ${filtered.length ? start + visible.length : 0} sur ${filtered.length} ${filtered.length === 1 ? "module" : "modules"}`;
  renderAdminModulePagination(pages);
}
function setAdminModuleRefusalError(message) {
  moduleRefusalError.textContent = message;
  moduleRefusalError.hidden = !message;
  if (message) moduleRefusal.setAttribute("aria-invalid", "true");
  else moduleRefusal.removeAttribute("aria-invalid");
}
function fillAdminModulePanel(module) {
  document.getElementById("admin-module-name").textContent = module.name;
  const status = document.getElementById("admin-module-status");
  status.dataset.status = module.status;
  status.textContent = adminModuleStatusLabels[module.status] || "Non défini";
  document
    .getElementById("admin-module-trainer")
    .replaceChildren(createAdminModuleTrainer(module));
  const summary = document.getElementById("admin-module-summary");
  summary.replaceChildren();
  for (const [label, text] of [
    ["Domaine", module.domain.name],
    ["Sous-domaine", module.subdomain.name],
    [
      "Durée totale",
      formatAdminModuleDuration(adminModuleTotalMinutes(module)),
    ],
  ]) {
    const group = document.createElement("div"),
      term = document.createElement("dt"),
      detail = document.createElement("dd");
    term.textContent = label;
    detail.textContent = text || "Non disponible";
    group.append(term, detail);
    summary.append(group);
  }
  const content = document.getElementById("admin-module-chapters");
  content.replaceChildren();
  module.chapters.forEach((chapter, index) => {
    const accordion = document.createElement("details");
    accordion.className = "admin-module-chapter";
    accordion.open = true;
    const heading = document.createElement("summary"),
      title = document.createElement("span"),
      duration = document.createElement("span");
    title.className = "admin-module-chapter-title";
    title.textContent = `Chapitre ${index + 1} : ${chapter.title}`;
    duration.className = "admin-module-chapter-duration";
    duration.textContent = formatAdminModuleDuration(
      adminDurationMinutes(chapter, chapter.elements),
    );
    heading.append(
      createAdminModuleIcon("fa-regular fa-folder"),
      title,
      duration,
      createAdminModuleIcon("fa-solid fa-chevron-down"),
    );
    accordion.append(heading);
    const list = document.createElement("ul");
    list.className = "admin-module-elements";
    chapter.elements.forEach((element) => {
      const item = document.createElement("li"),
        name = document.createElement("span"),
        time = document.createElement("span");
      name.textContent = element.title;
      time.textContent = formatAdminModuleDuration(
        adminDurationMinutes(element),
      );
      item.append(createAdminModuleIcon("fa-regular fa-file"), name, time);
      list.append(item);
    });
    if (!chapter.elements.length) {
      const empty = document.createElement("li");
      empty.textContent = "Aucun élément pédagogique.";
      list.append(empty);
    }
    accordion.append(list);
    content.append(accordion);
  });
  if (!module.chapters.length)
    content.textContent = "Aucun chapitre renseigné.";
  const pending = module.status === "en_attente";
  document.getElementById("admin-module-decision-form").hidden = !pending;
  moduleRefusal.value = adminModuleDrafts.get(module.id) || "";
  setAdminModuleRefusalError("");
  document.getElementById("admin-module-approve").disabled =
    !adminModulesDemoMode;
  document.getElementById("admin-module-reject").disabled =
    !adminModulesDemoMode;
  moduleRefusal.disabled = !adminModulesDemoMode;
  document.getElementById("admin-module-decision-note").textContent =
    adminModulesDemoMode
      ? "Démonstration : décision locale uniquement, sans enregistrement en base."
      : "Les décisions nécessitent une connexion autorisée au backend.";
  document.getElementById("admin-module-panel-note").textContent =
    adminModulesDemoMode
      ? "Démonstration locale, sans enregistrement."
      : "Consultation de la structure pédagogique.";
  document.getElementById("admin-module-refusal-section").hidden =
    !module.refusalReason;
  document.getElementById("admin-module-refusal-text").textContent =
    module.refusalReason;
}
function showAdminModuleDetails(id, opener) {
  const module = adminModuleRecords.find((record) => record.id === id);
  if (!module) return;
  selectedAdminModuleId = id;
  adminModuleOpener = opener || null;
  fillAdminModulePanel(module);
  document.getElementById("admin-module-decision-feedback").hidden = true;
  modulePanel.showModal();
  modulePanel.scrollTop = 0;
}
function decideAdminModule(status) {
  const module = adminModuleRecords.find(
    (record) => record.id === selectedAdminModuleId,
  );
  if (!adminModulesDemoMode || !module || module.status !== "en_attente")
    return;
  const reason = moduleRefusal.value.trim();
  if (status === "refuse" && !reason) {
    setAdminModuleRefusalError("Le motif du refus est obligatoire.");
    moduleRefusal.focus();
    return;
  }
  setAdminModuleRefusalError("");
  if (
    !window.confirm(
      `${status === "valide" ? "Valider" : "Refuser"} le module « ${module.name} » dans cette démonstration uniquement ? Aucune donnée ne sera enregistrée.`,
    )
  )
    return;
  module.status = status;
  module.refusalReason = status === "refuse" ? reason : "";
  adminModuleDrafts.delete(module.id);
  fillAdminModulePanel(module);
  renderAdminModules();
  const message = `Démonstration : module « ${module.name} » ${status === "valide" ? "validé" : "refusé"} uniquement dans cet écran. Aucune donnée enregistrée ; le rechargement rétablit les exemples.`;
  for (const id of [
    "admin-module-decision-feedback",
    "admin-modules-feedback",
  ]) {
    const feedback = document.getElementById(id);
    feedback.textContent = message;
    feedback.hidden = false;
  }
  document.getElementById("admin-module-close").focus();
}
// Adaptateur provisoire en minutes, avec références de formateur et hiérarchie existante.
function setAdminModulesData(records, options = {}) {
  if (modulePanel.open) modulePanel.close();
  adminModulesDemoMode = options.demo === true;
  if (Array.isArray(options.trainers))
    adminModuleTrainers = new Map(
      options.trainers.map((trainer) => [trainer.id, trainer]),
    );
  if (Array.isArray(options.domaines)) adminModuleDomains = options.domaines;
  const text = (value) => (typeof value === "string" ? value : "");
  const duration = (node) =>
    typeof node?.durationMinutes === "number"
      ? { durationMinutes: node.durationMinutes }
      : {};
  adminModuleRecords = (Array.isArray(records) ? records : []).map(
    (record) => ({
      id: text(record.id),
      name: text(record.name),
      trainerId: text(record.trainerId),
      status: text(record.status),
      refusalReason: text(record.refusalReason),
      domain: { id: text(record.domain?.id), name: text(record.domain?.name) },
      subdomain: {
        id: text(record.subdomain?.id),
        name: text(record.subdomain?.name),
      },
      ...duration(record),
      chapters: (record.chapters || []).map((chapter) => ({
        title: text(chapter.title),
        ...duration(chapter),
        elements: (chapter.elements || []).map((element) => ({
          title: text(element.title),
          ...duration(element),
        })),
      })),
    }),
  );
  adminModuleDrafts.clear();
  adminModulesPage = 1;
  const previous = moduleDomain.value;
  moduleDomain.replaceChildren(new Option("Tous les domaines", ""));
  adminModuleDomains.forEach((domain) =>
    moduleDomain.add(new Option(domain.name, domain.id)),
  );
  if (adminModuleDomains.some((domain) => domain.id === previous))
    moduleDomain.value = previous;
  populateAdminModuleSubdomains();
  document.getElementById("admin-modules-demo").hidden = !adminModulesDemoMode;
  document.getElementById("admin-modules-feedback").hidden = true;
  renderAdminModules();
}
function filterAdminModules() {
  adminModulesPage = 1;
  renderAdminModules();
}
document
  .getElementById("admin-modules-filters")
  .addEventListener("submit", (event) => {
    event.preventDefault();
    filterAdminModules();
  });
moduleSearch.addEventListener("input", filterAdminModules);
moduleDomain.addEventListener("change", () => {
  populateAdminModuleSubdomains();
  filterAdminModules();
});
moduleSubdomain.addEventListener("change", filterAdminModules);
moduleStatus.addEventListener("change", filterAdminModules);
moduleBody.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-module-id]");
  if (button) showAdminModuleDetails(button.dataset.moduleId, button);
});
modulePagination.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-page]");
  if (!button || button.disabled) return;
  adminModulesPage = Number(button.dataset.page);
  renderAdminModules();
  modulePagination.querySelector('[aria-current="page"]').focus();
});
moduleRefusal.addEventListener("input", () => {
  adminModuleDrafts.set(selectedAdminModuleId, moduleRefusal.value);
  if (moduleRefusal.value.trim()) setAdminModuleRefusalError("");
});
document
  .getElementById("admin-module-decision-form")
  .addEventListener("submit", (event) => {
    event.preventDefault();
    if (event.submitter?.id === "admin-module-approve")
      decideAdminModule("valide");
    else if (event.submitter?.id === "admin-module-reject")
      decideAdminModule("refuse");
  });
document
  .getElementById("admin-module-close")
  .addEventListener("click", () => modulePanel.close());
modulePanel.addEventListener("close", () => {
  if (adminModuleOpener?.isConnected) adminModuleOpener.focus();
  else {
    const replacement = [
      ...moduleBody.querySelectorAll("button[data-module-id]"),
    ].find((button) => button.dataset.moduleId === selectedAdminModuleId);
    if (replacement) replacement.focus();
    else moduleSearch.focus();
  }
  selectedAdminModuleId = null;
  adminModuleOpener = null;
});
modulePanel.addEventListener("keydown", (event) => {
  if (event.key !== "Tab") return;
  const focusables = [
    ...modulePanel.querySelectorAll(
      "button:not(:disabled), textarea:not(:disabled), summary",
    ),
  ].filter((field) => field.getClientRects().length);
  const first = focusables[0],
    last = focusables.at(-1);
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});
setAdminModulesData(adminModuleExamples, {
  trainers: adminModuleTrainerExamples,
  domaines: adminModuleDomainExamples,
  demo: true,
});
[
  moduleSearch,
  moduleDomain,
  moduleStatus,
  document.getElementById("admin-modules-filter-button"),
].forEach((field) => {
  field.disabled = false;
});
