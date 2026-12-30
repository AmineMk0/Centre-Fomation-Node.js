// Éditeur local uniquement : aucune API, authentification ou persistance simulée.
const moduleForm = document.getElementById("module-form");
const chapterList = document.getElementById("module-chapters");
const moduleDomain = document.getElementById("module-domain");
const moduleSubdomain = document.getElementById("module-subdomain");
const moduleFeedback = document.getElementById("module-feedback");
const addChapterButton = document.getElementById("add-chapter");
let nextChapterKey = 0;
let nextElementKey = 0;
let moduleSubmitted = false;

// Exemples de listes. L’API devra fournir uniquement les compétences autorisées.
const moduleSubdomains = {
  informatique: [
    ["web", "Développement web"],
    ["javascript", "JavaScript"],
  ],
  "data-ia": [["ia", "Intelligence artificielle"]],
  reseaux: [["securite", "Sécurité informatique"]],
  management: [["projets", "Gestion de projets"]],
  marketing: [["communication", "Communication digitale"]],
};
const minuteFormatter = new Intl.NumberFormat("fr-FR", {
  maximumFractionDigits: 6,
});

function clearModuleFeedback() {
  moduleFeedback.hidden = true;
  moduleFeedback.textContent = "";
}

function announceModuleChange(message) {
  document.getElementById("module-editor-announcement").textContent = message;
}

function setChapterOpen(chapter, open) {
  chapter.querySelector(".module-chapter-content").hidden = !open;
  const toggle = chapter.querySelector(".module-chapter-toggle");
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute(
    "aria-label",
    `${open ? "Réduire" : "Développer"} le chapitre ${chapter.dataset.number}`,
  );
}

function wireModuleField(field, id) {
  field.id = id;
  const parent = field.closest("td") || field.parentElement;
  const error = parent.querySelector(".module-error");
  error.id = `${id}-error`;
  field.setAttribute("aria-describedby", error.id);
  parent.querySelector("label").htmlFor = id;
}

// Les indices des noms restent continus, y compris après une suppression.
function renumberModule() {
  const chapters = [...chapterList.children];
  document.getElementById("chapters-empty").hidden = chapters.length > 0;
  if (chapters.length) document.getElementById("chapters-error").hidden = true;
  chapters.forEach((chapter, chapterIndex) => {
    const number = chapterIndex + 1;
    chapter.dataset.number = String(number);
    chapter.setAttribute("aria-label", `Chapitre ${number}`);
    chapter.querySelector(".module-chapter-number").textContent =
      `Chapitre ${number} :`;
    chapter.querySelector(".module-chapter-title").name =
      `chapters[${chapterIndex}][title]`;
    chapter.querySelector("caption").textContent =
      `Éléments du chapitre ${number}`;
    chapter
      .querySelector(".dashboard-table-scroll")
      .setAttribute("aria-label", `Éléments du chapitre ${number}`);
    chapter
      .querySelector(".module-chapter-remove")
      .setAttribute("aria-label", `Supprimer le chapitre ${number}`);
    const toggle = chapter.querySelector(".module-chapter-toggle");
    toggle.setAttribute(
      "aria-label",
      `${toggle.getAttribute("aria-expanded") === "true" ? "Réduire" : "Développer"} le chapitre ${number}`,
    );
    const rows = [...chapter.querySelector("tbody").children];
    chapter.querySelector(".module-elements-empty").hidden = rows.length > 0;
    if (rows.length)
      chapter.querySelector(".module-elements-error").hidden = true;
    rows.forEach((row, elementIndex) => {
      const elementNumber = elementIndex + 1;
      const prefix = `chapters[${chapterIndex}][elements][${elementIndex}]`;
      row.querySelector(".module-element-number").textContent =
        String(elementNumber);
      row.querySelector(".module-element-title").name = `${prefix}[title]`;
      row.querySelector(".module-element-duration").name =
        `${prefix}[durationMinutes]`;
      row.querySelector(".module-element-title-label").textContent =
        `Titre de l’élément ${elementNumber} du chapitre ${number}`;
      row.querySelector(".module-element-duration-label").textContent =
        `Durée en minutes de l’élément ${elementNumber} du chapitre ${number}`;
      row
        .querySelector(".module-element-edit")
        .setAttribute(
          "aria-label",
          `Modifier l’élément ${elementNumber} du chapitre ${number}`,
        );
      row
        .querySelector(".module-element-remove")
        .setAttribute(
          "aria-label",
          `Supprimer l’élément ${elementNumber} du chapitre ${number}`,
        );
    });
  });
}

