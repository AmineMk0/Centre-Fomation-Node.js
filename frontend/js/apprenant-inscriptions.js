// Adaptateur local pour une future réponse Fetch autorisée ; aucune URL d’API inventée.
const learnerEnrollmentPageSize = 5;
const upcomingEnrollmentView =
  document.body.dataset.learnerEnrollmentView === "upcoming";
// Une seule source HTML de modale pour Mes inscriptions et Mes prochaines séances.
const learnerSessionDialogSlot = document.querySelector(
  "[data-learner-session-dialog]",
);
if (learnerSessionDialogSlot) {
  const template = document.createElement("template");
  template.innerHTML = `    <dialog
      class="learner-enrollment-dialog"
      id="learner-enrollment-dialog"
      aria-labelledby="learner-enrollment-dialog-title"
    >
      <header class="learner-enrollment-dialog-header">
        <h2 id="learner-enrollment-dialog-title">
          <i class="fa-solid fa-book-open" aria-hidden="true"></i>Détails de
          l’inscription
        </h2>
        <button
          class="dashboard-icon-action"
          id="learner-enrollment-dialog-x"
          type="button"
          aria-label="Fermer les détails"
          title="Fermer les détails"
          autofocus
        >
          <i class="fa-solid fa-xmark" aria-hidden="true"></i>
        </button>
      </header>
      <dl
        class="learner-enrollment-summary"
        id="learner-enrollment-summary"
      ></dl>
      <section aria-labelledby="learner-session-program-title">
        <h3 id="learner-session-program-title">Programme de la séance</h3>
        <div id="learner-session-program"></div>
      </section>
      <div class="learner-enrollment-dialog-actions">
        <a class="button button--outline" id="learner-session-qcm-link" hidden>Passer le QCM</a>
        <button
          class="button button--primary"
          id="learner-enrollment-dialog-close"
          type="button"
        >
          Fermer
        </button>
      </div>
    </dialog>`; // HTML constant, aucune donnée utilisateur interpolée.
  const icon = document.createElement("i");
  icon.className = "fa-solid fa-book-open";
  icon.setAttribute("aria-hidden", "true");
  template.content
    .querySelector("#learner-enrollment-dialog-title")
    .replaceChildren(
      icon,
      document.createTextNode(
        upcomingEnrollmentView
          ? "Détails de la séance"
          : "Détails de l’inscription",
      ),
    );
  learnerSessionDialogSlot.replaceWith(template.content.cloneNode(true));
}
const learnerEnrollmentStateLabels = {
  upcoming: "À venir",
  ongoing: "En cours",
  completed: "Terminée",
  unknown: "Non disponible",
};
const learnerEnrollmentModeLabels = {
  presentiel: "Présentiel",
  distance: "À distance",
};
let enrollmentLearnerId = "demo-amine";
let enrollmentTimeZone = "Africa/Casablanca";
let enrollmentClockOffset = 0;
let learnerEnrollmentRecords = [];
let learnerEnrollmentSessions = new Map();
let learnerEnrollmentModules = new Map();
let learnerEnrollmentTrainers = new Map();
let learnerEnrollmentQcms = [];
let learnerEnrollmentPage = 1;
let selectedLearnerEnrollmentId = null;
let learnerEnrollmentOpener = null;
let enrollmentStateSignature = "";
let learnerSessionWindowCache = new WeakMap();
const enrollmentSearch = document.getElementById("learner-enrollment-search");
const enrollmentMode = document.getElementById("learner-enrollment-mode");
const enrollmentStateFilter = document.getElementById(
  "learner-enrollment-state",
);
const enrollmentModuleFilter = document.getElementById(
  "learner-enrollment-module",
);
const enrollmentBody = document.getElementById("learner-enrollments-list");
const enrollmentPagination = document.getElementById(
  "learner-enrollments-pagination",
);
const enrollmentDialog = document.getElementById("learner-enrollment-dialog");

