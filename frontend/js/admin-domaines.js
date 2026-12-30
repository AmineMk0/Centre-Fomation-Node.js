// Gestion locale de démonstration uniquement ; données isolées dans admin-domaines-data.js.
// Les noms de champs seront à mapper aux schémas et routes réels lorsqu’ils seront disponibles.
const adminDomainsPageSize = 5;
let adminDomainRecords = [];
let adminDomainDependencies = new Map();
let adminDomainsDemoMode = false;
let adminMinimumSousDomaines = 0; // Aucune contrainte minimale confirmée dans le dépôt.
let adminDomainsPage = 1;
let adminDomainSequence = 0;
let adminSubdomainSequence = 0;
let editingAdminDomainId = null;
let deletingAdminDomainId = null;
const domainSearch = document.getElementById("admin-domains-search");
const domainBody = document.getElementById("admin-domains-list");
const domainPagination = document.getElementById("admin-domains-pagination");
const domainEditor = document.getElementById("admin-domain-editor");
const domainDetails = document.getElementById("admin-domain-details");
const domainDelete = document.getElementById("admin-domain-delete");
const domainName = document.getElementById("admin-domain-name");
const domainFields = document.getElementById("admin-domain-subdomain-fields");
const domainFeedback = document.getElementById("admin-domains-feedback");
const domainDialogContexts = new Map();

