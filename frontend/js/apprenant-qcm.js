// Une tentative locale ; historique temporaire après confirmation. En mode réel, seul le serveur corrige.
let learnerQuiz = null;
let learnerQuizContext = null;
let learnerQuizQuestionIndex = 0;
let learnerQuizAnswers = new Map();
let learnerQuizStatus = "unavailable";
let learnerQuizDemo = false;
let learnerQuizDemoCorrection = null;
let learnerQuizSubmit = null;
let learnerQuizAttemptId = null;
const quizContent = document.getElementById("learner-qcm-content");
const quizUnavailable = document.getElementById("learner-qcm-unavailable");
const quizAttempt = document.getElementById("learner-qcm-attempt");
const quizAnswers = document.getElementById("learner-qcm-answers");
const quizNavigation = document.getElementById("learner-qcm-navigation");
const quizConfirm = document.getElementById("learner-qcm-confirm-dialog");
const quizFinish = document.getElementById("learner-qcm-finish");
const quizPrevious = document.getElementById("learner-qcm-previous");
const quizNext = document.getElementById("learner-qcm-next");
const quizConfirmSubmit = document.getElementById("learner-qcm-confirm-submit");

function formatLearnerQuizNumber(value) {
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(
    value,
  );
}
function learnerQuizTotalPoints() {
  return Number(
    learnerQuiz.questions
      .reduce((sum, question) => sum + question.points, 0)
      .toFixed(10),
  );
}
function selectedLearnerQuizAnswer(question) {
  const selected = learnerQuizAnswers.get(question.id);
  return Number.isInteger(selected) &&
    selected >= 0 &&
    selected < question.answers.length
    ? selected
    : null;
}
function answeredLearnerQuizCount() {
  return learnerQuiz.questions.filter(
    (question) => selectedLearnerQuizAnswer(question) !== null,
  ).length;
}
function learnerQuizCanSubmit() {
  return (
    learnerQuizStatus === "answering" &&
    (learnerQuizDemo
      ? Boolean(learnerQuizDemoCorrection)
      : typeof learnerQuizSubmit === "function")
  );
}
function renderLearnerQuizProgress() {
  const count = answeredLearnerQuizCount(),
    total = learnerQuiz.questions.length;
  document.getElementById("learner-qcm-progress").max = total;
  document.getElementById("learner-qcm-progress").value = count;
  document.getElementById("learner-qcm-progress-percent").textContent =
    `${formatLearnerQuizNumber((count / total) * 100)} %`;
  document.getElementById("learner-qcm-progress-count").textContent =
    `${count} / ${total} questions répondues`;
  [...quizNavigation.querySelectorAll("button")].forEach((button, index) => {
    const answered =
      selectedLearnerQuizAnswer(learnerQuiz.questions[index]) !== null;
    button.dataset.answered = String(answered);
    button.disabled = learnerQuizStatus !== "answering";
    button.setAttribute(
      "aria-label",
      `Question ${index + 1}, ${answered ? "répondue" : "non répondue"}`,
    );
    if (index === learnerQuizQuestionIndex)
      button.setAttribute("aria-current", "step");
    else button.removeAttribute("aria-current");
  });
  quizPrevious.disabled =
    learnerQuizStatus !== "answering" || learnerQuizQuestionIndex === 0;
  quizNext.disabled =
    learnerQuizStatus !== "answering" || learnerQuizQuestionIndex === total - 1;
  quizFinish.disabled = !learnerQuizCanSubmit();
  document.getElementById("learner-qcm-submit-help").textContent =
    !learnerQuizDemo && !learnerQuizSubmit
      ? "La soumission nécessite une connexion autorisée au backend."
      : "";
}
function renderLearnerQuizQuestion(focus = false) {
  const question = learnerQuiz.questions[learnerQuizQuestionIndex];
  document.getElementById("learner-qcm-question-number").textContent =
    `Question ${learnerQuizQuestionIndex + 1} sur ${learnerQuiz.questions.length}`;
  document.getElementById("learner-qcm-question-points").textContent =
    `${formatLearnerQuizNumber(question.points)} ${question.points === 1 ? "point" : "points"}`;
  document.getElementById("learner-qcm-prompt").textContent = question.prompt;
  quizAnswers.replaceChildren();
  question.answers.forEach((answer, index) => {
    const label = document.createElement("label");
    label.className = "learner-qcm-answer";
    label.dataset.selected = String(
      selectedLearnerQuizAnswer(question) === index,
    );
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = `learner-qcm-question-${learnerQuizQuestionIndex}`;
    radio.value = String(index);
    radio.checked = selectedLearnerQuizAnswer(question) === index;
    radio.disabled = learnerQuizStatus !== "answering";
    const text = document.createElement("span");
    text.textContent = answer;
    label.append(radio, text);
    quizAnswers.append(label);
  });
  renderLearnerQuizProgress();
  if (focus) document.getElementById("learner-qcm-question-number").focus();
}
function navigateLearnerQuiz(index) {
  if (
    learnerQuizStatus !== "answering" ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= learnerQuiz.questions.length
  )
    return;
  learnerQuizQuestionIndex = index;
  renderLearnerQuizQuestion(true);
}
function collectLearnerQcmAttemptData() {
  if (!learnerQuiz || !learnerQuizContext) return null;
  return {
    qcmId: learnerQuiz.id,
    enrollmentId: learnerQuizContext.enrollment.id,
    sessionId: learnerQuiz.sessionId,
    answers: learnerQuiz.questions.map((question, index) => ({
      questionId: question.id,
      questionIndex: index,
      selectedAnswerIndex: selectedLearnerQuizAnswer(question),
    })),
  };
}
function gradeLearnerQcmDemo() {
  let correctCount = 0,
    incorrectCount = 0,
    unansweredCount = 0,
    score = 0;
  const questions = [];
  learnerQuiz.questions.forEach((question) => {
    const selected = selectedLearnerQuizAnswer(question);
    const correct = learnerQuizDemoCorrection.get(question.id);
    questions.push({
      id: question.id,
      prompt: question.prompt,
      selectedAnswer: selected === null ? null : question.answers[selected],
      correctAnswer: question.answers[correct],
      points: question.points,
      pointsEarned: selected === correct ? question.points : 0,
      isCorrect: selected === null ? null : selected === correct,
    });
    if (selected === null) unansweredCount += 1;
    else if (selected === learnerQuizDemoCorrection.get(question.id)) {
      correctCount += 1;
      score += question.points;
    } else incorrectCount += 1;
  });
  return {
    correctCount,
    incorrectCount,
    unansweredCount,
    score: Number(score.toFixed(10)),
    totalPoints: learnerQuizTotalPoints(),
    questions,
  };
}
function validateLearnerQcmResult(result) {
  if (!result) return false;
  const counts = [
    result.correctCount,
    result.incorrectCount,
    result.unansweredCount,
  ];
  return (
    counts.every((count) => Number.isInteger(count) && count >= 0) &&
    counts.reduce((sum, count) => sum + count, 0) ===
      learnerQuiz.questions.length &&
    typeof result.score === "number" &&
    Number.isFinite(result.score) &&
    result.score >= 0 &&
    typeof result.totalPoints === "number" &&
    Number.isFinite(result.totalPoints) &&
    result.totalPoints > 0 &&
    result.score <= result.totalPoints
  );
}
function displayLearnerQcmResult(result) {
  learnerQuizStatus = "submitted";
  renderLearnerQuizQuestion();
  quizAttempt.hidden = true;
  quizConfirm.close();
  const resultSection = document.getElementById("learner-qcm-result");
  resultSection.hidden = false;
  document.getElementById("learner-qcm-result-name").textContent =
    learnerQuiz.title;
  const summary = document.getElementById("learner-qcm-result-summary");
  summary.replaceChildren();
  for (const [label, value] of [
    ["Bonnes réponses", String(result.correctCount)],
    ["Mauvaises réponses", String(result.incorrectCount)],
    ["Questions non répondues", String(result.unansweredCount)],
    [
      "Score obtenu",
      `${formatLearnerQuizNumber(result.score)} / ${formatLearnerQuizNumber(result.totalPoints)}`,
    ],
    [
      "Pourcentage de réussite",
      `${formatLearnerQuizNumber((result.score / result.totalPoints) * 100)} %`,
    ],
  ]) {
    const group = document.createElement("div"),
      term = document.createElement("dt"),
      detail = document.createElement("dd");
    term.textContent = label;
    detail.textContent = value;
    group.append(term, detail);
    summary.append(group);
  }
  let note =
    "Résultat fourni par le backend après correction. Les réponses sont verrouillées.";
  if (learnerQuizDemo) {
    const saved = window.CFPLearnerQcmResults.appendDemo({
      id: learnerQuizAttemptId,
      learnerId: learnerQuizContext.enrollment.learnerId,
      enrollmentId: learnerQuizContext.enrollment.id,
      qcmId: learnerQuiz.id,
      sessionId: learnerQuiz.sessionId,
      moduleId: learnerQuizContext.module.id,
      moduleName: learnerQuizContext.module.name,
      qcmTitle: learnerQuiz.title,
      submittedAt: new Date().toISOString(),
      score: result.score,
      totalPoints: result.totalPoints,
      questions: result.questions,
    });
    note = saved
      ? "Résultat de démonstration conservé dans l’historique de cet onglet. Aucun enregistrement serveur."
      : window.CFPLearnerQcmResults.getWarning();
  }
  document.getElementById("learner-qcm-result-note").textContent = note;
  document.getElementById("learner-qcm-result-title").focus();
}
async function submitLearnerQcmAttempt() {
  if (!learnerQuizCanSubmit() || !quizConfirm.open) return;
  learnerQuizStatus = "submitting";
  quizConfirmSubmit.disabled = true;
  document.getElementById("learner-qcm-continue").disabled = true;
  document.getElementById("learner-qcm-confirm-x").disabled = true;
  const feedback = document.getElementById("learner-qcm-confirm-error");
  feedback.hidden = false;
  feedback.textContent = "Soumission en cours…";
  renderLearnerQuizQuestion();
  try {
    const result = learnerQuizDemo
      ? gradeLearnerQcmDemo()
      : await learnerQuizSubmit(collectLearnerQcmAttemptData());
    if (!validateLearnerQcmResult(result)) throw new Error("invalid-result");
    feedback.hidden = true;
    displayLearnerQcmResult(result);
  } catch {
    learnerQuizStatus = "answering";
    feedback.textContent =
      "La soumission n’a pas pu être confirmée. Vos réponses sont conservées dans cet écran.";
    feedback.hidden = false;
    renderLearnerQuizQuestion();
  } finally {
    quizConfirmSubmit.disabled = learnerQuizStatus !== "answering";
    document.getElementById("learner-qcm-continue").disabled = false;
    document.getElementById("learner-qcm-confirm-x").disabled = false;
  }
}
function showLearnerQcmConfirmation() {
  if (!learnerQuizCanSubmit()) return;
  const count = answeredLearnerQuizCount(),
    missing = learnerQuiz.questions.length - count;
  document.getElementById("learner-qcm-confirm-summary").textContent =
    `${count} question(s) répondue(s) et ${missing} question(s) non répondue(s).`;
  document.getElementById("learner-qcm-confirm-error").hidden = true;
  quizConfirmSubmit.disabled = false;
  quizConfirm.showModal();
}
function setLearnerQcmData(source, options = {}) {
  if (learnerQuizStatus === "submitted" || learnerQuizStatus === "submitting")
    return false;
  if (quizConfirm.open) quizConfirm.close();
  const enrollment = options.enrollment,
    session = options.session,
    module = options.module,
    access = options.access;
  const allowed =
    source &&
    enrollment &&
    session &&
    module &&
    access &&
    typeof options.learnerId === "string" &&
    enrollment.learnerId === options.learnerId &&
    enrollment.sessionId === session.id &&
    source.sessionId === session.id &&
    source.moduleId === module.id &&
    session.moduleId === module.id &&
    access.id === source.id &&
    access.sessionId === session.id &&
    access.moduleId === module.id &&
    access.accessible === true;
  const text = (value) => (typeof value === "string" ? value : "");
  const questions = (
    Array.isArray(source?.questions) ? source.questions : []
  ).map((question, index) => ({
    id: text(question.id) || `question-${index + 1}`,
    prompt: text(question.prompt),
    answers: Array.isArray(question.answers) ? question.answers.map(text) : [],
    points: question.points,
  }));
  const valid =
    questions.length > 0 &&
    new Set(questions.map((question) => question.id)).size ===
      questions.length &&
    questions.every(
      (question) =>
        question.prompt.trim() &&
        question.answers.length >= 2 &&
        question.answers.every((answer) => answer.trim()) &&
        typeof question.points === "number" &&
        Number.isFinite(question.points) &&
        question.points > 0,
    );
  if (
    !allowed ||
    !valid ||
    !Number.isFinite(questions.reduce((sum, q) => sum + q.points, 0))
  ) {
    learnerQuizStatus = "unavailable";
    learnerQuiz = null;
    learnerQuizContext = null;
    learnerQuizAnswers = new Map();
    quizContent.hidden = true;
    quizUnavailable.hidden = false;
    return false;
  }
  // Liste blanche : aucune correction ou métadonnée privée n’est conservée dans le QCM public.
  learnerQuiz = {
    id: text(source.id),
    moduleId: text(source.moduleId),
    sessionId: text(source.sessionId),
    title: text(source.title) || "QCM",
    questions,
  };
  learnerQuizContext = {
    enrollment: {
      id: text(enrollment.id),
      learnerId: text(enrollment.learnerId),
      sessionId: text(enrollment.sessionId),
    },
    module: { id: text(module.id), name: text(module.name) },
  };
  learnerQuizDemo = options.demo === true;
  learnerQuizAttemptId = window.CFPLearnerQcmResults.newAttemptId();
  learnerQuizDemoCorrection = null;
  if (
    learnerQuizDemo &&
    questions.every(
      (question) =>
        Number.isInteger(options.demoCorrection?.[question.id]) &&
        options.demoCorrection[question.id] >= 0 &&
        options.demoCorrection[question.id] < question.answers.length,
    )
  )
    learnerQuizDemoCorrection = new Map(
      questions.map((question) => [
        question.id,
        options.demoCorrection[question.id],
      ]),
    );
  learnerQuizSubmit =
    typeof options.submitAttempt === "function" ? options.submitAttempt : null;
  learnerQuizAnswers = new Map();
  learnerQuizQuestionIndex = 0;
  learnerQuizStatus = "answering";
  quizUnavailable.hidden = true;
  quizContent.hidden = false;
  quizAttempt.hidden = false;
  document.getElementById("learner-qcm-result").hidden = true;
  document.getElementById("learner-qcm-title").textContent = learnerQuiz.title;
  document.getElementById("learner-qcm-module").textContent = text(module.name);
  document.getElementById("learner-qcm-question-count").textContent = String(
    questions.length,
  );
  document.getElementById("learner-qcm-total-points").textContent =
    formatLearnerQuizNumber(learnerQuizTotalPoints());
  document.getElementById("learner-qcm-demo").hidden = !learnerQuizDemo;
  const back = new URL("inscriptions.html", document.baseURI);
  back.searchParams.set("inscription", enrollment.id);
  document.getElementById("learner-qcm-session-back").href = back.href;
  quizNavigation.replaceChildren();
  questions.forEach((question, index) => {
    const item = document.createElement("li"),
      button = document.createElement("button");
    button.type = "button";
    button.dataset.questionIndex = String(index);
    button.textContent = String(index + 1);
    item.append(button);
    quizNavigation.append(item);
  });
  renderLearnerQuizQuestion();
  return true;
}
quizAnswers.addEventListener("change", (event) => {
  if (
    learnerQuizStatus !== "answering" ||
    !event.target.matches('input[type="radio"]')
  )
    return;
  const question = learnerQuiz.questions[learnerQuizQuestionIndex],
    value = Number(event.target.value);
  if (!Number.isInteger(value) || value < 0 || value >= question.answers.length)
    return;
  learnerQuizAnswers.set(question.id, value);
  [...quizAnswers.children].forEach((label, index) => {
    label.dataset.selected = String(index === value);
  });
  renderLearnerQuizProgress();
});
quizPrevious.addEventListener("click", () =>
  navigateLearnerQuiz(learnerQuizQuestionIndex - 1),
);
quizNext.addEventListener("click", () =>
  navigateLearnerQuiz(learnerQuizQuestionIndex + 1),
);
quizNavigation.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-question-index]");
  if (button && !button.disabled)
    navigateLearnerQuiz(Number(button.dataset.questionIndex));
});
quizFinish.addEventListener("click", showLearnerQcmConfirmation);
quizConfirmSubmit.addEventListener("click", submitLearnerQcmAttempt);
for (const id of ["learner-qcm-continue", "learner-qcm-confirm-x"])
  document.getElementById(id).addEventListener("click", () => {
    if (learnerQuizStatus === "answering") quizConfirm.close();
  });
