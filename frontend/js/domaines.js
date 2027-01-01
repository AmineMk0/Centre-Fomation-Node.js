// Seule cette page utilise les routes de gestion des domaines.
const tableauDomaines = document.getElementById("admin-domains-list");
const formulaireDomaine = document.getElementById("admin-domain-form");
const champRecherche = document.getElementById("admin-domains-search");
const champsSousDomaines = document.getElementById(
  "admin-domain-subdomain-fields",
);
let identifiantDomaine = null;
let identifiantSuppression = null;
let numeroChampSousDomaine = 0;
let numeroRecherche = 0;
let enregistrement = false;

async function envoyerRequete(chemin = "", options = {}) {
  return appelerApi("/domaines" + chemin, options);
}

function afficherMessage(message, erreur = false) {
  const zone = document.getElementById("message-domaines");
  zone.textContent = message;
  zone.dataset.erreur = String(erreur);
  zone.hidden = !message;
}

function afficherDomaines(domaines) {
  tableauDomaines.replaceChildren();
  domaines.forEach((domaine, index) => {
    const ligne = document
      .getElementById("ligne-domaine")
      .content.firstElementChild.cloneNode(true);
    const cellules = ligne.querySelectorAll("td, th");
    cellules[0].textContent = String(index + 1);
    cellules[1].textContent = domaine.nom;
    domaine.sousDomaines.forEach((nom) => {
      const etiquette = document.createElement("span");
      etiquette.className = "formateur-admin-domain-tag";
      etiquette.textContent = nom;
      cellules[2].append(etiquette);
    });
    ligne.querySelectorAll("button").forEach((bouton) => {
      bouton.disabled = enregistrement;
      bouton.setAttribute(
        "aria-label",
        `${bouton.title} le domaine ${domaine.nom}`,
      );
      bouton.addEventListener("click", (evenement) => {
        // Le script de cette page prépare le contenu avant d'ouvrir la modale commune.
        evenement.stopPropagation();
        if (enregistrement) return;
        if (bouton.dataset.action === "consulter")
          consulterDomaine(domaine._id, bouton);
        if (bouton.dataset.action === "modifier")
          modifierDomaine(domaine._id, bouton);
        if (bouton.dataset.action === "supprimer")
          supprimerDomaine(domaine._id, bouton);
      });
    });
    tableauDomaines.append(ligne);
  });
  const total = domaines.length;
  document.getElementById("admin-domains-count").textContent = total
    ? `Affichage de 1 à ${total} sur ${total} domaine${total > 1 ? "s" : ""}`
    : "0 domaine";
  const vide = document.getElementById("domaines-vides");
  vide.hidden = total > 0;
  vide.textContent = champRecherche.value.trim()
    ? "Aucun domaine ne correspond à la recherche."
    : "Aucun domaine enregistré.";
  document.getElementById("admin-domains-pagination").closest("nav").hidden =
    total === 0;
}

async function chargerDomaines() {
  const numero = ++numeroRecherche;
  tableauDomaines.setAttribute("aria-busy", "true");
  try {
    const recherche = encodeURIComponent(champRecherche.value.trim());
    const domaines = await envoyerRequete(`?recherche=${recherche}`);
    // Ignorer une réponse ancienne si une nouvelle recherche a déjà été lancée.
    if (numero !== numeroRecherche) return false;
    afficherDomaines(domaines);
    return true;
  } catch (erreur) {
    if (numero === numeroRecherche) {
      afficherDomaines([]);
      afficherMessage(erreur.message, true);
    }
    return false;
  } finally {
    if (numero === numeroRecherche)
      tableauDomaines.removeAttribute("aria-busy");
  }
}

function ajouterChampSousDomaine(nom = "") {
  const ligne = document
    .getElementById("champ-sous-domaine")
    .content.firstElementChild.cloneNode(true);
  const champ = ligne.querySelector("input");
  champ.id = `sous-domaine-${numeroChampSousDomaine++}`;
  champ.name = "sousDomaines[]";
  champ.value = nom;
  ligne.querySelector("label").htmlFor = champ.id;
  ligne.querySelector("button").addEventListener("click", (evenement) => {
    evenement.stopPropagation();
    supprimerChampSousDomaine(evenement.currentTarget);
  });
  champsSousDomaines.append(ligne);
}

function supprimerChampSousDomaine(bouton) {
  bouton.closest(".domaine-admin-subdomain").remove();
}

