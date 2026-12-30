// Adaptateur d'affichage : les résultats corrigés par le serveur pourront être
// transmis à setLearnerQcmResultsData après Fetch, sans changer le rendu.
let learnerQcmResults = [],
  learnerResultsPage = 1;
const learnerResultsPageSize = 5;
const resultStore = window.CFPLearnerQcmResults;
const resultRows = document.getElementById("results-rows");
const resultSearch = document.getElementById("results-search");
const resultModule = document.getElementById("results-module");
const resultDialog = document.getElementById("result-dialog");
const resultNumber = new Intl.NumberFormat("fr-FR", {
  maximumFractionDigits: 2,
});
let learnerResultsTimeZone = "Africa/Casablanca";
let resultOpener = null;
const resultPercent = (record) => (record.score / record.totalPoints) * 100;
const resultScore = (record) =>
  `${resultNumber.format(record.score)} / ${resultNumber.format(record.totalPoints)}`;
const resultFold = (value) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr");
function resultDate(value) {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: learnerResultsTimeZone,
  }).format(new Date(value));
}
function resultCell(row, value, tag = "td") {
  const cell = document.createElement(tag);
  if (tag === "th") cell.scope = "row";
  cell.textContent = value;
  row.append(cell);
  return cell;
}
function renderLearnerQcmResults() {
  const query = resultFold(resultSearch.value.trim());
  const filtered = learnerQcmResults.filter(
    (record) =>
      (!resultModule.value || record.moduleId === resultModule.value) &&
      (!query ||
        resultFold(`${record.qcmTitle} ${record.moduleName}`).includes(query)),
  );
  const pages = Math.max(
    1,
    Math.ceil(filtered.length / learnerResultsPageSize),
  );
  learnerResultsPage = Math.min(Math.max(1, learnerResultsPage), pages);
  const start = (learnerResultsPage - 1) * learnerResultsPageSize;
  resultRows.replaceChildren();
  filtered
    .slice(start, start + learnerResultsPageSize)
    .forEach((record, index) => {
      const row = document.createElement("tr");
      resultCell(row, String(start + index + 1));
      resultCell(row, record.moduleName, "th");
      resultCell(row, record.qcmTitle);
      resultCell(row, resultDate(record.submittedAt));
      resultCell(row, resultScore(record));
      const badge = document.createElement("span");
      badge.className = "learner-result-percent";
      badge.textContent = `${resultNumber.format(resultPercent(record))} %`;
      resultCell(row, "").append(badge);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "dashboard-icon-action";
      button.setAttribute(
        "aria-label",
        `Consulter le résultat : ${record.qcmTitle}, ${resultDate(record.submittedAt)}`,
      );
      const icon = document.createElement("i");
      icon.className = "fa-regular fa-eye";
      icon.setAttribute("aria-hidden", "true");
      button.append(icon);
      button.addEventListener("click", () =>
        openLearnerQcmResult(record, button),
      );
      resultCell(row, "").append(button);
      resultRows.append(row);
    });
  const empty = document.getElementById("results-empty");
  empty.hidden = filtered.length !== 0;
  empty.textContent = learnerQcmResults.length
    ? "Aucun résultat ne correspond à votre recherche."
    : "Vous n'avez encore réalisé aucun QCM.";
  document.getElementById("results-count").textContent = filtered.length
    ? `Affichage de ${start + 1} à ${Math.min(start + learnerResultsPageSize, filtered.length)} sur ${filtered.length} résultats`
    : "0 résultat";
  const pagination = document.getElementById("results-pagination");
  pagination.replaceChildren();
  if (pages <= 1) return;
  function pageButton(label, page, disabled, current = false) {
    const item = document.createElement("li"),
      button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.disabled = disabled;
    button.setAttribute(
      "aria-label",
      label === "‹"
        ? "Page précédente"
        : label === "›"
          ? "Page suivante"
          : `Page ${page}`,
    );
    if (current) button.setAttribute("aria-current", "page");
    button.addEventListener("click", () => {
      learnerResultsPage = page;
      renderLearnerQcmResults();
      document
        .querySelector('#results-pagination [aria-current="page"]')
        .focus();
    });
    item.append(button);
    pagination.append(item);
  }
  pageButton("‹", learnerResultsPage - 1, learnerResultsPage === 1);
  const visible = new Set([
    1,
    pages,
    learnerResultsPage - 1,
    learnerResultsPage,
    learnerResultsPage + 1,
  ]);
  let previous = 0;
  [...visible]
    .filter((p) => p > 0 && p <= pages)
    .sort((a, b) => a - b)
    .forEach((page) => {
      if (previous && page > previous + 1) {
        const item = document.createElement("li");
        item.textContent = "…";
        item.className = "pagination-ellipsis";
        pagination.append(item);
      }
      pageButton(String(page), page, false, page === learnerResultsPage);
      previous = page;
    });
  pageButton("›", learnerResultsPage + 1, learnerResultsPage === pages);
}
function openLearnerQcmResult(record, opener) {
  resultOpener = opener;
  document.getElementById("result-dialog-title").textContent =
    `Détails du résultat – ${record.qcmTitle}`;
  const summary = document.getElementById("result-summary");
  summary.replaceChildren();
  for (const [label, value] of [
    ["Module", record.moduleName],
    ["QCM", record.qcmTitle],
    ["Date de soumission", resultDate(record.submittedAt)],
    ["Score obtenu", resultScore(record)],
    ["Total des points", resultNumber.format(record.totalPoints)],
    ["Pourcentage", `${resultNumber.format(resultPercent(record))} %`],
  ]) {
    const group = document.createElement("div"),
      term = document.createElement("dt"),
      detail = document.createElement("dd");
    term.textContent = label;
    detail.textContent = value;
    group.append(term, detail);
    summary.append(group);
  }
  const correction = document.getElementById("result-correction");
  correction.replaceChildren();
  record.questions.forEach((question, index) => {
    const row = document.createElement("tr");
    resultCell(row, String(index + 1));
    resultCell(row, question.prompt);
    const selected = document.createElement("span");
    selected.className = "learner-answer";
    selected.dataset.state =
      question.selectedAnswer === null
        ? "unanswered"
        : question.isCorrect
          ? "correct"
          : "incorrect";
    selected.textContent =
      question.selectedAnswer === null
        ? "— Non répondue"
        : `${question.isCorrect ? "✓" : "✕"} ${question.selectedAnswer}`;
    // Le texte accessible complète les couleurs, sans révéler de formulaire modifiable.
    selected.setAttribute(
      "aria-label",
      question.selectedAnswer === null
        ? "Question non répondue"
        : `${question.isCorrect ? "Réponse correcte" : "Réponse incorrecte"} : ${question.selectedAnswer}`,
    );
    resultCell(row, "").append(selected);
    resultCell(row, question.correctAnswer);
    resultCell(
      row,
      `${resultNumber.format(question.pointsEarned)} / ${resultNumber.format(question.points)}`,
    );
    correction.append(row);
  });
  document.getElementById("result-no-correction").hidden =
    record.questions.length > 0;
  document.getElementById("result-total").textContent =
    `Score total : ${resultScore(record)} — Pourcentage : ${resultNumber.format(resultPercent(record))} %`;
  resultDialog.showModal();
  resultDialog.scrollTop = 0;
  document.querySelector(".result-correction-scroll").scrollTop = 0;
}
function setLearnerQcmResultsData(records, options = {}) {
  if (resultDialog.open) resultDialog.close();
  const learnerId =
    typeof options.learnerId === "string" ? options.learnerId : "";
  learnerQcmResults = (Array.isArray(records) ? records : [])
    .map(resultStore.normalizeRecord)
    .filter((record) => record && record.learnerId === learnerId)
    .filter(
      (record, index, all) =>
        all.findIndex((item) => item.id === record.id) === index,
    )
    .sort(
      (a, b) =>
        Date.parse(b.submittedAt) - Date.parse(a.submittedAt) ||
        a.id.localeCompare(b.id),
    );
  try {
    new Intl.DateTimeFormat("fr", { timeZone: options.timeZone }).format();
    learnerResultsTimeZone = options.timeZone || "Africa/Casablanca";
  } catch {
    learnerResultsTimeZone = "Africa/Casablanca";
  }
  if (typeof options.fullName === "string")
    document.getElementById("learner-full-name").textContent = options.fullName;
  document.getElementById("results-demo").hidden = options.demo !== true;
  const percentages = learnerQcmResults.map(resultPercent);
  document.getElementById("results-average").textContent = percentages.length
    ? `${resultNumber.format(percentages.reduce((a, b) => a + b, 0) / percentages.length)} %`
    : "—";
  document.getElementById("results-best").textContent = percentages.length
    ? `${resultNumber.format(Math.max(...percentages))} %`
    : "—";
  document.getElementById("results-count-stat").textContent = String(
    learnerQcmResults.length,
  );
  resultModule.replaceChildren(new Option("Tous les modules", ""));
  new Map(
    learnerQcmResults.map((record) => [record.moduleId, record.moduleName]),
  ).forEach((name, id) => resultModule.add(new Option(name, id)));
  resultSearch.value = "";
  learnerResultsPage = 1;
  renderLearnerQcmResults();
}
document
  .getElementById("results-filters")
  .addEventListener("submit", (event) => event.preventDefault());
