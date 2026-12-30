// Adaptateur de maquette : à aligner sur les modèles réels lors de l’intégration REST.
// Aucun schéma backend, appel réseau, stockage ou enregistrement simulé.
const qcmTrainerId = "demo-jawad";
const qcmModuleExamples = [
  {
    id: "list-javascript",
    name: "JavaScript",
    trainerId: qcmTrainerId,
    status: "valide",
  },
  {
    id: "list-mongodb",
    name: "MongoDB",
    trainerId: qcmTrainerId,
    status: "valide",
  },
  {
    id: "list-python",
    name: "Python",
    trainerId: qcmTrainerId,
    status: "en_attente",
  },
  {
    id: "other-module",
    name: "Module d’un autre formateur",
    trainerId: "other",
    status: "valide",
  },
];
const qcmSessionExamples = [
  {
    id: "list-session-13",
    title: "Séance 13",
    moduleId: "list-javascript",
    trainerId: qcmTrainerId,
  },
  {
    id: "list-session-12",
    title: "Séance 12",
    moduleId: "list-javascript",
    trainerId: qcmTrainerId,
  },
  {
    id: "list-session-5",
    title: "Séance 5",
    moduleId: "list-mongodb",
    trainerId: qcmTrainerId,
  },
  {
    id: "other-session",
    title: "Séance d’un autre formateur",
    moduleId: "list-javascript",
    trainerId: "other",
  },
];
const qcmForm = document.getElementById("qcm-form");
const qcmModule = document.getElementById("qcm-module");
const qcmSession = document.getElementById("qcm-session");
const qcmQuestions = document.getElementById("qcm-questions");
const qcmFeedback = document.getElementById("qcm-feedback");
let qcmModules = [];
let qcmSessions = [];
let nextQcmQuestionId = 0;
let nextQcmAnswerId = 0;
let qcmValidationStarted = false;

