const filtresEvaluations = document.getElementById("evaluations-filters");
const formulaireEvaluation = document.getElementById("evaluation-form");
const modalEvaluation = document.getElementById("evaluation-dialog");
let seanceEvaluation = null,
  envoiEvaluation = false,
  numeroEvaluations = 0;
function creerEtoiles(note) {
  const etoiles = document.createElement("span");
  etoiles.className = "evaluation-stars-display";
  etoiles.setAttribute("role", "img");
  etoiles.setAttribute("aria-label", `${note} sur 5 étoiles`);
  for (let i = 1; i <= 5; i++) {
    const icone = document.createElement("i");
    icone.className = `fa-${i <= note ? "solid" : "regular"} fa-star`;
    icone.setAttribute("aria-hidden", "true");
    etoiles.append(icone);
  }
  return etoiles;
}
function afficherEvaluations(lignes) {
  const zone = document.getElementById("evaluations-rows");
  zone.replaceChildren();
  lignes.forEach((ligne, index) => {
    const seance = ligne.seance,
      tr = document.createElement("tr");
    ajouterCellulesInscription(tr, [
      index + 1,
      seance.module?.titre || "Indisponible",
      seance.formateur
        ? `${seance.formateur.prenom} ${seance.formateur.nom}`
        : "Indisponible",
      formaterDate(seance.date),
    ]);
    const note = document.createElement("td"),
      statut = document.createElement("td"),
      action = document.createElement("td"),
      bouton = document.createElement("button");
    if (ligne.statut === "evaluee") note.append(creerEtoiles(ligne.note));
    else note.textContent = "Non évaluée";
    statut.textContent = ligne.statut === "evaluee" ? "Évaluée" : "À évaluer";
    bouton.type = "button";
    bouton.className =
      "bouton " +
      (ligne.statut === "evaluee" ? "bouton-contour" : "bouton-principal");
    bouton.textContent = ligne.statut === "evaluee" ? "Voir" : "Évaluer";
    bouton.dataset.modal = "evaluation-dialog";
    bouton.setAttribute(
      "aria-label",
      `${bouton.textContent} : ${seance.module?.titre || "Séance"}`,
    );
    bouton.addEventListener("click", (evenement) => {
      evenement.stopPropagation();
      consulterEvaluation(ligne, bouton);
    });
    action.append(bouton);
    tr.append(note, statut, action);
    zone.append(tr);
  });
  document.getElementById("evaluations-empty").hidden = lignes.length > 0;
  document.getElementById("evaluations-count").textContent =
    `${lignes.length} séance(s)`;
}
async function chargerEvaluations() {
  const numero = ++numeroEvaluations,
    parametres = new URLSearchParams(new FormData(filtresEvaluations));
  try {
    const [resultat, evaluables] = await Promise.all([
      appelerApi(`/evaluations/mes-evaluations?${parametres}`),
      appelerApi(`/evaluations/seances-evaluables?${parametres}`),
    ]);
    if (numero !== numeroEvaluations) return false;
    afficherEvaluations(
      [...resultat.evaluations, ...evaluables.seances].sort(
        (a, b) =>
          new Date(b.seance.date) - new Date(a.seance.date) ||
          b.seance.heureDebut.localeCompare(a.seance.heureDebut),
      ),
    );
    const statistiques = resultat.statistiques;
    document.getElementById("evaluations-average").textContent =
      statistiques.moyenne === null
        ? "—"
        : `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(statistiques.moyenne)} / 5`;
    document.getElementById("evaluations-average-label").textContent =
      statistiques.moyenne === null
        ? "Aucune évaluation"
        : "Moyenne des notes attribuées";
    document.getElementById("evaluations-done").textContent =
      statistiques.nombreEvaluations;
    document.getElementById("evaluations-pending").textContent =
      evaluables.nombreSeancesEvaluables;
    const champ = document.getElementById("evaluations-module"),
      choix = champ.value;
    champ.replaceChildren(new Option("Tous les modules", ""));
    for (const module of new Map(
      [...resultat.modules, ...evaluables.modules].map((module) => [
        module._id,
        module,
      ]),
    ).values())
      champ.add(new Option(module.titre, module._id));
    champ.value = choix;
    afficherMessage("");
    return true;
  } catch (erreur) {
    if (numero === numeroEvaluations) afficherMessage(erreur.message, true);
    return false;
  }
}
async function consulterEvaluation(ligne, bouton) {
  if (envoiEvaluation) return;
  try {
    const lecture = ligne.statut === "evaluee";
    const evaluation = lecture
      ? await appelerApi(`/evaluations/${ligne._id}`)
      : ligne;
    seanceEvaluation = evaluation.seance._id;
    formulaireEvaluation.reset();
    document.getElementById("evaluation-message").textContent = "";
    document.getElementById("evaluation-dialog-heading").textContent = lecture
      ? "Votre évaluation de la séance"
      : "Évaluer la séance";
    const resume = [
      ["Module", evaluation.seance.module?.titre || "Indisponible"],
      [
        "Formateur",
        evaluation.seance.formateur
          ? `${evaluation.seance.formateur.prenom} ${evaluation.seance.formateur.nom}`
          : "Indisponible",
      ],
      ["Date de la séance", formaterDate(evaluation.seance.date)],
    ];
    if (lecture)
      resume.push([
        "Date de l'évaluation",
        new Intl.DateTimeFormat("fr-FR", {
          dateStyle: "medium",
          timeStyle: "short",
          timeZone: "Africa/Casablanca",
        }).format(new Date(evaluation.dateEvaluation)),
      ]);
    afficherInformationsInscription(
      document.getElementById("evaluation-summary"),
      resume,
    );
    formulaireEvaluation.hidden = lecture;
    document.getElementById("evaluation-readonly").hidden = !lecture;
    document.querySelectorAll(".evaluation-star").forEach((etoile) => {
      etoile.dataset.selected = "false";
      etoile.querySelector("i").className = "fa-regular fa-star";
    });
    document.getElementById("evaluation-rating-label").textContent =
      "Sélectionnez une note de 1 à 5 étoiles.";
    if (lecture) {
      document
        .getElementById("evaluation-saved-stars")
        .replaceChildren(creerEtoiles(evaluation.note));
      document.getElementById("evaluation-saved-comment").textContent =
        evaluation.commentaire || "Aucun commentaire.";
    }
    ouvrirModal(bouton);
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}
async function envoyerEvaluation(evenement) {
  evenement.preventDefault();
  if (
    envoiEvaluation ||
    !seanceEvaluation ||
    !formulaireEvaluation.reportValidity()
  )
    return;
  envoiEvaluation = true;
  const bouton = document.getElementById("evaluation-submit");
  bouton.disabled = true;
  try {
    const resultat = await appelerApi("/evaluations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        seance: seanceEvaluation,
        note: Number(formulaireEvaluation.elements.note.value),
        commentaire: formulaireEvaluation.elements.commentaire.value,
      }),
    });
    modalEvaluation.close();
    const actualise = await chargerEvaluations();
    afficherMessage(
      resultat.message +
        (actualise ? "" : " Rechargez le tableau pour voir sa mise à jour."),
    );
  } catch (erreur) {
    document.getElementById("evaluation-message").textContent = erreur.message;
  } finally {
    envoiEvaluation = false;
    bouton.disabled = false;
  }
}
formulaireEvaluation.addEventListener("submit", envoyerEvaluation);
filtresEvaluations.addEventListener("submit", (evenement) => {
  evenement.preventDefault();
  chargerEvaluations();
});
filtresEvaluations.addEventListener("input", chargerEvaluations);
filtresEvaluations.addEventListener("change", chargerEvaluations);
filtresEvaluations.addEventListener("reset", () =>
  setTimeout(chargerEvaluations, 0),
);
connexionPrete.then(chargerEvaluations);