function normalizeAdminDomain(value) {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr");
}
function filteredAdminDomains() {
  const query = normalizeAdminDomain(domainSearch.value);
  return adminDomainRecords.filter((domain) =>
    normalizeAdminDomain(
      `${domain.name} ${domain.sousDomaine.map((subdomain) => subdomain.name).join(" ")}`,
    ).includes(query),
  );
}
function adminDomainIcon(classes) {
  const icon = document.createElement("i");
  icon.className = classes;
  icon.setAttribute("aria-hidden", "true");
  return icon;
}
function adminDomainDeletionReason(domainId) {
  if (!adminDomainsDemoMode)
    return "La suppression nécessite une connexion autorisée au backend.";
  const dependency = adminDomainDependencies.get(domainId);
  if (!dependency || typeof dependency.isUsed !== "boolean")
    return "Les dépendances de ce domaine doivent être vérifiées avant sa suppression.";
  if (dependency.isUsed || dependency.usedSousDomaineIds.length)
    return "Ce domaine ou l’un de ses sous-domaines est associé à des formateurs ou à des modules. La suppression est bloquée ; aucune donnée associée ne sera supprimée.";
  return "";
}
function adminSubdomainIsProtected(id) {
  if (!id || !editingAdminDomainId) return false;
  const dependency = adminDomainDependencies.get(editingAdminDomainId);
  return !dependency || dependency.usedSousDomaineIds.includes(id);
}
function createAdminDomainRow(domain, number) {
  const row = document.createElement("tr");
  row.dataset.domainId = domain.id;
  row.insertCell().textContent = String(number);
  const name = document.createElement("th");
  name.scope = "row";
  name.textContent = domain.name;
  row.append(name);
  const subdomains = row.insertCell();
  domain.sousDomaine.forEach((subdomain) => {
    const tag = document.createElement("span");
    tag.className = "admin-trainer-domain-tag";
    tag.textContent = subdomain.name;
    subdomains.append(tag);
  });
  if (!domain.sousDomaine.length) subdomains.textContent = "Aucun sous-domaine";
  const actions = document.createElement("div");
  actions.className = "dashboard-table-actions";
  for (const [action, label, icon, controls] of [
    ["view", "Consulter", "fa-regular fa-eye", "admin-domain-details"],
    ["edit", "Modifier", "fa-solid fa-pen", "admin-domain-editor"],
    ["delete", "Supprimer", "fa-regular fa-trash-can", "admin-domain-delete"],
  ]) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "dashboard-icon-action";
    if (action === "delete") button.classList.add("admin-domain-remove");
    button.dataset.domainId = domain.id;
    button.dataset.action = action;
    button.title = label;
    button.setAttribute("aria-label", `${label} le domaine ${domain.name}`);
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-controls", controls);
    button.disabled = action !== "view" && !adminDomainsDemoMode;
    button.append(adminDomainIcon(icon));
    actions.append(button);
  }
  row.insertCell().append(actions);
  return row;
}
function renderAdminDomainPagination(pages) {
  domainPagination.replaceChildren();
  const append = (page, label, icon, disabled = false) => {
    const item = document.createElement("li"),
      button = document.createElement("button");
    button.type = "button";
    button.dataset.page = String(page);
    button.setAttribute("aria-label", label);
    button.disabled = disabled;
    if (icon) button.append(adminDomainIcon(icon));
    else {
      button.textContent = String(page);
      if (page === adminDomainsPage)
        button.setAttribute("aria-current", "page");
    }
    item.append(button);
    domainPagination.append(item);
  };
  append(
    adminDomainsPage - 1,
    "Page précédente",
    "fa-solid fa-chevron-left",
    adminDomainsPage === 1,
  );
  const wanted = new Set([
    1,
    pages,
    adminDomainsPage - 1,
    adminDomainsPage,
    adminDomainsPage + 1,
  ]);
  if (adminDomainsPage === 1) wanted.add(3);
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
        domainPagination.append(item);
      }
      append(page, `Page ${page}`);
      last = page;
    });
  append(
    adminDomainsPage + 1,
    "Page suivante",
    "fa-solid fa-chevron-right",
    adminDomainsPage === pages,
  );
}
function renderAdminDomains() {
  const filtered = filteredAdminDomains(),
    pages = Math.max(1, Math.ceil(filtered.length / adminDomainsPageSize));
  adminDomainsPage = Math.max(1, Math.min(adminDomainsPage, pages));
  const start = (adminDomainsPage - 1) * adminDomainsPageSize,
    visible = filtered.slice(start, start + adminDomainsPageSize);
  domainBody.replaceChildren(
    ...visible.map((domain, index) =>
      createAdminDomainRow(domain, start + index + 1),
    ),
  );
  document.getElementById("admin-domains-table-scroll").hidden =
    !filtered.length;
  document.getElementById("admin-domains-empty").hidden = Boolean(
    filtered.length,
  );
  document.getElementById("admin-domains-count").textContent =
    `Affichage de ${filtered.length ? start + 1 : 0} à ${filtered.length ? start + visible.length : 0} sur ${filtered.length} ${filtered.length === 1 ? "domaine" : "domaines"}`;
  renderAdminDomainPagination(pages);
}
function openAdminDomainDialog(
  dialog,
  opener,
  domainId = null,
  action = "view",
) {
  domainDialogContexts.set(dialog, { opener, domainId, action });
  dialog.showModal();
  dialog.scrollTop = 0;
}
function showAdminDomainDetails(domain, opener) {
  document.getElementById("admin-domain-details-name").textContent =
    domain.name;
  document.getElementById("admin-domain-details-count").textContent = String(
    domain.sousDomaine.length,
  );
  const list = document.getElementById("admin-domain-details-subdomains");
  list.replaceChildren();
  domain.sousDomaine.forEach((subdomain) => {
    const item = document.createElement("li");
    item.textContent = subdomain.name;
    list.append(item);
  });
  if (!domain.sousDomaine.length) {
    const item = document.createElement("li");
    item.textContent = "Aucun sous-domaine";
    list.append(item);
  }
  openAdminDomainDialog(domainDetails, opener, domain.id);
}
function adminDomainError(field, element, message) {
  element.textContent = message;
  element.hidden = !message;
  if (field) {
    if (message) field.setAttribute("aria-invalid", "true");
    else field.removeAttribute("aria-invalid");
  }
}
function renumberAdminDomainFields() {
  [...domainFields.children].forEach((row, index) => {
    const input = row.querySelector("input");
    input.name = `sousDomaine[${index}][name]`;
    row.querySelector("label").textContent = `Sous-domaine ${index + 1}`;
    row
      .querySelector("button")
      .setAttribute("aria-label", `Retirer le sous-domaine ${index + 1}`);
  });
}
function addAdminDomainField(subdomain = {}, focus = true) {
  const key = `admin-domain-sub-${++adminSubdomainSequence}`;
  const row = document.createElement("div");
  row.className = "admin-domain-subdomain";
  if (subdomain.id) row.dataset.subdomainId = subdomain.id;
  const line = document.createElement("div");
  line.className = "admin-domain-subdomain-line";
  const label = document.createElement("label");
  label.className = "sr-only";
  label.htmlFor = key;
  const input = document.createElement("input");
  input.id = key;
  input.type = "text";
  input.required = true;
  input.placeholder = "Nom du sous-domaine";
  input.value = subdomain.name || "";
  input.setAttribute("aria-describedby", `${key}-error`);
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "dashboard-icon-action";
  remove.dataset.removeSubdomain = "true";
  remove.append(adminDomainIcon("fa-regular fa-trash-can"));
  remove.disabled = adminSubdomainIsProtected(subdomain.id);
  remove.title = remove.disabled
    ? "Sous-domaine utilisé ou dépendances à vérifier : suppression non autorisée"
    : "Retirer le sous-domaine";
  const error = document.createElement("p");
  error.className = "admin-domain-error";
  error.id = `${key}-error`;
  error.hidden = true;
  line.append(label, input, remove);
  row.append(line, error);
  domainFields.append(row);
  renumberAdminDomainFields();
  if (focus) input.focus();
}
function showAdminDomainEditor(domain, opener) {
  if (!adminDomainsDemoMode) return;
  editingAdminDomainId = domain?.id || null;
  document.getElementById("admin-domain-editor-heading").textContent = domain
    ? "Modifier le domaine"
    : "Ajouter un domaine";
  document.getElementById("admin-domain-save").textContent = domain
    ? "Enregistrer les modifications"
    : "Enregistrer";
  domainName.value = domain?.name || "";
  domainFields.replaceChildren();
  if (domain)
    domain.sousDomaine.forEach((subdomain) =>
      addAdminDomainField(subdomain, false),
    );
  else addAdminDomainField({}, false);
  adminDomainError(
    domainName,
    document.getElementById("admin-domain-name-error"),
    "",
  );
  adminDomainError(
    null,
    document.getElementById("admin-domain-subdomains-error"),
    "",
  );
  openAdminDomainDialog(
    domainEditor,
    opener,
    domain?.id,
    domain ? "edit" : "add",
  );
  domainName.focus();
}
function collectAdminDomainData() {
  return {
    name: domainName.value.trim(),
    sousDomaine: [...domainFields.children].map((row) => ({
      ...(row.dataset.subdomainId ? { id: row.dataset.subdomainId } : {}),
      name: row.querySelector("input").value.trim(),
    })),
  };
}
function validateAdminDomain() {
  const data = collectAdminDomainData();
  let valid = true;
  const normalized = normalizeAdminDomain(data.name);
  const nameError = !normalized
    ? "Le nom du domaine est obligatoire."
    : adminDomainRecords.some(
          (record) =>
            record.id !== editingAdminDomainId &&
            normalizeAdminDomain(record.name) === normalized,
        )
      ? "Un domaine portant ce nom existe déjà."
      : "";
  adminDomainError(
    domainName,
    document.getElementById("admin-domain-name-error"),
    nameError,
  );
  if (nameError) valid = false;
  const names = data.sousDomaine.map((subdomain) =>
    normalizeAdminDomain(subdomain.name),
  );
  [...domainFields.children].forEach((row, index) => {
    const error = !names[index]
      ? "Renseignez ce sous-domaine ou retirez le champ."
      : names.some((name, other) => other !== index && name === names[index])
        ? "Ce sous-domaine existe déjà dans ce domaine."
        : "";
    adminDomainError(
      row.querySelector("input"),
      row.querySelector(".admin-domain-error"),
      error,
    );
    if (error) valid = false;
  });
  let groupError =
    data.sousDomaine.length < adminMinimumSousDomaines
      ? `Ajoutez au moins ${adminMinimumSousDomaines} sous-domaine(s).`
      : "";
  const original = adminDomainRecords.find(
    (record) => record.id === editingAdminDomainId,
  );
  const remaining = new Set(data.sousDomaine.map((subdomain) => subdomain.id));
  if (
    original?.sousDomaine.some(
      (subdomain) =>
        !remaining.has(subdomain.id) && adminSubdomainIsProtected(subdomain.id),
    )
  )
    groupError =
      "Un sous-domaine utilisé ou dont les dépendances ne sont pas connues ne peut pas être retiré.";
  adminDomainError(
    null,
    document.getElementById("admin-domain-subdomains-error"),
    groupError,
  );
  if (groupError) valid = false;
  return valid;
}
function nextAdminDomainId() {
  let id;
  do {
    id = `demo-local-domain-${++adminDomainSequence}`;
  } while (adminDomainRecords.some((domain) => domain.id === id));
  return id;
}
function nextAdminSubdomainId() {
  let id;
  do {
    id = `demo-local-sub-${++adminSubdomainSequence}`;
  } while (
    adminDomainRecords.some((domain) =>
      domain.sousDomaine.some((subdomain) => subdomain.id === id),
    )
  );
  return id;
}
function adminDomainDemoFeedback(action) {
  domainFeedback.textContent = `Démonstration : ${action} uniquement dans cet écran. Aucune donnée enregistrée en base ; le rechargement rétablit les exemples.`;
  domainFeedback.hidden = false;
}
function saveAdminDomain(event) {
  event.preventDefault();
  if (!adminDomainsDemoMode || !validateAdminDomain()) {
    (
      domainEditor.querySelector('[aria-invalid="true"]') ||
      document.getElementById("admin-domain-add-subdomain")
    ).focus();
    return;
  }
  const data = collectAdminDomainData();
  const saved = {
    id: editingAdminDomainId || nextAdminDomainId(),
    name: data.name,
    sousDomaine: data.sousDomaine.map((subdomain) => ({
      id: subdomain.id || nextAdminSubdomainId(),
      name: subdomain.name,
    })),
  };
  const index = adminDomainRecords.findIndex(
    (domain) => domain.id === editingAdminDomainId,
  );
  if (index >= 0) adminDomainRecords[index] = saved;
  else {
    adminDomainRecords.push(saved);
    adminDomainDependencies.set(saved.id, {
      isUsed: false,
      usedSousDomaineIds: [],
    });
  }
  const edited = index >= 0;
  renderAdminDomains();
  domainEditor.close();
  adminDomainDemoFeedback(edited ? "domaine modifié" : "domaine ajouté");
}
function showAdminDomainDelete(domain, opener) {
  deletingAdminDomainId = domain.id;
  document.getElementById("admin-domain-delete-name").textContent = domain.name;
  const reason = adminDomainDeletionReason(domain.id);
  document.getElementById("admin-domain-delete-note").textContent =
    reason ||
    "Démonstration : suppression locale uniquement. Aucun formateur ni module ne sera supprimé.";
  document.getElementById("admin-domain-delete-confirm").disabled =
    Boolean(reason);
  openAdminDomainDialog(domainDelete, opener, domain.id, "delete");
}
// Pas de contrainte minimale arbitraire : la règle réelle peut être fournie explicitement.
function setAdminDomainsData(records, options = {}) {
  for (const dialog of [domainEditor, domainDetails, domainDelete])
    if (dialog.open) dialog.close();
  adminDomainsDemoMode = options.demo === true;
  adminMinimumSousDomaines =
    Number.isInteger(options.minimumSousDomaines) &&
    options.minimumSousDomaines >= 0
      ? options.minimumSousDomaines
      : 0;
  const text = (value) => (typeof value === "string" ? value : "");
  adminDomainRecords = (Array.isArray(records) ? records : []).map(
    (record) => ({
      id: text(record.id),
      name: text(record.name),
      sousDomaine: (Array.isArray(record.sousDomaine)
        ? record.sousDomaine
        : []
      ).map((subdomain) => ({
        id: text(subdomain.id),
        name: text(subdomain.name),
      })),
    }),
  );
  adminDomainDependencies = new Map(
    Object.entries(options.dependencies || {}).map(([id, dependency]) => [
      id,
      {
        isUsed: dependency.isUsed,
        usedSousDomaineIds: Array.isArray(dependency.usedSousDomaineIds)
          ? [...dependency.usedSousDomaineIds]
          : [],
      },
    ]),
  );
  adminDomainsPage = 1;
  domainFeedback.hidden = true;
  document.getElementById("admin-domains-demo").hidden = !adminDomainsDemoMode;
  document.getElementById("admin-domain-add").disabled = !adminDomainsDemoMode;
  renderAdminDomains();
}
document
  .getElementById("admin-domains-search-form")
  .addEventListener("submit", (event) => {
    event.preventDefault();
    adminDomainsPage = 1;
    renderAdminDomains();
  });
