// Catalogue autonome de démonstration. Aucun lien persistant avec les autres maquettes.
// sousDomaine est un tableau ; les noms et les identifiants seront mappés au schéma réel.
const adminDomainExamples = [
  {
    id: "informatique",
    name: "Informatique",
    sousDomaine: [
      { id: "web", name: "Développement web" },
      { id: "databases", name: "Bases de données" },
      { id: "data", name: "Data Science" },
    ],
  },
  {
    id: "management",
    name: "Management",
    sousDomaine: [
      { id: "marketing", name: "Marketing digital" },
      { id: "projets", name: "Gestion de projet" },
    ],
  },
  {
    id: "reseaux",
    name: "Réseaux",
    sousDomaine: [
      { id: "cybersecurite", name: "Cybersécurité" },
      { id: "administration", name: "Administration réseau" },
    ],
  },
  {
    id: "design",
    name: "Design",
    sousDomaine: [
      { id: "ui-ux", name: "UI/UX Design" },
      { id: "graphique", name: "Design graphique" },
    ],
  },
  {
    id: "data-science",
    name: "Data Science",
    sousDomaine: [
      { id: "analyse", name: "Analyse de données" },
      { id: "machine-learning", name: "Machine Learning" },
    ],
  },
];
// Métadonnées d’intégrité pour la présentation, séparées du modèle Domaine.
// Le serveur devra fournir et contrôler les véritables associations et autorisations.
const adminDomainDependencyExamples = {
  informatique: {
    isUsed: true,
    usedSousDomaineIds: ["web", "databases", "data"],
  },
  management: { isUsed: true, usedSousDomaineIds: ["marketing"] },
  reseaux: { isUsed: true, usedSousDomaineIds: ["cybersecurite"] },
  design: { isUsed: false, usedSousDomaineIds: [] },
  "data-science": { isUsed: false, usedSousDomaineIds: [] },
};
