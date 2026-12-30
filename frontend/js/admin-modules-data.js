// Données isolées de démonstration. Les durées suivent l’adaptateur en minutes déjà utilisé.
const adminModuleDomainExamples = [
  {
    id: "informatique",
    name: "Informatique",
    sousDomaines: [
      { id: "web", name: "Développement web" },
      { id: "databases", name: "Bases de données" },
      { id: "data", name: "Data Science" },
    ],
  },
  {
    id: "reseaux",
    name: "Réseaux",
    sousDomaines: [{ id: "securite", name: "Sécurité informatique" }],
  },
];
const adminModuleTrainerExamples = [
  {
    id: "demo-ahmed",
    fullName: "Ahmed Alami",
    photoUrl: "../../assets/images/trainer-yassine.jpg",
  },
  {
    id: "demo-yassine",
    fullName: "Yassine Benali",
    photoUrl: "../../assets/images/trainer-yassine.jpg",
  },
  {
    id: "demo-sara",
    fullName: "Sara Amrani",
    photoUrl: "../../assets/images/student-hero.png",
  },
  {
    id: "demo-omar",
    fullName: "Omar El Fassi",
    photoUrl: "../../assets/images/student-male.png",
  },
  {
    id: "demo-manal",
    fullName: "Manal Nessah",
    photoUrl: "../../assets/images/student-hero.png",
  },
];
const adminModuleExamples = [
  {
    id: "demo-js",
    name: "JavaScript",
    trainerId: "demo-ahmed",
    domain: { id: "informatique", name: "Informatique" },
    subdomain: { id: "web", name: "Développement web" },
    status: "en_attente",
    chapters: [
      {
        title: "Introduction à JavaScript",
        elements: [
          { title: "Les variables", durationMinutes: 120 },
          { title: "Les types de données", durationMinutes: 180 },
        ],
      },
      {
        title: "Les fonctions",
        elements: [
          { title: "Déclaration des fonctions", durationMinutes: 300 },
          { title: "Fonctions avancées", durationMinutes: 600 },
        ],
      },
    ],
  },
  {
    id: "demo-mongodb",
    name: "MongoDB",
    trainerId: "demo-yassine",
    domain: { id: "informatique", name: "Informatique" },
    subdomain: { id: "databases", name: "Bases de données" },
    status: "valide",
    chapters: [
      {
        title: "Les bases documentaires",
        elements: [
          { title: "Documents et collections", durationMinutes: 300 },
          { title: "Requêtes de base", durationMinutes: 240 },
        ],
      },
      {
        title: "Agrégations",
        elements: [
          { title: "Pipelines", durationMinutes: 180 },
          { title: "Mise en pratique", durationMinutes: 180 },
        ],
      },
    ],
  },
  {
    id: "demo-python",
    name: "Python",
    trainerId: "demo-sara",
    domain: { id: "informatique", name: "Informatique" },
    subdomain: { id: "data", name: "Data Science" },
    status: "refuse",
    refusalReason:
      "Préciser les objectifs du chapitre consacré à l’analyse des données.",
    chapters: [
      {
        title: "Fondamentaux de Python",
        elements: [
          { title: "Syntaxe et structures", durationMinutes: 600 },
          { title: "Fonctions", durationMinutes: 300 },
        ],
      },
      {
        title: "Analyse des données",
        elements: [
          { title: "Préparation des données", durationMinutes: 300 },
          { title: "Exploration", durationMinutes: 300 },
        ],
      },
    ],
  },
  {
    id: "demo-html",
    name: "HTML & CSS",
    trainerId: "demo-omar",
    domain: { id: "informatique", name: "Informatique" },
    subdomain: { id: "web", name: "Développement web" },
    status: "en_attente",
    chapters: [
      {
        title: "Structure HTML",
        elements: [
          { title: "Sémantique", durationMinutes: 240 },
          { title: "Formulaires", durationMinutes: 300 },
        ],
      },
      {
        title: "Mise en page CSS",
        elements: [
          { title: "Flexbox", durationMinutes: 180 },
          { title: "Interfaces responsives", durationMinutes: 360 },
        ],
      },
    ],
  },
  {
    id: "demo-reseaux",
    name: "Réseaux",
    trainerId: "demo-manal",
    domain: { id: "reseaux", name: "Réseaux" },
    subdomain: { id: "securite", name: "Sécurité informatique" },
    status: "valide",
    chapters: [
      {
        title: "Fondamentaux des réseaux",
        elements: [
          { title: "Architecture", durationMinutes: 360 },
          { title: "Protocoles", durationMinutes: 240 },
        ],
      },
      {
        title: "Sécurité des réseaux",
        elements: [
          { title: "Protection des accès", durationMinutes: 600 },
          { title: "Audit", durationMinutes: 600 },
        ],
      },
    ],
  },
];
