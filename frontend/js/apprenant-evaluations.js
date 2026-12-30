// Données d'affichage reçues ultérieurement après Fetch autorisé, sans API inventée.
const evaluationStore = window.CFPLearnerEvaluations;
const evaluationSchedule = window.CFPLearnerSessions;
const evaluationDialog = document.getElementById("evaluation-dialog");
const evaluationForm = document.getElementById("evaluation-form");
const evaluationSearch = document.getElementById("evaluations-search");
const evaluationModuleFilter = document.getElementById("evaluations-module");
const evaluationStateFilter = document.getElementById("evaluations-state");
const evaluationRows = document.getElementById("evaluations-rows");
const evaluationSubmit = document.getElementById("evaluation-submit");
const evaluationNumber = new Intl.NumberFormat("fr-FR", {
  maximumFractionDigits: 2,
});
let evaluationContext = {
  learnerId: "",
  timeZone: "Africa/Casablanca",
  clockOffset: 0,
  demo: false,
};
let evaluationRecords = [],
  evaluationEnrollments = [],
  evaluationParticipations = [];
let evaluationSessions = new Map(),
  evaluationModules = new Map(),
  evaluationTrainers = new Map();
let evaluationPage = 1,
  evaluationSessionId = null,
  evaluationOpener = null,
  evaluationSubmitting = false;
