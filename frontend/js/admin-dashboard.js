// Exemples du brief uniquement ; aucune API, authentification ou mutation de statut.
const adminDashboardExamples = {
  statistics: {
    pendingTrainers: 5,
    pendingModules: 8,
    enrollments: 124,
    domains: 6,
  },
  trainers: [
    {
      id: "demo-ahmed",
      fullName: "Ahmed Alami",
      specialty: "JavaScript",
      registeredAt: "2026-12-29",
      status: "en_attente",
    },
    {
      id: "demo-yassine",
      fullName: "Yassine Benali",
      specialty: "MongoDB",
      registeredAt: "2026-12-28",
      status: "en_attente",
    },
    {
      id: "demo-sara",
      fullName: "Sara Amrani",
      specialty: "Python",
      registeredAt: "2026-12-27",
      status: "en_attente",
    },
  ],
  modules: [
    {
      id: "demo-javascript",
      name: "JavaScript",
      trainerId: "demo-ahmed",
      submittedAt: "2026-12-29",
      status: "en_attente",
    },
    {
      id: "demo-python",
      name: "Python",
      trainerId: "demo-yassine",
      submittedAt: "2026-12-28",
      status: "en_attente",
    },
    {
      id: "demo-databases",
      name: "Bases de données",
      trainerId: "demo-sara",
      submittedAt: "2026-12-27",
      status: "en_attente",
    },
  ],
};
let adminDashboardTrainers = new Map();
function adminDashboardDate(value) {
  if (!value) return "—";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value))
    return value.split("-").reverse().join("/");
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("fr-FR").format(date);
}
function appendAdminDate(row, value) {
  const time = document.createElement("time");
  time.dateTime = value || "";
  const icon = document.createElement("i");
  icon.className = "fa-regular fa-calendar";
  icon.setAttribute("aria-hidden", "true");
  time.append(icon, document.createTextNode(adminDashboardDate(value)));
  row.insertCell().append(time);
}
function appendAdminConsult(row, record, kind, label) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "admin-consult-button";
  button.disabled = true;
  button.title = "Consulter — page de détails à venir";
  button.setAttribute("aria-label", `Consulter ${label}`);
  button.setAttribute("aria-describedby", "admin-actions-help");
  button.dataset.action = `view-${kind}`;
  button.dataset.recordId = record.id;
  button.dataset.futureHref =
    kind === "trainer" ? "detail-formateur.html" : "detail-module.html";
  const icon = document.createElement("i");
  icon.className = "fa-regular fa-eye";
  icon.setAttribute("aria-hidden", "true");
  button.append(icon, document.createTextNode("Consulter"));
  const actions = document.createElement("div");
  actions.className = "dashboard-table-actions";
  actions.append(button);
  row.insertCell().append(actions);
}
function createAdminRow(record, number, kind, trainers) {
  const row = document.createElement("tr");
  row.dataset[kind === "trainer" ? "trainerId" : "moduleId"] = record.id;
  row.dataset.status = record.status;
  row.insertCell().textContent = String(number);
  const name = document.createElement("th");
  name.scope = "row";
  name.textContent = kind === "trainer" ? record.fullName : record.name;
  row.append(name);
  row.insertCell().textContent =
    kind === "trainer"
      ? record.specialty
      : trainers.get(record.trainerId)?.fullName || "Non disponible";
  appendAdminDate(
    row,
    kind === "trainer" ? record.registeredAt : record.submittedAt,
  );
  appendAdminConsult(row, record, kind, name.textContent);
  return row;
}
// Adaptateur de présentation provisoire, à aligner sur les véritables schémas Mongoose.
function setAdminDashboardData(data) {
  if (!data || typeof data !== "object") return;
  const statistics = data.statistics || {};
  for (const [key, id] of [
    ["pendingTrainers", "pending-trainers-count"],
    ["pendingModules", "pending-modules-count"],
    ["enrollments", "total-enrollments"],
    ["domains", "total-domains"],
  ]) {
    if (Object.hasOwn(statistics, key))
      document.getElementById(id).textContent =
        Number.isInteger(statistics[key]) && statistics[key] >= 0
          ? new Intl.NumberFormat("fr").format(statistics[key])
          : "—";
  }
  if (typeof data.adminName === "string")
    document.getElementById("admin-full-name").textContent = data.adminName;
  if (Array.isArray(data.trainers))
    adminDashboardTrainers = new Map(
      data.trainers.map((trainer) => [trainer.id, trainer]),
    );
  const trainers = adminDashboardTrainers;
  for (const [records, kind, bodyId, scrollId, emptyId, dateKey] of [
    [
      data.trainers,
      "trainer",
      "pending-trainers-list",
      "pending-trainers-scroll",
      "pending-trainers-empty",
      "registeredAt",
    ],
    [
      data.modules,
      "module",
      "pending-modules-list",
      "pending-modules-scroll",
      "pending-modules-empty",
      "submittedAt",
    ],
  ]) {
    if (!Array.isArray(records)) continue;
    const pending = records
      .filter((record) => record.status === "en_attente")
      .sort(
        (a, b) => (Date.parse(b[dateKey]) || 0) - (Date.parse(a[dateKey]) || 0),
      )
      .slice(0, 3);
    document
      .getElementById(bodyId)
      .replaceChildren(
        ...pending.map((record, index) =>
          createAdminRow(record, index + 1, kind, trainers),
        ),
      );
    document.getElementById(scrollId).hidden = !pending.length;
    document.getElementById(emptyId).hidden = pending.length > 0;
  }
}
setAdminDashboardData(adminDashboardExamples);
