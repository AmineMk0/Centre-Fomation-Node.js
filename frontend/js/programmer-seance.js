// Données de démonstration uniquement. L’API fournira les modules et leurs identifiants réels.
const schedulingTrainerId = "demo-jawad";
const schedulingModules = [
  {
    id: "demo-javascript",
    name: "JavaScript",
    domain: "informatique",
    subdomain: "web",
    trainerId: "demo-jawad",
    status: "valide",
    chapters: [
      {
        id: "js-intro",
        title: "Introduction à JavaScript",
        elements: [
          {
            id: "js-presentation",
            title: "Présentation de JavaScript",
            durationMinutes: 20,
          },
          {
            id: "js-environment",
            title: "Préparation de l’environnement",
            durationMinutes: 30,
          },
          {
            id: "js-first-script",
            title: "Écriture d’un premier script",
            durationMinutes: 40,
          },
        ],
      },
      {
        id: "js-dom",
        title: "Manipulation du DOM",
        elements: [
          {
            id: "js-dom-selection",
            title: "Sélection et modification des éléments",
            durationMinutes: 60,
          },
          {
            id: "js-events",
            title: "Gestion des événements",
            durationMinutes: 40,
          },
        ],
      },
    ],
  },
  {
    id: "demo-python",
    name: "Python pour la Data Science",
    domain: "data-ia",
    subdomain: "data-science",
    trainerId: "demo-jawad",
    status: "valide",
    chapters: [
      {
        id: "py-intro",
        title: "Prise en main de Python",
        elements: [
          {
            id: "py-syntax",
            title: "Syntaxe et variables",
            durationMinutes: 30,
          },
          {
            id: "py-data",
            title: "Manipulation des données",
            durationMinutes: 30,
          },
        ],
      },
    ],
  },
  {
    id: "demo-pending",
    name: "Module en attente",
    domain: "informatique",
    subdomain: "web",
    trainerId: "demo-jawad",
    status: "en_attente",
    chapters: [],
  },
  {
    id: "demo-other-owner",
    name: "Module d’un autre formateur",
    domain: "informatique",
    subdomain: "web",
    trainerId: "demo-other",
    status: "valide",
    chapters: [],
  },
];
const schedulingDomains = {
  informatique: {
    label: "Informatique",
    subdomains: { web: "Développement Web" },
  },
  "data-ia": {
    label: "Data & IA",
    subdomains: { "data-science": "Data Science" },
  },
};
const availableSessionModules = schedulingModules.filter(
  (module) =>
    module.trainerId === schedulingTrainerId && module.status === "valide",
);
const sessionForm = document.getElementById("session-form");
const sessionDomain = document.getElementById("session-domain");
const sessionSubdomain = document.getElementById("session-subdomain");
const sessionModule = document.getElementById("session-module");
const sessionTable = document.querySelector(".session-content-table");
const sessionDate = document.getElementById("session-date");
const sessionStart = document.getElementById("session-start");
const sessionEnd = document.getElementById("session-end");
const sessionDuration = document.getElementById("session-duration");
const sessionPrice = document.getElementById("session-price");
const sessionCapacity = document.getElementById("session-capacity");
const sessionFeedback = document.getElementById("session-feedback");
let sessionSubmitted = false;

function localSessionDate() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
}
function selectedSessionModule() {
  return availableSessionModules.find(
    (module) => module.id === sessionModule.value,
  );
}
function clearSessionFeedback() {
  sessionFeedback.hidden = true;
  sessionFeedback.textContent = "";
}

function populateSessionSubdomains() {
  sessionSubdomain.replaceChildren(
    new Option("Sélectionner un sous-domaine", ""),
  );
  const ids = [
    ...new Set(
      availableSessionModules
        .filter((module) => module.domain === sessionDomain.value)
        .map((module) => module.subdomain),
    ),
  ];
  ids.forEach((id) =>
    sessionSubdomain.add(
      new Option(schedulingDomains[sessionDomain.value].subdomains[id], id),
    ),
  );
  sessionSubdomain.disabled = !ids.length;
}
function populateSessionModules() {
  sessionModule.replaceChildren(new Option("Sélectionner un module", ""));
  const modules = availableSessionModules.filter(
    (module) =>
      module.domain === sessionDomain.value &&
      module.subdomain === sessionSubdomain.value,
  );
  modules.forEach((module) =>
    sessionModule.add(new Option(module.name, module.id)),
  );
  sessionModule.disabled = !modules.length;
}

