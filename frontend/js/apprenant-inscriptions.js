const vueInscriptions = document.body.dataset.inscriptionsVue;
const filtresInscriptions = document.getElementById(
  "learner-enrollment-filters",
);
let numeroChargementInscriptions = 0;

function afficherInscriptions(inscriptions) {
  const zone = document.getElementById("learner-enrollments-list");
  zone.replaceChildren();
  inscriptions.forEach((inscription, index) => {
    const seance = inscription.seance,
      ligne = document.createElement("tr");
    const valeurs = [
      index + 1,
      seance.module?.titre || "Indisponible",
      seance.formateur
        ? `${seance.formateur.prenom} ${seance.formateur.nom}`
        : "Indisponible",
      formaterDate(seance.date),
      `${seance.heureDebut}–${seance.heureFin}`,
      formaterDuree(seance.duree),
    ];
    if (vueInscriptions === "inscriptions")
      valeurs.push(
        `${seance.tarif} DH`,
        modesSeance[inscription.modeParticipation],
        statutsSeance[seance.statut],
      );
    else valeurs.push(modesSeance[inscription.modeParticipation]);
    ajouterCellulesInscription(ligne, valeurs);
    if (vueInscriptions !== "historique") {
      const cellule = document.createElement("td");
      cellule.append(
        boutonConsulterInscription(
          inscription._id,
          consulterInscription,
          "learner-enrollment-dialog",
        ),
      );
      const qcm = document.createElement("div");
      cellule.append(qcm);
      chargerQcmSeance(seance._id, qcm);
      ligne.append(cellule);
    }
    zone.append(ligne);
  });
  document.getElementById("learner-enrollments-empty").hidden =
    inscriptions.length > 0;
  document.getElementById("learner-enrollments-count").textContent =
    `${inscriptions.length} résultat${inscriptions.length > 1 ? "s" : ""}`;
}
function afficherStatistiquesInscriptions(statistiques) {
  for (const [id, valeur] of [
    ["learner-enrolled-count", statistiques.nombreInscriptions],
    ["learner-upcoming-count", statistiques.nombreAVenir],
    ["learner-completed-count", statistiques.nombreTerminees],
    ["learner-future-count", statistiques.nombreAVenir],
  ]) {
    const zone = document.getElementById(id);
    if (zone) zone.textContent = valeur;
  }
  const prochaine = document.getElementById("learner-next-session-date");
  if (prochaine)
    prochaine.textContent = statistiques.prochaineSeance
      ? `${formaterDate(statistiques.prochaineSeance.date)} · ${statistiques.prochaineSeance.heureDebut}`
      : "Aucune séance à venir";
}
async function chargerInscriptions() {
  const numero = ++numeroChargementInscriptions;
  const parametres = new URLSearchParams(new FormData(filtresInscriptions));
  if (vueInscriptions === "prochaines") parametres.set("statut", "a_venir");
  if (vueInscriptions === "historique") parametres.set("statut", "terminee");
  try {
    const resultat = await appelerApi(
      `/inscriptions/mes-inscriptions?${parametres}`,
    );
    if (numero !== numeroChargementInscriptions) return;
    afficherInscriptions(resultat.inscriptions);
    afficherStatistiquesInscriptions(resultat.statistiques);
    const champ = document.getElementById("learner-enrollment-module");
    if (champ) {
      const choix = champ.value;
      champ.replaceChildren(new Option("Tous les modules", ""));
      resultat.modules.forEach((module) =>
        champ.add(new Option(module.titre, module._id)),
      );
      champ.value = choix;
    }
    const adresse = new URL(location.href);
    if (adresse.searchParams.get("inscrit") === "1") {
      afficherMessage("Votre inscription à la séance est enregistrée.");
      adresse.searchParams.delete("inscrit");
      history.replaceState(null, "", adresse);
    } else afficherMessage("");
  } catch (erreur) {
    if (numero === numeroChargementInscriptions)
      afficherMessage(erreur.message, true);
  }
}
async function consulterInscription(identifiant, bouton) {
  try {
    const inscription = await appelerApi(`/inscriptions/${identifiant}`);
    afficherResumeInscription(
      document.getElementById("learner-enrollment-summary"),
      inscription,
    );
    afficherProgrammeSeance(
      document.getElementById("learner-session-program"),
      inscription.seance.programme,
    );
    await chargerQcmSeance(
      inscription.seance._id,
      document.getElementById("learner-session-qcm"),
    );
    ouvrirModal(bouton);
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}
async function preparerEspaceApprenant() {
  await connexionPrete;
  if (utilisateurConnecte?.role === "apprenant") await chargerInscriptions();
}
filtresInscriptions.addEventListener("submit", (evenement) => {
  evenement.preventDefault();
  chargerInscriptions();
});
filtresInscriptions.addEventListener("change", chargerInscriptions);
document
  .getElementById("learner-enrollment-search")
  .addEventListener("input", chargerInscriptions);
filtresInscriptions.addEventListener("reset", () =>
  setTimeout(chargerInscriptions, 0),
);
preparerEspaceApprenant();