let evaluationSignature = "";
const evaluationPageSize = 5;
const evaluationFold = (text) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr");
function evaluationNow() {
  return Date.now() + evaluationContext.clockOffset;
}
function canEvaluateSession(learnerId, sessionId) {
  const session = evaluationSessions.get(sessionId);
  return Boolean(
    session &&
    evaluationModules.has(session.moduleId) &&
    evaluationTrainers.has(session.trainerId) &&
    evaluationEnrollments.some(
      (e) => e.learnerId === learnerId && e.sessionId === sessionId,
    ) &&
    evaluationParticipations.some(
      (p) =>
        p.learnerId === learnerId &&
        p.sessionId === sessionId &&
        p.participated === true,
    ) &&
    evaluationSchedule.state(
      session,
      evaluationContext.timeZone,
      evaluationNow(),
    ) === "completed",
  );
}
function existingLearnerEvaluation(sessionId) {
  return evaluationRecords.find(
    (record) =>
      record.learnerId === evaluationContext.learnerId &&
      record.sessionId === sessionId,
  );
}
function eligibleEvaluationSessions() {
  return [...evaluationSessions.values()]
    .filter((session) =>
      canEvaluateSession(evaluationContext.learnerId, session.id),
    )
    .sort(
      (a, b) =>
        evaluationSchedule.startInstant(b, evaluationContext.timeZone) -
        evaluationSchedule.startInstant(a, evaluationContext.timeZone),
    );
}
// Moyenne reçue par une séance, calculée depuis les évaluations autorisées disponibles.
// En production, fournir toutes les notes autorisées ou le calcul serveur correspondant.
function getLearnerSessionEvaluationAverage(sessionId) {
  const ratings = evaluationRecords.filter(
    (record) =>
      record.sessionId === sessionId &&
      canEvaluateSession(record.learnerId, sessionId),
  );
  return {
    count: ratings.length,
    average: ratings.length
      ? ratings.reduce((sum, record) => sum + record.rating, 0) / ratings.length
      : null,
  };
}
function evaluationDate(session) {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: evaluationContext.timeZone,
  }).format(
    new Date(
      evaluationSchedule.startInstant(session, evaluationContext.timeZone),
    ),
  );
}
function evaluationStars(rating) {
  const span = document.createElement("span");
  span.className = "evaluation-stars-display";
  span.setAttribute("role", "img");
  span.setAttribute("aria-label", `${rating} sur 5 étoiles`);
  for (let i = 1; i <= 5; i++) {
    const icon = document.createElement("i");
    icon.className = `fa-${i <= rating ? "solid" : "regular"} fa-star`;
    icon.setAttribute("aria-hidden", "true");
    span.append(icon);
  }
  return span;
}
function evaluationCell(row, text, tag = "td") {
  const cell = document.createElement(tag);
  if (tag === "th") cell.scope = "row";
  cell.textContent = text;
  row.append(cell);
  return cell;
}
function updateEvaluationStats(sessions) {
  const rated = sessions
    .map((session) => existingLearnerEvaluation(session.id))
    .filter(Boolean);
  document.getElementById("evaluations-average").textContent = rated.length
    ? `${evaluationNumber.format(rated.reduce((sum, r) => sum + r.rating, 0) / rated.length)} / 5`
    : "—";
  document.getElementById("evaluations-done").textContent = String(
    rated.length,
  );
  document.getElementById("evaluations-pending").textContent = String(
    sessions.length - rated.length,
  );
}
function populateEvaluationModules(sessions) {
  const previous = evaluationModuleFilter.value;
  evaluationModuleFilter.replaceChildren(new Option("Tous les modules", ""));
  new Map(
    sessions.map((session) => [
      session.moduleId,
      evaluationModules.get(session.moduleId).name,
    ]),
  ).forEach((name, id) => evaluationModuleFilter.add(new Option(name, id)));
  if (
    [...evaluationModuleFilter.options].some(
      (option) => option.value === previous,
    )
  )
    evaluationModuleFilter.value = previous;
}
function renderLearnerEvaluations() {
  const sessions = eligibleEvaluationSessions();
  updateEvaluationStats(sessions);
  const query = evaluationFold(evaluationSearch.value.trim());
  const filtered = sessions.filter((session) => {
    const record = existingLearnerEvaluation(session.id);
    return (
      (!evaluationModuleFilter.value ||
        session.moduleId === evaluationModuleFilter.value) &&
      (!query ||
        evaluationFold(
          `${evaluationModules.get(session.moduleId).name} ${evaluationTrainers.get(session.trainerId).fullName}`,
        ).includes(query)) &&
      (!evaluationStateFilter.value ||
        (evaluationStateFilter.value === "evaluated"
          ? Boolean(record)
          : !record))
    );
  });
  const pages = Math.max(1, Math.ceil(filtered.length / evaluationPageSize));
  evaluationPage = Math.min(Math.max(1, evaluationPage), pages);
  const start = (evaluationPage - 1) * evaluationPageSize;
  evaluationRows.replaceChildren();
  filtered
    .slice(start, start + evaluationPageSize)
    .forEach((session, index) => {
      const record = existingLearnerEvaluation(session.id),
        row = document.createElement("tr");
      evaluationCell(row, String(start + index + 1));
      evaluationCell(row, evaluationModules.get(session.moduleId).name, "th");
      evaluationCell(row, evaluationTrainers.get(session.trainerId).fullName);
      evaluationCell(row, evaluationDate(session));
      const rating = evaluationCell(row, "");
      if (record) rating.append(evaluationStars(record.rating));
      else {
        const span = document.createElement("span");
        span.className = "evaluation-not-rated";
        span.textContent = "Non évaluée";
        rating.append(span);
      }
      const button = document.createElement("button"),
        icon = document.createElement("i");
      button.type = "button";
      button.dataset.sessionId = session.id;
      button.className = `button button--${record ? "outline" : "primary"}`;
      button.setAttribute(
        "aria-label",
        `${record ? "Voir l’évaluation" : "Évaluer la séance"} : ${evaluationModules.get(session.moduleId).name}, ${evaluationDate(session)}`,
      );
      icon.className = `fa-regular fa-${record ? "eye" : "star"}`;
      icon.setAttribute("aria-hidden", "true");
      button.append(icon, document.createTextNode(record ? "Voir" : "Évaluer"));
      button.addEventListener("click", () =>
        openLearnerEvaluation(session.id, button),
      );
      evaluationCell(row, "").append(button);
      evaluationRows.append(row);
    });
  const empty = document.getElementById("evaluations-empty");
  empty.hidden = filtered.length > 0;
  empty.textContent = sessions.length
    ? "Aucune séance ne correspond à votre recherche."
    : "Aucune séance terminée à laquelle vous avez participé n'est disponible.";
  document.getElementById("evaluations-count").textContent = filtered.length
    ? `Affichage de ${start + 1} à ${Math.min(start + evaluationPageSize, filtered.length)} sur ${filtered.length} séances`
    : "0 séance";
  const pagination = document.getElementById("evaluations-pagination");
  pagination.replaceChildren();
  if (pages <= 1) return;
  function pageButton(text, page, disabled, current = false) {
    const item = document.createElement("li"),
      button = document.createElement("button");
    button.type = "button";
    button.textContent = text;
    button.disabled = disabled;
    button.setAttribute(
      "aria-label",
      text === "‹"
        ? "Page précédente"
        : text === "›"
          ? "Page suivante"
          : `Page ${page}`,
    );
    if (current) button.setAttribute("aria-current", "page");
    button.addEventListener("click", () => {
      evaluationPage = page;
      renderLearnerEvaluations();
      pagination.querySelector('[aria-current="page"]').focus();
    });
    item.append(button);
    pagination.append(item);
  }
  pageButton("‹", evaluationPage - 1, evaluationPage === 1);
  let last = 0;
  [
    ...new Set([
      1,
      pages,
      evaluationPage - 1,
      evaluationPage,
      evaluationPage + 1,
    ]),
  ]
    .filter((p) => p > 0 && p <= pages)
    .sort((a, b) => a - b)
    .forEach((page) => {
      if (last && page > last + 1) {
        const li = document.createElement("li");
        li.textContent = "…";
        li.className = "pagination-ellipsis";
        pagination.append(li);
      }
      pageButton(String(page), page, false, page === evaluationPage);
      last = page;
    });
  pageButton("›", evaluationPage + 1, evaluationPage === pages);
}
function updateEvaluationRating() {
  const rating = Number(evaluationForm.elements.rating.value);
  document.querySelectorAll(".evaluation-star").forEach((label, index) => {
    const selected = index < rating;
    label.dataset.selected = String(selected);
    label.querySelector("i").className =
      `fa-${selected ? "solid" : "regular"} fa-star`;
  });
  document.getElementById("evaluation-rating-label").textContent = rating
    ? `${rating}/5 étoiles`
    : "Sélectionnez une note de 1 à 5 étoiles.";
  evaluationSubmit.disabled =
    evaluationSubmitting ||
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5 ||
    (!evaluationContext.demo && !evaluationContext.submitEvaluation);
}
function openLearnerEvaluation(sessionId, opener) {
  if (!canEvaluateSession(evaluationContext.learnerId, sessionId)) return;
  evaluationSessionId = sessionId;
  evaluationOpener = opener;
  const session = evaluationSessions.get(sessionId),
    record = existingLearnerEvaluation(sessionId);
  const summary = document.getElementById("evaluation-summary");
  summary.replaceChildren();
  const details = [
    ["Module", evaluationModules.get(session.moduleId).name],
    ["Formateur", evaluationTrainers.get(session.trainerId).fullName],
    ["Date de la séance", evaluationDate(session)],
  ];
  if (record?.submittedAt)
    details.push([
      "Date de l’évaluation",
      new Intl.DateTimeFormat("fr-FR", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: evaluationContext.timeZone,
      }).format(new Date(record.submittedAt)),
    ]);
  for (const [term, value] of details) {
    const div = document.createElement("div"),
      dt = document.createElement("dt"),
      dd = document.createElement("dd");
    dt.textContent = term;
    dd.textContent = value;
    div.append(dt, dd);
    summary.append(div);
  }
  document.getElementById("evaluation-dialog-heading").textContent = record
    ? "Votre évaluation de la séance"
    : "Évaluer la séance";
  evaluationForm.hidden = Boolean(record);
  document.getElementById("evaluation-readonly").hidden = !record;
  document.getElementById("evaluation-error").hidden = true;
  evaluationForm.reset();
  updateEvaluationRating();
  if (record) {
    document
      .getElementById("evaluation-saved-stars")
      .replaceChildren(evaluationStars(record.rating));
    document.getElementById("evaluation-saved-comment").textContent =
      record.comment || "Aucun commentaire.";
  }
  evaluationDialog.showModal();
  evaluationDialog.scrollTop = 0;
}
function evaluationFeedback(message, warning = false) {
  const output = document.getElementById("evaluations-feedback");
  output.textContent = message;
  output.dataset.warning = String(warning);
  output.hidden = !message;
}
async function sendLearnerEvaluation(event) {
  event.preventDefault();
  if (evaluationSubmitting || evaluationForm.hidden || !evaluationDialog.open)
    return;
  const sessionId = evaluationSessionId,
    rating = Number(evaluationForm.elements.rating.value),
    comment = document.getElementById("evaluation-comment").value.trim();
  const error = document.getElementById("evaluation-error");
  if (
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5 ||
    !canEvaluateSession(evaluationContext.learnerId, sessionId)
  )
    return;
  if (evaluationContext.demo)
    evaluationRecords = evaluationStore.unique([
      ...evaluationStore.read(),
      ...evaluationRecords,
    ]);
  if (existingLearnerEvaluation(sessionId)) {
    error.textContent = "Vous avez déjà évalué cette séance.";
    error.hidden = false;
    return;
  }
  if (!evaluationContext.demo && !evaluationContext.submitEvaluation) return;
  evaluationSubmitting = true;
  updateEvaluationRating();
  error.hidden = true;
  evaluationDialog
    .querySelectorAll("input, textarea, [data-close-evaluation]")
    .forEach((control) => (control.disabled = true));
  try {
    const enrollment = evaluationEnrollments.find(
      (e) =>
        e.learnerId === evaluationContext.learnerId &&
        e.sessionId === sessionId,
    );
    let record,
      persisted = true;
    if (evaluationContext.demo) {
      const saved = evaluationStore.append({
        id: `evaluation-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        learnerId: evaluationContext.learnerId,
        sessionId,
        rating,
        comment,
        submittedAt: new Date(evaluationNow()).toISOString(),
      });
      record = saved.record;
      persisted = saved.persisted;
    } else
      record = evaluationStore.normalize(
        await evaluationContext.submitEvaluation({
          enrollmentId: enrollment.id,
          sessionId,
          rating,
          comment,
        }),
      );
    if (
      !record ||
      record.learnerId !== evaluationContext.learnerId ||
      record.sessionId !== sessionId
    )
      throw new Error("invalid-result");
    evaluationRecords = evaluationStore.unique([...evaluationRecords, record]);
    renderLearnerEvaluations();
    evaluationDialog.close();
    evaluationFeedback(
      evaluationContext.demo
        ? persisted
          ? "Votre évaluation de démonstration a été enregistrée pour cet onglet."
          : evaluationStore.getWarning()
        : "Votre évaluation a été enregistrée.",
      !persisted,
    );
  } catch {
    error.textContent =
      evaluationStore.getWarning() ||
      "L’évaluation n’a pas pu être confirmée. Votre note et votre commentaire sont conservés dans cette fenêtre.";
    error.hidden = false;
  } finally {
    evaluationSubmitting = false;
    evaluationDialog
      .querySelectorAll("input, textarea, [data-close-evaluation]")
      .forEach((control) => (control.disabled = false));
    updateEvaluationRating();
  }
}
function setLearnerEvaluationsData(records, options = {}) {
  if (evaluationSubmitting) return false;
  if (evaluationDialog.open) evaluationDialog.close();
  let zone = options.timeZone || "Africa/Casablanca";
  try {
    new Intl.DateTimeFormat("fr", { timeZone: zone }).format();
  } catch {
    zone = "Africa/Casablanca";
  }
  const serverNow = Date.parse(options.serverNow);
  evaluationContext = {
    learnerId: typeof options.learnerId === "string" ? options.learnerId : "",
    timeZone: zone,
    clockOffset: Number.isFinite(serverNow) ? serverNow - Date.now() : 0,
    demo: options.demo === true,
    submitEvaluation:
      typeof options.submitEvaluation === "function"
        ? options.submitEvaluation
        : null,
  };
  const rows = (value) => (Array.isArray(value) ? value : []);
  evaluationSessions = new Map(
    rows(options.sessions)
      .filter((s) => s && typeof s.id === "string")
      .map((s) => [s.id, { ...s }]),
  );
  evaluationModules = new Map(
    rows(options.modules)
      .filter((m) => m && typeof m.name === "string")
      .map((m) => [m.id, { ...m }]),
  );
  evaluationTrainers = new Map(
    rows(options.trainers)
      .filter((t) => t && typeof t.fullName === "string")
      .map((t) => [t.id, { ...t }]),
  );
  evaluationEnrollments = rows(options.enrollments)
    .filter(Boolean)
    .map((e) => ({ ...e }));
  evaluationParticipations = rows(options.participations)
    .filter(Boolean)
    .map((p) => ({ ...p }));
  evaluationRecords = evaluationStore.unique(rows(records));
  if (typeof options.fullName === "string")
    document.getElementById("learner-full-name").textContent = options.fullName;
  document.getElementById("evaluations-demo").hidden = !evaluationContext.demo;
  evaluationSearch.value = "";
  evaluationStateFilter.value = "";
  evaluationModuleFilter.value = "";
  evaluationPage = 1;
  populateEvaluationModules(eligibleEvaluationSessions());
  renderLearnerEvaluations();
  evaluationSignature = "";
  evaluationFeedback(
    !evaluationContext.demo && !evaluationContext.submitEvaluation
      ? "L’envoi d’une évaluation sera disponible après connexion au backend."
      : "",
  );
  return true;
}
evaluationForm.addEventListener("submit", sendLearnerEvaluation);
evaluationForm.addEventListener("change", updateEvaluationRating);
function filterLearnerEvaluations() {
  evaluationPage = 1;
  renderLearnerEvaluations();
}
evaluationSearch.addEventListener("input", filterLearnerEvaluations);
evaluationModuleFilter.addEventListener("change", filterLearnerEvaluations);
evaluationStateFilter.addEventListener("change", filterLearnerEvaluations);
document
  .getElementById("evaluations-filters")
  .addEventListener("submit", (event) => event.preventDefault());
document
  .getElementById("evaluations-filters")
  .addEventListener("reset", (event) => {
    event.preventDefault();
    evaluationSearch.value = "";
    evaluationModuleFilter.value = "";
    evaluationStateFilter.value = "";
    filterLearnerEvaluations();
  });
document.querySelectorAll("[data-close-evaluation]").forEach((button) =>
  button.addEventListener("click", () => {
    if (!evaluationSubmitting) evaluationDialog.close();
  }),
);
evaluationDialog.addEventListener("cancel", (event) => {
  if (evaluationSubmitting) event.preventDefault();
});
evaluationDialog.addEventListener("click", (event) => {
  const b = evaluationDialog.getBoundingClientRect();
  if (
    !evaluationSubmitting &&
    event.target === evaluationDialog &&
    (event.clientX < b.left ||
      event.clientX > b.right ||
      event.clientY < b.top ||
      event.clientY > b.bottom)
  )
    evaluationDialog.close();
});
evaluationDialog.addEventListener("close", () => {
  if (evaluationOpener?.isConnected) evaluationOpener.focus();
  else {
    [...evaluationRows.querySelectorAll("button")]
      .find((button) => button.dataset.sessionId === evaluationSessionId)
      ?.focus();
  }
});
function refreshLearnerEvaluationClock() {
  const signature = eligibleEvaluationSessions()
    .map((session) => session.id)
    .join("|");
  if (signature === evaluationSignature) return;
  evaluationSignature = signature;
  populateEvaluationModules(eligibleEvaluationSessions());
  renderLearnerEvaluations();
  if (
    evaluationDialog.open &&
    !evaluationSubmitting &&
    !canEvaluateSession(evaluationContext.learnerId, evaluationSessionId)
  )
    evaluationDialog.close();
}
setLearnerEvaluationsData(evaluationStore.read(), {
  ...learnerEnrollmentContextExample,
  demo: true,
  enrollments: learnerEnrollmentExamples,
  sessions: learnerEnrollmentSessionExamples,
  modules: learnerEnrollmentModuleExamples,
  trainers: learnerEnrollmentTrainerExamples,
  participations: learnerEvaluationParticipationExamples,
});
if (evaluationStore.getWarning())
  evaluationFeedback(evaluationStore.getWarning(), true);
refreshLearnerEvaluationClock();
setInterval(refreshLearnerEvaluationClock, 1000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshLearnerEvaluationClock();
});
