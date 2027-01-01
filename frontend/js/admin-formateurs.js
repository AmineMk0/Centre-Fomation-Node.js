const listeFormateurs = document.getElementById("admin-trainers-list");
const filtresFormateurs = document.getElementById("admin-trainers-filters");
let domainesFormateurs = [];
let formateurConsulte = null;
let decisionEnCours = false;
let numeroRecherche = 0;
const libellesStatuts = {
  en_attente: "En attente",
  valide: "Validé",
  refuse: "Refusé",
};

function afficherMessage(message, erreur = false) {
  const zone = document.getElementById("message-formateurs");
  zone.textContent = message;
  zone.hidden = !message;
  zone.dataset.erreur = String(erreur);
}
function creerPhoto(formateur) {
  if (formateur.photo) {
    const photo = document.createElement("img");
    photo.className = "formateur-admin-photo";
    photo.src = adresseServeur + formateur.photo;
    photo.alt = `Photo de ${formateur.prenom} ${formateur.nom}`;
    return photo;
  }
  const avatar = document.createElement("span");
  avatar.className = "formateur-admin-photo";
  avatar.textContent = formateur.prenom.charAt(0) + formateur.nom.charAt(0);
  avatar.setAttribute("aria-hidden", "true");
  return avatar;
}
function creerStatut(statut) {
  const etiquette = document.createElement("span");
  etiquette.className = "statut";
  etiquette.dataset.status = statut;
  etiquette.textContent = libellesStatuts[statut];
  return etiquette;
}
function afficherDomainesCellule(cellule, valeurs) {
  valeurs
    .filter((nom, index) => valeurs.indexOf(nom) === index)
    .forEach((nom) => {
      const etiquette = document.createElement("span");
      etiquette.className = "formateur-admin-domain-tag";
      etiquette.textContent = nom;
      cellule.append(etiquette);
    });
}
function afficherFormateurs(formateurs) {
  listeFormateurs.replaceChildren();
  formateurs.forEach((formateur, index) => {
    const ligne = document
      .getElementById("ligne-formateur")
      .content.firstElementChild.cloneNode(true);
    const cellules = ligne.querySelectorAll("td, th");
    cellules[0].textContent = String(index + 1);
    const identite = document.createElement("div");
    identite.className = "formateur-admin-name";
    const nom = document.createElement("span");
    nom.textContent = `${formateur.prenom} ${formateur.nom}`;
    identite.append(creerPhoto(formateur), nom);
    cellules[1].append(identite);
    cellules[2].textContent = formateur.email;
    afficherDomainesCellule(
      cellules[3],
      formateur.domaines.map(
        (association) => association.domaine?.nom || "Domaine indisponible",
      ),
    );
    afficherDomainesCellule(
      cellules[4],
      formateur.domaines.map((association) => association.sousDomaine),
    );
    cellules[5].append(creerStatut(formateur.statut));
    const bouton = ligne.querySelector("button");
    bouton.disabled = decisionEnCours;
    bouton.setAttribute(
      "aria-label",
      `Consulter ${formateur.prenom} ${formateur.nom}`,
    );
    bouton.addEventListener("click", (evenement) => {
      evenement.stopPropagation();
      consulterFormateur(formateur._id, bouton);
    });
    listeFormateurs.append(ligne);
  });
  document.getElementById("formateurs-vides").hidden = formateurs.length > 0;
  document.getElementById("formateurs-vides").textContent =
    "Aucun formateur ne correspond aux filtres.";
  document.getElementById("admin-trainers-count").textContent =
    formateurs.length
      ? `Affichage de 1 à ${formateurs.length} sur ${formateurs.length} formateur${formateurs.length > 1 ? "s" : ""}`
      : "0 formateur";
  document.getElementById("admin-trainers-pagination").closest("nav").hidden =
    !formateurs.length;
}
async function chargerFormateurs() {
  const numero = ++numeroRecherche;
  const parametres = new URLSearchParams(new FormData(filtresFormateurs));
  listeFormateurs.setAttribute("aria-busy", "true");
  try {
    const formateurs = await appelerApi(`/formateurs?${parametres}`);
    if (numero === numeroRecherche) afficherFormateurs(formateurs);
  } catch (erreur) {
    if (numero === numeroRecherche) {
      afficherFormateurs([]);
      afficherMessage(erreur.message, true);
    }
  } finally {
    if (numero === numeroRecherche)
      listeFormateurs.removeAttribute("aria-busy");
  }
}
function afficherSousDomaines() {
  const identifiant = document.getElementById("admin-trainers-domain").value;
  const domaines = domainesFormateurs.filter(
    (domaine) => !identifiant || domaine._id === identifiant,
  );
  const liste = document.getElementById("admin-trainers-subdomain");
  liste.replaceChildren(new Option("Tous les sous-domaines", ""));
  const noms = [];
  domaines.forEach((domaine) =>
    domaine.sousDomaines.forEach((nom) => {
      if (!noms.includes(nom)) {
        noms.push(nom);
        liste.add(new Option(nom, nom));
      }
    }),
  );
}
async function chargerDomaines() {
  try {
    domainesFormateurs = await appelerApi("/domaines");
    const liste = document.getElementById("admin-trainers-domain");
    liste.replaceChildren(new Option("Tous les domaines", ""));
    domainesFormateurs.forEach((domaine) =>
      liste.add(new Option(domaine.nom, domaine._id)),
    );
    afficherSousDomaines();
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}
function remplirListe(identifiant, valeurs) {
  const liste = document.getElementById(identifiant);
  liste.replaceChildren();
  valeurs.forEach((texte) => {
    const element = document.createElement("li");
    element.textContent = texte;
    liste.append(element);
  });
}
async function consulterFormateur(identifiant, bouton) {
  if (decisionEnCours) return;
  bouton.disabled = true;
  try {
    const formateur = await appelerApi(`/formateurs/${identifiant}`);
    formateurConsulte = formateur._id;
    const identite = document.getElementById("admin-trainer-identity");
    identite.replaceChildren(creerPhoto(formateur));
    const nom = document.createElement("h3");
    nom.textContent = `${formateur.prenom} ${formateur.nom}`;
    identite.append(nom);
    const informations = document.getElementById("admin-trainer-personal");
    informations.replaceChildren();
    for (const [libelle, valeur] of [
      ["Email", formateur.email],
      ["Téléphone", formateur.telephone],
      ["Statut", libellesStatuts[formateur.statut]],
    ]) {
      const groupe = document.createElement("div"),
        titre = document.createElement("dt"),
        detail = document.createElement("dd");
      titre.textContent = libelle;
      detail.textContent = valeur;
      groupe.append(titre, detail);
      informations.append(groupe);
    }
    remplirListe("admin-trainer-qualifications", formateur.qualifications);
    remplirListe("admin-trainer-experiences", formateur.experiences);
    remplirListe(
      "admin-trainer-domains",
      formateur.domaines.map(
        (association) =>
          `${association.domaine?.nom || "Domaine indisponible"} : ${association.sousDomaine}`,
      ),
    );
    document.getElementById("admin-trainer-dialog-actions").hidden =
      formateur.statut !== "en_attente";
    ouvrirModal(bouton);
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  } finally {
    bouton.disabled = decisionEnCours;
  }
}
async function modifierStatut(statut) {
  if (decisionEnCours || !formateurConsulte) return;
  if (
    !window.confirm(
      statut === "valide" ? "Valider ce formateur ?" : "Refuser ce formateur ?",
    )
  )
    return;
  decisionEnCours = true;
  document
    .querySelectorAll(
      "#admin-trainer-dialog-actions button, #admin-trainers-list button",
    )
    .forEach((bouton) => (bouton.disabled = true));
  try {
    const resultat = await appelerApi(
      `/formateurs/${formateurConsulte}/statut`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statut }),
      },
    );
    document.getElementById("admin-trainer-dialog").close();
    afficherMessage(resultat.message);
    await chargerFormateurs();
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  } finally {
    decisionEnCours = false;
    document
      .querySelectorAll(
        "#admin-trainer-dialog-actions button, #admin-trainers-list button",
      )
      .forEach((bouton) => (bouton.disabled = false));
  }
}
function validerFormateur() {
  modifierStatut("valide");
}
function refuserFormateur() {
  modifierStatut("refuse");
}
function rechercherFormateurs(evenement) {
  evenement.preventDefault();
  afficherMessage("");
  chargerFormateurs();
}
filtresFormateurs.addEventListener("submit", rechercherFormateurs);
document
  .getElementById("admin-trainers-search")
  .addEventListener("input", rechercherFormateurs);
document
  .getElementById("admin-trainers-domain")
  .addEventListener("change", () => {
    afficherSousDomaines();
    chargerFormateurs();
  });
for (const identifiant of ["admin-trainers-subdomain", "admin-trainers-status"])
  document
    .getElementById(identifiant)
    .addEventListener("change", chargerFormateurs);
document
  .getElementById("admin-trainer-approve")
  .addEventListener("click", validerFormateur);
document
  .getElementById("admin-trainer-reject")
  .addEventListener("click", refuserFormateur);
chargerDomaines();
chargerFormateurs();