function availableQcmModules() {
  return qcmModules.filter(
    (module) => module.trainerId === qcmTrainerId && module.status === "valide",
  );
}
function availableQcmSessions() {
  return availableQcmModules().some((module) => module.id === qcmModule.value)
    ? qcmSessions.filter(
        (session) =>
          session.moduleId === qcmModule.value &&
          session.trainerId === qcmTrainerId,
      )
    : [];
}
function populateQcmSessions() {
  qcmSession.replaceChildren(new Option("Sélectionner une séance", ""));
  const sessions = availableQcmSessions();
  sessions.forEach((session) =>
    qcmSession.add(new Option(session.title, session.id)),
  );
  qcmSession.disabled = !sessions.length;
  if (qcmModule.value && !sessions.length)
    qcmSession.options[0].textContent =
      "Aucune séance disponible pour ce module";
}
function setQcmContextData(modules, sessions) {
  qcmModules = Array.isArray(modules) ? modules : [];
  qcmSessions = Array.isArray(sessions) ? sessions : [];
  qcmModule.replaceChildren(new Option("Sélectionner un module", ""));
  const available = availableQcmModules();
  available.forEach((module) =>
    qcmModule.add(new Option(module.name, module.id)),
  );
  qcmModule.disabled = !available.length;
  if (!available.length)
    qcmModule.options[0].textContent = "Aucun module validé disponible";
  populateQcmSessions();
}
function qcmError(field, error, message) {
  error.textContent = message;
  error.hidden = !message;
  if (field) {
    if (message) field.setAttribute("aria-invalid", "true");
    else field.removeAttribute("aria-invalid");
  }
}
function announceQcm(message) {
  document.getElementById("qcm-announcement").textContent = message;
}
function updateQcmTotal() {
  const points = [...qcmQuestions.querySelectorAll(".qcm-points")].map(
    (input) => Number(input.value),
  );
  const total = points.reduce(
    (sum, point) => sum + (Number.isFinite(point) && point > 0 ? point : 0),
    0,
  );
  document.getElementById("qcm-total").textContent =
    `Total des points : ${new Intl.NumberFormat("fr", { maximumFractionDigits: 10 }).format(total)} pts`;
}
function numberQcmQuestions() {
  [...qcmQuestions.children].forEach((question, index) => {
    question.querySelector("h3").textContent = `Question ${index + 1}`;
    const key = question.dataset.key;
    question.querySelector(".qcm-prompt").name = `questions[${index}][prompt]`;
    question.querySelector(".qcm-points").name = `questions[${index}][points]`;
    question
      .querySelector(".qcm-remove-question")
      .setAttribute("aria-label", `Supprimer la question ${index + 1}`);
    const answers = [...question.querySelectorAll(".qcm-answer")];
    answers.forEach((answer, answerIndex) => {
      const radio = answer.querySelector(".qcm-correct");
      radio.name = `correct-${key}`; // Groupe stable et indépendant, même après une suppression.
      radio.setAttribute(
        "aria-label",
        `Réponse ${answerIndex + 1} correcte pour la question ${index + 1}`,
      );
      const input = answer.querySelector(".qcm-answer-text");
      input.name = `questions[${index}][answers][${answerIndex}]`;
      input.setAttribute(
        "aria-label",
        `Proposition ${answerIndex + 1} de la question ${index + 1}`,
      );
      const remove = answer.querySelector(".qcm-remove-answer");
      remove.disabled = answers.length <= 2;
      remove.setAttribute(
        "aria-label",
        `Supprimer la proposition ${answerIndex + 1} de la question ${index + 1}`,
      );
    });
  });
  updateQcmTotal();
}
function addQcmAnswer(question, focus = true) {
  const answer = document
    .getElementById("qcm-answer-template")
    .content.firstElementChild.cloneNode(true);
  const key = `qcm-answer-${++nextQcmAnswerId}`;
  const input = answer.querySelector(".qcm-answer-text");
  const error = answer.querySelector(".qcm-answer-error");
  error.id = `${key}-error`;
  input.id = key;
  input.setAttribute("aria-describedby", error.id);
  const radio = answer.querySelector(".qcm-correct");
  radio.value = key;
  radio.setAttribute(
    "aria-describedby",
    `${question.dataset.key}-correct-error`,
  );
  question.querySelector(".qcm-answers").append(answer);
  numberQcmQuestions();
  if (focus) input.focus();
}
function addQcmQuestion(focus = true) {
  const question = document
    .getElementById("qcm-question-template")
    .content.firstElementChild.cloneNode(true);
  const key = `qcm-question-${++nextQcmQuestionId}`;
  question.dataset.key = key;
  question.querySelector("h3").id = `${key}-title`;
  question.setAttribute("aria-labelledby", `${key}-title`);
  for (const type of ["prompt", "points"]) {
    const field = question.querySelector(`.qcm-${type}`);
    field.id = `${key}-${type}`;
    question.querySelector(
      type === "prompt" ? ".qcm-prompt-label" : ".qcm-points-field label",
    ).htmlFor = field.id;
    const error = question.querySelector(`.qcm-${type}-error`);
    error.id = `${field.id}-error`;
    field.setAttribute("aria-describedby", error.id);
  }
  question.querySelector(".qcm-correct-error").id = `${key}-correct-error`;
  qcmQuestions.append(question);
  for (let index = 0; index < 4; index += 1) addQcmAnswer(question, false);
  numberQcmQuestions();
  if (focus) question.querySelector(".qcm-prompt").focus();
  return question;
}
function normalizeQcmAnswer(text) {
  return text.trim().replace(/\s+/g, " ").toLocaleLowerCase("fr");
}
function validateQcm() {
  let valid = true;
  const check = (field, error, message) => {
    qcmError(field, error, message);
    if (message) valid = false;
  };
  check(
    qcmModule,
    document.getElementById("qcm-module-error"),
    availableQcmModules().some((module) => module.id === qcmModule.value)
      ? ""
      : "Sélectionnez un module validé.",
  );
  check(
    qcmSession,
    document.getElementById("qcm-session-error"),
    availableQcmSessions().some((session) => session.id === qcmSession.value)
      ? ""
      : "Sélectionnez une séance de ce module.",
  );
  check(
    null,
    document.getElementById("qcm-questions-error"),
    qcmQuestions.children.length ? "" : "Ajoutez au moins une question.",
  );
  [...qcmQuestions.children].forEach((question) => {
    const prompt = question.querySelector(".qcm-prompt");
    const points = question.querySelector(".qcm-points");
    check(
      prompt,
      question.querySelector(".qcm-prompt-error"),
      prompt.value.trim() ? "" : "Renseignez l’énoncé de la question.",
    );
    check(
      points,
      question.querySelector(".qcm-points-error"),
      points.value &&
        Number.isFinite(Number(points.value)) &&
        Number(points.value) > 0
        ? ""
        : "Les points doivent être strictement positifs.",
    );
    const answers = [...question.querySelectorAll(".qcm-answer")];
    const texts = answers.map((answer) =>
      normalizeQcmAnswer(answer.querySelector(".qcm-answer-text").value),
    );
    answers.forEach((answer, index) => {
      const message = !texts[index]
        ? "Renseignez cette proposition."
        : texts.some((text, other) => other !== index && text === texts[index])
          ? "Cette proposition existe déjà dans la question."
          : "";
      check(
        answer.querySelector(".qcm-answer-text"),
        answer.querySelector(".qcm-answer-error"),
        message,
      );
    });
    const correctError =
      answers.length < 2
        ? "Ajoutez au moins deux propositions."
        : question.querySelectorAll(".qcm-correct:checked").length === 1
          ? ""
          : "Sélectionnez une bonne réponse pour cette question.";
    check(null, question.querySelector(".qcm-correct-error"), correctError);
    question.querySelectorAll(".qcm-correct").forEach((radio) => {
      if (correctError) radio.setAttribute("aria-invalid", "true");
      else radio.removeAttribute("aria-invalid");
    });
  });
  return valid;
}
// Données locales uniquement ; les noms et contraintes sont à mapper au contrat REST réel.
function collectQcmData() {
  const title = document.getElementById("qcm-title").value.trim();
  return {
    moduleId: qcmModule.value,
    sessionId: qcmSession.value,
    ...(title ? { title } : {}),
    questions: [...qcmQuestions.children].map((question) => {
      const answers = [...question.querySelectorAll(".qcm-answer")];
      return {
        prompt: question.querySelector(".qcm-prompt").value.trim(),
        points: Number(question.querySelector(".qcm-points").value),
        answers: answers.map((answer) =>
          answer.querySelector(".qcm-answer-text").value.trim(),
        ),
        correctAnswerIndex: answers.findIndex(
          (answer) => answer.querySelector(".qcm-correct").checked,
        ),
      };
    }),
  };
}
function qcmChanged() {
  qcmFeedback.hidden = true;
  updateQcmTotal();
  qcmQuestions.querySelectorAll(".qcm-question").forEach((question) => {
    if (question.querySelector(".qcm-correct:checked")) {
      qcmError(null, question.querySelector(".qcm-correct-error"), "");
    }
  });
  if (qcmValidationStarted) validateQcm();
}
qcmModule.addEventListener("change", populateQcmSessions);
qcmForm.addEventListener("input", qcmChanged);
qcmForm.addEventListener("change", qcmChanged);
document.getElementById("qcm-add-question").addEventListener("click", () => {
  addQcmQuestion();
  qcmChanged();
  announceQcm("Question ajoutée.");
});
qcmQuestions.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button || button.disabled) return;
  const question = button.closest(".qcm-question");
  if (button.classList.contains("qcm-add-answer")) addQcmAnswer(question);
  if (button.classList.contains("qcm-remove-answer")) {
    const answer = button.closest(".qcm-answer");
    const wasCorrect = answer.querySelector(".qcm-correct").checked;
    answer.remove();
    numberQcmQuestions();
    question.querySelector(".qcm-add-answer").focus();
    if (wasCorrect) {
      qcmError(
        null,
        question.querySelector(".qcm-correct-error"),
        "La bonne réponse a été supprimée. Sélectionnez-en une nouvelle.",
      );
      announceQcm(
        "La bonne réponse a été supprimée. Sélectionnez-en une nouvelle.",
      );
    }
  }
  if (button.classList.contains("qcm-remove-question")) {
    const dirty =
      [
        ...question.querySelectorAll('textarea, input:not([type="radio"])'),
      ].some((input) => input.value.trim()) ||
      question.querySelector(".qcm-correct:checked");
    if (
      dirty &&
      !window.confirm("Supprimer cette question et les données saisies ?")
    )
      return;
    question.remove();
    numberQcmQuestions();
    document.getElementById("qcm-add-question").focus();
    announceQcm("Question supprimée. La numérotation a été mise à jour.");
  }
  qcmChanged();
});
qcmForm.addEventListener("submit", (event) => {
  event.preventDefault();
  qcmValidationStarted = true;
  if (!validateQcm()) {
    qcmFeedback.textContent =
      "Vérifiez les champs signalés. Vos données sont conservées dans le formulaire.";
    qcmFeedback.hidden = false;
    const firstInvalid = qcmForm.querySelector(
      '[aria-invalid="true"]:not(:disabled)',
    );
    if (firstInvalid) firstInvalid.focus();
    else document.getElementById("qcm-add-question").focus();
    return;
  }
  // collectQcmData() est prêt pour le futur adaptateur ; aucun envoi n’est effectué ici.
  qcmFeedback.textContent =
    "Le formulaire est valide. La création du QCM sera disponible lorsque le backend sera connecté. Aucune donnée n’a été enregistrée.";
  qcmFeedback.hidden = false;
});
setQcmContextData(qcmModuleExamples, qcmSessionExamples);
addQcmQuestion(false);
document.getElementById("qcm-add-question").disabled = false;
document.getElementById("qcm-submit").disabled = false;
