const filtresModules = document.getElementById("modules-filters");
const listeModules = document.getElementById("trainer-modules-list");
const filtreDomaine = document.getElementById("modules-domain");
const filtreSousDomaine = document.getElementById("modules-subdomain");
let numeroRequete = 0;

function afficherModules(modules) {
  listeModules.replaceChildren();
  modules.forEach((module, index) => {
    const ligne = document
      .getElementById("ligne-module")
      .content.firstElementChild.cloneNode(true);
    const cellules = ligne.querySelectorAll("td, th[scope='row']");
    [
      index + 1,
      module.titre,
      module.domaine?.nom || "Domaine indisponible",
      module.sousDomaine,
      module.chapitres.length,
      formaterDuree(module.dureeTotale),
    ].forEach((valeur, numero) => (cellules[numero].textContent = valeur));
    const statut = ligne.querySelector(".statut");
    statut.dataset.status = module.statut;
    statut.textContent = {
      en_attente: "En attente",
      valide: "Validé",
      refuse: "Refusé",
    }[module.statut];
    const consulter = ligne.querySelector('[data-action="consulter"]');
    consulter.setAttribute("aria-label", `Consulter ${module.titre}`);
    consulter.addEventListener("click", (evenement) => {
      evenement.stopPropagation();
      consulterModule(module._id, consulter);
    });
    ligne
      .querySelector('[data-action="modifier"]')
      .addEventListener("click", () => modifierModule(module._id));
    ligne
      .querySelector('[data-action="supprimer"]')
      .addEventListener("click", () => supprimerModule(module._id));
    listeModules.append(ligne);
  });
  document.getElementById("modules-empty").hidden = modules.length > 0;
  document.getElementById("modules-results-count").textContent =
    `${modules.length} module${modules.length > 1 ? "s" : ""} trouvé${modules.length > 1 ? "s" : ""}`;
}
async function chargerModules() {
  const numero = ++numeroRequete;
  const parametres = new URLSearchParams(new FormData(filtresModules));
  try {
    const modules = await appelerApi(`/modules?${parametres}`);
    if (numero === numeroRequete) afficherModules(modules);
  } catch (erreur) {
    if (numero === numeroRequete) {
      listeModules.replaceChildren();
      document.getElementById("modules-empty").hidden = true;
      document.getElementById("modules-results-count").textContent = "";
      afficherMessage(erreur.message, true);
    }
  }
}
async function rechercherModules(evenement) {
  evenement?.preventDefault();
  afficherMessage("");
  await chargerModules();
}
async function consulterModule(identifiant, bouton) {
  try {
    const module = await appelerApi(`/modules/${identifiant}`);
    document.getElementById("detail-module-titre").textContent = module.titre;
    document.getElementById("detail-module-description").textContent =
      module.description || "Aucune description.";
    document.getElementById("detail-module-refus").hidden =
      module.statut !== "refuse";
    document.getElementById("detail-module-motif").textContent =
      module.motifRefus || "";
    document.getElementById("detail-module-informations").textContent =
      `${module.formateur.prenom} ${module.formateur.nom} · ${module.domaine.nom} · ${module.sousDomaine} · ${formaterDuree(module.dureeTotale)}`;
    const programme = document.getElementById("detail-module-programme");
    programme.replaceChildren();
    module.chapitres.forEach((chapitre, index) => {
      const titre = document.createElement("h3");
      titre.textContent = `Chapitre ${index + 1} : ${chapitre.titre} — ${formaterDuree(chapitre.dureeTotale)}`;
      const liste = document.createElement("ul");
      chapitre.elements.forEach((element) => {
        const ligne = document.createElement("li");
        ligne.textContent = `${element.titre} — ${formaterDuree(element.duree)}`;
        liste.append(ligne);
      });
      programme.append(titre, liste);
    });
    ouvrirModal(bouton);
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}
function modifierModule(identifiant) {
  location.href = lienModule("ajouter-module.html", identifiant);
}
async function supprimerModule(identifiant) {
  if (
    !confirm(
      "Voulez-vous vraiment supprimer ce module et son contenu pédagogique ?",
    )
  )
    return;
  try {
    const resultat = await appelerApi(`/modules/${identifiant}`, {
      method: "DELETE",
    });
    afficherMessage(resultat.message);
    await chargerModules();
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}
async function preparerListe() {
  try {
    await chargerProfilFormateur();
    remplirDomaines(filtreDomaine, "Tous les domaines");
    remplirSousDomaines(filtreSousDomaine, "", "Tous les sous-domaines");
    filtresModules
      .querySelectorAll("input, select")
      .forEach((champ) => (champ.disabled = false));
    if (parametresModule.get("enregistre") === "1") {
      afficherMessage(
        "Module enregistré. Il est en attente et doit être validé par l'administrateur.",
      );
      const adresse = new URL(location.href);
      adresse.searchParams.delete("enregistre");
      history.replaceState(null, "", adresse);
    }
    await chargerModules();
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}
filtresModules.addEventListener("submit", rechercherModules);
document
  .getElementById("modules-search")
  .addEventListener("input", rechercherModules);
filtreDomaine.addEventListener("change", () => {
  remplirSousDomaines(
    filtreSousDomaine,
    filtreDomaine.value,
    "Tous les sous-domaines",
  );
  rechercherModules();
});
filtreSousDomaine.addEventListener("change", rechercherModules);
document
  .getElementById("modules-status")
  .addEventListener("change", rechercherModules);
preparerListe();
