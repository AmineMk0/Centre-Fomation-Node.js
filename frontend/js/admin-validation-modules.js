const filtresModules = document.getElementById("admin-modules-filters");
const listeModules = document.getElementById("admin-modules-list");
const panneauModule = document.getElementById("admin-module-panel");
const formulaireDecision = document.getElementById(
  "admin-module-decision-form",
);
const champMotif = document.getElementById("admin-module-refusal");
const filtreDomaine = document.getElementById("admin-modules-domain");
const filtreSousDomaine = document.getElementById("admin-modules-subdomain");
const libellesStatuts = {
  en_attente: "En attente",
  valide: "Validé",
  refuse: "Refusé",
};
let domainesModules = [],
  moduleConsulte = null,
  decisionEnCours = false,
  numeroRequete = 0;

function afficherStatut(zone, statut) {
  zone.textContent = libellesStatuts[statut];
  zone.dataset.status = statut;
}
function nomFormateur(formateur) {
  return formateur
    ? `${formateur.prenom} ${formateur.nom}`
    : "Formateur indisponible";
}
function afficherModules(modules) {
  listeModules.replaceChildren();
  modules.forEach((module, index) => {
    const ligne = document
      .getElementById("ligne-module-admin")
      .content.firstElementChild.cloneNode(true);
    const cellules = ligne.querySelectorAll("td, th");
    cellules[0].textContent = index + 1;
    cellules[1].textContent = module.titre;
    ligne.querySelector(".module-admin-trainer-line").textContent =
      nomFormateur(module.formateur);
    cellules[3].firstElementChild.textContent =
      module.domaine?.nom || "Domaine indisponible";
    cellules[4].firstElementChild.textContent = module.sousDomaine;
    cellules[5].textContent = formaterDuree(module.dureeTotale);
    afficherStatut(ligne.querySelector(".statut"), module.statut);
    const bouton = ligne.querySelector("button");
    bouton.setAttribute("aria-label", `Consulter ${module.titre}`);
    bouton.addEventListener("click", (evenement) => {
      evenement.stopPropagation();
      consulterModule(module._id, bouton);
    });
    listeModules.append(ligne);
  });
  document.getElementById("admin-modules-empty").hidden = modules.length > 0;
  document.getElementById("admin-modules-count").textContent =
    `${modules.length} module${modules.length > 1 ? "s" : ""} trouvé${modules.length > 1 ? "s" : ""}`;
}
async function chargerModules() {
  const numero = ++numeroRequete;
  try {
    const modules = await appelerApi(
      `/modules/admin?${new URLSearchParams(new FormData(filtresModules))}`,
    );
    if (numero === numeroRequete) afficherModules(modules);
    return modules;
  } catch (erreur) {
    if (numero === numeroRequete) {
      listeModules.replaceChildren();
      document.getElementById("admin-modules-empty").hidden = true;
      document.getElementById("admin-modules-count").textContent = "";
      afficherMessage(erreur.message, true);
    }
    return [];
  }
}
function afficherElements(liste, elements) {
  elements.forEach((element) => {
    const ligne = document
      .getElementById("element-module-admin")
      .content.firstElementChild.cloneNode(true);
    const textes = ligne.querySelectorAll("span");
    textes[0].textContent = element.titre;
    textes[1].textContent = formaterDuree(element.duree);
    liste.append(ligne);
  });
}
function afficherChapitres(chapitres) {
  const liste = document.getElementById("admin-module-chapters");
  liste.replaceChildren();
  chapitres.forEach((chapitre, index) => {
    const bloc = document
      .getElementById("chapitre-module-admin")
      .content.firstElementChild.cloneNode(true);
    bloc.querySelector(".module-admin-chapter-title").textContent =
      `Chapitre ${index + 1} : ${chapitre.titre}`;
    bloc.querySelector(".module-admin-chapter-duration").textContent =
      formaterDuree(chapitre.dureeTotale);
    afficherElements(bloc.querySelector("ul"), chapitre.elements);
    liste.append(bloc);
  });
}
function ouvrirPanneau(bouton) {
  ouvrirModal(bouton);
}
function fermerPanneau() {
  panneauModule.close();
}
async function consulterModule(identifiant, bouton) {
  try {
    const module = await appelerApi(`/modules/admin/${identifiant}`);
    moduleConsulte = module;
    document.getElementById("admin-module-name").textContent = module.titre;
    document.getElementById("admin-module-description").textContent =
      module.description || "Aucune description.";
    document.getElementById("admin-module-trainer").textContent =
      `Formateur : ${nomFormateur(module.formateur)}`;
    document.getElementById("admin-module-domain").textContent =
      module.domaine?.nom || "Domaine indisponible";
    document.getElementById("admin-module-subdomain").textContent =
      module.sousDomaine;
    document.getElementById("admin-module-duration").textContent =
      formaterDuree(module.dureeTotale);
    afficherStatut(
      document.getElementById("admin-module-status"),
      module.statut,
    );
    afficherChapitres(module.chapitres);
    formulaireDecision.hidden = module.statut !== "en_attente";
    champMotif.value = "";
    champMotif.required = false;
    champMotif.setCustomValidity("");
    document.getElementById("admin-module-decision-fields").hidden = true;
    document.getElementById("admin-module-message").textContent = "";
    document.getElementById("admin-module-refusal-section").hidden =
      module.statut !== "refuse";
    document.getElementById("admin-module-refusal-text").textContent =
      module.motifRefus || "";
    ouvrirPanneau(bouton);
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}
function afficherMotifRefus() {
  document.getElementById("admin-module-decision-fields").hidden = false;
  champMotif.required = true;
  champMotif.focus();
}
async function envoyerDecision(statut, motifRefus = "") {
  if (decisionEnCours || !moduleConsulte) return;
  decisionEnCours = true;
  formulaireDecision
    .querySelectorAll("button, textarea")
    .forEach((champ) => (champ.disabled = true));
  try {
    const resultat = await appelerApi(`/modules/${moduleConsulte._id}/statut`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ statut, motifRefus }),
    });
    afficherMessage(resultat.message);
    fermerPanneau();
    await chargerModules();
  } catch (erreur) {
    const zone = document.getElementById("admin-module-message");
    zone.textContent = erreur.message;
    zone.dataset.erreur = "true";
  } finally {
    decisionEnCours = false;
    formulaireDecision
      .querySelectorAll("button, textarea")
      .forEach((champ) => (champ.disabled = false));
  }
}
function validerModule() {
  if (
    decisionEnCours ||
    !confirm("Confirmez-vous la validation de ce module ?")
  )
    return;
  envoyerDecision("valide");
}
function refuserModule(evenement) {
  evenement.preventDefault();
  if (decisionEnCours) return;
  if (document.getElementById("admin-module-decision-fields").hidden) {
    afficherMotifRefus();
    return;
  }
  champMotif.setCustomValidity(
    champMotif.value.trim() ? "" : "Renseignez le motif du refus.",
  );
  if (champMotif.reportValidity())
    envoyerDecision("refuse", champMotif.value.trim());
}
function afficherSousDomaines() {
  const noms = new Set(
    domainesModules
      .filter(
        (domaine) =>
          !filtreDomaine.value || domaine._id === filtreDomaine.value,
      )
      .flatMap((domaine) => domaine.sousDomaines),
  );
  filtreSousDomaine.replaceChildren(new Option("Tous les sous-domaines", ""));
  for (const nom of noms) filtreSousDomaine.add(new Option(nom, nom));
}
async function rechercherModules(evenement) {
  evenement?.preventDefault();
  afficherMessage("");
  await chargerModules();
}
async function preparerPage() {
  const modules = await chargerModules();
  // Ces noms servent aux options du filtre ; la recherche est faite par MongoDB.
  const formateurs = new Map();
  for (const module of modules)
    if (module.formateur)
      formateurs.set(module.formateur._id, nomFormateur(module.formateur));
  const champ = document.getElementById("admin-modules-trainer");
  for (const [identifiant, nom] of formateurs)
    champ.add(new Option(nom, identifiant));
  try {
    domainesModules = await appelerApi("/domaines");
    for (const domaine of domainesModules)
      filtreDomaine.add(new Option(domaine.nom, domaine._id));
    afficherSousDomaines();
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}
formulaireDecision.addEventListener("submit", refuserModule);
document
  .getElementById("admin-module-approve")
  .addEventListener("click", validerModule);
champMotif.addEventListener("input", () => champMotif.setCustomValidity(""));
filtresModules.addEventListener("submit", rechercherModules);
document
  .getElementById("admin-modules-search")
  .addEventListener("input", rechercherModules);
filtreDomaine.addEventListener("change", () => {
  afficherSousDomaines();
  rechercherModules();
});
for (const champ of [
  filtreSousDomaine,
  document.getElementById("admin-modules-status"),
  document.getElementById("admin-modules-trainer"),
])
  champ.addEventListener("change", rechercherModules);
preparerPage();