// On ne lit les durées que depuis le module : elles ne sont pas modifiables dans le tableau.
function selectedSessionContent() {
  const checkedIds = new Set(
    [...sessionTable.querySelectorAll(".session-element-checkbox:checked")].map(
      (field) => field.value,
    ),
  );
  const chapterIds = [],
    elementIds = [];
  let durationMinutes = 0;
  selectedSessionModule()?.chapters.forEach((chapter) => {
    const selected = chapter.elements.filter((element) =>
      checkedIds.has(element.id),
    );
    if (selected.length) chapterIds.push(chapter.id);
    selected.forEach((element) => {
      elementIds.push(element.id);
      durationMinutes += element.durationMinutes;
    });
  });
  return { chapterIds, elementIds, durationMinutes };
}

function sessionTimeMinutes(value) {
  if (!/^\d{2}:\d{2}$/.test(value)) return null;
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}
function actualSessionDuration() {
  const start = sessionTimeMinutes(sessionStart.value);
  const end = sessionTimeMinutes(sessionEnd.value);
  return start !== null && end !== null && end > start ? end - start : null;
}
function updateSessionDurations() {
  sessionTable.querySelectorAll("tbody").forEach((body) => {
    const elements = [...body.querySelectorAll(".session-element-checkbox")];
    const selectedCount = elements.filter((field) => field.checked).length;
    const chapterCheckbox = body.querySelector(".session-chapter-checkbox");
    chapterCheckbox.checked =
      elements.length > 0 && selectedCount === elements.length;
    chapterCheckbox.indeterminate =
      selectedCount > 0 && selectedCount < elements.length;
  });
  document.getElementById("selected-content-duration").textContent =
    `${selectedSessionContent().durationMinutes} min`;
  const actual = actualSessionDuration();
  sessionDuration.value = actual === null ? "" : `${actual} min`;
}

function setSessionChapterOpen(body, open) {
  body.querySelectorAll(".session-element-row").forEach((row) => {
    row.hidden = !open;
  });
  const toggle = body.querySelector(".session-chapter-toggle");
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute(
    "aria-label",
    `${open ? "Réduire" : "Développer"} le chapitre ${body.dataset.chapterNumber}`,
  );
}

function renderSessionModule(selectFirstChapter = false) {
  sessionTable.querySelectorAll("tbody").forEach((body) => body.remove());
  const module = selectedSessionModule();
  document.getElementById("session-content-empty").hidden = Boolean(module);
  document.getElementById("session-content-scroll").hidden = !module;
  sessionTable.caption.textContent = module
    ? `Contenu pédagogique du module ${module.name}`
    : "Contenu pédagogique du module sélectionné";
  module?.chapters.forEach((chapter, chapterIndex) => {
    const body = document.createElement("tbody");
    body.dataset.chapterNumber = String(chapterIndex + 1);
    const row = body.insertRow();
    row.className = "session-chapter-row";
    const titleCell = row.insertCell();
    const heading = document.createElement("div");
    heading.className = "session-chapter-label";
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "session-chapter-toggle";
    toggle.setAttribute("aria-expanded", String(chapterIndex === 0));
    const icon = document.createElement("i");
    icon.className = "fa-solid fa-chevron-down";
    icon.setAttribute("aria-hidden", "true");
    toggle.append(icon);
    const label = document.createElement("label");
    const chapterCheckbox = document.createElement("input");
    chapterCheckbox.type = "checkbox";
    chapterCheckbox.className = "session-chapter-checkbox";
    chapterCheckbox.id = `session-chapter-${chapter.id}`;
    label.htmlFor = chapterCheckbox.id;
    label.append(
      chapterCheckbox,
      document.createTextNode(
        `Chapitre ${chapterIndex + 1} : ${chapter.title}`,
      ),
    );
    heading.append(toggle, label);
    titleCell.append(heading);
    row.insertCell().textContent = `${chapter.elements.reduce((sum, element) => sum + element.durationMinutes, 0)} min`;
    const elementRows = [];
    chapter.elements.forEach((element) => {
      const elementRow = body.insertRow();
      elementRow.className = "session-element-row";
      elementRow.id = `session-row-${element.id}`;
      elementRow.hidden = chapterIndex !== 0;
      elementRows.push(elementRow);
      const elementLabel = document.createElement("label");
      elementLabel.className = "session-element-label";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "session-element-checkbox";
      checkbox.id = `session-element-${element.id}`;
      checkbox.value = element.id;
      checkbox.name = "elementIds[]";
      checkbox.checked = selectFirstChapter && chapterIndex === 0;
      checkbox.setAttribute("aria-describedby", "session-content-error");
      elementLabel.htmlFor = checkbox.id;
      elementLabel.append(checkbox, document.createTextNode(element.title));
      elementRow.insertCell().append(elementLabel);
      elementRow.insertCell().textContent = `${element.durationMinutes} min`;
    });
    toggle.setAttribute(
      "aria-controls",
      elementRows.map((elementRow) => elementRow.id).join(" "),
    );
    setSessionChapterOpen(body, chapterIndex === 0);
    toggle.addEventListener("click", () => {
      const open = toggle.getAttribute("aria-expanded") !== "true";
      setSessionChapterOpen(body, open);
    });
    sessionTable.append(body);
  });
  updateSessionDurations();
  clearSessionFeedback();
}

