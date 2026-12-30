// Exemples indépendants des autres maquettes. Les scores et corrections sont fournis,
// jamais calculés par cette page. Adapter les noms au futur contrat REST réel.
const qcmResultModuleExamples = [
  { id: "list-javascript", name: "JavaScript", trainerId: "demo-jawad" },
  { id: "list-python", name: "Python", trainerId: "demo-jawad" },
];
const qcmResultSessionExamples = [
  {
    id: "list-session-13",
    title: "Séance 13",
    moduleId: "list-javascript",
    trainerId: "demo-jawad",
  },
  {
    id: "list-session-12",
    title: "Séance 12",
    moduleId: "list-javascript",
    trainerId: "demo-jawad",
  },
  {
    id: "list-session-4",
    title: "Séance 4",
    moduleId: "list-python",
    trainerId: "demo-jawad",
  },
];
const qcmResultLearnerExamples = [
  { id: "demo-amine", fullName: "Amine Moutaki" },
  { id: "demo-yahya", fullName: "Yahya Mouhim" },
  { id: "demo-manal", fullName: "Manal Nessah" },
  { id: "demo-ahid", fullName: "Mohamed Ahid Isselmou" },
];
const qcmResultQuizExamples = [
  {
    id: "quiz-js-1",
    title: "Évaluation – Chapitre 1",
    sessionId: "list-session-13",
    questions: [
      {
        id: "js-1",
        prompt: "Quelle extension utilise un fichier JavaScript ?",
        answers: [".js", ".css", ".html"],
        correctAnswerIndex: 0,
        points: 2,
      },
      {
        id: "js-2",
        prompt:
          "Quelle instruction permet de déclarer une variable réassignable ?",
        answers: ["const", "let", "return"],
        correctAnswerIndex: 1,
        points: 2,
      },
      {
        id: "js-3",
        prompt: "Comment écrire une chaîne de caractères ?",
        answers: [
          "Avec des guillemets",
          "Avec des accolades uniquement",
          "Sans délimiteur",
        ],
        correctAnswerIndex: 0,
        points: 2,
      },
      {
        id: "js-4",
        prompt: "Quelle valeur représente un booléen ?",
        answers: ["42", "true", "Bonjour"],
        correctAnswerIndex: 1,
        points: 1,
      },
      {
        id: "js-5",
        prompt: "Quelle méthode affiche un message dans la console ?",
        answers: ["console.log()", "document.write()", "Math.round()"],
        correctAnswerIndex: 0,
        points: 3,
      },
    ],
  },
  {
    id: "quiz-python-1",
    title: "QCM – Les bases",
    sessionId: "list-session-4",
    questions: [
      {
        id: "py-1",
        prompt: "Quelle extension utilise un fichier Python ?",
        answers: [".py", ".js", ".css"],
        correctAnswerIndex: 0,
        points: 2,
      },
      {
        id: "py-2",
        prompt: "Quelle fonction affiche un message ?",
        answers: ["print()", "console.log()", "echo()"],
        correctAnswerIndex: 0,
        points: 2,
      },
      {
        id: "py-3",
        prompt: "Comment débute un commentaire sur une ligne ?",
        answers: ["#", "//", "<!--"],
        correctAnswerIndex: 0,
        points: 2,
      },
      {
        id: "py-4",
        prompt: "Quelle notation représente une liste ?",
        answers: ["[1, 2, 3]", "{1: 2}", "(1, 2)"],
        correctAnswerIndex: 0,
        points: 2,
      },
      {
        id: "py-5",
        prompt: "Quel mot-clé définit une fonction ?",
        answers: ["def", "function", "func"],
        correctAnswerIndex: 0,
        points: 2,
      },
    ],
  },
];
const qcmResultExamples = [
  {
    id: "result-amine",
    learnerId: "demo-amine",
    qcmId: "quiz-js-1",
    takenAt: "2027-01-05",
    score: 8,
    totalPoints: 10,
    responses: [
      {
        questionId: "js-1",
        selectedAnswerIndex: 0,
        isCorrect: true,
        pointsEarned: 2,
      },
      {
        questionId: "js-2",
        selectedAnswerIndex: 0,
        isCorrect: false,
        pointsEarned: 0,
      },
      {
        questionId: "js-3",
        selectedAnswerIndex: 0,
        isCorrect: true,
        pointsEarned: 2,
      },
      {
        questionId: "js-4",
        selectedAnswerIndex: 1,
        isCorrect: true,
        pointsEarned: 1,
      },
      {
        questionId: "js-5",
        selectedAnswerIndex: 0,
        isCorrect: true,
        pointsEarned: 3,
      },
    ],
  },
  {
    id: "result-yahya",
    learnerId: "demo-yahya",
    qcmId: "quiz-js-1",
    takenAt: "2027-01-05",
    score: 6,
    totalPoints: 10,
    responses: [
      {
        questionId: "js-1",
        selectedAnswerIndex: 0,
        isCorrect: true,
        pointsEarned: 2,
      },
      {
        questionId: "js-2",
        selectedAnswerIndex: 1,
        isCorrect: true,
        pointsEarned: 2,
      },
      {
        questionId: "js-3",
        selectedAnswerIndex: 0,
        isCorrect: true,
        pointsEarned: 2,
      },
      {
        questionId: "js-4",
        selectedAnswerIndex: 0,
        isCorrect: false,
        pointsEarned: 0,
      },
      {
        questionId: "js-5",
        selectedAnswerIndex: 1,
        isCorrect: false,
        pointsEarned: 0,
      },
    ],
  },
  {
    id: "result-manal",
    learnerId: "demo-manal",
    qcmId: "quiz-js-1",
    takenAt: "2027-01-05",
    score: 9,
    totalPoints: 10,
    responses: [
      {
        questionId: "js-1",
        selectedAnswerIndex: 0,
        isCorrect: true,
        pointsEarned: 2,
      },
      {
        questionId: "js-2",
        selectedAnswerIndex: 1,
        isCorrect: true,
        pointsEarned: 2,
      },
      {
        questionId: "js-3",
        selectedAnswerIndex: 0,
        isCorrect: true,
        pointsEarned: 2,
      },
      {
        questionId: "js-4",
        selectedAnswerIndex: 0,
        isCorrect: false,
        pointsEarned: 0,
      },
      {
        questionId: "js-5",
        selectedAnswerIndex: 0,
        isCorrect: true,
        pointsEarned: 3,
      },
    ],
  },
  {
    id: "result-ahid",
    learnerId: "demo-ahid",
    qcmId: "quiz-python-1",
    takenAt: "2027-01-02",
    score: 10,
    totalPoints: 10,
    responses: [
      {
        questionId: "py-1",
        selectedAnswerIndex: 0,
        isCorrect: true,
        pointsEarned: 2,
      },
      {
        questionId: "py-2",
        selectedAnswerIndex: 0,
        isCorrect: true,
        pointsEarned: 2,
      },
      {
        questionId: "py-3",
        selectedAnswerIndex: 0,
        isCorrect: true,
        pointsEarned: 2,
      },
      {
        questionId: "py-4",
        selectedAnswerIndex: 0,
        isCorrect: true,
        pointsEarned: 2,
      },
      {
        questionId: "py-5",
        selectedAnswerIndex: 0,
        isCorrect: true,
        pointsEarned: 2,
      },
    ],
  },
];
let qcmResultsTrainerId = "demo-jawad";
let qcmResultRecords = [];
let qcmResultModules = new Map();
let qcmResultSessions = new Map();
let qcmResultQuizzes = new Map();
let qcmResultLearners = new Map();
let currentQcmResultPage = 1;
const qcmResultsPerPage = 10;
const qcmResultFilters = document.getElementById("qcm-results-filters");
const qcmResultSearch = document.getElementById("qcm-results-search");
const qcmResultModule = document.getElementById("qcm-results-module");
const qcmResultSession = document.getElementById("qcm-results-session");
const qcmResultQuiz = document.getElementById("qcm-results-quiz");
const qcmResultBody = document.getElementById("trainer-qcm-results-list");
const qcmResultPrevious = document.getElementById("qcm-results-previous");
const qcmResultNext = document.getElementById("qcm-results-next");
const qcmResultDialog = document.getElementById("qcm-result-dialog");
let qcmResultOpener = null;

