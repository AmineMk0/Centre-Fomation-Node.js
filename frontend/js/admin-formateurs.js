// Logique de présentation ; données d’exemple séparées dans admin-formateurs-data.js.
// Le modèle réel n’étant pas disponible, cet adaptateur devra être aligné sur le backend.
const adminTrainerStatusLabels = {
  en_attente: "En attente",
  valide: "Validé",
  refuse: "Refusé",
};
const adminTrainerPageSize = 5;
let adminTrainerRecords = [];
let adminTrainerDomains = [];
let adminTrainerPage = 1;
let adminTrainerDemoMode = false;
let adminTrainerSelectedId = null;
let adminTrainerOpener = null;
const trainerSearch = document.getElementById("admin-trainers-search");
const trainerDomain = document.getElementById("admin-trainers-domain");
const trainerSubdomain = document.getElementById("admin-trainers-subdomain");
const trainerStatus = document.getElementById("admin-trainers-status");
const trainerBody = document.getElementById("admin-trainers-list");
const trainerPagination = document.getElementById("admin-trainers-pagination");
const trainerDialog = document.getElementById("admin-trainer-dialog");
const trainerFeedback = document.getElementById("admin-trainers-feedback");

function normalizeAdminTrainerSearch(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr");
}
function adminTrainerAssociations(trainer) {
  return trainer.domaines.map((association) => {
    const domain = adminTrainerDomains.find(
      (item) => item.id === association.domaine,
    );
    return {
      id: association.domaine,
      name: domain?.name || "Domaine non disponible",
      sousDomaines: association.sousDomaines.map((id) => ({
        id,
        name:
          domain?.sousDomaines.find((item) => item.id === id)?.name ||
          "Sous-domaine non disponible",
      })),
    };
  });
}
function filteredAdminTrainers() {
  const query = normalizeAdminTrainerSearch(trainerSearch.value.trim());
  return adminTrainerRecords.filter(
    (trainer) =>
      normalizeAdminTrainerSearch(
        `${trainer.fullName} ${trainer.email}`,
      ).includes(query) &&
      (!trainerStatus.value || trainer.status === trainerStatus.value) &&
      (!trainerDomain.value ||
        trainer.domaines.some(
          (association) =>
            association.domaine === trainerDomain.value &&
            (!trainerSubdomain.value ||
              association.sousDomaines.includes(trainerSubdomain.value)),
        )),
  );
}
function populateAdminTrainerSubdomains() {
  trainerSubdomain.replaceChildren(new Option("Tous les sous-domaines", ""));
  const domain = adminTrainerDomains.find(
    (item) => item.id === trainerDomain.value,
  );
  trainerSubdomain.disabled = !domain;
  (domain?.sousDomaines || []).forEach((subdomain) =>
    trainerSubdomain.add(new Option(subdomain.name, subdomain.id)),
  );
}
function createAdminTrainerAvatar(trainer) {
  const fallback = () => {
    const avatar = document.createElement("span");
    avatar.className = "admin-trainer-avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = trainer.fullName
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word[0] || "")
      .join("")
      .toUpperCase();
    return avatar;
  };
  let url;
  try {
    url = new URL(trainer.photoUrl, document.baseURI);
  } catch {
    return fallback();
  }
  if (!trainer.photoUrl || !["https:", "http:", "file:"].includes(url.protocol))
    return fallback();
  const image = document.createElement("img");
  image.src = url.href;
  image.alt = "";
  image.className = "admin-trainer-photo";
  if (url.pathname.includes("student"))
    image.classList.add("admin-trainer-photo--student");
  image.width = 38;
  image.height = 38;
  if (adminTrainerDemoMode) image.title = "Photo d’illustration";
  image.addEventListener("error", () => image.replaceWith(fallback()), {
    once: true,
  });
  return image;
}
function createAdminTrainerStatus(status) {
  const badge = document.createElement("span");
  badge.className = "dashboard-status";
  badge.dataset.status = status;
  badge.textContent = adminTrainerStatusLabels[status] || "Non défini";
  return badge;
}
function createAdminTrainerRow(trainer, index) {
  const row = document.createElement("tr");
  row.dataset.trainerId = trainer.id;
  row.insertCell().textContent = String(index);
  const name = document.createElement("th");
  name.scope = "row";
  const nameLine = document.createElement("div");
  nameLine.className = "admin-trainer-name";
  const label = document.createElement("span");
  label.textContent = trainer.fullName;
  nameLine.append(createAdminTrainerAvatar(trainer), label);
  name.append(nameLine);
  row.append(name);
  row.insertCell().textContent = trainer.email;
  const domains = document.createElement("div"),
    subdomains = document.createElement("div");
  domains.className = subdomains.className = "admin-trainer-domain-list";
  adminTrainerAssociations(trainer).forEach((association) => {
    const domainGroup = document.createElement("div"),
      subdomainGroup = document.createElement("div");
    domainGroup.className = subdomainGroup.className =
      "admin-trainer-domain-group";
    const domain = document.createElement("span");
    domain.className = "admin-trainer-domain-tag";
    domain.textContent = association.name;
    domainGroup.append(domain);
    const context = document.createElement("span");
    context.className =
      trainer.domaines.length > 1
        ? "admin-trainer-association-label"
        : "sr-only";
    context.textContent = `${association.name} : `;
    subdomainGroup.append(context);
    association.sousDomaines.forEach((subdomain) => {
      const tag = document.createElement("span");
      tag.className = "admin-trainer-domain-tag";
      tag.textContent = subdomain.name;
      subdomainGroup.append(tag);
    });
    if (!association.sousDomaines.length)
      subdomainGroup.append(document.createTextNode("Non renseigné"));
    domains.append(domainGroup);
    subdomains.append(subdomainGroup);
  });
  if (!trainer.domaines.length)
    domains.textContent = subdomains.textContent = "Non renseigné";
  row.insertCell().append(domains);
  row.insertCell().append(subdomains);
  row.insertCell().append(createAdminTrainerStatus(trainer.status));
  const button = document.createElement("button");
  button.type = "button";
  button.className = "admin-consult-button";
  button.dataset.trainerId = trainer.id;
  button.title = "Consulter le formateur";
  button.setAttribute("aria-label", `Consulter ${trainer.fullName}`);
  button.setAttribute("aria-haspopup", "dialog");
  button.setAttribute("aria-controls", "admin-trainer-dialog");
  const icon = document.createElement("i");
  icon.className = "fa-regular fa-eye";
  icon.setAttribute("aria-hidden", "true");
  button.append(icon, document.createTextNode("Consulter"));
  row.insertCell().append(button);
  return row;
}
function createAdminTrainerPageButton(page, label, icon) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.page = String(page);
  button.setAttribute("aria-label", label);
  if (icon) {
    const arrow = document.createElement("i");
    arrow.className = icon;
    arrow.setAttribute("aria-hidden", "true");
    button.append(arrow);
  } else button.textContent = String(page);
  return button;
}
function renderAdminTrainerPagination(pages) {
  trainerPagination.replaceChildren();
  const append = (element) => {
    const item = document.createElement("li");
    item.append(element);
    trainerPagination.append(item);
  };
  const previous = createAdminTrainerPageButton(
    adminTrainerPage - 1,
    "Page précédente",
    "fa-solid fa-chevron-left",
  );
  previous.disabled = adminTrainerPage === 1;
  append(previous);
  const wanted = new Set([
    1,
    pages,
    adminTrainerPage - 1,
    adminTrainerPage,
    adminTrainerPage + 1,
  ]);
  if (adminTrainerPage === 1) wanted.add(3);
  let last = 0;
  [...wanted]
    .filter((page) => page >= 1 && page <= pages)
    .sort((a, b) => a - b)
    .forEach((page) => {
      if (last && page - last > 1) {
        const dots = document.createElement("span");
        dots.className = "pagination-ellipsis";
        dots.textContent = "…";
        dots.setAttribute("aria-hidden", "true");
        append(dots);
      }
      const button = createAdminTrainerPageButton(page, `Page ${page}`);
      if (page === adminTrainerPage)
        button.setAttribute("aria-current", "page");
      append(button);
      last = page;
    });
  const next = createAdminTrainerPageButton(
    adminTrainerPage + 1,
    "Page suivante",
    "fa-solid fa-chevron-right",
  );
  next.disabled = adminTrainerPage === pages;
  append(next);
}
function renderAdminTrainers() {
  const filtered = filteredAdminTrainers();
  const pages = Math.max(1, Math.ceil(filtered.length / adminTrainerPageSize));
  adminTrainerPage = Math.min(Math.max(1, adminTrainerPage), pages);
  const start = (adminTrainerPage - 1) * adminTrainerPageSize;
  const visible = filtered.slice(start, start + adminTrainerPageSize);
  trainerBody.replaceChildren(
    ...visible.map((trainer, index) =>
      createAdminTrainerRow(trainer, start + index + 1),
    ),
  );
  document.getElementById("admin-trainers-table-scroll").hidden =
    !filtered.length;
  document.getElementById("admin-trainers-empty").hidden = filtered.length > 0;
  document.getElementById("admin-trainers-count").textContent =
    `Affichage de ${filtered.length ? start + 1 : 0} à ${filtered.length ? start + visible.length : 0} sur ${filtered.length} ${filtered.length === 1 ? "formateur" : "formateurs"}`;
  renderAdminTrainerPagination(pages);
}
function appendAdminTrainerPersonal(label, value) {
  const group = document.createElement("div"),
    term = document.createElement("dt"),
    detail = document.createElement("dd");
  term.textContent = label;
  detail.textContent = value || "Non renseigné";
  group.append(term, detail);
  document.getElementById("admin-trainer-personal").append(group);
}
function fillAdminTrainerList(id, values) {
  const list = document.getElementById(id);
  list.replaceChildren();
  (values.length ? values : ["Non renseigné"]).forEach((value) => {
    const item = document.createElement("li");
    item.textContent = value;
    list.append(item);
  });
}
function fillAdminTrainerDetails(trainer) {
  const identity = document.getElementById("admin-trainer-identity");
  identity.replaceChildren(createAdminTrainerAvatar(trainer));
  const name = document.createElement("h3");
  name.textContent = trainer.fullName;
  identity.append(name);
  document.getElementById("admin-trainer-personal").replaceChildren();
  appendAdminTrainerPersonal("Email", trainer.email);
  appendAdminTrainerPersonal("Téléphone", trainer.phone);
  appendAdminTrainerPersonal(
    "Statut",
    adminTrainerStatusLabels[trainer.status] || "Non défini",
  );
  fillAdminTrainerList("admin-trainer-qualifications", trainer.qualifications);
  fillAdminTrainerList("admin-trainer-experiences", trainer.experiences);
  fillAdminTrainerList(
    "admin-trainer-domains",
    adminTrainerAssociations(trainer).map(
      (association) =>
        `${association.name} : ${association.sousDomaines.map((subdomain) => subdomain.name).join(", ") || "Non renseigné"}`,
    ),
  );
  document.getElementById("admin-trainer-dialog-actions").hidden =
    trainer.status !== "en_attente";
  document.getElementById("admin-trainer-approve").disabled =
    !adminTrainerDemoMode;
  document.getElementById("admin-trainer-reject").disabled =
    !adminTrainerDemoMode;
  document.getElementById("admin-trainer-action-note").textContent =
    trainer.status !== "en_attente"
      ? "Cette demande a déjà été traitée."
      : adminTrainerDemoMode
        ? "Démonstration : ces actions modifient uniquement les exemples en mémoire. Aucun enregistrement en base de données."
        : "La validation et le refus nécessitent une connexion autorisée au backend.";
  document.getElementById("admin-trainer-dialog-note").textContent =
    adminTrainerDemoMode
      ? "Données de démonstration, sans enregistrement."
      : "Consultation des informations du formateur.";
}
function showAdminTrainerDetails(id, opener) {
  const trainer = adminTrainerRecords.find((record) => record.id === id);
  if (!trainer) return;
  adminTrainerSelectedId = id;
  adminTrainerOpener = opener || null;
  fillAdminTrainerDetails(trainer);
  document.getElementById("admin-trainer-dialog-feedback").hidden = true;
  trainerDialog.showModal();
  trainerDialog.scrollTop = 0;
}
function updateAdminTrainerDemoStatus(status) {
  const trainer = adminTrainerRecords.find(
    (record) => record.id === adminTrainerSelectedId,
  );
  if (!adminTrainerDemoMode || !trainer || trainer.status !== "en_attente")
    return;
  const verb = status === "valide" ? "Valider" : "Refuser";
  if (
    !window.confirm(
      `${verb} ${trainer.fullName} dans cette démonstration uniquement ? Aucune donnée ne sera enregistrée.`,
    )
  )
    return;
  trainer.status = status;
  const message = `Démonstration : statut « ${adminTrainerStatusLabels[status]} » appliqué uniquement à cet écran. Aucune donnée enregistrée ; le rechargement rétablit les exemples.`;
  fillAdminTrainerDetails(trainer);
  renderAdminTrainers();
  const feedback = document.getElementById("admin-trainer-dialog-feedback");
  feedback.textContent = message;
  feedback.hidden = false;
  trainerFeedback.textContent = message;
  trainerFeedback.hidden = false;
  document.getElementById("admin-trainer-dialog-close").focus();
}
// Seuls les champs nécessaires à la présentation sont conservés. Aucun mot de passe/hash.
function setAdminTrainersData(records, options = {}) {
  if (trainerDialog.open) trainerDialog.close();
  adminTrainerDemoMode = options.demo === true;
  if (Array.isArray(options.domaines)) adminTrainerDomains = options.domaines;
  const text = (value) => (typeof value === "string" ? value : "");
  const texts = (values) =>
    Array.isArray(values)
      ? values.filter((value) => typeof value === "string")
      : [];
  adminTrainerRecords = (Array.isArray(records) ? records : []).map(
    (record) => ({
      id: text(record.id),
      fullName: text(record.fullName),
      email: text(record.email),
      phone: text(record.phone),
      photoUrl: text(record.photoUrl),
      status: text(record.status),
      qualifications: texts(record.qualifications),
      experiences: texts(record.experiences),
      domaines: (Array.isArray(record.domaines) ? record.domaines : []).map(
        (association) => ({
          domaine: text(association.domaine),
          sousDomaines: texts(association.sousDomaines),
        }),
      ),
    }),
  );
  const previous = trainerDomain.value;
  trainerDomain.replaceChildren(new Option("Tous les domaines", ""));
  adminTrainerDomains.forEach((domain) =>
    trainerDomain.add(new Option(domain.name, domain.id)),
  );
  if (adminTrainerDomains.some((domain) => domain.id === previous))
    trainerDomain.value = previous;
  populateAdminTrainerSubdomains();
  adminTrainerPage = 1;
  document.getElementById("admin-trainers-demo").hidden = !adminTrainerDemoMode;
  trainerFeedback.hidden = true;
  renderAdminTrainers();
}
function filterAdminTrainers() {
  adminTrainerPage = 1;
  renderAdminTrainers();
}
document
  .getElementById("admin-trainers-filters")
  .addEventListener("submit", (event) => {
    event.preventDefault();
    filterAdminTrainers();
  });