function sessionFieldError(field, message) {
  field.setCustomValidity(message);
  const error = document.getElementById(field.getAttribute("aria-describedby"));
  error.textContent = message;
  error.hidden = !message;
  if (message) field.setAttribute("aria-invalid", "true");
  else field.removeAttribute("aria-invalid");
  return !message;
}
function validateSessionField(field) {
  field.setCustomValidity("");
  let message = "";
  if (!field.value) message = "Veuillez renseigner ce champ.";
  else if (field === sessionModule && !selectedSessionModule())
    message = "Sélectionnez un module validé disponible dans votre liste.";
  else if (field === sessionDate) {
    sessionDate.min = localSessionDate();
    if (field.value < sessionDate.min)
      message = "La date de la séance ne doit pas être passée.";
  } else if (field === sessionStart || field === sessionEnd) {
    if (sessionTimeMinutes(field.value) === null)
      message = "Saisissez une heure valide à la minute près.";
    else if (
      field === sessionEnd &&
      sessionStart.value &&
      sessionTimeMinutes(field.value) <= sessionTimeMinutes(sessionStart.value)
    )
      message = "L’heure de fin doit être supérieure à l’heure de début.";
  } else if (field === sessionPrice) {
    const price = field.valueAsNumber;
    if (!Number.isFinite(price) || price < 0)
      message = "Le tarif doit être un montant positif ou nul.";
    else if (field.validity.stepMismatch)
      message = "Le tarif doit avoir au maximum deux décimales.";
  } else if (
    field === sessionCapacity &&
    (!Number.isSafeInteger(field.valueAsNumber) || field.valueAsNumber <= 0)
  ) {
    message = "Le nombre de places doit être un entier strictement positif.";
  }
  return sessionFieldError(field, message);
}
function validateSessionContent() {
  const valid = selectedSessionContent().elementIds.length > 0;
  const error = document.getElementById("session-content-error");
  error.textContent = valid
    ? ""
    : "Sélectionnez au moins un élément pédagogique.";
  error.hidden = valid;
  return valid;
}
function validateSessionFit() {
  const actual = actualSessionDuration();
  const estimated = selectedSessionContent().durationMinutes;
  const message =
    actual !== null && estimated > actual
      ? `Prévoyez au moins ${estimated} min pour le contenu sélectionné.`
      : "";
  return sessionFieldError(sessionDuration, message);
}
function validateSessionMode() {
  const mode = sessionForm.querySelector('input[name="mode"]:checked');
  const valid = Boolean(
    mode && ["presentiel", "distance", "hybride"].includes(mode.value),
  );
  const error = document.getElementById("session-mode-error");
  error.textContent = valid ? "" : "Sélectionnez un mode de formation.";
  error.hidden = valid;
  sessionForm
    .querySelector('input[name="mode"]')
    .setAttribute("aria-invalid", String(!valid));
  return valid;
}

