// QCM de démonstration, cohérent avec le module et la séance inscrite.
// prompt/answers/points reprennent la structure du formulaire Création des QCM.
const learnerQcmExamples = [
  {
    id: "demo-web-qcm",
    moduleId: "module-web",
    sessionId: "session-web",
    title: "QCM – Développement Web (HTML, CSS, JS)",
    questions: [
      {
        id: "web-q1",
        prompt: "Quel langage structure le contenu d’une page web ?",
        points: 2,
        answers: ["HTML", "CSS", "SQL", "Python"],
      },
      {
        id: "web-q2",
        prompt: "Quelle propriété CSS permet de changer la couleur du texte ?",
        points: 1,
        answers: ["font-size", "color", "display", "margin"],
      },
      {
        id: "web-q3",
        prompt: "Quel est le rôle de la balise <title> en HTML ?",
        points: 3,
        answers: [
          "Définir un titre dans l’onglet du navigateur",
          "Afficher un titre dans le corps de la page",
          "Créer un titre principal h1",
          "Ajouter un commentaire HTML",
        ],
      },
      {
        id: "web-q4",
        prompt:
          "Quel langage permet de rendre une page web interactive dans le navigateur ?",
        points: 4,
        answers: ["HTML", "CSS", "JavaScript", "SQL"],
      },
      {
        id: "web-q5",
        prompt: "Quelle balise permet de créer un lien hypertexte ?",
        points: 2,
        answers: ["<p>", "<a>", "<div>", "<span>"],
      },
    ],
  },
];
// CORRECTION FICTIVE, réservée à cette maquette locale et jamais rendue pendant le passage.
// Ne pas charger ce dictionnaire dans l’intégration réelle : la correction sera côté serveur.
const learnerQcmDemoCorrections = {
  "demo-web-qcm": {
    "web-q1": 0,
    "web-q2": 1,
    "web-q3": 0,
    "web-q4": 2,
    "web-q5": 1,
  },
};
