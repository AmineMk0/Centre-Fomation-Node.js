// Données autonomes de démonstration : aucune authentification ou inscription enregistrée.
const learnerEnrollmentContextExample = {
  learnerId: "demo-amine",
  fullName: "Amine Moutaki",
  timeZone: "Africa/Casablanca",
};
const learnerEnrollmentTrainerExamples = [
  { id: "trainer-ahmed", fullName: "Ahmed Alami" },
  { id: "trainer-yassine", fullName: "Yassine Benali" },
  { id: "trainer-sara", fullName: "Sara Amrani" },
];
const learnerEnrollmentModuleExamples = [
  {
    id: "module-web",
    name: "Développement Web (HTML, CSS, JS)",
    domain: { id: "informatique", name: "Informatique" },
    subdomain: { id: "web", name: "Développement web" },
    chapters: [
      {
        id: "web-intro",
        title: "Introduction au développement web",
        elements: [
          {
            id: "web-presentation",
            title: "Présentation du Web",
            durationMinutes: 20,
          },
          {
            id: "web-html",
            title: "Structure d’une page HTML",
            durationMinutes: 40,
          },
          {
            id: "web-css",
            title: "Mise en forme avec CSS",
            durationMinutes: 30,
          },
        ],
      },
      {
        id: "web-js",
        title: "JavaScript avancé",
        elements: [
          { id: "web-dom", title: "Manipulation du DOM", durationMinutes: 60 },
          { id: "web-api", title: "Appels réseau", durationMinutes: 40 },
        ],
      },
    ],
  },
  {
    id: "module-mongo",
    name: "Bases de Données (MongoDB)",
    domain: { id: "informatique", name: "Informatique" },
    subdomain: { id: "databases", name: "Bases de données" },
    chapters: [
      {
        id: "mongo-intro",
        title: "Bases documentaires",
        elements: [
          {
            id: "mongo-documents",
            title: "Documents et collections",
            durationMinutes: 60,
          },
          {
            id: "mongo-queries",
            title: "Requêtes de base",
            durationMinutes: 60,
          },
          { id: "mongo-indexes", title: "Indexation", durationMinutes: 40 },
        ],
      },
    ],
  },
  {
    id: "module-python",
    name: "Python pour la Data Science",
    domain: { id: "data-ia", name: "Data & IA" },
    subdomain: { id: "data-science", name: "Data Science" },
    chapters: [
      {
        id: "py-intro",
        title: "Prise en main de Python",
        elements: [
          {
            id: "py-syntax",
            title: "Syntaxe et variables",
            durationMinutes: 60,
          },
          {
            id: "py-data",
            title: "Structures de données",
            durationMinutes: 30,
          },
        ],
      },
      {
        id: "py-analysis",
        title: "Analyse de données",
        elements: [
          {
            id: "py-pandas",
            title: "Introduction à Pandas",
            durationMinutes: 90,
          },
        ],
      },
    ],
  },
];
const learnerEnrollmentSessionExamples = [
  // Séances passées communes à Mes inscriptions et Mes évaluations.
  {
    id: "session-web-past",
    title: "Séance 4",
    moduleId: "module-web",
    trainerId: "trainer-ahmed",
    date: "2026-12-25",
    startTime: "14:00",
    durationMinutes: 120,
    price: 300,
    chapterIds: ["web-intro"],
    elementIds: ["web-presentation", "web-html"],
  },
  {
    id: "session-mongo-past",
    title: "Séance 2",
    moduleId: "module-mongo",
    trainerId: "trainer-yassine",
    date: "2026-12-27",
    startTime: "10:00",
    durationMinutes: 120,
    price: 450,
    chapterIds: ["mongo-intro"],
    elementIds: ["mongo-documents", "mongo-queries"],
  },

  {
    id: "session-web",
    title: "Séance 5",
    moduleId: "module-web",
    trainerId: "trainer-ahmed",
    date: "2027-01-05",
    startTime: "14:00",
    durationMinutes: 120,
    price: 300,
    chapterIds: ["web-intro"],
    elementIds: ["web-presentation", "web-html"],
  },
  {
    id: "session-mongo",
    title: "Séance 3",
    moduleId: "module-mongo",
    trainerId: "trainer-yassine",
    date: "2027-01-08",
    startTime: "10:00",
    durationMinutes: 120,
    price: 450,
    chapterIds: ["mongo-intro"],
    elementIds: ["mongo-documents", "mongo-queries"],
  },
  {
    id: "session-python",
    title: "Séance 1",
    moduleId: "module-python",
    trainerId: "trainer-sara",
    date: "2027-01-12",
    startTime: "09:00",
    durationMinutes: 90,
    price: 400,
    chapterIds: ["py-intro"],
    elementIds: ["py-syntax", "py-data"],
  },
];
const learnerEnrollmentExamples = [
  {
    id: "enrollment-web-past",
    learnerId: "demo-amine",
    sessionId: "session-web-past",
    participationMode: "distance",
  },
  {
    id: "enrollment-mongo-past",
    learnerId: "demo-amine",
    sessionId: "session-mongo-past",
    participationMode: "presentiel",
  },

  {
    id: "enrollment-web",
    learnerId: "demo-amine",
    sessionId: "session-web",
    participationMode: "distance",
  },
  {
    id: "enrollment-mongo",
    learnerId: "demo-amine",
    sessionId: "session-mongo",
    participationMode: "presentiel",
  },
  {
    id: "enrollment-python",
    learnerId: "demo-amine",
    sessionId: "session-python",
    participationMode: "distance",
  },
];

// Index d’accès fourni séparément des questions et des corrections.
// Le backend devra déterminer cette autorisation pour l’apprenant authentifié.
const learnerEnrollmentQcmExamples = [
  {
    id: "demo-web-qcm",
    sessionId: "session-web",
    moduleId: "module-web",
    title: "QCM – Développement Web (HTML, CSS, JS)",
    accessible: true,
  },
];
