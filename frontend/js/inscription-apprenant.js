// La même confirmation est utilisée dans la fiche formation et sur le lien d'inscription existant.
const contexteInscription = new URLSearchParams(location.search);
const identifiantSeanceInscription = contexteInscription.get("seance");
let seanceInscription = null;
let envoiApprenant = false;
let envoiSeance = false;
let dejaInscrit = false;
let confirmationPrete = false;
let numeroConfirmation = 0;

function messageSeance(message, erreur = false) {
  const zone = document.getElementById("message-seance");
  zone.textContent = message;
  zone.dataset.erreur = String(erreur);
}
function afficherPlacesDisponibles() {
  document.getElementById("inscription-seance-places").textContent =
    `${seanceInscription.placesDisponibles} places disponibles sur ${seanceInscription.nombrePlaces}.`;
  const bouton = document.getElementById("confirmer-inscription");
  bouton.hidden =
    utilisateurConnecte?.role !== "apprenant" ||
    dejaInscrit ||
    !seanceInscription.placesDisponibles;
  bouton.disabled = !confirmationPrete || envoiSeance;
  document.getElementById("mode-participation").disabled =
    envoiSeance || dejaInscrit || seanceInscription.mode !== "les_deux";
}
async function preparerConfirmationSeance(seance) {
  const numero = ++numeroConfirmation;
  seanceInscription = seance;
  dejaInscrit = false;
  confirmationPrete = false;
  messageSeance("");
  document.getElementById("mes-inscriptions-lien").hidden = true;
  document.getElementById("inscription-seance-resume").textContent =
    `${seance.module.titre} · ${seance.formateur.prenom} ${seance.formateur.nom} · ${formaterDate(seance.date)} · ${seance.heureDebut}–${seance.heureFin} · ${seance.tarif} DH`;
  document.getElementById("inscription-seance-durees").textContent =
    `Durée de la séance : ${formaterDuree(seance.duree)}. Durée pédagogique : ${formaterDuree(seance.dureePedagogique)}.`;
  afficherProgrammeSeance(
    document.getElementById("inscription-seance-programme"),
    seance.programme,
  );
  const mode = document.getElementById("mode-participation");
  mode.replaceChildren();
  for (const [valeur, nom] of [
    ["presentiel", "Présentiel"],
    ["distance", "À distance"],
  ])
    if (seance.mode === "les_deux" || seance.mode === valeur)
      mode.add(new Option(nom, valeur));
  const apprenant = utilisateurConnecte?.role === "apprenant";
  document.getElementById("authentification-seance").hidden =
    Boolean(utilisateurConnecte);
  document.getElementById("choix-participation").hidden = !apprenant;
  for (const [id, page] of [
    ["connexion-seance", "login.html"],
    ["creation-compte-seance", "register.html"],
  ]) {
    const lien = new URL(page, location.href);
    lien.searchParams.set("seance", seance._id);
    document.getElementById(id).href = lien.href;
  }
  document.getElementById("inscription-identite").textContent =
    utilisateurConnecte
      ? `${utilisateurConnecte.prenom} ${utilisateurConnecte.nom} · ${nomsRoles[utilisateurConnecte.role]}`
      : "Connectez-vous ou créez un compte pour confirmer votre inscription.";
  afficherPlacesDisponibles();
  if (apprenant) {
    try {
      // Le serveur détermine l'identité à partir du cookie JWT, jamais d'un champ du formulaire.
      const resultat = await appelerApi(
        `/inscriptions/mes-inscriptions?seance=${encodeURIComponent(seance._id)}`,
      );
      if (numero !== numeroConfirmation) return;
      dejaInscrit = resultat.inscriptions.length > 0;
      if (dejaInscrit) mode.value = resultat.inscriptions[0].modeParticipation;
      confirmationPrete = true;
    } catch (erreur) {
      if (numero !== numeroConfirmation) return;
      if (erreur.statut === 401) {
        utilisateurConnecte = null;
        await preparerConfirmationSeance(seance);
      }
      messageSeance(erreur.message, true);
      return;
    }
  }
  if (numero !== numeroConfirmation) return;
  if (dejaInscrit) messageSeance("Vous êtes déjà inscrit à cette séance");
  else if (utilisateurConnecte && !apprenant)
    messageSeance(
      "Seul un compte apprenant peut s'inscrire à une séance.",
      true,
    );
  else if (!seance.placesDisponibles) messageSeance("Séance complète.", true);
  afficherPlacesDisponibles();
}
async function chargerSeanceInscription() {
  const seance = await appelerApi(
    `/formations/seances/${encodeURIComponent(seanceInscription?._id || identifiantSeanceInscription)}`,
  );
  await preparerConfirmationSeance(seance);
}
async function inscrireApprenant(evenement) {
  if (document.getElementById("registration-role").value !== "apprenant")
    return;
  evenement.preventDefault();
  if (envoiApprenant || !formulaireInscription.reportValidity()) return;
  if (
    document.getElementById("register-password").value !==
    document.getElementById("register-confirm").value
  ) {
    afficherMessage("Les mots de passe ne correspondent pas.", true);
    return;
  }
  const donnees = {};
  for (const nom of ["nom", "prenom", "email", "telephone", "motDePasse"])
    donnees[nom] = formulaireInscription.elements[nom].value;
  envoiApprenant = true;
  boutonInscription.disabled = true;
  document
    .querySelectorAll("[data-profil]")
    .forEach((bouton) => (bouton.disabled = true));
  try {
    const resultat = await appelerApi("/apprenants/inscription", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(donnees),
    });
    formulaireInscription.reset();
    afficherMessage(resultat.message + " Connectez-vous pour continuer.");
    const destination = new URL("login.html", location.href);
    if (/^[a-f0-9]{24}$/i.test(identifiantSeanceInscription || ""))
      destination.searchParams.set("seance", identifiantSeanceInscription);
    setTimeout(() => location.assign(destination), 700);
  } catch (erreur) {
    afficherMessage(erreur.message, true);
    envoiApprenant = false;
    boutonInscription.disabled = false;
    document
      .querySelectorAll("[data-profil]")
      .forEach((bouton) => (bouton.disabled = false));
  }
}
async function inscrireSeance() {
  if (
    utilisateurConnecte?.role !== "apprenant" ||
    !confirmationPrete ||
    dejaInscrit ||
    envoiSeance
  )
    return;
  envoiSeance = true;
  afficherPlacesDisponibles();
  try {
    const resultat = await appelerApi("/inscriptions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        seance: seanceInscription._id,
        modeParticipation: document.getElementById("mode-participation").value,
      }),
    });
    dejaInscrit = true;
    seanceInscription.placesDisponibles = resultat.placesDisponibles;
    messageSeance(resultat.message);
    const destination = new URL(
      "pages/apprenant/inscriptions.html",
      racineAuthentification,
    );
    destination.searchParams.set("inscrit", "1");
    const lien = document.getElementById("mes-inscriptions-lien");
    lien.href = destination.href;
    lien.hidden = false;
    // Garder la confirmation visible avant de rejoindre la liste relue depuis Atlas.
    setTimeout(() => location.assign(destination.href), 700);
  } catch (erreur) {
    if (erreur.statut === 401) utilisateurConnecte = null;
    try {
      await chargerSeanceInscription();
    } catch {
      confirmationPrete = false;
    }
    messageSeance(
      dejaInscrit ? "Vous êtes déjà inscrit à cette séance" : erreur.message,
      !dejaInscrit,
    );
  } finally {
    envoiSeance = false;
    afficherPlacesDisponibles();
  }
}
async function preparerInscription() {
  await connexionPrete;
  if (/^[a-f0-9]{24}$/i.test(identifiantSeanceInscription || ""))
    document.querySelectorAll('a[href="login.html"]').forEach((lien) => {
      lien.href = `login.html?seance=${encodeURIComponent(identifiantSeanceInscription)}`;
    });
  if (utilisateurConnecte)
    document.getElementById("register-section").hidden = true;
  if (!identifiantSeanceInscription) return;
  document.getElementById("inscription-seance").hidden = false;
  try {
    if (!/^[a-f0-9]{24}$/i.test(identifiantSeanceInscription))
      throw new Error("Identifiant de séance invalide.");
    await chargerSeanceInscription();
  } catch (erreur) {
    messageSeance(erreur.message, true);
    document.getElementById("confirmer-inscription").hidden = true;
  }
}
document
  .getElementById("confirmer-inscription")
  .addEventListener("click", inscrireSeance);
if (document.getElementById("register-form")) {
  formulaireInscription.addEventListener("submit", inscrireApprenant);
  preparerInscription();
}