trainerSearch.addEventListener("input", filterAdminTrainers);
trainerDomain.addEventListener("change", () => {
  populateAdminTrainerSubdomains();
  filterAdminTrainers();
});
trainerSubdomain.addEventListener("change", filterAdminTrainers);
trainerStatus.addEventListener("change", filterAdminTrainers);
trainerBody.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-trainer-id]");
  if (button) showAdminTrainerDetails(button.dataset.trainerId, button);
});
trainerPagination.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-page]");
  if (!button || button.disabled) return;
  adminTrainerPage = Number(button.dataset.page);
  renderAdminTrainers();
  trainerPagination.querySelector('[aria-current="page"]').focus();
});
document
  .getElementById("admin-trainer-approve")
  .addEventListener("click", () => updateAdminTrainerDemoStatus("valide"));
document
  .getElementById("admin-trainer-reject")
  .addEventListener("click", () => updateAdminTrainerDemoStatus("refuse"));
document
  .getElementById("admin-trainer-dialog-close")
  .addEventListener("click", () => trainerDialog.close());
trainerDialog.addEventListener("close", () => {
  if (adminTrainerOpener?.isConnected) adminTrainerOpener.focus();
  else {
    const replacement = [
      ...trainerBody.querySelectorAll("button[data-trainer-id]"),
    ].find((button) => button.dataset.trainerId === adminTrainerSelectedId);
    if (replacement) replacement.focus();
    else trainerSearch.focus();
  }
  adminTrainerSelectedId = null;
  adminTrainerOpener = null;
});
trainerDialog.addEventListener("keydown", (event) => {
  if (event.key !== "Tab") return;
  const buttons = [
    ...trainerDialog.querySelectorAll("button:not(:disabled)"),
  ].filter((button) => button.getClientRects().length);
  const first = buttons[0],
    last = buttons.at(-1);
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});
setAdminTrainersData(adminTrainerExamples, {
  domaines: adminTrainerDomainExamples,
  demo: true,
});
[
  trainerSearch,
  trainerDomain,
  trainerStatus,
  document.getElementById("admin-trainers-filter-button"),
].forEach((field) => {
  field.disabled = false;
});
