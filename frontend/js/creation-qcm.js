const formulaireQcm = document.getElementById("qcm-form"),
  zoneQuestions = document.getElementById("qcm-questions"),
  boutonQcm = document.getElementById("qcm-submit");
let seancesQcm = [],
  qcmEnEdition = null,
  enregistrementQcm = false;
function calculerTotalPoints() {
  document.getElementById("qcm-total").textContent =
    `Total des points : ${[...zoneQuestions.querySelectorAll(".qcm-points")].reduce((total, champ) => total + (Number(champ.value) || 0), 0)} pts`;
}
function afficherSeancesQcm() {
  const choix = document.getElementById("qcm-module").value,
    select = document.getElementById("qcm-session");
  select.replaceChildren(new Option("Sélectionner une séance", ""));
  seancesQcm
    .filter((s) => !choix || s.module?._id === choix)
    .forEach((s) =>
      select.add(
        new Option(
          `${s.module?.titre || "Module"} · ${formaterDate(s.date)} · ${s.heureDebut}`,
          s._id,
        ),
      ),
    );
}
async function chargerSeances() {
  seancesQcm = await appelerApi("/seances");
  const modules = new Map(
    seancesQcm
      .filter((s) => s.module)
      .map((s) => [s.module._id, s.module.titre]),
  );
  const select = document.getElementById("qcm-module");
  select.replaceChildren(new Option("Sélectionner un module", ""));
  for (const [id, titre] of modules) select.add(new Option(titre, id));
  afficherSeancesQcm();
  boutonQcm.disabled = !seancesQcm.length;
  if (!seancesQcm.length)
    afficherMessage("Programmez d'abord une séance pour créer un QCM.");
}
function recupererQuestions() {
  return [...zoneQuestions.querySelectorAll(".question-qcm")].map(
    (question) => ({
      ...(question.dataset.id ? { _id: question.dataset.id } : {}),
      enonce: question.querySelector(".qcm-prompt").value,
      points: Number(question.querySelector(".qcm-points").value),
      propositions: [...question.querySelectorAll(".reponse-qcm")].map((p) => ({
        ...(p.dataset.id ? { _id: p.dataset.id } : {}),
        texte: p.querySelector(".qcm-answer-text").value,
      })),
      bonneReponseIndex: [
        ...question.querySelectorAll(".qcm-correct"),
      ].findIndex((champ) => champ.checked),
    }),
  );
}
function nouvelleCreationQcm() {
  qcmEnEdition = null;
  formulaireQcm.reset();
  formulaireQcm
    .querySelectorAll("input, textarea, select, button")
    .forEach((champ) => (champ.disabled = false));
  zoneQuestions.replaceChildren(copierModele("qcm-question-template"));
  const reponses = zoneQuestions.querySelector(".reponses-qcm");
  reponses.append(
    copierModele("qcm-answer-template"),
    copierModele("qcm-answer-template"),
  );
  numeroterQuestions();
  afficherSeancesQcm();
  calculerTotalPoints();
  boutonQcm.textContent = "Créer le QCM";
  document.getElementById("qcm-annuler").hidden = true;
}
function renseignerQcm(qcm) {
  nouvelleCreationQcm();
  qcmEnEdition = qcm._id;
  document.getElementById("qcm-title").value = qcm.titre;
  document.getElementById("qcm-module").value = qcm.seance?.module?._id || "";
  afficherSeancesQcm();
  document.getElementById("qcm-session").value = qcm.seance?._id || "";
  zoneQuestions.replaceChildren();
  for (const question of qcm.questions) {
    const bloc = copierModele("qcm-question-template");
    bloc.dataset.id = question._id;
    bloc.querySelector(".qcm-prompt").value = question.enonce;
    bloc.querySelector(".qcm-points").value = question.points;
    for (const proposition of question.propositions) {
      const ligne = copierModele("qcm-answer-template");
      ligne.dataset.id = proposition._id;
      ligne.querySelector(".qcm-answer-text").value = proposition.texte;
      ligne.querySelector(".qcm-correct").checked =
        proposition._id === question.bonneReponse;
      bloc.querySelector(".reponses-qcm").append(ligne);
    }
    zoneQuestions.append(bloc);
  }
  numeroterQuestions();
  calculerTotalPoints();
  boutonQcm.textContent = "Enregistrer les modifications";
  document.getElementById("qcm-annuler").hidden = false;
  if (qcm.nombreResultats) {
    zoneQuestions
      .querySelectorAll("input, textarea, button")
      .forEach((champ) => (champ.disabled = true));
    document.getElementById("qcm-add-question").disabled = true;
    document.getElementById("qcm-module").disabled = true;
    document.getElementById("qcm-session").disabled = true;
    afficherMessage(
      "Ce QCM possède des résultats : seul son titre peut être modifié.",
    );
  }
  formulaireQcm.scrollIntoView({ block: "start" });
}
async function enregistrerQcm(evenement) {
  evenement.preventDefault();
  if (enregistrementQcm || !formulaireQcm.reportValidity()) return;
  enregistrementQcm = true;
  boutonQcm.disabled = true;
  try {
    const resultat = await appelerApi(
      qcmEnEdition ? `/qcm/${qcmEnEdition}` : "/qcm",
      {
        method: qcmEnEdition ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titre: document.getElementById("qcm-title").value,
          seance: document.getElementById("qcm-session").value,
          questions: recupererQuestions(),
        }),
      },
    );
    nouvelleCreationQcm();
    await chargerQcm();
    afficherMessage(resultat.message);
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  } finally {
    enregistrementQcm = false;
    boutonQcm.disabled = !seancesQcm.length;
  }
}
async function chargerQcm() {
  const qcm = await appelerApi("/qcm"),
    zone = document.getElementById("qcm-liste");
  zone.replaceChildren();
  qcm.forEach((qcm) => {
    const ligne = document.createElement("tr");
    ajouterCellulesInscription(ligne, [
      qcm.titre,
      `${formaterDate(qcm.seance?.date)} · ${qcm.seance?.heureDebut}`,
      qcm.totalPoints,
    ]);
    const actions = document.createElement("td");
    for (const [action, icone, libelle] of [
      ["consulter", "fa-eye", "Consulter"],
      ["modifier", "fa-pen", "Modifier"],
      ["supprimer", "fa-trash-can", "Supprimer"],
    ]) {
      const bouton = document.createElement("button");
      bouton.type = "button";
      bouton.className = "bouton-icone";
      bouton.dataset.actionQcm = action;
      bouton.dataset.id = qcm._id;
      bouton.setAttribute("aria-label", libelle + " le QCM");
      const image = document.createElement("i");
      image.className = "fa-solid " + icone;
      image.setAttribute("aria-hidden", "true");
      bouton.append(image);
      if (action === "supprimer") bouton.disabled = qcm.nombreResultats > 0;
      actions.append(bouton);
    }
    ligne.append(actions);
    zone.append(ligne);
  });
  document.getElementById("qcm-liste-vide").hidden = qcm.length > 0;
}
async function agirQcm(evenement) {
  const bouton = evenement.target.closest("[data-action-qcm]");
  if (!bouton || bouton.disabled) return;
  try {
    if (bouton.dataset.actionQcm === "supprimer") {
      if (!confirm("Supprimer ce QCM ?")) return;
      const resultat = await appelerApi(`/qcm/${bouton.dataset.id}`, {
        method: "DELETE",
      });
      if (qcmEnEdition === bouton.dataset.id) nouvelleCreationQcm();
      await chargerQcm();
      afficherMessage(resultat.message);
      return;
    }
    const qcm = await appelerApi(`/qcm/${bouton.dataset.id}`);
    if (bouton.dataset.actionQcm === "modifier") {
      renseignerQcm(qcm);
      return;
    }
    const zone = document.getElementById("qcm-detail");
    zone.replaceChildren();
    const titre = document.createElement("h3");
    titre.textContent = qcm.titre;
    zone.append(titre);
    qcm.questions.forEach((question, index) => {
      const titre = document.createElement("h4");
      titre.textContent = `${index + 1}. ${question.enonce} (${question.points} pts)`;
      const liste = document.createElement("ul");
      question.propositions.forEach((proposition) => {
        const element = document.createElement("li");
        element.textContent =
          proposition.texte +
          (proposition._id === question.bonneReponse ? " — Bonne réponse" : "");
        liste.append(element);
      });
      zone.append(titre, liste);
    });
    bouton.dataset.modal = "qcm-dialog";
    ouvrirModal(bouton);
    delete bouton.dataset.modal;
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}
formulaireQcm.addEventListener("submit", enregistrerQcm);
formulaireQcm.addEventListener("input", calculerTotalPoints);
document
  .getElementById("qcm-module")
  .addEventListener("change", afficherSeancesQcm);
document
  .getElementById("qcm-annuler")
  .addEventListener("click", nouvelleCreationQcm);
document.getElementById("qcm-liste").addEventListener("click", agirQcm);
document.addEventListener("click", (evenement) => {
  if (evenement.target.closest("[data-ajouter], [data-retirer]"))
    calculerTotalPoints();
});
connexionPrete.then(async () => {
  try {
    await chargerSeances();
    await chargerQcm();
    calculerTotalPoints();
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
});