quizConfirm.addEventListener("cancel", (event) => {
  if (learnerQuizStatus === "submitting") event.preventDefault();
});
quizConfirm.addEventListener("close", () => {
  if (learnerQuizStatus === "answering") quizFinish.focus();
});
quizConfirm.addEventListener("keydown", (event) => {
  if (event.key !== "Tab") return;
  const buttons = [...quizConfirm.querySelectorAll("button:not(:disabled)")];
  if (!buttons.length) {
    event.preventDefault();
    return;
  }
  const first = buttons[0],
    last = buttons.at(-1);
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});
const learnerQcmParams = new URLSearchParams(location.search);
const learnerQcmSource = learnerQcmExamples.find(
  (quiz) => quiz.id === learnerQcmParams.get("qcm"),
);
const learnerQcmEnrollment = learnerEnrollmentExamples.find(
  (enrollment) =>
    enrollment.id === learnerQcmParams.get("inscription") &&
    enrollment.learnerId === learnerEnrollmentContextExample.learnerId,
);
const learnerQcmSession = learnerEnrollmentSessionExamples.find(
  (session) => session.id === learnerQcmEnrollment?.sessionId,
);
setLearnerQcmData(learnerQcmSource, {
  learnerId: learnerEnrollmentContextExample.learnerId,
  enrollment: learnerQcmEnrollment,
  session: learnerQcmSession,
  module: learnerEnrollmentModuleExamples.find(
    (module) => module.id === learnerQcmSession?.moduleId,
  ),
  access: learnerEnrollmentQcmExamples.find(
    (quiz) => quiz.id === learnerQcmSource?.id,
  ),
  demo: true,
  demoCorrection: learnerQcmDemoCorrections[learnerQcmSource?.id],
});
