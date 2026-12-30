// Exemples isolés, sans authentification, API ni stockage.
// Aucun compteur d’inscription n’est porté par les profils d’apprenants.
const adminLearnerExamples = [
  {
    id: "learner-amine",
    fullName: "Amine Alami",
    email: "amine@gmail.com",
    phone: "06 12 34 56 78",
  },
  {
    id: "learner-sara",
    fullName: "Sara Benali",
    email: "sara@gmail.com",
    phone: "06 23 45 67 89",
  },
  {
    id: "learner-omar",
    fullName: "Omar Fassi",
    email: "omar@gmail.com",
    phone: "06 34 56 78 90",
  },
  {
    id: "learner-yassine",
    fullName: "Yassine Moutaki",
    email: "yassine@gmail.com",
    phone: "06 45 67 89 01",
  },
  {
    id: "learner-manal",
    fullName: "Manal Nessah",
    email: "manal@gmail.com",
    phone: "06 56 78 90 12",
  },
];
const adminLearnerDomainExamples = [
  { id: "informatique", name: "Informatique" },
  { id: "data-science", name: "Data Science" },
  { id: "reseaux", name: "Réseaux" },
];
const adminLearnerModuleExamples = [
  { id: "module-web", name: "Développement web", domainId: "informatique" },
  {
    id: "module-mongo",
    name: "Bases de données (MongoDB)",
    domainId: "informatique",
  },
  {
    id: "module-python",
    name: "Python pour la Data Science",
    domainId: "data-science",
  },
  { id: "module-reseaux", name: "Sécurité des réseaux", domainId: "reseaux" },
];
const adminLearnerTrainerExamples = [
  { id: "trainer-ahmed", fullName: "Ahmed Alami" },
  { id: "trainer-yassine", fullName: "Yassine Benali" },
  { id: "trainer-sara", fullName: "Sara Amrani" },
  { id: "trainer-manal", fullName: "Manal Nessah" },
];
const adminLearnerSessionExamples = [
  {
    id: "session-web-5",
    title: "Séance 5",
    moduleId: "module-web",
    trainerId: "trainer-ahmed",
    date: "2026-12-20",
    mode: "hybride",
  },
  {
    id: "session-mongo-3",
    title: "Séance 3",
    moduleId: "module-mongo",
    trainerId: "trainer-yassine",
    date: "2026-12-22",
    mode: "hybride",
  },
  {
    id: "session-python-1",
    title: "Séance 1",
    moduleId: "module-python",
    trainerId: "trainer-sara",
    date: "2026-12-28",
    mode: "distance",
  },
  {
    id: "session-reseaux-2",
    title: "Séance 2",
    moduleId: "module-reseaux",
    trainerId: "trainer-manal",
    date: "2026-12-30",
    mode: "hybride",
  },
];
// Le mode appartient à l’inscription : il ne se déduit pas du mode hybride de la séance.
const adminLearnerEnrollmentExamples = [
  {
    id: "enroll-1",
    learnerId: "learner-amine",
    sessionId: "session-web-5",
    participationMode: "presentiel",
  },
  {
    id: "enroll-2",
    learnerId: "learner-amine",
    sessionId: "session-mongo-3",
    participationMode: "distance",
  },
  {
    id: "enroll-3",
    learnerId: "learner-amine",
    sessionId: "session-python-1",
    participationMode: "distance",
  },
  {
    id: "enroll-4",
    learnerId: "learner-sara",
    sessionId: "session-web-5",
    participationMode: "distance",
  },
  {
    id: "enroll-5",
    learnerId: "learner-sara",
    sessionId: "session-python-1",
    participationMode: "distance",
  },
  {
    id: "enroll-6",
    learnerId: "learner-omar",
    sessionId: "session-reseaux-2",
    participationMode: "presentiel",
  },
  {
    id: "enroll-7",
    learnerId: "learner-yassine",
    sessionId: "session-web-5",
    participationMode: "presentiel",
  },
  {
    id: "enroll-8",
    learnerId: "learner-yassine",
    sessionId: "session-mongo-3",
    participationMode: "presentiel",
  },
  {
    id: "enroll-9",
    learnerId: "learner-yassine",
    sessionId: "session-python-1",
    participationMode: "distance",
  },
  {
    id: "enroll-10",
    learnerId: "learner-yassine",
    sessionId: "session-reseaux-2",
    participationMode: "distance",
  },
  {
    id: "enroll-11",
    learnerId: "learner-manal",
    sessionId: "session-mongo-3",
    participationMode: "presentiel",
  },
  {
    id: "enroll-12",
    learnerId: "learner-manal",
    sessionId: "session-reseaux-2",
    participationMode: "distance",
  },
];
