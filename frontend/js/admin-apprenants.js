const filtresApprenants = document.getElementById("admin-learners-filters");
let numeroRechercheApprenants = 0;
function afficherApprenants(apprenants) {
  const zone = document.getElementById("admin-learners-list");
  zone.replaceChildren();
  apprenants.forEach((apprenant, index) => {
    const ligne = document.createElement("tr");
    ajouterCellulesInscription(ligne, [
      index + 1,
      `${apprenant.prenom} ${apprenant.nom}`,
      apprenant.email,
      apprenant.telephone,
      apprenant.nombreInscriptions,
    ]);
    const cellule = document.createElement("td");
    cellule.append(
      boutonConsulterInscription(
        apprenant._id,
        consulterApprenant,
        "admin-learner-dialog",
      ),
    );
    ligne.append(cellule);
    zone.append(ligne);
  });
  document.getElementById("admin-learners-empty").hidden =
    apprenants.length > 0;
  document.getElementById("admin-learners-count").textContent =
    `${apprenants.length} apprenant${apprenants.length > 1 ? "s" : ""}`;
}
async function chargerApprenants() {
  const numero = ++numeroRechercheApprenants;
  try {
    const apprenants = await appelerApi(
      `/apprenants?${new URLSearchParams(new FormData(filtresApprenants))}`,
    );
    if (numero === numeroRechercheApprenants) {
      afficherApprenants(apprenants);
      afficherMessage("");
    }
  } catch (erreur) {
    if (numero === numeroRechercheApprenants)
      afficherMessage(erreur.message, true);
  }
}
async function consulterApprenant(identifiant, bouton) {
  try {
    const apprenant = await appelerApi(`/apprenants/${identifiant}`);
    document.getElementById("admin-learner-name").textContent =
      `${apprenant.prenom} ${apprenant.nom}`;
    afficherInformationsInscription(
      document.getElementById("admin-learner-personal"),
      [
        ["Email", apprenant.email],
        ["Téléphone", apprenant.telephone],
        ["Nombre d'inscriptions", apprenant.nombreInscriptions],
        ["Compte créé le", formaterDate(apprenant.createdAt)],
      ],
    );
    const zone = document.getElementById("admin-learner-enrollments-list");
    zone.replaceChildren();
    apprenant.inscriptions.forEach((inscription) => {
      const seance = inscription.seance,
        ligne = document.createElement("tr");
      ajouterCellulesInscription(ligne, [
        seance.module?.titre || "Indisponible",
        `${seance.heureDebut}–${seance.heureFin}`,
        seance.formateur
          ? `${seance.formateur.prenom} ${seance.formateur.nom}`
          : "Indisponible",
        formaterDate(seance.date),
        modesSeance[inscription.modeParticipation],
      ]);
      zone.append(ligne);
    });
    document.getElementById("admin-learner-empty").hidden =
      apprenant.inscriptions.length > 0;
    ouvrirModal(bouton);
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}
function rechercherApprenants(evenement) {
  evenement?.preventDefault();
  chargerApprenants();
}
filtresApprenants.addEventListener("submit", rechercherApprenants);
document
  .getElementById("admin-learners-search")
  .addEventListener("input", rechercherApprenants);
document
  .getElementById("admin-learners-domain")
  .addEventListener("change", rechercherApprenants);
filtresApprenants.addEventListener("reset", () =>
  setTimeout(chargerApprenants, 0),
);
appelerApi("/domaines")
  .then((domaines) =>
    domaines.forEach((domaine) =>
      document
        .getElementById("admin-learners-domain")
        .add(new Option(domaine.nom, domaine._id)),
    ),
  )
  .catch((erreur) => afficherMessage(erreur.message, true));
chargerApprenants();
