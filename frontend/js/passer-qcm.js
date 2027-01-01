const identifiantQcm = new URLSearchParams(location.search).get("qcm");
let qcmPassage = null,
  numeroQuestion = 0,
  reponsesQcm = new Map(),
  envoiQcm = false;
// Conserver cette clé lors d'un nouvel essai réseau du même envoi final.
const cleSoumission = crypto.randomUUID();
function actualiserProgression() {
  const nombre = qcmPassage.questions.length,
    repondues = reponsesQcm.size;
  document.getElementById("learner-qcm-progress").max = nombre;
  document.getElementById("learner-qcm-progress").value = repondues;
  document.getElementById("learner-qcm-progress-percent").textContent =
    formaterPourcentage((repondues / nombre) * 100);
  document.getElementById("learner-qcm-progress-count").textContent =
    `${repondues} / ${nombre} questions`;
  document
    .querySelectorAll("[data-question-cible]")
    .forEach((bouton, index) => {
      bouton.dataset.answered = String(
        reponsesQcm.has(qcmPassage.questions[index]._id),
      );
      if (index === numeroQuestion) bouton.setAttribute("aria-current", "step");
      else bouton.removeAttribute("aria-current");
    });
}
function afficherQuestion(numero) {
  if (!qcmPassage || numero < 0 || numero >= qcmPassage.questions.length)
    return;
  numeroQuestion = numero;
  const question = qcmPassage.questions[numero],
    zone = document.getElementById("learner-qcm-question");
  zone.replaceChildren();
  document.getElementById("learner-qcm-question-number").textContent =
    `Question ${numero + 1} sur ${qcmPassage.questions.length}`;
  document.getElementById("learner-qcm-question-points").textContent =
    `${question.points} points`;
  const enonce = document.createElement("legend");
  enonce.className = "question-enonce";
  enonce.textContent = question.enonce;
  const choix = document.createElement("div");
  choix.className = "passage-qcm-answers";
  question.propositions.forEach((proposition) => {
    const label = document.createElement("label");
    label.className = "passage-qcm-answer";
    const champ = document.createElement("input"),
      texte = document.createElement("span");
    champ.type = "radio";
    champ.name = "propositionChoisie";
    champ.value = proposition._id;
    champ.checked = reponsesQcm.get(question._id) === proposition._id;
    label.dataset.selected = String(champ.checked);
    texte.textContent = proposition.texte;
    champ.addEventListener("change", () => {
      reponsesQcm.set(question._id, proposition._id);
      actualiserProgression();
    });
    label.append(champ, texte);
    choix.append(label);
  });
  zone.append(enonce, choix);
  document.getElementById("learner-qcm-previous").disabled = numero === 0;
  document.getElementById("learner-qcm-next").disabled =
    numero === qcmPassage.questions.length - 1;
  actualiserProgression();
}
async function chargerQcm() {
  try {
    if (!/^[a-f0-9]{24}$/i.test(identifiantQcm || ""))
      throw new Error(
        "Choisissez un QCM depuis les détails d'une séance inscrite.",
      );
    qcmPassage = await appelerApi(`/qcm/${identifiantQcm}/passer`);
    if (qcmPassage.resultat) {
      const resultat = await appelerApi(
        `/resultats-qcm/${qcmPassage.resultat}`,
      );
      document.getElementById("learner-qcm-content").hidden = true;
      document.getElementById("learner-qcm-result").hidden = false;
      afficherResultat(
        resultat,
        document.getElementById("qcm-resultat-contenu"),
      );
      afficherMessage("Vous avez déjà soumis ce QCM. Voici votre résultat.");
      return;
    }
    document.getElementById("learner-qcm-title").textContent = qcmPassage.titre;
    document.getElementById("learner-qcm-module").textContent =
      qcmPassage.seance.module?.titre || "Indisponible";
    document.getElementById("learner-qcm-question-count").textContent =
      qcmPassage.questions.length;
    document.getElementById("learner-qcm-total-points").textContent =
      qcmPassage.totalPoints;
    const navigation = document.getElementById("learner-qcm-navigation");
    navigation.replaceChildren();
    qcmPassage.questions.forEach((question, index) => {
      const li = document.createElement("li"),
        bouton = document.createElement("button");
      bouton.type = "button";
      bouton.textContent = index + 1;
      bouton.dataset.questionCible = index;
      bouton.setAttribute("aria-label", `Question ${index + 1}`);
      bouton.addEventListener("click", () => afficherQuestion(index));
      li.append(bouton);
      navigation.append(li);
    });
    document.getElementById("learner-qcm-content").hidden = false;
    document.getElementById("learner-qcm-finish").disabled = false;
    afficherQuestion(0);
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}
async function soumettreQcm() {
  if (!qcmPassage || envoiQcm) return;
  const manquantes = qcmPassage.questions.length - reponsesQcm.size;
  if (
    !confirm(
      (manquantes ? `${manquantes} question(s) sans réponse. ` : "") +
        "Confirmer la soumission définitive de ce QCM ?",
    )
  )
    return;
  envoiQcm = true;
  document.getElementById("learner-qcm-finish").disabled = true;
  try {
    const reponses = qcmPassage.questions.map((question) => ({
      question: question._id,
      propositionChoisie: reponsesQcm.get(question._id) || null,
    }));
    const resultat = await appelerApi("/resultats-qcm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ qcm: qcmPassage._id, reponses, cleSoumission }),
    });
    document.getElementById("learner-qcm-content").hidden = true;
    document.getElementById("learner-qcm-result").hidden = false;
    afficherResultat(
      resultat.resultat,
      document.getElementById("qcm-resultat-contenu"),
    );
    afficherMessage(resultat.message);
  } catch (erreur) {
    afficherMessage(erreur.message, true);
    document.getElementById("learner-qcm-finish").disabled = false;
  } finally {
    envoiQcm = false;
  }
}
document
  .getElementById("learner-qcm-previous")
  .addEventListener("click", () => afficherQuestion(numeroQuestion - 1));
document
  .getElementById("learner-qcm-next")
  .addEventListener("click", () => afficherQuestion(numeroQuestion + 1));
document
  .getElementById("learner-qcm-finish")
  .addEventListener("click", soumettreQcm);
connexionPrete.then(chargerQcm);