function ownedLearnerEnrollments() {
  const sessions = new Set();
  return learnerEnrollmentRecords.filter((record) => {
    if (
      record.learnerId !== enrollmentLearnerId ||
      !learnerEnrollmentSessions.has(record.sessionId) ||
      sessions.has(record.sessionId)
    )
      return false;
    sessions.add(record.sessionId);
    return true;
  });
}
function learnerSessionStartInstant(session) {
  return window.CFPLearnerSessions.startInstant(session, enrollmentTimeZone);
}
function learnerSessionWindow(session) {
  if (learnerSessionWindowCache.has(session))
    return learnerSessionWindowCache.get(session);
  const window = globalThis.CFPLearnerSessions.sessionWindow(
    session,
    enrollmentTimeZone,
  );
  learnerSessionWindowCache.set(session, window);
  return window;
}
function learnerSessionState(session) {
  const window = learnerSessionWindow(session);
  if (!window) return "unknown";
  const now = Date.now() + enrollmentClockOffset;
  return now < window.start
    ? "upcoming"
    : now < window.end
      ? "ongoing"
      : "completed";
}
function formatLearnerEnrollmentDuration(minutes) {
  if (typeof minutes !== "number" || !Number.isFinite(minutes) || minutes < 0)
    return "Non disponible";
  const hours = Math.floor(minutes / 60),
    remainder = Number((minutes % 60).toFixed(6));
  return (
    [
      hours ? `${hours} h` : "",
      remainder
        ? `${new Intl.NumberFormat("fr", { maximumFractionDigits: 6 }).format(remainder)} min`
        : "",
    ]
      .filter(Boolean)
      .join(" ") || "0 min"
  );
}
function learnerEnrollmentDateTime(session) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(session.date)
    ? session.date.split("-").reverse().join("/")
    : "Date non disponible";
  return `${date} · ${session.startTime || "Heure non disponible"}`;
}
function learnerEnrollmentDate(session) {
  return /^\d{4}-\d{2}-\d{2}$/.test(session.date)
    ? session.date.split("-").reverse().join("/")
    : "Date non disponible";
}
function learnerEnrollmentSchedule(session) {
  const window = learnerSessionWindow(session);
  if (!window) return "Horaire non disponible";
  const endTime = new Intl.DateTimeFormat("fr-FR", {
    timeZone: enrollmentTimeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(window.end));
  const endDate = new Intl.DateTimeFormat("fr-FR", {
    timeZone: enrollmentTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(window.end));
  const nextDay =
    endDate !== learnerEnrollmentDate(session) ? ` (${endDate})` : "";
  return `${session.startTime} – ${endTime}${nextDay}`;
}
function learnerEnrollmentPrice(session) {
  return typeof session.price === "number" &&
    Number.isFinite(session.price) &&
    session.price >= 0
    ? new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(
        session.price,
      )
    : "—";
}
function learnerEnrollmentModule(record) {
  return learnerEnrollmentModules.get(
    learnerEnrollmentSessions.get(record.sessionId)?.moduleId,
  );
}
function learnerEnrollmentTrainer(record) {
  return learnerEnrollmentTrainers.get(
    learnerEnrollmentSessions.get(record.sessionId)?.trainerId,
  );
}
function normalizeLearnerEnrollmentSearch(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr");
}
function upcomingLearnerEnrollments() {
  return ownedLearnerEnrollments()
    .filter(
      (record) =>
        learnerSessionState(learnerEnrollmentSessions.get(record.sessionId)) ===
        "upcoming",
    )
    .sort(
      (a, b) =>
        learnerSessionWindow(learnerEnrollmentSessions.get(a.sessionId)).start -
          learnerSessionWindow(learnerEnrollmentSessions.get(b.sessionId))
            .start || a.id.localeCompare(b.id),
    );
}
function populateLearnerEnrollmentModules() {
  if (!enrollmentModuleFilter) return;
  const previous = enrollmentModuleFilter.value;
  enrollmentModuleFilter.replaceChildren(new Option("Tous les modules", ""));
  const ids = new Set(
    upcomingLearnerEnrollments().map(
      (record) => learnerEnrollmentSessions.get(record.sessionId).moduleId,
    ),
  );
  ids.forEach((id) => {
    const module = learnerEnrollmentModules.get(id);
    if (module) enrollmentModuleFilter.add(new Option(module.name, id));
  });
  if (
    [...enrollmentModuleFilter.options].some(
      (option) => option.value === previous,
    )
  )
    enrollmentModuleFilter.value = previous;
}
function filteredLearnerEnrollments() {
  const query = normalizeLearnerEnrollmentSearch(enrollmentSearch.value.trim());
  return (
    upcomingEnrollmentView
      ? upcomingLearnerEnrollments()
      : ownedLearnerEnrollments()
  ).filter(
    (record) =>
      normalizeLearnerEnrollmentSearch(
        `${learnerEnrollmentModule(record)?.name || ""} ${learnerEnrollmentTrainer(record)?.fullName || ""}`,
      ).includes(query) &&
      (!enrollmentMode.value ||
        record.participationMode === enrollmentMode.value) &&
      (!enrollmentModuleFilter?.value ||
        learnerEnrollmentSessions.get(record.sessionId).moduleId ===
          enrollmentModuleFilter.value) &&
      (!enrollmentStateFilter?.value ||
        learnerSessionState(learnerEnrollmentSessions.get(record.sessionId)) ===
          enrollmentStateFilter.value),
  );
}
function createLearnerEnrollmentState(state) {
  const badge = document.createElement("span");
  badge.className = "learner-enrollment-state";
  badge.dataset.state = state;
  badge.textContent = learnerEnrollmentStateLabels[state];
  return badge;
}
function createLearnerEnrollmentRow(record, index) {
  const session = learnerEnrollmentSessions.get(record.sessionId),
    module = learnerEnrollmentModule(record),
    trainer = learnerEnrollmentTrainer(record);
  const row = document.createElement("tr");
  row.dataset.enrollmentId = record.id;
  if (!upcomingEnrollmentView) row.insertCell().textContent = String(index);
  const name = document.createElement("th");
  name.scope = "row";
  name.textContent = module?.name || "Module non disponible";
  row.append(name);
  row.insertCell().textContent =
    trainer?.fullName || "Formateur non disponible";
  const time = document.createElement("time");
  const window = learnerSessionWindow(session);
  if (window) time.dateTime = new Date(window.start).toISOString();
  time.textContent = upcomingEnrollmentView
    ? learnerEnrollmentDate(session)
    : learnerEnrollmentDateTime(session);
  row.insertCell().append(time);
  if (upcomingEnrollmentView) {
    row.insertCell().textContent = learnerEnrollmentSchedule(session);
    row.insertCell().textContent = formatLearnerEnrollmentDuration(
      session.durationMinutes,
    );
  }
  row.insertCell().textContent =
    learnerEnrollmentModeLabels[record.participationMode] || "Non disponible";
  if (!upcomingEnrollmentView) {
    row.insertCell().textContent = learnerEnrollmentPrice(session);
    row
      .insertCell()
      .append(createLearnerEnrollmentState(learnerSessionState(session)));
  }
  const actions = document.createElement("div");
  actions.className = "dashboard-table-actions";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "dashboard-icon-action";
  button.dataset.enrollmentId = record.id;
  button.title = upcomingEnrollmentView
    ? "Consulter les détails de la séance"
    : "Consulter l’inscription";
  button.setAttribute(
    "aria-label",
    `${upcomingEnrollmentView ? "Consulter la séance" : "Consulter l’inscription"} — ${module?.name || session.title}`,
  );
  button.setAttribute("aria-haspopup", "dialog");
  button.setAttribute("aria-controls", "learner-enrollment-dialog");
  const icon = document.createElement("i");
  icon.className = "fa-regular fa-eye";
  icon.setAttribute("aria-hidden", "true");
  button.append(icon);
  actions.append(button);
  row.insertCell().append(actions);
  return row;
}
function renderLearnerEnrollmentPagination(pages) {
  enrollmentPagination.replaceChildren();
  const append = (page, label, icon, disabled = false) => {
    const item = document.createElement("li"),
      button = document.createElement("button");
    button.type = "button";
    button.dataset.page = String(page);
    button.setAttribute("aria-label", label);
    button.disabled = disabled;
    if (icon) {
      const arrow = document.createElement("i");
      arrow.className = icon;
      arrow.setAttribute("aria-hidden", "true");
      button.append(arrow);
    } else {
      button.textContent = String(page);
      if (page === learnerEnrollmentPage)
        button.setAttribute("aria-current", "page");
    }
    item.append(button);
    enrollmentPagination.append(item);
  };
  append(
    learnerEnrollmentPage - 1,
    "Page précédente",
    "fa-solid fa-chevron-left",
    learnerEnrollmentPage === 1,
  );
  const wanted = new Set([
    1,
    pages,
    learnerEnrollmentPage - 1,
    learnerEnrollmentPage,
    learnerEnrollmentPage + 1,
  ]);
  if (learnerEnrollmentPage === 1) wanted.add(3);
  let last = 0;
  [...wanted]
    .filter((page) => page >= 1 && page <= pages)
    .sort((a, b) => a - b)
    .forEach((page) => {
      if (last && page - last > 1) {
        const item = document.createElement("li"),
          dots = document.createElement("span");
        dots.className = "pagination-ellipsis";
        dots.textContent = "…";
        dots.setAttribute("aria-hidden", "true");
        item.append(dots);
        enrollmentPagination.append(item);
      }
      append(page, `Page ${page}`);
      last = page;
    });
  append(
    learnerEnrollmentPage + 1,
    "Page suivante",
    "fa-solid fa-chevron-right",
    learnerEnrollmentPage === pages,
  );
}
function renderLearnerEnrollments() {
  const owned = ownedLearnerEnrollments();
  const states = owned.map((record) =>
    learnerSessionState(learnerEnrollmentSessions.get(record.sessionId)),
  );
  if (upcomingEnrollmentView) {
    const upcoming = upcomingLearnerEnrollments();
    document.getElementById("learner-future-count").textContent = String(
      upcoming.length,
    );
    document.getElementById("learner-next-session-date").textContent =
      upcoming.length
        ? learnerEnrollmentDateTime(
            learnerEnrollmentSessions.get(upcoming[0].sessionId),
          )
        : "Aucune séance prévue";
  } else {
    document.getElementById("learner-enrolled-count").textContent = String(
      owned.length,
    );
    document.getElementById("learner-upcoming-count").textContent = String(
      states.filter((state) => state === "upcoming").length,
    );
    document.getElementById("learner-completed-count").textContent = String(
      states.filter((state) => state === "completed").length,
    );
  }
  const filtered = filteredLearnerEnrollments(),
    pages = Math.max(1, Math.ceil(filtered.length / learnerEnrollmentPageSize));
  learnerEnrollmentPage = Math.max(1, Math.min(learnerEnrollmentPage, pages));
  const start = (learnerEnrollmentPage - 1) * learnerEnrollmentPageSize,
    visible = filtered.slice(start, start + learnerEnrollmentPageSize);
  enrollmentBody.replaceChildren(
    ...visible.map((record, index) =>
      createLearnerEnrollmentRow(record, start + index + 1),
    ),
  );
  document.getElementById("learner-enrollments-scroll").hidden =
    !filtered.length;
  const availableCount = upcomingEnrollmentView
    ? upcomingLearnerEnrollments().length
    : owned.length;
  document.getElementById("learner-enrollments-empty").hidden =
    availableCount > 0;
  document.getElementById("learner-enrollments-no-results").hidden =
    !availableCount || filtered.length > 0;
  document.getElementById("learner-enrollments-pagination-row").hidden =
    !availableCount;
  document.getElementById("learner-enrollments-count").textContent =
    `Affichage de ${filtered.length ? start + 1 : 0} à ${filtered.length ? start + visible.length : 0} sur ${filtered.length} ${upcomingEnrollmentView ? (filtered.length === 1 ? "séance" : "séances") : filtered.length === 1 ? "inscription" : "inscriptions"}`;
  renderLearnerEnrollmentPagination(pages);
}
function learnerSelectedProgram(module, session) {
  const selectedChapters = new Set(session.chapterIds),
    selectedElements = new Set(session.elementIds);
  return (module?.chapters || [])
    .map((chapter) => ({
      id: chapter.id,
      title: chapter.title,
      elements: chapter.elements.filter((element) =>
        selectedElements.has(element.id),
      ),
    }))
    .filter(
      (chapter) => selectedChapters.has(chapter.id) || chapter.elements.length,
    );
}
function fillLearnerEnrollmentDetails(record) {
  const session = learnerEnrollmentSessions.get(record.sessionId),
    module = learnerEnrollmentModule(record),
    trainer = learnerEnrollmentTrainer(record);
  const summary = document.getElementById("learner-enrollment-summary");
  const quizLink = document.getElementById("learner-session-qcm-link");
  const quiz = learnerEnrollmentQcms.find(
    (entry) =>
      entry.accessible === true &&
      entry.sessionId === session.id &&
      entry.moduleId === session.moduleId,
  );
  quizLink.hidden = !quiz;
  if (quiz) {
    const target = new URL("passer-qcm.html", document.baseURI);
    target.searchParams.set("qcm", quiz.id);
    target.searchParams.set("inscription", record.id);
    quizLink.href = target.href;
  } else quizLink.removeAttribute("href");
  summary.replaceChildren();
  for (const [label, value] of [
    ["Module", module?.name],
    ["Formateur", trainer?.fullName],
    ["Domaine", module?.domain.name],
    ["Sous-domaine", module?.subdomain.name],
    ...(upcomingEnrollmentView
      ? [
          ["Date de la séance", learnerEnrollmentDate(session)],
          ["Horaire", learnerEnrollmentSchedule(session)],
        ]
      : [["Date et heure", learnerEnrollmentDateTime(session)]]),
    [
      "Durée de la séance",
      formatLearnerEnrollmentDuration(session.durationMinutes),
    ],
    [
      "Mode de participation",
      learnerEnrollmentModeLabels[record.participationMode],
    ],
    ["Tarif", `${learnerEnrollmentPrice(session)} DH`],
  ]) {
    const group = document.createElement("div"),
      term = document.createElement("dt"),
      detail = document.createElement("dd");
    term.textContent = label;
    detail.textContent = value || "Non disponible";
    group.append(term, detail);
    summary.append(group);
  }
  if (!upcomingEnrollmentView) {
    const group = document.createElement("div"),
      term = document.createElement("dt"),
      detail = document.createElement("dd");
    term.textContent = "État de la séance";
    detail.append(createLearnerEnrollmentState(learnerSessionState(session)));
    group.append(term, detail);
    summary.append(group);
  }
  const content = document.getElementById("learner-session-program");
  content.replaceChildren();
  learnerSelectedProgram(module, session).forEach((chapter) => {
    const section = document.createElement("div");
    section.className = "learner-program-chapter";
    const heading = document.createElement("h4"),
      title = document.createElement("span"),
      time = document.createElement("span");
    title.textContent = chapter.title;
    const durations = chapter.elements.map(
      (element) => element.durationMinutes,
    );
    const total = durations.every(
      (value) =>
        typeof value === "number" && Number.isFinite(value) && value >= 0,
    )
      ? durations.reduce((sum, value) => sum + value, 0)
      : NaN;
    time.textContent = formatLearnerEnrollmentDuration(total);
    heading.append(title, time);
    section.append(heading);
    const list = document.createElement("ul");
    list.className = "learner-program-elements";
    chapter.elements.forEach((element) => {
      const item = document.createElement("li"),
        name = document.createElement("span"),
        duration = document.createElement("span");
      name.textContent = element.title;
      duration.textContent = formatLearnerEnrollmentDuration(
        element.durationMinutes,
      );
      item.append(name, duration);
      list.append(item);
    });
    if (!chapter.elements.length) {
      const empty = document.createElement("li");
      empty.textContent = "Aucun élément sélectionné pour ce chapitre.";
      list.append(empty);
    }
    section.append(list);
    content.append(section);
  });
  if (!content.children.length)
    content.textContent = "Le programme de cette séance n’est pas renseigné.";
}
function showLearnerEnrollmentDetails(id, opener) {
  const record = ownedLearnerEnrollments().find((entry) => entry.id === id);
  if (!record) return;
  if (
    upcomingEnrollmentView &&
    learnerSessionState(learnerEnrollmentSessions.get(record.sessionId)) !==
      "upcoming"
  )
    return;
  selectedLearnerEnrollmentId = id;
  learnerEnrollmentOpener = opener || null;
  fillLearnerEnrollmentDetails(record);
  enrollmentDialog.showModal();
  enrollmentDialog.scrollTop = 0;
}
// Champs limités aux données utiles ; aucun état de séance n’est stocké dans ces objets.
function setLearnerEnrollmentsData(records, options = {}) {
  if (enrollmentDialog.open) enrollmentDialog.close();
  const text = (value) => (typeof value === "string" ? value : "");
  if (
    typeof options.learnerId === "string" &&
    options.learnerId !== enrollmentLearnerId &&
    !Array.isArray(options.qcms)
  )
    learnerEnrollmentQcms = [];
  if (typeof options.learnerId === "string")
    enrollmentLearnerId = options.learnerId;
  if (typeof options.fullName === "string")
    document.getElementById("learner-full-name").textContent = options.fullName;
  if (typeof options.timeZone === "string") {
    try {
      new Intl.DateTimeFormat("fr", { timeZone: options.timeZone });
      enrollmentTimeZone = options.timeZone;
    } catch {
      /* Conserver le fuseau précédent si la réponse est invalide. */
    }
  }
  if (Object.hasOwn(options, "serverNow")) {
    const serverNow = Date.parse(options.serverNow);
    enrollmentClockOffset = Number.isFinite(serverNow)
      ? serverNow - Date.now()
      : 0;
  }
  learnerEnrollmentRecords = (Array.isArray(records) ? records : []).map(
    (record) => ({
      id: text(record.id),
      learnerId: text(record.learnerId),
      sessionId: text(record.sessionId),
      participationMode: text(record.participationMode),
    }),
  );
  if (Array.isArray(options.sessions))
    learnerEnrollmentSessions = new Map(
      options.sessions.map((record) => [
        record.id,
        {
          id: text(record.id),
          title: text(record.title),
          moduleId: text(record.moduleId),
          trainerId: text(record.trainerId),
          date: text(record.date),
          startTime: text(record.startTime),
          durationMinutes: record.durationMinutes,
          price: record.price,
          chapterIds: Array.isArray(record.chapterIds)
            ? [...record.chapterIds]
            : [],
          elementIds: Array.isArray(record.elementIds)
            ? [...record.elementIds]
            : [],
        },
      ]),
    );
  if (Array.isArray(options.modules))
    learnerEnrollmentModules = new Map(
      options.modules.map((record) => [
        record.id,
        {
          id: text(record.id),
          name: text(record.name),
          domain: { name: text(record.domain?.name) },
          subdomain: { name: text(record.subdomain?.name) },
          chapters: (Array.isArray(record.chapters) ? record.chapters : []).map(
            (chapter) => ({
              id: text(chapter.id),
              title: text(chapter.title),
              elements: (Array.isArray(chapter.elements)
                ? chapter.elements
                : []
              ).map((element) => ({
                id: text(element.id),
                title: text(element.title),
                durationMinutes: element.durationMinutes,
              })),
            }),
          ),
        },
      ]),
    );
  if (Array.isArray(options.trainers))
    learnerEnrollmentTrainers = new Map(
      options.trainers.map((record) => [
        record.id,
        { id: text(record.id), fullName: text(record.fullName) },
      ]),
    );
  if (Array.isArray(options.qcms))
    learnerEnrollmentQcms = options.qcms.map((quiz) => ({
      id: text(quiz.id),
      sessionId: text(quiz.sessionId),
      moduleId: text(quiz.moduleId),
      title: text(quiz.title),
      accessible: quiz.accessible === true,
    }));
  learnerSessionWindowCache = new WeakMap();
  learnerEnrollmentPage = 1;
  populateLearnerEnrollmentModules();
  renderLearnerEnrollments();
  enrollmentStateSignature = "";
}
function filterLearnerEnrollments() {
  learnerEnrollmentPage = 1;
  renderLearnerEnrollments();
}
document
  .getElementById("learner-enrollment-filters")
  .addEventListener("submit", (event) => {
    event.preventDefault();
    filterLearnerEnrollments();
  });
document
  .getElementById("learner-enrollment-filters")
  .addEventListener("reset", (event) => {
    event.preventDefault();
    enrollmentSearch.value = "";
    enrollmentMode.value = "";
    if (enrollmentStateFilter) enrollmentStateFilter.value = "";
    if (enrollmentModuleFilter) enrollmentModuleFilter.value = "";
    filterLearnerEnrollments();
    enrollmentSearch.focus();
  });
enrollmentSearch.addEventListener("input", filterLearnerEnrollments);
enrollmentMode.addEventListener("change", filterLearnerEnrollments);
enrollmentStateFilter?.addEventListener("change", filterLearnerEnrollments);
enrollmentModuleFilter?.addEventListener("change", filterLearnerEnrollments);
enrollmentBody.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-enrollment-id]");
  if (button) showLearnerEnrollmentDetails(button.dataset.enrollmentId, button);
});
enrollmentPagination.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-page]");
  if (!button || button.disabled) return;
  learnerEnrollmentPage = Number(button.dataset.page);
  renderLearnerEnrollments();
  enrollmentPagination.querySelector('[aria-current="page"]').focus();
});
document
  .getElementById("learner-enrollment-dialog-x")
  .addEventListener("click", () => enrollmentDialog.close());