// Données prêtes pour un futur adaptateur REST : références uniquement, sans dupliquer les chapitres.
function collectSessionData() {
  const content = selectedSessionContent();
  return {
    moduleId: selectedSessionModule()?.id || "",
    chapterIds: content.chapterIds,
    elementIds: content.elementIds,
    date: sessionDate.value,
    startTime: sessionStart.value,
    endTime: sessionEnd.value,
    durationMinutes: actualSessionDuration(),
    price: sessionPrice.valueAsNumber,
    mode: sessionForm.querySelector('input[name="mode"]:checked')?.value || "",
    capacity: sessionCapacity.valueAsNumber,
  };
}

function refreshSessionSelectionValidation() {
  if (sessionSubmitted) {
    [sessionDomain, sessionSubdomain, sessionModule].forEach(
      validateSessionField,
    );
    validateSessionContent();
  }
  validateSessionFit();
}
sessionDomain.addEventListener("change", () => {
  populateSessionSubdomains();
  populateSessionModules();
  renderSessionModule();
  refreshSessionSelectionValidation();
});
sessionSubdomain.addEventListener("change", () => {
  populateSessionModules();
  renderSessionModule();
  refreshSessionSelectionValidation();
});
sessionModule.addEventListener("change", () => {
  renderSessionModule();
  refreshSessionSelectionValidation();
});
sessionTable.addEventListener("change", (event) => {
  if (event.target.matches(".session-chapter-checkbox"))
    event.target
      .closest("tbody")
      .querySelectorAll(".session-element-checkbox")
      .forEach((checkbox) => {
        checkbox.checked = event.target.checked;
      });
  updateSessionDurations();
  clearSessionFeedback();
  if (
    sessionSubmitted ||
    !document.getElementById("session-content-error").hidden
  )
    validateSessionContent();
  validateSessionFit();
});
const sessionFields = [
  sessionDomain,
  sessionSubdomain,
  sessionModule,
  sessionDate,
  sessionStart,
  sessionEnd,
  sessionPrice,
  sessionCapacity,
];
sessionForm.addEventListener("input", (event) => {
  const field = event.target;
  clearSessionFeedback();
  if (
    sessionFields.includes(field) &&
    (sessionSubmitted || field.getAttribute("aria-invalid") === "true")
  )
    validateSessionField(field);
  if (field === sessionStart || field === sessionEnd) {
    updateSessionDurations();
    if (sessionStart.value && sessionEnd.value)
      validateSessionField(sessionEnd);
    validateSessionFit();
  }
  if (field.name === "mode") validateSessionMode();
});
sessionForm.addEventListener("focusout", (event) => {
  if (sessionFields.includes(event.target)) validateSessionField(event.target);
});
sessionForm.addEventListener("submit", (event) => {
  event.preventDefault();
  sessionSubmitted = true;
  clearSessionFeedback();
  updateSessionDurations();
  const invalid = sessionFields.filter((field) => !validateSessionField(field));
  const contentValid = validateSessionContent();
  const modeValid = validateSessionMode();
  const fitValid = validateSessionFit();
  if (invalid.length || !contentValid || !modeValid || !fitValid) {
    const first =
      sessionForm.querySelector('[aria-invalid="true"]:not(:disabled)') ||
      sessionTable.querySelector(".session-element-checkbox") ||
      sessionDomain;
    if (first.classList.contains("session-element-checkbox")) {
      setSessionChapterOpen(first.closest("tbody"), true);
    }
    first.focus();
    return;
  }
  const draft = collectSessionData();
  if (draft.moduleId && draft.elementIds.length) {
    sessionFeedback.textContent =
      "L’enregistrement sera disponible lors de l’intégration du backend. Aucune séance n’a été programmée ni transmise.";
    sessionFeedback.hidden = false;
  }
});

// Préselection du module d’exemple et du premier chapitre, comme dans la référence.
[...new Set(availableSessionModules.map((module) => module.domain))].forEach(
  (id) => sessionDomain.add(new Option(schedulingDomains[id].label, id)),
);
const firstSessionModule = availableSessionModules[0];
if (firstSessionModule) {
  sessionDomain.value = firstSessionModule.domain;
  populateSessionSubdomains();
  sessionSubdomain.value = firstSessionModule.subdomain;
  populateSessionModules();
  sessionModule.value = firstSessionModule.id;
} else {
  document.getElementById("session-content-empty").textContent =
    "Aucun module validé n’est disponible pour programmer une séance.";
}
renderSessionModule(Boolean(firstSessionModule));
sessionDate.min = localSessionDate();
document.getElementById("schedule-session").disabled = false;
