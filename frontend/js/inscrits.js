const filtresInscrits = document.getElementById("enrollments-filters");
let inscriptionConsultee = null;
let seancesInscrits = [],
  numeroRechercheInscrits = 0;
function afficherInscrits(inscriptions) {
  const zone = document.getElementById("trainer-enrollments-list");
  zone.replaceChildren();
  inscriptions.forEach((inscription, index) => {
    const apprenant = inscription.apprenant,
      seance = inscription.seance,
      ligne = document.createElement("tr");
    ajouterCellulesInscription(ligne, [
      index + 1,
      apprenant ? `${apprenant.prenom} ${apprenant.nom}` : "Indisponible",
      apprenant?.email || "",
      apprenant?.telephone || "",
      seance.module?.titre || "Indisponible",
      `${formaterDate(seance.date)} · ${seance.heureDebut}`,
      modesSeance[inscription.modeParticipation],
      formaterDate(inscription.dateInscription),
    ]);
    const cellule = document.createElement("td");
    cellule.append(
      boutonConsulterInscription(
        inscription._id,
        consulterInscrit,
        "learner-enrollment-dialog",
      ),
    );
    ligne.append(cellule);
    zone.append(ligne);
  });
  document.getElementById("enrollments-empty").hidden = inscriptions.length > 0;
  document.getElementById("enrollments-results-count").textContent =
    `${inscriptions.length} inscription${inscriptions.length > 1 ? "s" : ""}`;
}
async function chargerInscrits() {
  const numero = ++numeroRechercheInscrits;
  try {
    const inscriptions = await appelerApi(
      `/inscriptions/mes-inscrits?${new URLSearchParams(new FormData(filtresInscrits))}`,
    );
    if (numero === numeroRechercheInscrits) {
      afficherInscrits(inscriptions);
      afficherMessage("");
    }
  } catch (erreur) {
    if (numero === numeroRechercheInscrits)
      afficherMessage(erreur.message, true);
  }
}
async function consulterInscrit(identifiant, bouton) {
  try {
    const inscription = await appelerApi(`/inscriptions/${identifiant}`);
    afficherResumeInscription(
      document.getElementById("learner-enrollment-summary"),
      inscription,
      true,
    );
    afficherProgrammeSeance(
      document.getElementById("learner-session-program"),
      inscription.seance.programme,
    );
    inscriptionConsultee = inscription;
    const lienPresence = document.getElementById("presence-seance-lien");
    lienPresence.hidden = !["distance", "les_deux"].includes(
      inscription.seance.mode,
    );
    lienPresence.href = `seances.html?seance=${inscription.seance._id}#presence-formateur`;
    afficherParticipation();
    const moyenne = await appelerApi(
      `/evaluations/seance/${inscription.seance._id}/moyenne`,
    );
    document.getElementById("evaluations-moyenne").textContent =
      moyenne.nombreEvaluations
        ? `Moyenne de la séance : ${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(moyenne.moyenne)} / 5 (${moyenne.nombreEvaluations} évaluations)`
        : "Aucune évaluation";
    ouvrirModal(bouton);
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}
function afficherSeancesInscrits() {
  const module = document.getElementById("enrollments-module").value,
    champ = document.getElementById("enrollments-session");
  champ.replaceChildren(new Option("Toutes les séances", ""));
  for (const seance of seancesInscrits)
    if (!module || seance.module?._id === module)
      champ.add(
        new Option(
          `${seance.module?.titre || "Séance"} · ${formaterDate(seance.date)} · ${seance.heureDebut}`,
          seance._id,
        ),
      );
}
async function preparerListeInscrits() {
  try {
    await chargerProfilFormateur();
    seancesInscrits = await appelerApi(`/seances`);
    const modules = new Map();
    for (const seance of seancesInscrits)
      if (seance.module) modules.set(seance.module._id, seance.module.titre);
    for (const [identifiant, titre] of modules)
      document
        .getElementById("enrollments-module")
        .add(new Option(titre, identifiant));
    afficherSeancesInscrits();
    const seance = parametresModule.get("seance");
    if (seance) document.getElementById("enrollments-session").value = seance;
    await chargerInscrits();
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}
filtresInscrits.addEventListener("submit", (evenement) => {
  evenement.preventDefault();
  chargerInscrits();
});
document
  .getElementById("enrollments-search")
  .addEventListener("input", chargerInscrits);
document.getElementById("enrollments-module").addEventListener("change", () => {
  afficherSeancesInscrits();
  chargerInscrits();
});
document
  .getElementById("enrollments-session")
  .addEventListener("change", chargerInscrits);
preparerListeInscrits();

function afficherParticipation() {
  const inscription = inscriptionConsultee;
  const disponible =
    inscription.modeParticipation === "presentiel" &&
    inscription.seance.statut === "terminee" &&
    !inscription.participationConfirmee;
  document.getElementById("confirmer-participation").hidden = !disponible;
  document.getElementById("participation-message").textContent =
    inscription.participationConfirmee
      ? `Participation confirmée le ${formaterDate(inscription.dateConfirmationParticipation)}.`
      : inscription.modeParticipation === "distance"
        ? "Les confirmations ponctuelles à distance sont consultables depuis les détails de la séance."
        : inscription.seance.statut !== "terminee"
          ? "La participation peut être confirmée après la fin de la séance."
          : "La participation en présentiel n'est pas encore confirmée.";
}
async function confirmerParticipation() {
  if (
    !inscriptionConsultee ||
    !confirm(
      "Confirmer que cet apprenant a participé en présentiel à cette séance ?",
    )
  )
    return;
  const bouton = document.getElementById("confirmer-participation");
  bouton.disabled = true;
  try {
    const resultat = await appelerApi(
      `/inscriptions/${inscriptionConsultee._id}/participation`,
      { method: "PATCH" },
    );
    inscriptionConsultee.participationConfirmee =
      resultat.participationConfirmee;
    inscriptionConsultee.dateConfirmationParticipation =
      resultat.dateConfirmationParticipation;
    afficherParticipation();
  } catch (erreur) {
    document.getElementById("participation-message").textContent =
      erreur.message;
  } finally {
    bouton.disabled = false;
  }
}
document
  .getElementById("confirmer-participation")
  .addEventListener("click", confirmerParticipation);