function validModuleDuration(value) {
  const duration = Number(value);
  return (
    value !== "" &&
    Number.isFinite(duration) &&
    duration > 0 &&
    duration <= Number.MAX_SAFE_INTEGER
  );
}

function recalculateModule() {
  let total = 0;
  [...chapterList.children].forEach((chapter) => {
    let chapterMinutes = 0;
    chapter.querySelectorAll(".module-element-duration").forEach((field) => {
      if (validModuleDuration(field.value))
        chapterMinutes += Number(field.value);
    });
    chapter.querySelector(".module-chapter-duration").textContent =
      `Durée : ${minuteFormatter.format(chapterMinutes)} min`;
    total += chapterMinutes;
  });
  const hours = Math.floor(total / 60);
  const minutes = Number((total % 60).toFixed(6));
  document.getElementById("module-total").textContent =
    `${minuteFormatter.format(hours)} h ${minuteFormatter.format(minutes)} min`;
  return total;
}

function addModuleElement(chapter, focus = true) {
  const row = document
    .getElementById("element-template")
    .content.firstElementChild.cloneNode(true);
  const key = nextElementKey++;
  const title = row.querySelector(".module-element-title");
  wireModuleField(title, `element-title-${key}`);
  wireModuleField(
    row.querySelector(".module-element-duration"),
    `element-duration-${key}`,
  );
  row.querySelector(".module-element-edit").addEventListener("click", () => {
    title.focus();
    title.select();
  });
  row.querySelector(".module-element-remove").addEventListener("click", () => {
    const sibling = row.nextElementSibling || row.previousElementSibling;
    row.remove();
    renumberModule();
    recalculateModule();
    clearModuleFeedback();
    if (moduleSubmitted) validateModuleStructure();
    (
      sibling?.querySelector(".module-element-title") ||
      chapter.querySelector(".module-add-element")
    ).focus();
    announceModuleChange("Élément supprimé du formulaire.");
  });
  chapter.querySelector("tbody").append(row);
  renumberModule();
  recalculateModule();
  clearModuleFeedback();
  if (focus) {
    setChapterOpen(chapter, true);
    title.focus();
    announceModuleChange("Élément ajouté.");
  }
}

function addModuleChapter(focus = true) {
  const chapter = document
    .getElementById("chapter-template")
    .content.firstElementChild.cloneNode(true);
  const key = nextChapterKey++;
  const content = chapter.querySelector(".module-chapter-content");
  const toggle = chapter.querySelector(".module-chapter-toggle");
  content.id = `chapter-content-${key}`;
  toggle.setAttribute("aria-controls", content.id);
  const title = chapter.querySelector(".module-chapter-title");
  wireModuleField(title, `chapter-title-${key}`);
  toggle.addEventListener("click", () =>
    setChapterOpen(chapter, content.hidden),
  );
  chapter
    .querySelector(".module-add-element")
    .addEventListener("click", () => addModuleElement(chapter));
  chapter
    .querySelector(".module-chapter-remove")
    .addEventListener("click", () => {
      const count = chapter.querySelector("tbody").children.length;
      if (
        count &&
        !window.confirm(
          `Supprimer ce chapitre et ses ${count} élément(s) du formulaire ?`,
        )
      )
        return;
      const sibling =
        chapter.nextElementSibling || chapter.previousElementSibling;
      chapter.remove();
      renumberModule();
      recalculateModule();
      clearModuleFeedback();
      if (moduleSubmitted) validateModuleStructure();
      (
        sibling?.querySelector(".module-chapter-title") || addChapterButton
      ).focus();
      announceModuleChange("Chapitre supprimé du formulaire.");
    });
  chapterList.append(chapter);
  addModuleElement(chapter, false);
  if (focus) {
    title.focus();
    announceModuleChange("Chapitre ajouté.");
  }
}

