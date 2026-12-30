// Interactions locales uniquement : aucun envoi ni stockage des données.
const registrationForm = document.getElementById("register-form");
const profileTabs = [...document.querySelectorAll("[data-profile]")];
const trainerFields = document.getElementById("trainer-fields");
const registrationFeedback = document.getElementById("registration-feedback");
let submitted = false;
let nextItemId = 0;

// Exemples repris des domaines du catalogue, à remplacer par les données de l’API.
const subdomains = {
  informatique: [
    ["web", "Développement web"],
    ["javascript", "JavaScript"],
  ],
  "data-ia": [["ia", "Intelligence artificielle"]],
  reseaux: [["securite", "Sécurité informatique"]],
  management: [["projets", "Gestion de projets"]],
  marketing: [["communication", "Communication digitale"]],
};
const groups = {
  domain: {
    list: "domains-list",
    template: "domain-template",
    label: "Domaine",
  },
  qualification: {
    list: "qualifications-list",
    template: "qualification-template",
    label: "Qualification",
  },
  experience: {
    list: "experiences-list",
    template: "experience-template",
    label: "Expérience",
  },
};

function clearFeedback() {
  registrationFeedback.hidden = true;
  registrationFeedback.textContent = "";
}

function selectProfile(tab) {
  const isTrainer = tab.dataset.profile === "formateur";
  profileTabs.forEach((button) => {
    const active = button === tab;
    button.setAttribute("aria-selected", String(active));
    button.tabIndex = active ? 0 : -1;
  });
  document.getElementById("registration-role").value = tab.dataset.profile;
  document
    .getElementById("registration-panel")
    .setAttribute("aria-labelledby", tab.id);
  document
    .getElementById("register-section")
    .classList.toggle("register--trainer", isTrainer);
  trainerFields.hidden = !isTrainer;
  trainerFields.disabled = !isTrainer;
  submitted = false;
  clearFeedback();
}

profileTabs.forEach((tab, index) => {
  tab.addEventListener("click", () => selectProfile(tab));
  tab.addEventListener("keydown", (event) => {
    let target;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft")
      target = profileTabs[(index + 1) % profileTabs.length];
    if (event.key === "Home") target = profileTabs[0];
    if (event.key === "End") target = profileTabs[profileTabs.length - 1];
    if (target) {
      event.preventDefault();
      selectProfile(target);
      target.focus();
    }
  });
});

function refreshGroup(kind) {
  const items = [...document.getElementById(groups[kind].list).children];
  items.forEach((item, index) => {
    item.querySelector(".repeat-remove").disabled = items.length === 1;
    if (kind === "domain") {
      item.querySelector('[data-field="domain"]').name =
        `domains[${index}][domain]`;
      item.querySelector('[data-field="subdomains"]').name =
        `domains[${index}][subdomains][]`;
    }
  });
}

function addItem(kind, focus = true) {
  const group = groups[kind];
  const item = document
    .getElementById(group.template)
    .content.firstElementChild.cloneNode(true);
  const uniqueId = nextItemId++;
  item.querySelectorAll("[data-field]").forEach((field) => {
    field.id = `trainer-${field.dataset.field}-${uniqueId}`;
    field.closest(".trainer-field").querySelector("label").htmlFor = field.id;
    const error = field.closest(".trainer-field").querySelector(".field-error");
    error.id = `${field.id}-error`;
    field.setAttribute("aria-describedby", error.id);
    if (kind !== "domain")
      field.name = `${kind === "qualification" ? "qualifications" : "experiences"}[]`;
  });
  if (kind === "domain") {
    const domain = item.querySelector('[data-field="domain"]');
    const select = item.querySelector('[data-field="subdomains"]');
    const hint = item.querySelector(".field-hint");
    hint.id = `subdomains-help-${uniqueId}`;
    select.setAttribute("aria-describedby", `${select.id}-error ${hint.id}`);
    domain.addEventListener("change", () => {
      select.replaceChildren();
      const options = subdomains[domain.value] || [];
      if (!options.length)
        select.add(new Option("Choisissez d’abord un domaine", ""));
      options.forEach(([value, label]) => select.add(new Option(label, value)));
      // La sélection des sous-domaines reste explicite, même si une seule option existe.
      select.selectedIndex = -1;
      select.setCustomValidity("");
      if (submitted || select.hasAttribute("aria-invalid"))
        validateField(select);
    });
  }
  item.querySelector(".repeat-remove").addEventListener("click", () => {
    item.remove();
    refreshGroup(kind);
    registrationForm.querySelector(`[data-add="${kind}"]`).focus();
    document.getElementById("repeat-feedback").textContent =
      `${group.label} supprimé(e).`;
    clearFeedback();
  });
  document.getElementById(group.list).append(item);
  refreshGroup(kind);
  if (focus) item.querySelector("input, select, textarea").focus();
  clearFeedback();
}

Object.keys(groups).forEach((kind) => addItem(kind, false));
document.querySelectorAll("[data-add]").forEach((button) => {
  button.addEventListener("click", () => addItem(button.dataset.add));
});

function validateField(field) {
  if (field.matches(":disabled") || field.type === "hidden") return true;
  field.setCustomValidity("");
  let message = "";
  const isEmpty =
    field.type === "checkbox" ? !field.checked : !field.value.trim();
  if (field.required && isEmpty) {
    message =
      field.type === "checkbox"
        ? "Veuillez accepter les conditions d’utilisation et la politique de confidentialité."
        : "Veuillez remplir ce champ.";
  } else if (field.validity.typeMismatch) {
    message = "Veuillez saisir une adresse e-mail valide.";
  } else if (
    field.id === "register-confirm" &&
    field.value !== document.getElementById("register-password").value
  ) {
    message = "Les deux mots de passe ne correspondent pas.";
  }
  field.setCustomValidity(message);
  const errorId = field.getAttribute("aria-describedby")?.split(" ")[0];
  const error = document.getElementById(errorId);
  if (error) {
    error.textContent = message;
    error.hidden = !message;
  }
  if (message) field.setAttribute("aria-invalid", "true");
  else field.removeAttribute("aria-invalid");
  return !message;
}

registrationForm.addEventListener("focusout", (event) => {
  if (event.target.matches("input:not([type='hidden']), select, textarea"))
    validateField(event.target);
});
registrationForm.addEventListener("input", (event) => {
  const field = event.target;
  clearFeedback();
  if (submitted || field.hasAttribute("aria-invalid")) validateField(field);
  if (field.id === "register-password" || field.id === "register-confirm") {
    const confirmation = document.getElementById("register-confirm");
    if (confirmation.value || submitted) validateField(confirmation);
  }
});

registrationForm.addEventListener("submit", (event) => {
  event.preventDefault();
  submitted = true;
  clearFeedback();
  const fields = [
    ...registrationForm.querySelectorAll("input, select, textarea"),
  ];
  const invalid = fields.filter((field) => !validateField(field));
  if (invalid.length) {
    invalid[0].focus();
    return;
  }
  // La validation locale ne crée pas de compte et n’accorde aucun rôle ou statut.
  registrationFeedback.textContent =
    "L’inscription n’est pas encore disponible. Aucun compte n’a été créé et aucune donnée n’a été transmise.";
  registrationFeedback.hidden = false;
});

// Activé uniquement après l’installation du gestionnaire bloquant tout envoi réseau.
document.getElementById("register-submit").disabled = false;
