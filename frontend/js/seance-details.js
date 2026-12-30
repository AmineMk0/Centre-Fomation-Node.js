// Adaptateur d’affichage provisoire : aucun contrat Mongoose n’est présent dans le dépôt.
// Les exemples de réponses ci-dessous sont statiques ; aucun apprenant n’est confirmé par ce script.
const attendanceLearnerExamples = [
  {
    id: "demo-amine",
    fullName: "Amine Moutaki",
    email: "amine@email.com",
    participationMode: "distance",
  },
  {
    id: "demo-manal",
    fullName: "Manal Nessah",
    email: "manal@email.com",
    participationMode: "distance",
  },
  {
    id: "demo-yahya",
    fullName: "Yahya Mouhim",
    email: "yahya@email.com",
    participationMode: "distance",
  },
];
const attendanceSnapshots = new Map([
  [
    "list-session-13",
    {
      sessionId: "list-session-13",
      enrolledCount: 2,
      learners: [],
      checks: [],
    },
  ],
  [
    "list-session-12",
    {
      sessionId: "list-session-12",
      enrolledCount: 3,
      learners: attendanceLearnerExamples,
      checks: [
        {
          id: "demo-check-1",
          startedAt: "2026-12-28T10:20:00+01:00",
          deadlineAt: "2026-12-28T10:22:00+01:00",
          closedAt: "2026-12-28T10:22:00+01:00",
          participants: [
            {
              learnerId: "demo-amine",
              status: "confirmed",
              confirmedAt: "2026-12-28T10:20:35+01:00",
            },
            {
              learnerId: "demo-manal",
              status: "confirmed",
              confirmedAt: "2026-12-28T10:21:10+01:00",
            },
            {
              learnerId: "demo-yahya",
              status: "no-response",
              confirmedAt: null,
            },
          ],
        },
        {
          id: "demo-check-2",
          startedAt: "2026-12-28T11:10:00+01:00",
          deadlineAt: "2026-12-28T11:12:00+01:00",
          closedAt: "2026-12-28T11:12:00+01:00",
          participants: [
            {
              learnerId: "demo-amine",
              status: "confirmed",
              confirmedAt: "2026-12-28T11:10:40+01:00",
            },
            {
              learnerId: "demo-manal",
              status: "no-response",
              confirmedAt: null,
            },
            {
              learnerId: "demo-yahya",
              status: "no-response",
              confirmedAt: null,
            },
          ],
        },
      ],
    },
  ],
  [
    "list-session-5",
    {
      sessionId: "list-session-5",
      enrolledCount: 3,
      learners: [
        ...attendanceLearnerExamples.slice(0, 2),
        {
          id: "demo-yahya",
          fullName: "Yahya Mouhim",
          email: "yahya@email.com",
          participationMode: "presentiel",
        },
      ],
      checks: [],
    },
  ],
  [
    "list-session-4",
    { sessionId: "list-session-4", enrolledCount: 1, learners: [], checks: [] },
  ],
]);
let selectedDetailsSessionId = null;
let selectedAttendanceCheckId = null; // null suit la dernière vérification reçue.
let sessionDetailsOpener = null;
let attendanceLauncher = null;
const attendanceRequests = new Set();
let attendanceTimer = null;
const detailsView = document.getElementById("session-details-view");
const sessionsListView = document.getElementById("sessions-list-view");
const attendanceLaunch = document.getElementById("attendance-launch");
const attendanceLabels = {
  pending: "En attente",
  confirmed: "Présence confirmée",
  "no-response": "Sans réponse",
};

