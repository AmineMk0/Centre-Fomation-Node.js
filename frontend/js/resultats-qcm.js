const resultatsFormateur = document.body.dataset.espace === "formateur";
const formulaireResultats = document.getElementById("results-filters");
let numeroResultats = 0;
let resultatInitialOuvert = false;
function afficherResultats(resultats) {
  const zone = document.getElementById("results-rows");
  zone.replaceChildren();
  resultats.forEach((resultat, index) => {
    const ligne = document.createElement("tr"),
      valeurs = [index + 1];
    if (resultatsFormateur)
      valeurs.push(
        resultat.apprenant
          ? `${resultat.apprenant.prenom} ${resultat.apprenant.nom}`
          : "Indisponible",
      );
    valeurs.push(
      resultat.module?.titre || "Indisponible",
      resultat.qcm.titre,
      resultat.seance
        ? `${formaterDate(resultat.seance.date)} · ${resultat.seance.heureDebut}`
        : "Indisponible",
    );
    if (!resultatsFormateur)
      valeurs.push(
        resultat.formateur
          ? `${resultat.formateur.prenom} ${resultat.formateur.nom}`
          : "Indisponible",
      );
    valeurs.push(
      formaterPassage(resultat.datePassage),
      `${resultat.score} / ${resultat.totalPoints}`,
      formaterPourcentage(resultat.pourcentage),
    );
    ajouterCellulesInscription(ligne, valeurs);
    const cellule = document.createElement("td");
    const bouton = boutonConsulterInscription(
      resultat._id,
      consulterResultat,
      "result-dialog",
    );
    bouton.dataset.resultat = resultat._id;
    cellule.append(bouton);
    ligne.append(cellule);
    zone.append(ligne);
  });
  document.getElementById("results-empty").hidden = resultats.length > 0;
  document.getElementById("results-count").textContent =
    `${resultats.length} résultat(s)`;
}
function remplirFiltresResultats(filtres) {
  for (const [id, nom] of [
    ["results-module", "modules"],
    ["results-session", "seances"],
    ["results-quiz", "qcm"],
    ["results-apprenant", "apprenants"],
  ]) {
    const champ = document.getElementById(id);
    if (!champ) continue;
    const selection = champ.value,
      premiere = champ.options[0].text;
    champ.replaceChildren(new Option(premiere, ""));
    filtres[nom].forEach((valeur) =>
      champ.add(
        new Option(
          valeur.titre ||
            (nom === "apprenants"
              ? `${valeur.prenom} ${valeur.nom}`
              : `${formaterDate(valeur.date)} · ${valeur.heureDebut}`),
          valeur._id,
        ),
      ),
    );
    champ.value = selection;
  }
}
async function chargerResultats() {
  const numero = ++numeroResultats;
  try {
    const resultat = await appelerApi(
      `/resultats-qcm/${resultatsFormateur ? "formateur" : "apprenant"}?${new URLSearchParams(new FormData(formulaireResultats))}`,
    );
    if (numero !== numeroResultats) return;
    afficherResultats(resultat.resultats);
    remplirFiltresResultats(resultat.filtres);
    for (const [id, valeur] of [
      ["results-completed", resultat.statistiques.nombreResultats],
      [
        "results-average",
        resultat.statistiques.nombreResultats
          ? formaterPourcentage(resultat.statistiques.moyenne)
          : "—",
      ],
      [
        "results-best",
        resultat.statistiques.nombreResultats
          ? formaterPourcentage(resultat.statistiques.meilleur)
          : "—",
      ],
    ]) {
      const champ = document.getElementById(id);
      if (champ) champ.textContent = valeur;
    }
    afficherMessage("");
    const id = new URLSearchParams(location.search).get("resultat");
    if (!resultatInitialOuvert && /^[a-f0-9]{24}$/i.test(id || "")) {
      resultatInitialOuvert = true;
      const bouton = document.querySelector(`[data-resultat="${id}"]`);
      if (bouton) await consulterResultat(id, bouton);
    }
  } catch (erreur) {
    if (numero === numeroResultats) afficherMessage(erreur.message, true);
  }
}
async function consulterResultat(id, bouton) {
  try {
    const resultat = await appelerApi(`/resultats-qcm/${id}`);
    afficherResultat(
      resultat,
      document.getElementById("result-correction-contenu"),
    );
    ouvrirModal(bouton);
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}
formulaireResultats.addEventListener("submit", (evenement) => {
  evenement.preventDefault();
  chargerResultats();
});
formulaireResultats.addEventListener("input", chargerResultats);
formulaireResultats.addEventListener("change", chargerResultats);
formulaireResultats.addEventListener("reset", () =>
  setTimeout(chargerResultats, 0),
);
connexionPrete.then(chargerResultats);