function preparerFormulaire(domaine) {
  identifiantDomaine = domaine ? domaine._id : null;
  document.getElementById("admin-domain-name").value = domaine
    ? domaine.nom
    : "";
  document.getElementById("admin-domain-editor-heading").textContent = domaine
    ? "Modifier le domaine"
    : "Ajouter un domaine";
  document.getElementById("admin-domain-save").textContent = domaine
    ? "Enregistrer les modifications"
    : "Enregistrer";
  document.getElementById("erreur-domaine").hidden = true;
  champsSousDomaines.replaceChildren();
  if (domaine) domaine.sousDomaines.forEach(ajouterChampSousDomaine);
  else ajouterChampSousDomaine();
}

function ajouterDomaine(bouton) {
  if (enregistrement) return;
  preparerFormulaire(null);
  ouvrirModal(bouton);
}

async function modifierDomaine(identifiant, bouton) {
  bouton.disabled = true;
  try {
    const domaine = await envoyerRequete(`/${identifiant}`);
    preparerFormulaire(domaine);
    ouvrirModal(bouton);
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  } finally {
    bouton.disabled = enregistrement;
  }
}

async function consulterDomaine(identifiant, bouton) {
  bouton.disabled = true;
  try {
    const domaine = await envoyerRequete(`/${identifiant}`);
    document.getElementById("admin-domain-details-name").textContent =
      domaine.nom;
    document.getElementById("admin-domain-details-count").textContent = String(
      domaine.sousDomaines.length,
    );
    const liste = document.getElementById("admin-domain-details-subdomains");
    liste.replaceChildren();
    domaine.sousDomaines.forEach((nom) => {
      const element = document.createElement("li");
      element.textContent = nom;
      liste.append(element);
    });
    ouvrirModal(bouton);
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  } finally {
    bouton.disabled = enregistrement;
  }
}

function bloquerActions(bloquer) {
  enregistrement = bloquer;
  document
    .querySelectorAll(
      "#admin-domain-add, #admin-domains-list button, #admin-domain-save, #admin-domain-delete-confirm",
    )
    .forEach((bouton) => (bouton.disabled = bloquer));
}

async function enregistrerDomaine(evenement) {
  evenement.preventDefault();
  if (enregistrement) return;
  const donnees = {
    nom: formulaireDomaine.elements.nom.value,
    sousDomaines: [...champsSousDomaines.querySelectorAll("input")].map(
      (champ) => champ.value,
    ),
  };
  bloquerActions(true);
  document.getElementById("erreur-domaine").hidden = true;
  try {
    await envoyerRequete(identifiantDomaine ? `/${identifiantDomaine}` : "", {
      method: identifiantDomaine ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(donnees),
    });
    document.getElementById("admin-domain-editor").close();
    afficherMessage(
      identifiantDomaine ? "Domaine modifié." : "Domaine ajouté.",
    );
    await chargerDomaines();
  } catch (erreur) {
    const zone = document.getElementById("erreur-domaine");
    zone.textContent = erreur.message;
    zone.hidden = false;
    afficherMessage(erreur.message, true);
  } finally {
    bloquerActions(false);
  }
}

async function supprimerDomaine(identifiant, bouton) {
  bouton.disabled = true;
  try {
    const domaine = await envoyerRequete(`/${identifiant}`);
    identifiantSuppression = domaine._id;
    document.getElementById("admin-domain-delete-name").textContent =
      domaine.nom;
    ouvrirModal(bouton);
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  } finally {
    bouton.disabled = enregistrement;
  }
}

async function confirmerSuppression() {
  if (enregistrement || !identifiantSuppression) return;
  bloquerActions(true);
  try {
    await envoyerRequete(`/${identifiantSuppression}`, { method: "DELETE" });
    identifiantSuppression = null;
    document.getElementById("admin-domain-delete").close();
    afficherMessage("Domaine supprimé.");
    await chargerDomaines();
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  } finally {
    bloquerActions(false);
  }
}

function rechercherDomaines(evenement) {
  evenement.preventDefault();
  afficherMessage("");
  chargerDomaines();
}

document
  .getElementById("admin-domain-add")
  .addEventListener("click", (evenement) => {
    evenement.stopPropagation();
    ajouterDomaine(evenement.currentTarget);
  });
document
  .getElementById("admin-domain-add-subdomain")
  .addEventListener("click", () => ajouterChampSousDomaine());
document
  .getElementById("admin-domains-search-form")
  .addEventListener("submit", rechercherDomaines);
champRecherche.addEventListener("input", rechercherDomaines);
formulaireDomaine.addEventListener("submit", enregistrerDomaine);
document
  .getElementById("admin-domain-delete-confirm")
  .addEventListener("click", confirmerSuppression);
chargerDomaines();
