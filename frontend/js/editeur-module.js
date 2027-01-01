const formulaireModule = document.getElementById("module-form");
const listeChapitres = document.getElementById("module-chapters");
const champDomaine = document.getElementById("module-domain");
const champSousDomaine = document.getElementById("module-subdomain");
const boutonEnregistrer = document.getElementById("submit-module");
const identifiantModule = parametresModule.get("module");
let enregistrementEnCours = false;

function calculerDureeChapitre(chapitre) {
  const duree = [
    ...chapitre.querySelectorAll(".module-element-duration"),
  ].reduce((total, champ) => {
    const minutes = Number(champ.value);
    return total + (Number.isSafeInteger(minutes) && minutes > 0 ? minutes : 0);
  }, 0);
  chapitre.querySelector(".module-chapter-duration").textContent =
    `Durée : ${formaterDuree(duree)}`;
  return duree;
}
function calculerDureeModule() {
  const duree = [...listeChapitres.children].reduce(
    (total, chapitre) => total + calculerDureeChapitre(chapitre),
    0,
  );
  document.getElementById("module-total").textContent = formaterDuree(duree);
}
function ajouterElement(chapitre, donnees) {
  const element = copierModele("element-template");
  if (donnees) {
    element.dataset.identifiant = donnees._id;
    element.querySelector(".titre-element").value = donnees.titre;
    element.querySelector(".module-element-duration").value = donnees.duree;
  }
  chapitre.querySelector("tbody").append(element);
  numeroterChapitres();
  calculerDureeModule();
  return element;
}
function ajouterChapitre(donnees) {
  const chapitre = copierModele("chapter-template");
  listeChapitres.append(chapitre);
  if (donnees) {
    chapitre.dataset.identifiant = donnees._id;
    chapitre.querySelector(".titre-chapitre").value = donnees.titre;
    donnees.elements.forEach((element) => ajouterElement(chapitre, element));
  } else ajouterElement(chapitre);
  numeroterChapitres();
  calculerDureeModule();
  return chapitre;
}
function supprimerChapitre(chapitre) {
  chapitre.remove();
  numeroterChapitres();
  calculerDureeModule();
}
function supprimerElement(element) {
  element.remove();
  numeroterChapitres();
  calculerDureeModule();
}
function afficherSousDomaines() {
  remplirSousDomaines(
    champSousDomaine,
    champDomaine.value,
    "Sélectionner un sous-domaine",
  );
  champSousDomaine.disabled = !champDomaine.value;
}
async function chargerDomaines() {
  await chargerProfilFormateur();
  if (profilFormateur.statut !== "valide")
    throw new Error(
      "Votre compte formateur doit être validé avant de gérer des modules.",
    );
  remplirDomaines(champDomaine, "Sélectionner un domaine");
  afficherSousDomaines();
}
function recupererChapitres() {
  return [...listeChapitres.children].map((chapitre) => ({
    ...(chapitre.dataset.identifiant
      ? { _id: chapitre.dataset.identifiant }
      : {}),
    titre: chapitre.querySelector(".titre-chapitre").value,
    elements: [...chapitre.querySelectorAll(".element")].map((element) => ({
      ...(element.dataset.identifiant
        ? { _id: element.dataset.identifiant }
        : {}),
      titre: element.querySelector(".titre-element").value,
      duree: Number(element.querySelector(".module-element-duration").value),
    })),
  }));
}
async function enregistrerModule(evenement) {
  evenement.preventDefault();
  if (enregistrementEnCours || !formulaireModule.reportValidity()) return;
  const chapitres = recupererChapitres();
  if (
    !chapitres.length ||
    chapitres.some((chapitre) => !chapitre.elements.length)
  ) {
    afficherMessage(
      "Ajoutez au moins un chapitre et un élément dans chaque chapitre.",
      true,
    );
    return;
  }
  enregistrementEnCours = true;
  const champs = [
    ...formulaireModule.querySelectorAll("input, textarea, select, button"),
  ];
  const etats = champs.map((champ) => champ.disabled);
  const donnees = {
    titre: document.getElementById("module-name").value,
    description: document.getElementById("module-description").value,
    domaine: champDomaine.value,
    sousDomaine: champSousDomaine.value,
    chapitres,
  };
  champs.forEach((champ) => (champ.disabled = true));
  try {
    const resultat = await appelerApi(
      identifiantModule ? `/modules/${identifiantModule}` : "/modules",
      {
        method: identifiantModule ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(donnees),
      },
    );
    afficherMessage(resultat.message);
    // Ajouter le paramètre de confirmation à une adresse valide.
    const destination = new URL(lienModule("modules.html"));
    destination.searchParams.set("enregistre", "1");
    location.assign(destination.href);
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  } finally {
    champs.forEach((champ, index) => (champ.disabled = etats[index]));
    enregistrementEnCours = false;
  }
}
async function preparerEditeur() {
  boutonEnregistrer.disabled = true;
  try {
    await chargerDomaines();
    if (identifiantModule) {
      const module = await appelerApi(
        `/modules/${encodeURIComponent(identifiantModule)}`,
      );
      document.querySelector(".titre-page").textContent = "Modifier un module";
      document.title = "Modifier un module — CFP";
      document.getElementById("module-name").value = module.titre;
      document.getElementById("module-description").value = module.description;
      champDomaine.value = module.domaine._id;
      afficherSousDomaines();
      champSousDomaine.value = module.sousDomaine;
      listeChapitres.replaceChildren();
      module.chapitres.forEach(ajouterChapitre);
    }
    boutonEnregistrer.disabled = false;
    afficherMessage("");
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}
document.addEventListener("click", (evenement) => {
  const bouton = evenement.target.closest("[data-module-action]");
  if (!bouton || bouton.disabled) return;
  const chapitre = bouton.closest(".chapitre");
  if (bouton.dataset.moduleAction === "ajouter-chapitre")
    ajouterChapitre().querySelector("input").focus();
  if (bouton.dataset.moduleAction === "ajouter-element")
    ajouterElement(chapitre).querySelector("input").focus();
  if (bouton.dataset.moduleAction === "supprimer-chapitre")
    supprimerChapitre(chapitre);
  if (bouton.dataset.moduleAction === "supprimer-element")
    supprimerElement(bouton.closest(".element"));
});
listeChapitres.addEventListener("input", calculerDureeModule);
champDomaine.addEventListener("change", afficherSousDomaines);
formulaireModule.addEventListener("submit", enregistrerModule);
calculerDureeModule();
preparerEditeur();
