// Interactions d'affichage uniquement : aucune sauvegarde ni règle métier.
let dernierBoutonModal = null;

function ouvrirModal(bouton) {
  const modal = document.getElementById(bouton.dataset.modal);
  dernierBoutonModal = bouton;
  modal.showModal();
  modal.scrollTop = 0;
}

function afficherProfil(bouton) {
  const formateur = bouton.dataset.profil === "formateur";
  document.querySelectorAll("[data-profil]").forEach((onglet) => {
    onglet.setAttribute("aria-selected", String(onglet === bouton));
    onglet.tabIndex = onglet === bouton ? 0 : -1;
  });
  document.getElementById("trainer-fields").hidden = !formateur;
  document.getElementById("trainer-fields").disabled = !formateur;
  document.getElementById("registration-role").value = bouton.dataset.profil;
  document
    .getElementById("register-section")
    .classList.toggle("register-trainer", formateur);
  document
    .getElementById("registration-panel")
    .setAttribute("aria-labelledby", bouton.id);
}

function basculerChapitre(bouton) {
  const ouvert = bouton.getAttribute("aria-expanded") === "true";
  const cibles = bouton.getAttribute("aria-controls");
  if (cibles)
    cibles
      .split(" ")
      .forEach((id) => (document.getElementById(id).hidden = ouvert));
  else
    bouton.closest(".chapitre").querySelector(bouton.dataset.replier).hidden =
      ouvert;
  bouton.setAttribute("aria-expanded", String(!ouvert));
  bouton.setAttribute(
    "aria-label",
    ouvert ? "Développer le chapitre" : "Réduire le chapitre",
  );
}

function basculerMotDePasse(bouton) {
  const champ = document.getElementById(bouton.dataset.motDePasse);
  const visible = champ.type === "password";
  champ.type = visible ? "text" : "password";
  bouton.setAttribute("aria-pressed", String(visible));
  bouton.setAttribute(
    "aria-label",
    (visible ? "Masquer" : "Afficher") + " le mot de passe",
  );
  bouton.querySelector("i").className = visible
    ? "fa-regular fa-eye-slash"
    : "fa-regular fa-eye";
}

// Les commandes restent accessibles après le remplacement du contenu d'une modale.
document.addEventListener("click", (evenement) => {
  const bouton = evenement.target.closest("button, a[role='button']");
  if (!bouton || bouton.disabled) return;
  if (bouton.dataset.modal) ouvrirModal(bouton);
  if (bouton.hasAttribute("data-fermer")) bouton.closest("dialog").close();
  if (bouton.dataset.replier) basculerChapitre(bouton);
  if (bouton.dataset.profil) afficherProfil(bouton);
  if (bouton.dataset.motDePasse) basculerMotDePasse(bouton);
});

document.querySelectorAll("dialog").forEach((modal) => {
  modal.addEventListener("close", () => dernierBoutonModal?.focus());
  modal.addEventListener("click", (evenement) => {
    const zone = modal.getBoundingClientRect();
    const exterieur =
      evenement.clientX < zone.left ||
      evenement.clientX > zone.right ||
      evenement.clientY < zone.top ||
      evenement.clientY > zone.bottom;
    if (evenement.target === modal && exterieur) modal.close();
  });
});

// Colorer les étoiles ne soumet pas une évaluation et ne calcule aucune statistique.
document.addEventListener("change", (evenement) => {
  if (evenement.target.closest("#learner-qcm-question")) {
    document.querySelectorAll(".passage-qcm-answer").forEach((reponse) => {
      reponse.dataset.selected = String(reponse.querySelector("input").checked);
    });
  }
  if (!evenement.target.closest("#evaluation-stars")) return;
  const note = Number(evenement.target.value);
  document.querySelectorAll(".evaluation-star").forEach((etoile, index) => {
    etoile.dataset.selected = String(index < note);
    etoile.querySelector("i").className =
      `fa-${index < note ? "solid" : "regular"} fa-star`;
  });
  document.getElementById("evaluation-rating-label").textContent =
    `${note}/5 étoiles`;
});

// Les gestionnaires Fetch annulent déjà l'envoi sur leur formulaire.
// Si l'un d'eux n'est pas chargé, expliquer le problème plutôt que quitter la page.
window.addEventListener("submit", (evenement) => {
  if (evenement.defaultPrevented) return;
  evenement.preventDefault();
  const formulaire = evenement.target;
  let message = formulaire.querySelector("[data-erreur-soumission]");
  if (!message) {
    message = document.createElement("p");
    message.className = "message-auth";
    message.dataset.erreurSoumission = "";
    message.setAttribute("role", "alert");
    formulaire.prepend(message);
  }
  message.textContent =
    "Le formulaire n'a pas pu être initialisé. Rechargez la page et vérifiez le chargement de ses fichiers JavaScript.";
});