document
  .getElementById("learner-enrollment-dialog-close")
  .addEventListener("click", () => enrollmentDialog.close());
enrollmentDialog.addEventListener("close", () => {
  if (learnerEnrollmentOpener?.isConnected) learnerEnrollmentOpener.focus();
  else {
    const replacement = [
      ...enrollmentBody.querySelectorAll("button[data-enrollment-id]"),
    ].find(
      (button) => button.dataset.enrollmentId === selectedLearnerEnrollmentId,
    );
    if (replacement) replacement.focus();
    else enrollmentSearch.focus();
  }
  selectedLearnerEnrollmentId = null;
  learnerEnrollmentOpener = null;
});
enrollmentDialog.addEventListener("keydown", (event) => {
  if (event.key !== "Tab") return;
  const first = document.getElementById("learner-enrollment-dialog-x"),
    last = document.getElementById("learner-enrollment-dialog-close");
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});
function refreshLearnerEnrollmentClock() {
  const signature = ownedLearnerEnrollments()
    .map(
      (record) =>
        `${record.id}:${learnerSessionState(learnerEnrollmentSessions.get(record.sessionId))}`,
    )
    .join("|");
  if (signature === enrollmentStateSignature) return;
  const focusedId = document.activeElement?.dataset.enrollmentId;
  enrollmentStateSignature = signature;
  populateLearnerEnrollmentModules();
  renderLearnerEnrollments();
  if (enrollmentDialog.open) {
    const record = ownedLearnerEnrollments().find(
      (entry) => entry.id === selectedLearnerEnrollmentId,
    );
    if (
      record &&
      (!upcomingEnrollmentView ||
        learnerSessionState(learnerEnrollmentSessions.get(record.sessionId)) ===
          "upcoming")
    )
      fillLearnerEnrollmentDetails(record);
    else enrollmentDialog.close();
  } else if (focusedId)
    [...enrollmentBody.querySelectorAll("button[data-enrollment-id]")]
      .find((button) => button.dataset.enrollmentId === focusedId)
      ?.focus();
}
setLearnerEnrollmentsData(learnerEnrollmentExamples, {
  ...learnerEnrollmentContextExample,
  sessions: learnerEnrollmentSessionExamples,
  modules: learnerEnrollmentModuleExamples,
  trainers: learnerEnrollmentTrainerExamples,
  qcms: learnerEnrollmentQcmExamples,
});
[
  enrollmentSearch,
  enrollmentMode,
  enrollmentStateFilter,
  enrollmentModuleFilter,
  document.getElementById("learner-enrollment-reset"),
].forEach((field) => {
  if (field) field.disabled = false;
});
refreshLearnerEnrollmentClock();
setInterval(refreshLearnerEnrollmentClock, 1000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshLearnerEnrollmentClock();
});
// Le fil d’Ariane du QCM revient à cette même modale, sans nouvelle page de détails.
const returnedEnrollmentId = new URLSearchParams(location.search).get(
  "inscription",
);
if (returnedEnrollmentId) {
  const opener = [
    ...enrollmentBody.querySelectorAll("button[data-enrollment-id]"),
  ].find((button) => button.dataset.enrollmentId === returnedEnrollmentId);
  showLearnerEnrollmentDetails(returnedEnrollmentId, opener);
}
