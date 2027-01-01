const formulaireFiltres = document.getElementById("formation-filters");
const rechercheFormation = document.getElementById("formation-search");
let domainesCatalogue = [],
  delaiRecherche,
  numeroRecherche = 0;

function recupererFiltres() {
  const parametres = new URLSearchParams(new FormData(formulaireFiltres));
  parametres.set("recherche", rechercheFormation.value.trim());
  return parametres;
}
async function chargerFormations() {
  const numero = ++numeroRecherche;
  try {
    const parametres = recupererFiltres();
    const formations = await appelerApi(`/formations?${parametres}`, {
      cache: "no-store",
    });
    if (numero !== numeroRecherche) return;
    afficherFormations(document.getElementById("formation-list"), formations);
    document.getElementById("results-count").textContent =
      `${formations.length} formation${formations.length > 1 ? "s" : ""} trouvée${formations.length > 1 ? "s" : ""}`;
    document.getElementById("formations-empty").hidden = formations.length > 0;
    document.getElementById("formations-empty").textContent = [
      ...parametres.values(),
    ].some((valeur) => valeur.trim())
      ? "Aucune formation ne correspond à vos critères."
      : "Aucune formation validée n'est disponible pour le moment.";
    afficherMessage("");
  } catch (erreur) {
    if (numero !== numeroRecherche) return;
    document.getElementById("formation-list").replaceChildren();
    document.getElementById("formations-empty").hidden = true;
    document.getElementById("results-count").textContent = "";
    afficherMessage(erreur.message, true);
  }
}
function chargerSousDomaines() {
  const identifiant = document.getElementById("filter-domain").value;
  const noms = new Set(
    domainesCatalogue
      .filter((domaine) => !identifiant || domaine._id === identifiant)
      .flatMap((domaine) => domaine.sousDomaines),
  );
  const champ = document.getElementById("filter-subdomain");
  champ.replaceChildren(new Option("Tous les sous-domaines", ""));
  for (const nom of noms) champ.add(new Option(nom, nom));
}
async function chargerDomaines() {
  try {
    domainesCatalogue = await appelerApi("/domaines");
    const champ = document.getElementById("filter-domain");
    for (const domaine of domainesCatalogue)
      champ.add(new Option(domaine.nom, domaine._id));
    chargerSousDomaines();
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}
async function chargerFormateurs() {
  try {
    const formateurs = await appelerApi("/formations/formateurs");
    const champ = document.getElementById("filter-trainer");
    for (const formateur of formateurs)
      champ.add(
        new Option(`${formateur.prenom} ${formateur.nom}`, formateur._id),
      );
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}
function appliquerFiltres(evenement) {
  evenement?.preventDefault();
  clearTimeout(delaiRecherche);
  chargerFormations();
}
function rechercherFormations() {
  clearTimeout(delaiRecherche);
  delaiRecherche = setTimeout(chargerFormations, 300);
}
function reinitialiserFiltres(evenement) {
  evenement.preventDefault();
  formulaireFiltres.querySelectorAll("input, select").forEach((champ) => {
    if (champ.type === "checkbox") champ.checked = false;
    else champ.value = "";
  });
  rechercheFormation.value = "";
  chargerSousDomaines();
  appliquerFiltres();
}
document
  .querySelector(".catalogue-search")
  .addEventListener("submit", appliquerFiltres);
rechercheFormation.addEventListener("input", rechercherFormations);
formulaireFiltres.addEventListener("submit", appliquerFiltres);
formulaireFiltres.addEventListener("reset", reinitialiserFiltres);
formulaireFiltres.addEventListener("change", (evenement) => {
  if (evenement.target.id === "filter-domain") chargerSousDomaines();
  if (evenement.target.name === "mode" && evenement.target.checked)
    formulaireFiltres.querySelectorAll('[name="mode"]').forEach((champ) => {
      if (champ !== evenement.target) champ.checked = false;
    });
  appliquerFiltres();
});
formulaireFiltres
  .querySelectorAll('input[type="number"]')
  .forEach((champ) => champ.addEventListener("input", rechercherFormations));
chargerFormations();
chargerDomaines();
chargerFormateurs();

// Le catalogue reste à jour sans confondre séances proposées et réservations personnelles.
setInterval(() => {
  if (!document.hidden) chargerFormations();
}, 15000);
window.addEventListener("pageshow", (evenement) => {
  if (evenement.persisted) chargerFormations();
});