domainSearch.addEventListener("input", () => {
  adminDomainsPage = 1;
  renderAdminDomains();
});
document
  .getElementById("admin-domain-add")
  .addEventListener("click", (event) =>
    showAdminDomainEditor(null, event.currentTarget),
  );
document
  .getElementById("admin-domain-form")
  .addEventListener("submit", saveAdminDomain);
document
  .getElementById("admin-domain-add-subdomain")
  .addEventListener("click", () => {
    addAdminDomainField();
    document.getElementById("admin-domain-announcement").textContent =
      "Champ de sous-domaine ajouté.";
  });
domainFields.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-remove-subdomain]");
  if (!button || button.disabled) return;
  const row = button.closest(".admin-domain-subdomain");
  if (adminSubdomainIsProtected(row.dataset.subdomainId)) return;
  row.remove();
  renumberAdminDomainFields();
  document.getElementById("admin-domain-add-subdomain").focus();
  document.getElementById("admin-domain-announcement").textContent =
    "Champ de sous-domaine retiré.";
});
domainBody.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button || button.disabled) return;
  const domain = adminDomainRecords.find(
    (record) => record.id === button.dataset.domainId,
  );
  if (!domain) return;
  if (button.dataset.action === "view") showAdminDomainDetails(domain, button);
  else if (button.dataset.action === "edit")
    showAdminDomainEditor(domain, button);
  else if (button.dataset.action === "delete")
    showAdminDomainDelete(domain, button);
});
domainPagination.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-page]");
  if (!button || button.disabled) return;
  adminDomainsPage = Number(button.dataset.page);
  renderAdminDomains();
  domainPagination.querySelector('[aria-current="page"]').focus();
});
document
  .getElementById("admin-domain-delete-confirm")
  .addEventListener("click", () => {
    if (adminDomainDeletionReason(deletingAdminDomainId)) return;
    adminDomainRecords = adminDomainRecords.filter(
      (domain) => domain.id !== deletingAdminDomainId,
    );
    adminDomainDependencies.delete(deletingAdminDomainId);
    renderAdminDomains();
    domainDelete.close();
    adminDomainDemoFeedback("domaine supprimé");
  });
for (const [dialog, closeIds] of [
  [domainEditor, ["admin-domain-editor-close", "admin-domain-cancel"]],
  [domainDetails, ["admin-domain-details-x", "admin-domain-details-close"]],
  [domainDelete, ["admin-domain-delete-x", "admin-domain-delete-cancel"]],
]) {
  closeIds.forEach((id) =>
    document.getElementById(id).addEventListener("click", () => dialog.close()),
  );
  dialog.addEventListener("close", () => {
    const context = domainDialogContexts.get(dialog);
    if (context?.opener?.isConnected) context.opener.focus();
    else {
      const replacement = [
        ...domainBody.querySelectorAll("button[data-domain-id]"),
      ].find(
        (button) =>
          button.dataset.domainId === context?.domainId &&
          button.dataset.action === context?.action,
      );
      if (replacement) replacement.focus();
      else domainSearch.focus();
    }
    domainDialogContexts.delete(dialog);
  });
  dialog.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    const fields = [
        ...dialog.querySelectorAll(
          "button:not(:disabled), input:not(:disabled)",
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
}
setAdminDomainsData(adminDomainExamples, {
  dependencies: adminDomainDependencyExamples,
  demo: true,
});
domainSearch.disabled = false;
