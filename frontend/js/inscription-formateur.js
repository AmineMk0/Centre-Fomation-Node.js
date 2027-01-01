// Les champs personnels sont communs ; ce fichier gère les spécialités Formateur.
const formulaireInscription = document.getElementById("register-form");
const boutonInscription = document.getElementById("register-submit");
let domainesInscription = [];
let chargementDomaines = false;
let domainesCharges = false;
let inscriptionEnCours = false;
let numeroSpecialite = 0;

function afficherMessage(message, erreur = false) {
  const zone = document.getElementById("message-inscription");
  zone.textContent = message;
  zone.dataset.erreur = String(erreur);
  zone.hidden = !message;
}
function adapterProfil() {
  const formateur =
    document.getElementById("registration-role").value === "formateur";
  document.querySelectorAll("[data-formateur]").forEach((bloc) => {
    bloc.hidden = !formateur;
    bloc.querySelector("input").disabled = !formateur;
  });
  boutonInscription.disabled =
    inscriptionEnCours || (formateur && !domainesInscription.length);
  boutonInscription.title = "";
  afficherMessage("");
  if (formateur && !domainesCharges && !chargementDomaines) chargerDomaines();
}
async function chargerDomaines() {
  chargementDomaines = true;
  try {
    domainesInscription = await appelerApi("/domaines");
    domainesCharges = true;
    document.getElementById("specialites").replaceChildren();
    ajouterSpecialite();
    if (!domainesInscription.length)
      afficherMessage(
        "Aucun domaine n'est encore disponible pour l'inscription.",
        true,
      );
    boutonInscription.disabled =
      inscriptionEnCours ||
      (document.getElementById("registration-role").value === "formateur" &&
        !domainesInscription.length);
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  } finally {
    chargementDomaines = false;
  }
}
function afficherSousDomaines(bloc) {
  const domaine = domainesInscription.find(
    (domaine) =>
      domaine._id === bloc.querySelector('[data-field="domain"]').value,
  );
  const liste = bloc.querySelector('[data-field="subdomains"]');
  liste.replaceChildren();
  if (domaine)
    domaine.sousDomaines.forEach((nom) => liste.add(new Option(nom, nom)));
}
function ajouterSpecialite() {
  const bloc = document
    .getElementById("specialite-modele")
    .content.firstElementChild.cloneNode(true);
  const domaine = bloc.querySelector('[data-field="domain"]');
  const sousDomaines = bloc.querySelector('[data-field="subdomains"]');
  domaine.id = `domaine-specialite-${numeroSpecialite}`;
  sousDomaines.id = `sous-domaines-specialite-${numeroSpecialite++}`;
  domaine.name = "domaine";
  sousDomaines.name = "sousDomaine";
  bloc.querySelector('[data-label="domain"]').htmlFor = domaine.id;
  bloc.querySelector('[data-label="subdomains"]').htmlFor = sousDomaines.id;
  const aide = bloc.querySelector(".field-hint");
  aide.id = `${sousDomaines.id}-aide`;
  sousDomaines.setAttribute("aria-describedby", aide.id);
  domaine.replaceChildren(new Option("Choisissez un domaine", ""));
  domainesInscription.forEach((valeur) =>
    domaine.add(new Option(valeur.nom, valeur._id)),
  );
  domaine.addEventListener("change", () => afficherSousDomaines(bloc));
  bloc
    .querySelector("button")
    .addEventListener("click", () => supprimerSpecialite(bloc));
  document.getElementById("specialites").append(bloc);
}
function supprimerSpecialite(bloc) {
  bloc.remove();
}
async function inscrireFormateur(evenement) {
  evenement.preventDefault();
  if (
    document.getElementById("registration-role").value !== "formateur" ||
    inscriptionEnCours
  )
    return;
  if (!formulaireInscription.reportValidity()) return;
  if (
    document.getElementById("register-password").value !==
    document.getElementById("register-confirm").value
  ) {
    afficherMessage("Les mots de passe ne correspondent pas.", true);
    return;
  }
  const donnees = new FormData();
  for (const nom of ["nom", "prenom", "email", "telephone", "motDePasse"])
    donnees.append(nom, formulaireInscription.elements[nom].value);
  donnees.append(
    "qualifications",
    JSON.stringify(
      [...document.querySelectorAll("#qualifications-list input")].map(
        (champ) => champ.value,
      ),
    ),
  );
  donnees.append(
    "experiences",
    JSON.stringify(
      [...document.querySelectorAll("#experiences-list textarea")].map(
        (champ) => champ.value,
      ),
    ),
  );
  const domaines = [];
  document
    .querySelectorAll("#specialites > .champs-repetes")
    .forEach((bloc) => {
      const domaine = bloc.querySelector('[data-field="domain"]').value;
      [
        ...bloc.querySelector('[data-field="subdomains"]').selectedOptions,
      ].forEach((option) =>
        domaines.push({ domaine, sousDomaine: option.value }),
      );
    });
  donnees.append("domaines", JSON.stringify(domaines));
  const photo = document.getElementById("formateur-photo").files[0];
  if (photo) donnees.append("photo", photo);
  inscriptionEnCours = true;
  boutonInscription.disabled = true;
  document
    .querySelectorAll("[data-profil]")
    .forEach((bouton) => (bouton.disabled = true));
  try {
    const resultat = await appelerApi("/formateurs/inscription", {
      method: "POST",
      body: donnees,
    });
    formulaireInscription.reset();
    document.getElementById("registration-role").value = "formateur";
    document.getElementById("specialites").replaceChildren();
    ajouterSpecialite();
    afficherMessage(resultat.message);
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  } finally {
    inscriptionEnCours = false;
    boutonInscription.disabled = false;
    document
      .querySelectorAll("[data-profil]")
      .forEach((bouton) => (bouton.disabled = false));
  }
}
// Le gestionnaire commun change l'onglet avant cette adaptation du formulaire.
document.addEventListener("click", (evenement) => {
  if (evenement.target.closest("[data-profil]")) adapterProfil();
});
document.querySelectorAll("[data-profil]").forEach((onglet) => {
  onglet.addEventListener("keydown", (evenement) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(evenement.key))
      return;
    evenement.preventDefault();
    const identifiant =
      evenement.key === "Home"
        ? "tab-apprenant"
        : evenement.key === "End"
          ? "tab-formateur"
          : onglet.id === "tab-apprenant"
            ? "tab-formateur"
            : "tab-apprenant";
    const cible = document.getElementById(identifiant);
    cible.click();
    cible.focus();
  });
});
document
  .getElementById("ajouter-specialite")
  .addEventListener("click", ajouterSpecialite);
formulaireInscription.addEventListener("submit", inscrireFormateur);
adapterProfil();
