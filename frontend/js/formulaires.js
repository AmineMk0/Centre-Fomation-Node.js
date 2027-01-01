// Ajout et retrait de champs dans les formulaires, sans création de données enregistrées.
let numeroChamp = 0;

function copierModele(idModele) {
  const bloc = document
    .getElementById(idModele)
    .content.firstElementChild.cloneNode(true);
  const identifiants = {};
  bloc.querySelectorAll("[id]").forEach((champ) => {
    const ancien = champ.id;
    champ.id = `champ-${numeroChamp++}`;
    identifiants[ancien] = champ.id;
  });
  bloc
    .querySelectorAll(
      "[for], [aria-describedby], [aria-controls], [aria-labelledby]",
    )
    .forEach((element) => {
      for (const attribut of [
        "for",
        "aria-describedby",
        "aria-controls",
        "aria-labelledby",
      ]) {
        if (!element.hasAttribute(attribut)) continue;
        const valeurs = element
          .getAttribute(attribut)
          .split(" ")
          .map((id) => identifiants[id] || id);
        element.setAttribute(attribut, valeurs.join(" "));
      }
    });
  bloc.querySelectorAll("input, textarea, select").forEach((champ) => {
    if (!champ.id) champ.id = `champ-${numeroChamp++}`;
    const groupe = champ.closest(
      ".champ, .trainer-field, .module-chapter-title-group, td",
    );
    const label = groupe?.querySelector("label");
    if (label && !label.htmlFor) label.htmlFor = champ.id;
    if (champ.type === "radio" || champ.type === "checkbox")
      champ.checked = false;
    else champ.value = "";
  });
  return bloc;
}

function destinationChamps(bouton) {
  if (bouton.dataset.cible)
    return document.getElementById(bouton.dataset.cible);
  if (bouton.dataset.ajouter === "element")
    return bouton.closest(".chapitre").querySelector("tbody");
  if (bouton.dataset.ajouter === "reponse")
    return bouton.closest(".question-qcm").querySelector(".reponses-qcm");
}

function ajouterChamps(bouton) {
  const destination = destinationChamps(bouton);
  const bloc = copierModele(bouton.dataset.modele);
  destination.append(bloc);
  // Un chapitre et une question commencent avec des champs vides prêts à saisir.
  if (bouton.dataset.ajouter === "chapitre")
    bloc.querySelector("tbody").append(copierModele("element-template"));
  if (bouton.dataset.ajouter === "question") {
    const reponses = bloc.querySelector(".reponses-qcm");
    reponses.append(
      copierModele("qcm-answer-template"),
      copierModele("qcm-answer-template"),
    );
  }
  numeroterChapitres();
  numeroterQuestions();
  numeroterDomaines();
  bloc.querySelector("input, select, textarea")?.focus();
}

// Ces numéros servent seulement aux libellés et aux noms des champs HTML.
function numeroterChapitres() {
  document
    .querySelectorAll("#module-chapters > .chapitre")
    .forEach((chapitre, index) => {
      chapitre.querySelector(".module-chapter-number").textContent =
        `Chapitre ${index + 1} :`;
      chapitre.querySelector(".titre-chapitre").name =
        `chapitres[${index}][titre]`;
      chapitre.setAttribute("aria-label", `Chapitre ${index + 1}`);
      chapitre.querySelector("caption").textContent =
        `Éléments du chapitre ${index + 1}`;
      chapitre
        .querySelector(".module-chapter-remove")
        .setAttribute("aria-label", `Supprimer le chapitre ${index + 1}`);
      chapitre.querySelectorAll(".element").forEach((element, numero) => {
        element.querySelector(".module-element-number").textContent = String(
          numero + 1,
        );
        element.querySelector(".titre-element").name =
          `chapitres[${index}][elements][${numero}][titre]`;
        element.querySelector(".module-element-duration").name =
          `chapitres[${index}][elements][${numero}][duree]`;
        element.querySelector(".module-element-title-label").textContent =
          `Titre de l'élément ${numero + 1} du chapitre ${index + 1}`;
        element.querySelector(".module-element-duration-label").textContent =
          `Durée en minutes de l'élément ${numero + 1} du chapitre ${index + 1}`;
        element
          .querySelector(".module-element-remove")
          .setAttribute(
            "aria-label",
            `Supprimer l'élément ${numero + 1} du chapitre ${index + 1}`,
          );
      });
    });
}

function numeroterQuestions() {
  document
    .querySelectorAll("#qcm-questions > .question-qcm")
    .forEach((question, index) => {
      question.querySelector(".qcm-question-number").textContent =
        `Question ${index + 1}`;
      question.querySelector(".qcm-prompt").name =
        `questions[${index}][enonce]`;
      question.querySelector(".qcm-points").name =
        `questions[${index}][points]`;
      question.querySelectorAll(".reponse-qcm").forEach((reponse, numero) => {
        reponse
          .querySelector(".qcm-answer-text")
          .setAttribute(
            "aria-label",
            `Proposition ${numero + 1} de la question ${index + 1}`,
          );
        reponse.querySelector(".qcm-answer-text").name =
          `questions[${index}][propositions][${numero}][texte]`;
        const choix = reponse.querySelector(".qcm-correct");
        choix.name = `questions[${index}][bonneReponseIndex]`;
        choix.value = String(numero);
        choix.setAttribute(
          "aria-label",
          `Réponse ${numero + 1} correcte pour la question ${index + 1}`,
        );
      });
    });
}

function numeroterDomaines() {
  document
    .querySelectorAll("#domains-list > .champs-repetes")
    .forEach((domaine, index) => {
      domaine.querySelector('[data-field="domain"]').name =
        `domains[${index}][domain]`;
      domaine.querySelector('[data-field="subdomains"]').name =
        `domains[${index}][subdomains][]`;
    });
  document
    .querySelectorAll('[data-field="qualification"]')
    .forEach((champ) => (champ.name = "qualifications[]"));
  document
    .querySelectorAll('[data-field="experience"]')
    .forEach((champ) => (champ.name = "experiences[]"));
  document
    .querySelectorAll("#admin-domain-subdomain-fields input")
    .forEach((champ, index) => (champ.name = `sousDomaine[${index}][name]`));
}

document.addEventListener("click", (evenement) => {
  const bouton = evenement.target.closest("button");
  if (!bouton || bouton.disabled) return;
  if (bouton.dataset.ajouter) ajouterChamps(bouton);
  if (bouton.dataset.retirer) {
    bouton.closest(bouton.dataset.retirer).remove();
    numeroterChapitres();
    numeroterQuestions();
    numeroterDomaines();
  }
  if (bouton.dataset.focus)
    bouton.closest("tr").querySelector(bouton.dataset.focus).focus();
});
numeroterChapitres();
numeroterQuestions();
numeroterDomaines();