function ownedQcmResultSessions() {
  return [...qcmResultSessions.values()].filter(
    (session) =>
      session.trainerId === qcmResultsTrainerId &&
      qcmResultModules.get(session.moduleId)?.trainerId === qcmResultsTrainerId,
  );
}
function ownedQcmResultQuizzes() {
  const sessions = new Set(
    ownedQcmResultSessions().map((session) => session.id),
  );
  return [...qcmResultQuizzes.values()].filter((quiz) =>
    sessions.has(quiz.sessionId),
  );
}
function ownedQcmResults() {
  const quizzes = new Set(ownedQcmResultQuizzes().map((quiz) => quiz.id));
  return qcmResultRecords.filter(
    (result) =>
      quizzes.has(result.qcmId) && qcmResultLearners.has(result.learnerId),
  );
}
function normalizeQcmResultSearch(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr");
}
function qcmResultDate(value) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value))
    return value.split("-").reverse().join("/");
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("fr-FR").format(date);
}
function qcmResultPoints(value) {
  return typeof value === "number" && Number.isFinite(value)
    ? new Intl.NumberFormat("fr", { maximumFractionDigits: 10 }).format(value)
    : "—";
}
function qcmResultScore(result) {
  return `${qcmResultPoints(result.score)} / ${qcmResultPoints(result.totalPoints)}`;
}
function populateQcmResultSelect(select, label, records, text) {
  const previous = select.value;
  select.replaceChildren(new Option(label, ""));
  records.forEach((record) => select.add(new Option(text(record), record.id)));
  if (records.some((record) => record.id === previous)) select.value = previous;
}
function populateQcmResultQuizzes() {
  const quizzes = ownedQcmResultQuizzes().filter((quiz) => {
    const session = qcmResultSessions.get(quiz.sessionId);
    return (
      (!qcmResultModule.value || session.moduleId === qcmResultModule.value) &&
      (!qcmResultSession.value || session.id === qcmResultSession.value)
    );
  });
  populateQcmResultSelect(qcmResultQuiz, "Tous les QCM", quizzes, (quiz) =>
    qcmResultSession.value
      ? quiz.title
      : `${quiz.title} — ${qcmResultSessions.get(quiz.sessionId).title}`,
  );
}
function populateQcmResultSessions() {
  const sessions = ownedQcmResultSessions().filter(
    (session) =>
      !qcmResultModule.value || session.moduleId === qcmResultModule.value,
  );
  populateQcmResultSelect(
    qcmResultSession,
    "Toutes les séances",
    sessions,
    (session) => session.title,
  );
  populateQcmResultQuizzes();
}
function populateQcmResultModules() {
  const moduleIds = new Set(
    ownedQcmResultSessions().map((session) => session.moduleId),
  );
  populateQcmResultSelect(
    qcmResultModule,
    "Tous les modules",
    [...moduleIds].map((id) => qcmResultModules.get(id)),
    (module) => module.name,
  );
  populateQcmResultSessions();
}
function filteredQcmResults() {
  const query = normalizeQcmResultSearch(qcmResultSearch.value.trim());
  return ownedQcmResults().filter((result) => {
    const quiz = qcmResultQuizzes.get(result.qcmId);
    const session = qcmResultSessions.get(quiz.sessionId);
    return (
      normalizeQcmResultSearch(
        qcmResultLearners.get(result.learnerId).fullName,
      ).includes(query) &&
      (!qcmResultModule.value || session.moduleId === qcmResultModule.value) &&
      (!qcmResultSession.value || session.id === qcmResultSession.value) &&
      (!qcmResultQuiz.value || quiz.id === qcmResultQuiz.value)
    );
  });
}
function createQcmResultRow(result, number) {
  const quiz = qcmResultQuizzes.get(result.qcmId);
  const session = qcmResultSessions.get(quiz.sessionId);
  const learner = qcmResultLearners.get(result.learnerId);
  const row = document.createElement("tr");
  row.dataset.resultId = result.id;
  row.insertCell().textContent = String(number);
  const name = document.createElement("th");
  name.scope = "row";
  name.textContent = learner.fullName;
  row.append(name);
  row.insertCell().textContent = qcmResultModules.get(session.moduleId).name;
  row.insertCell().textContent = quiz.title;
  const time = document.createElement("time");
  time.dateTime = result.takenAt;
  const calendar = document.createElement("i");
  calendar.className = "fa-regular fa-calendar";
  calendar.setAttribute("aria-hidden", "true");
  time.append(calendar, document.createTextNode(qcmResultDate(result.takenAt)));
  row.insertCell().append(time);
  const score = document.createElement("span");
  score.className = "qcm-result-score"; // Teinte identique : aucun seuil de réussite inventé.
  score.textContent = qcmResultScore(result);
  row.insertCell().append(score);
  const actions = document.createElement("div");
  actions.className = "dashboard-table-actions";
  const view = document.createElement("button");
  view.type = "button";
  view.className = "dashboard-icon-action";
  view.title = "Consulter les réponses";
  view.setAttribute(
    "aria-label",
    `Consulter les réponses de ${learner.fullName} — ${quiz.title}`,
  );
  view.setAttribute("aria-haspopup", "dialog");
  view.setAttribute("aria-controls", "qcm-result-dialog");
  view.dataset.resultId = result.id;
  const eye = document.createElement("i");
  eye.className = "fa-regular fa-eye";
  eye.setAttribute("aria-hidden", "true");
  view.append(eye);
  actions.append(view);
  row.insertCell().append(actions);
  return row;
}
function renderQcmResults() {
  const owned = ownedQcmResults();
  const filtered = filteredQcmResults();
  const pages = Math.max(1, Math.ceil(filtered.length / qcmResultsPerPage));
  currentQcmResultPage = Math.min(Math.max(1, currentQcmResultPage), pages);
  const start = (currentQcmResultPage - 1) * qcmResultsPerPage;
  const visible = filtered.slice(start, start + qcmResultsPerPage);
  qcmResultBody.replaceChildren(
    ...visible.map((result, index) =>
      createQcmResultRow(result, start + index + 1),
    ),
  );
  document.getElementById("qcm-results-table-scroll").hidden = !filtered.length;
  document.getElementById("qcm-results-no-results").hidden =
    !owned.length || filtered.length > 0;
  document.getElementById("qcm-results-empty").hidden = owned.length > 0;
  document.getElementById("qcm-results-pagination-row").hidden = !owned.length;
  qcmResultFilters.hidden = !owned.length;
  const first = filtered.length ? start + 1 : 0;
  const last = filtered.length ? start + visible.length : 0;
  document.getElementById("qcm-results-count").textContent =
    `Affichage de ${first} à ${last} sur ${filtered.length} ${filtered.length === 1 ? "résultat" : "résultats"}`;
  const page = document.getElementById("qcm-results-current-page");
  page.textContent = String(currentQcmResultPage);
  page.setAttribute("aria-label", `Page ${currentQcmResultPage}`);
  qcmResultPrevious.disabled = currentQcmResultPage === 1;
  qcmResultNext.disabled = currentQcmResultPage === pages;
}
function appendQcmDetail(parent, label, value) {
  const line = document.createElement("p");
  const title = document.createElement("strong");
  title.textContent = `${label} : `;
  line.append(title, document.createTextNode(value));
  parent.append(line);
}
function showQcmResult(resultId, opener) {
  // Vérification locale des relations ; l’API devra appliquer les autorisations réelles.
  const result = ownedQcmResults().find((record) => record.id === resultId);
  if (!result) return;
  const learner = qcmResultLearners.get(result.learnerId);
  const quiz = qcmResultQuizzes.get(result.qcmId);
  const session = qcmResultSessions.get(quiz.sessionId);
  const summary = document.getElementById("qcm-result-summary");
  summary.replaceChildren();
  for (const [label, value] of [
    ["Apprenant", learner.fullName],
    ["QCM", quiz.title],
    ["Module", qcmResultModules.get(session.moduleId).name],
    ["Séance", session.title],
    ["Date de passage", qcmResultDate(result.takenAt)],
    ["Score total", qcmResultScore(result)],
  ]) {
    const group = document.createElement("div");
    const term = document.createElement("dt");
    term.textContent = label;
    const description = document.createElement("dd");
    description.textContent = value;
    group.append(term, description);
    summary.append(group);
  }
  const answers = document.getElementById("qcm-result-answers");
  answers.replaceChildren();
  (quiz.questions || []).forEach((question, index) => {
    const response = (result.responses || []).find(
      (entry) => entry.questionId === question.id,
    );
    const item = document.createElement("li");
    item.className = "qcm-result-answer";
    const heading = document.createElement("h3");
    heading.textContent = `${index + 1}. ${question.prompt}`;
    item.append(heading);
    const selected = response?.selectedAnswerIndex;
    appendQcmDetail(
      item,
      "Réponse de l’apprenant",
      Number.isInteger(selected) && question.answers[selected] !== undefined
        ? question.answers[selected]
        : "Aucune réponse renseignée",
    );
    appendQcmDetail(
      item,
      "Bonne réponse",
      question.answers[question.correctAnswerIndex] ??
        "Correction non disponible",
    );
    appendQcmDetail(
      item,
      "Points obtenus",
      `${qcmResultPoints(response?.pointsEarned)} / ${qcmResultPoints(question.points)}`,
    );
    const correction = document.createElement("span");
    correction.className = "qcm-answer-correction";
    // L’indicateur est fourni par la correction, sans comparaison ni recalcul local.
    correction.textContent = "Correction non disponible";
    if (typeof response?.isCorrect === "boolean") {
      correction.classList.add(
        response.isCorrect
          ? "qcm-answer-correction--correct"
          : "qcm-answer-correction--incorrect",
      );
      correction.textContent = response.isCorrect
        ? "Réponse correcte"
        : "Réponse incorrecte";
    }
    item.append(correction);
    answers.append(item);
  });
  if (!quiz.questions?.length) {
    const empty = document.createElement("li");
    empty.textContent = "Le détail des questions n’est pas disponible.";
    answers.append(empty);
  }
  qcmResultOpener = opener || null;
  qcmResultDialog.showModal();
  qcmResultDialog.scrollTop = 0;
}
function setTrainerQcmResultsData(records, options = {}) {
  if (qcmResultDialog.open) qcmResultDialog.close();
  qcmResultRecords = Array.isArray(records) ? records : [];
  if (typeof options.trainerId === "string")
    qcmResultsTrainerId = options.trainerId;
  for (const [key, assign] of [
    [
      "modules",
      (map) => {
        qcmResultModules = map;
      },
    ],
    [
      "sessions",
      (map) => {
        qcmResultSessions = map;
      },
    ],
    [
      "qcms",
      (map) => {
        qcmResultQuizzes = map;
      },
    ],
    [
      "learners",
      (map) => {
        qcmResultLearners = map;
      },
    ],
  ])
    if (Array.isArray(options[key]))
      assign(new Map(options[key].map((record) => [record.id, record])));
  currentQcmResultPage = 1;
  populateQcmResultModules();
  renderQcmResults();
}
function filterQcmResults() {
  currentQcmResultPage = 1;
  renderQcmResults();
}
qcmResultSearch.addEventListener("input", filterQcmResults);
qcmResultModule.addEventListener("change", () => {
  populateQcmResultSessions();
  filterQcmResults();
});
qcmResultSession.addEventListener("change", () => {
  populateQcmResultQuizzes();
  filterQcmResults();
});
qcmResultQuiz.addEventListener("change", filterQcmResults);
qcmResultFilters.addEventListener("submit", (event) => {
  event.preventDefault();
  filterQcmResults();
});
qcmResultPrevious.addEventListener("click", () => {
  currentQcmResultPage -= 1;
  renderQcmResults();
});
qcmResultNext.addEventListener("click", () => {
  currentQcmResultPage += 1;
  renderQcmResults();
});
qcmResultBody.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-result-id]");
  if (button) showQcmResult(button.dataset.resultId, button);
});
document
  .getElementById("qcm-result-close")
  .addEventListener("click", () => qcmResultDialog.close());
qcmResultDialog.addEventListener("close", () => {
  if (qcmResultOpener?.isConnected) qcmResultOpener.focus();
  else if (!qcmResultSearch.disabled && !qcmResultFilters.hidden)
    qcmResultSearch.focus();
  qcmResultOpener = null;
});
// Le détail est en lecture seule : Fermer est son unique commande au clavier.
qcmResultDialog.addEventListener("keydown", (event) => {
  if (event.key === "Tab") {
    event.preventDefault();
    document.getElementById("qcm-result-close").focus();
  }
});
setTrainerQcmResultsData(qcmResultExamples, {
  modules: qcmResultModuleExamples,
  sessions: qcmResultSessionExamples,
  qcms: qcmResultQuizExamples,
  learners: qcmResultLearnerExamples,
});
[qcmResultSearch, qcmResultModule, qcmResultSession, qcmResultQuiz].forEach(
  (field) => {
    field.disabled = false;
  },
);