function validateModuleField(field) {
  if (field.disabled) return true;
  field.setCustomValidity("");
  let message = "";
  if (field.validity.badInput)
    message = "Saisissez une durée numérique valide.";
  else if (!field.value.trim()) message = "Veuillez remplir ce champ.";
  else if (
    field.classList.contains("module-element-duration") &&
    !validModuleDuration(field.value)
  ) {
    message =
      Number(field.value) > Number.MAX_SAFE_INTEGER
        ? "Cette durée est trop élevée."
        : "La durée doit être un nombre strictement positif.";
  }
  field.setCustomValidity(message);
  const error = document.getElementById(field.getAttribute("aria-describedby"));
  error.textContent = message;
  error.hidden = !message;
  if (message) {
    field.setAttribute("aria-invalid", "true");
    const chapter = field.closest(".module-chapter");
    if (chapter) setChapterOpen(chapter, true);
  } else field.removeAttribute("aria-invalid");
  return !message;
}

function validateModuleStructure() {
  const chapters = [...chapterList.children];
  const listError = document.getElementById("chapters-error");
  listError.textContent = chapters.length
    ? ""
    : "Ajoutez au moins un chapitre au module.";
  listError.hidden = chapters.length > 0;
  let valid = chapters.length > 0;
  chapters.forEach((chapter) => {
    const hasElements = chapter.querySelector("tbody").children.length > 0;
    const error = chapter.querySelector(".module-elements-error");
    error.textContent = hasElements
      ? ""
      : "Ajoutez au moins un élément à ce chapitre.";
    error.hidden = hasElements;
    if (!hasElements) {
      valid = false;
      setChapterOpen(chapter, true);
    }
  });
  return valid;
}

moduleDomain.addEventListener("change", () => {
  moduleSubdomain.replaceChildren(
    new Option("Sélectionner un sous-domaine", ""),
  );
  (moduleSubdomains[moduleDomain.value] || []).forEach(([value, label]) =>
    moduleSubdomain.add(new Option(label, value)),
  );
  moduleSubdomain.disabled = !moduleDomain.value;
  moduleSubdomain.setCustomValidity("");
  if (moduleSubmitted || moduleSubdomain.hasAttribute("aria-invalid")) {
    document.getElementById("module-subdomain-error").hidden = true;
    moduleSubdomain.removeAttribute("aria-invalid");
    if (!moduleSubdomain.disabled) validateModuleField(moduleSubdomain);
  }
  clearModuleFeedback();
});

moduleForm.addEventListener("input", (event) => {
  const field = event.target;
  clearModuleFeedback();
  if (field.classList.contains("module-element-duration")) recalculateModule();
  if (moduleSubmitted || field.hasAttribute("aria-invalid"))
    validateModuleField(field);
});
moduleForm.addEventListener("focusout", (event) => {
  if (event.target.matches("input, select")) validateModuleField(event.target);
});
moduleForm.addEventListener("submit", (event) => {
  event.preventDefault();
  moduleSubmitted = true;
  clearModuleFeedback();
  const fields = [...moduleForm.querySelectorAll("input, select")];
  const invalid = fields.filter((field) => !validateModuleField(field));
  const structureValid = validateModuleStructure();
  if (invalid.length) {
    invalid[0].focus();
    return;
  }
  if (!structureValid) {
    const empty = [...chapterList.children].find(
      (chapter) => !chapter.querySelector("tbody").children.length,
    );
    (empty?.querySelector(".module-add-element") || addChapterButton).focus();
    return;
  }
  const total = recalculateModule();
  moduleFeedback.textContent =
    Number.isFinite(total) && total <= Number.MAX_SAFE_INTEGER
      ? "La soumission n’est pas encore disponible. Aucun module n’a été envoyé ni enregistré."
      : "La durée totale est trop élevée. Veuillez vérifier les durées des éléments.";
  moduleFeedback.hidden = false;
});

// Le formulaire démarre sans contenu d’exemple, avec un chapitre et un élément vides.
addModuleChapter(false);
addChapterButton.addEventListener("click", () => addModuleChapter());
addChapterButton.disabled = false;
document.getElementById("submit-module").disabled = false;