resultSearch.addEventListener("input", () => {
  learnerResultsPage = 1;
  renderLearnerQcmResults();
});
resultModule.addEventListener("change", () => {
  learnerResultsPage = 1;
  renderLearnerQcmResults();
});
document
  .getElementById("results-filters")
  .addEventListener("reset", (event) => {
    event.preventDefault();
    resultSearch.value = "";
    resultModule.value = "";
    learnerResultsPage = 1;
    renderLearnerQcmResults();
  });
document
  .querySelectorAll("[data-close-result]")
  .forEach((button) =>
    button.addEventListener("click", () => resultDialog.close()),
  );
resultDialog.addEventListener("click", (event) => {
  const box = resultDialog.getBoundingClientRect();
  if (
    event.target === resultDialog &&
    (event.clientX < box.left ||
      event.clientX > box.right ||
      event.clientY < box.top ||
      event.clientY > box.bottom)
  )
    resultDialog.close();
});
resultDialog.addEventListener("close", () => {
  if (resultOpener?.isConnected) resultOpener.focus();
});
setLearnerQcmResultsData(
  resultStore.read(learnerEnrollmentContextExample.learnerId),
  { ...learnerEnrollmentContextExample, demo: true },
);
const resultWarning = resultStore.getWarning();
if (resultWarning) {
  document.getElementById("results-warning").textContent = resultWarning;
  document.getElementById("results-warning").hidden = false;
}