function selectedDetailsSession() {
  return ownedTrainerSessions().find(
    (session) =>
      session.id === selectedDetailsSessionId &&
      session.actions?.canView === true,
  );
}
function supportsRemoteAttendance(session) {
  return session.mode === "distance" || session.mode === "hybride";
}
function attendanceClock(snapshot) {
  return Date.now() + (snapshot.clockOffsetMs || 0);
}
function attendanceTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("fr-FR", {
        timeZone:
          attendanceSnapshots.get(selectedDetailsSessionId)?.timeZone ||
          "Africa/Casablanca",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }).format(date);
}
function attendanceChecks(snapshot) {
  return [...(snapshot.checks || [])].sort(
    (a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt),
  );
}
function remoteAttendanceLearners(snapshot) {
  return (snapshot.learners || []).filter(
    (learner) => learner.participationMode === "distance",
  );
}
function attendanceStatus(check, participant, snapshot) {
  if (participant.status === "confirmed") return "confirmed";
  if (
    participant.status === "no-response" ||
    check.closedAt ||
    Date.parse(check.deadlineAt) <= attendanceClock(snapshot)
  )
    return "no-response";
  return "pending";
}
function attendanceRate(learnerId, snapshot) {
  const expected = attendanceChecks(snapshot).filter((check) =>
    (check.participants || []).some(
      (participant) => participant.learnerId === learnerId,
    ),
  );
  if (!expected.length) return "—";
  const confirmed = expected.filter((check) =>
    (check.participants || []).some(
      (participant) =>
        participant.learnerId === learnerId &&
        participant.status === "confirmed",
    ),
  ).length;
  return `${new Intl.NumberFormat("fr", { maximumFractionDigits: 1 }).format((confirmed / expected.length) * 100)} %`;
}
function appendSessionSummary(label, value) {
  const group = document.createElement("div"),
    term = document.createElement("dt"),
    description = document.createElement("dd");
  term.textContent = label;
  description.textContent = value;
  group.append(term, description);
  document.getElementById("session-details-summary").append(group);
}
function renderSessionDetails() {
  const session = selectedDetailsSession();
  if (!session) {
    returnToSessionList();
    return;
  }
  const snapshot = attendanceSnapshots.get(session.id) || {
    sessionId: session.id,
    learners: [],
    checks: [],
  };
  const module = sessionModuleRecord(session);
  document.getElementById("session-details-name").textContent =
    `${module.name} — ${session.title}`;
  document.getElementById("session-details-summary").replaceChildren();
  for (const [label, value] of [
    ["Module", module.name],
    ["Date", sessionListDate(session.date)],
    ["Horaires", `${session.startTime} – ${session.endTime}`],
    ["Durée", sessionListDuration(session)],
    ["Mode de formation", sessionModeLabels[session.mode] || session.mode],
    ["Tarif", `${new Intl.NumberFormat("fr-FR").format(session.price)} DH`],
    ["Nombre de places", String(session.capacity)],
    [
      "Nombre d’inscrits",
      Number.isInteger(snapshot.enrolledCount)
        ? String(snapshot.enrolledCount)
        : "Non disponible",
    ],
  ])
    appendSessionSummary(label, value);
  const content = document.getElementById("session-details-content");
  content.replaceChildren();
  const elements = new Set(session.elementIds || []);
  (module.chapters || []).forEach((chapter) => {
    if (
      !(session.chapterIds || []).includes(chapter.id) &&
      !chapter.elements.some((element) => elements.has(element.id))
    )
      return;
    const title = document.createElement("h3");
    title.textContent = chapter.title;
    const list = document.createElement("ul");
    chapter.elements
      .filter((element) => elements.has(element.id))
      .forEach((element) => {
        const item = document.createElement("li");
        item.textContent = element.title;
        list.append(item);
      });
    content.append(title, list);
  });
  if (!content.children.length)
    content.textContent = "Aucun contenu pédagogique renseigné.";
  const remote = supportsRemoteAttendance(session);
  document.getElementById("session-attendance-section").hidden = !remote;
  document.getElementById("session-attendance-unavailable").hidden = remote;
  if (remote) renderAttendance(snapshot);
}
function attendanceLaunchReason(session, snapshot) {
  if (!supportsRemoteAttendance(session))
    return "Le suivi automatique concerne uniquement la participation à distance.";
  if (attendanceRequests.has(session.id))
    return "Demande de lancement en cours…";
  if (!remoteAttendanceLearners(snapshot).length)
    return "Aucun apprenant inscrit à distance pour cette séance.";
  if (attendanceChecks(snapshot).some((check) => !check.closedAt))
    return "Une vérification est déjà ouverte. Attendez sa clôture par le serveur.";
  if (!attendanceLauncher)
    return "Le lancement nécessite la connexion au backend. Aucune notification n’est envoyée.";
  const now = attendanceClock(snapshot),
    start = Date.parse(snapshot.startsAt),
    end = Date.parse(snapshot.endsAt);
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    !(start <= now && now < end)
  )
    return "La vérification est autorisée uniquement pendant une séance en cours, selon les horaires validés par le serveur.";
  if (
    snapshot.canStartVerification !== true ||
    !(
      Number.isFinite(snapshot.confirmationWindowSeconds) &&
      snapshot.confirmationWindowSeconds > 0
    )
  )
    return "Le serveur doit autoriser la vérification et fournir la durée de confirmation prévue par l’énoncé.";
  return "";
}
function renderAttendanceState(snapshot) {
  const session = selectedDetailsSession();
  if (!session) return;
  const checks = attendanceChecks(snapshot);
  const active = checks.findLast((check) => !check.closedAt);
  const state = document.getElementById("attendance-state");
  let message = "Aucune vérification lancée.";
  if (active)
    message =
      Date.parse(active.deadlineAt) > attendanceClock(snapshot)
        ? "Vérification en cours."
        : "Délai écoulé — clôture serveur en attente.";
  else if (checks.length) message = "Vérification terminée.";
  if (state.textContent !== message) state.textContent = message;
  const countdown = document.getElementById("attendance-countdown");
  const deadline = active ? Date.parse(active.deadlineAt) : NaN;
  countdown.hidden = !Number.isFinite(deadline);
  if (!countdown.hidden) {
    const seconds = Math.max(
      0,
      Math.ceil((deadline - attendanceClock(snapshot)) / 1000),
    );
    document.getElementById("attendance-countdown-value").textContent =
      `${Math.floor(seconds / 60)
        .toString()
        .padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
  }
  const reason = attendanceLaunchReason(session, snapshot);
  attendanceLaunch.disabled = Boolean(reason);
  document.getElementById("attendance-launch-help").textContent =
    reason ||
    "La demande sera traitée par le backend pour les seuls apprenants participant à distance.";
}
function renderAttendance(snapshot) {
  renderAttendanceState(snapshot);
  const checks = attendanceChecks(snapshot);
  const selected =
    checks.find((check) => check.id === selectedAttendanceCheckId) ||
    checks.at(-1);
  document.getElementById("attendance-selected-check").textContent = selected
    ? `Vérification ${checks.indexOf(selected) + 1} — lancement à ${attendanceTime(selected.startedAt)}`
    : "Les résultats apparaîtront après réception d’une vérification.";
  document.getElementById("attendance-show-latest").hidden =
    !selectedAttendanceCheckId;
  const body = document.getElementById("attendance-table-body");
  body.replaceChildren();
  const learners = remoteAttendanceLearners(snapshot);
  const learnerMap = new Map(
    (snapshot.learnerDirectory || learners)
      .filter((learner) => learner.participationMode === "distance")
      .map((learner) => [learner.id, learner]),
  );
  // Chaque vérification conserve sa propre liste de destinataires attendus.
  const visible = selected
    ? (selected.participants || [])
        .map((participant) => learnerMap.get(participant.learnerId))
        .filter(Boolean)
    : learners;
  visible.forEach((learner, index) => {
    const participant = selected?.participants.find(
      (entry) => entry.learnerId === learner.id,
    );
    const row = document.createElement("tr");
    row.insertCell().textContent = String(index + 1);
    const name = document.createElement("th");
    name.scope = "row";
    name.textContent = learner.fullName;
    row.append(name);
    row.insertCell().textContent = learner.email;
    const tag = document.createElement("span");
    tag.className = "attendance-tag";
    if (selected && participant) {
      tag.dataset.status = attendanceStatus(selected, participant, snapshot);
      tag.textContent = attendanceLabels[tag.dataset.status];
    } else tag.textContent = "Aucune vérification";
    row.insertCell().append(tag);
    row.insertCell().textContent =
      participant?.status === "confirmed"
        ? attendanceTime(participant.confirmedAt)
        : "—";
    row.insertCell().textContent = attendanceRate(learner.id, snapshot);
    body.append(row);
  });
  document.getElementById("attendance-table-scroll").hidden = !visible.length;
  const learnersEmpty = document.getElementById("attendance-learners-empty");
  learnersEmpty.hidden = visible.length > 0;
  learnersEmpty.textContent = learners.length
    ? "Aucun apprenant concerné par cette vérification."
    : "Aucun apprenant inscrit à distance pour cette séance.";
  const history = document.getElementById("attendance-history-body");
  history.replaceChildren();
  const closed = checks.filter((check) => check.closedAt);
  closed.forEach((check) => {
    const row = document.createElement("tr");
    const participants = check.participants || [];
    for (const value of [
      checks.indexOf(check) + 1,
      attendanceTime(check.startedAt),
      attendanceTime(check.closedAt),
      participants.filter((p) => p.status === "confirmed").length,
      participants.filter(
        (p) => attendanceStatus(check, p, snapshot) === "no-response",
      ).length,
    ])
      row.insertCell().textContent = String(value);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "dashboard-icon-action";
    button.dataset.checkId = check.id;
    button.title = "Consulter la vérification";
    button.setAttribute(
      "aria-label",
      `Consulter la vérification ${checks.indexOf(check) + 1}`,
    );
    const icon = document.createElement("i");
    icon.className = "fa-regular fa-eye";
    icon.setAttribute("aria-hidden", "true");
    button.append(icon);
    row.insertCell().append(button);
    history.append(row);
  });
  document.getElementById("attendance-history-scroll").hidden = !closed.length;
  const empty = document.getElementById("attendance-history-empty");
  empty.hidden = closed.length > 0;
  empty.textContent = checks.length
    ? "Aucune vérification clôturée."
    : "Aucune vérification lancée.";
}
function showSessionDetails(id, opener) {
  const session = ownedTrainerSessions().find(
    (record) => record.id === id && record.actions?.canView === true,
  );
  if (!session) return;
  selectedDetailsSessionId = id;
  selectedAttendanceCheckId = null;
  sessionDetailsOpener = opener;
  document.getElementById("attendance-feedback").hidden = true;
  sessionsListView.hidden = true;
  detailsView.hidden = false;
  document.title = "Détails de la séance — CFP";
  renderSessionDetails();
  document.getElementById("session-details-title").focus();
  clearInterval(attendanceTimer);
  attendanceTimer = setInterval(() => {
    const snapshot = attendanceSnapshots.get(selectedDetailsSessionId);
    const current = selectedDetailsSession();
    if (snapshot && current && supportsRemoteAttendance(current)) {
      const active = attendanceChecks(snapshot).findLast(
        (check) => !check.closedAt,
      );
      const before = document.getElementById("attendance-state").textContent;
      renderAttendanceState(snapshot);
      // À l’expiration : affichage Sans réponse, sans inventer une clôture persistée.
      if (
        active &&
        before !== document.getElementById("attendance-state").textContent
      )
        renderAttendance(snapshot);
    }
  }, 1000);
}
function returnToSessionList() {
  clearInterval(attendanceTimer);
  attendanceTimer = null;
  selectedDetailsSessionId = null;
  selectedAttendanceCheckId = null;
  detailsView.hidden = true;
  sessionsListView.hidden = false;
  document.title = "Mes séances — CFP";
  if (sessionDetailsOpener?.isConnected) sessionDetailsOpener.focus();
  else sessionsSearch.focus();
}
// Appeler avec les données reçues par le futur chargement, polling ou canal temps réel.
function setSessionAttendanceData(sessionId, data) {
  if (
    !data ||
    data.sessionId !== sessionId ||
    !ownedTrainerSessions().some((session) => session.id === sessionId)
  )
    return;
  const previous = attendanceSnapshots.get(sessionId) || {
    sessionId,
    learners: [],
    checks: [],
  };
  const checks = new Map(
    (previous.checks || []).map((check) => [check.id, check]),
  );
  (data.checks || []).forEach((check) => checks.set(check.id, check));
  const learners = new Map(
    (previous.learnerDirectory || previous.learners || []).map((learner) => [
      learner.id,
      learner,
    ]),
  );
  (data.learners || []).forEach((learner) => learners.set(learner.id, learner));
  const serverTime = Date.parse(data.serverNow);
  const snapshot = {
    ...previous,
    ...data,
    learners: Array.isArray(data.learners)
      ? data.learners
      : previous.learners || [],
    learnerDirectory: [...learners.values()],
    checks: [...checks.values()],
    clockOffsetMs: Number.isFinite(serverTime)
      ? serverTime - Date.now()
      : previous.clockOffsetMs || 0,
  };
  attendanceSnapshots.set(sessionId, snapshot);
  if (selectedDetailsSessionId === sessionId) renderSessionDetails();
}
// Injecter seulement une vraie fonction d’intégration ; aucun connecteur fictif par défaut.
function connectAttendanceLauncher(launchVerification) {
  attendanceLauncher =
    typeof launchVerification === "function" ? launchVerification : null;
  if (selectedDetailsSessionId) renderSessionDetails();
}
attendanceLaunch.addEventListener("click", async () => {
  const session = selectedDetailsSession();
  const snapshot = attendanceSnapshots.get(session?.id);
  if (!session || !snapshot || attendanceLaunchReason(session, snapshot))
    return;
  attendanceRequests.add(session.id);
  renderAttendanceState(snapshot);
  const feedback = document.getElementById("attendance-feedback");
  feedback.hidden = true;
  try {
    const received = await attendanceLauncher(session.id);
    if (
      received?.sessionId !== session.id ||
      !Array.isArray(received.checks) ||
      !received.checks.some(
        (check) =>
          !check.closedAt && Number.isFinite(Date.parse(check.deadlineAt)),
      )
    )
      throw new Error("missing-verification");
    setSessionAttendanceData(session.id, received);
  } catch {
    if (selectedDetailsSessionId === session.id) {
      feedback.textContent =
        "Le lancement n’a pas pu être confirmé. Actualisez les données du serveur avant de réessayer.";
      feedback.hidden = false;
    }
    // Pas de nouvelle demande tant que le serveur n’a pas clarifié l’état du lancement.
    const current = attendanceSnapshots.get(session.id);
    attendanceSnapshots.set(session.id, {
      ...current,
      canStartVerification: false,
    });
  } finally {
    attendanceRequests.delete(session.id);
    if (selectedDetailsSessionId === session.id) renderSessionDetails();
  }
});
sessionsBody.addEventListener("click", (event) => {
  const button = event.target.closest('[data-action="view-session"]');
  if (button && !button.disabled)
    showSessionDetails(button.dataset.sessionId, button);
});
document
  .getElementById("session-details-back")
  .addEventListener("click", (event) => {
    event.preventDefault();
    returnToSessionList();
  });
document
  .getElementById("attendance-history-body")
  .addEventListener("click", (event) => {
    const button = event.target.closest("button[data-check-id]");
    const snapshot = attendanceSnapshots.get(selectedDetailsSessionId);
    if (!button || !snapshot) return;
    selectedAttendanceCheckId = button.dataset.checkId;
    renderAttendance(snapshot);
    document.getElementById("attendance-show-latest").focus();
  });
document
  .getElementById("attendance-show-latest")
  .addEventListener("click", () => {
    selectedAttendanceCheckId = null;
    const snapshot = attendanceSnapshots.get(selectedDetailsSessionId);
    if (snapshot) renderAttendance(snapshot);
    document.getElementById("attendance-table-scroll").focus();
  });
document.addEventListener("trainer-sessions-updated", () => {
  if (selectedDetailsSessionId) renderSessionDetails();
});
