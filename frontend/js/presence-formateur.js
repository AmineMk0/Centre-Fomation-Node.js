const zonePresenceFormateur = document.getElementById("presence-formateur");
let seancePresence = null,
  informationsPresence = null,
  verificationPresence = null;
let lecturePresence = null,
  horlogePresence = null,
  controleurPresence = null;
let versionPresence = 0,
  numeroLecturePresence = 0,
  decalagePresence = 0;
let envoiVerification = false;
let derniereSeancePresence = null;

function cellulesPresence(ligne, valeurs) {
  for (const valeur of valeurs) {
    const cellule = document.createElement("td");
    cellule.textContent = valeur;
    ligne.append(cellule);
  }
}
function arreterPresenceFormateur() {
  versionPresence++;
  clearTimeout(lecturePresence);
  clearInterval(horlogePresence);
  controleurPresence?.abort();
  seancePresence = null;
  envoiVerification = false;
}
function actualiserTempsPresence() {
  if (!informationsPresence) return;
  const maintenant = Date.now() + decalagePresence;
  const enCours =
    maintenant >= new Date(informationsPresence.debutSeance) &&
    maintenant < new Date(informationsPresence.finSeance);
  const active = informationsPresence.verifications.some(
    (v) => new Date(v.dateExpiration).getTime() > maintenant,
  );
  document.getElementById("presence-lancer").hidden = !enCours;
  document.getElementById("presence-lancer").disabled =
    active || envoiVerification;
  document.getElementById("presence-delai").disabled = !enCours || active;
  const secondes = verificationPresence
    ? Math.max(
        0,
        Math.ceil(
          (new Date(verificationPresence.dateExpiration) - maintenant) / 1000,
        ),
      )
    : 0;
  const compteur = document.getElementById("presence-temps");
  compteur.hidden = !enCours || secondes === 0;
  compteur.textContent = compteur.hidden ? "" : `Temps restant : ${secondes} s`;
  if (!enCours || secondes === 0) {
    // La fin du compte à rebours met à jour l'affichage sans attendre le prochain Fetch.
    document
      .querySelectorAll('#presence-reponses tr[data-statut="en_attente"]')
      .forEach((ligne) => {
        ligne.dataset.statut = "non_confirmee";
        ligne.cells[1].textContent = "Sans réponse";
      });
  }
}
function afficherReponsesPresence(resultat) {
  verificationPresence = resultat.verification;
  const resume = document.getElementById("presence-resume"),
    zone = document.getElementById("presence-reponses");
  resume.replaceChildren();
  zone.replaceChildren();
  for (const [libelle, valeur] of [
    ["Apprenants concernés", verificationPresence.nombreConcernes],
    ["Présences confirmées", verificationPresence.nombreConfirmations],
    ["Sans réponse", verificationPresence.nombreManquants],
  ]) {
    const bloc = document.createElement("div"),
      titre = document.createElement("dt"),
      texte = document.createElement("dd");
    titre.textContent = libelle;
    texte.textContent = valeur;
    bloc.append(titre, texte);
    resume.append(bloc);
  }
  const statuts = {
    confirmee: "Présent",
    en_attente: "En attente",
    non_confirmee: "Sans réponse",
  };
  for (const reponse of resultat.apprenants) {
    const ligne = document.createElement("tr");
    ligne.dataset.statut = reponse.statut;
    cellulesPresence(ligne, [
      `${reponse.apprenant.prenom} ${reponse.apprenant.nom}`,
      statuts[reponse.statut],
    ]);
    zone.append(ligne);
  }
  document.getElementById("presence-reponses-vide").textContent =
    "Aucun apprenant inscrit à distance à cette séance.";
  document.getElementById("presence-reponses-vide").hidden =
    resultat.apprenants.length > 0;
}
async function chargerPresenceFormateur() {
  if (!seancePresence) return;
  clearTimeout(lecturePresence);
  const version = versionPresence,
    numero = ++numeroLecturePresence,
    signal = controleurPresence.signal;
  try {
    const resultat = await appelerApi(
      `/presences/seance/${seancePresence._id}/historique`,
      { signal, cache: "no-store" },
    );
    if (version !== versionPresence || numero !== numeroLecturePresence) return;
    informationsPresence = resultat;
    decalagePresence = new Date(resultat.heureServeur).getTime() - Date.now();
    // Le suivi affiche uniquement le dernier contrôle ; l'historique reste en base.
    verificationPresence = resultat.verifications[0] || null;
    if (verificationPresence) {
      const reponses = await appelerApi(
        `/presences/verifications/${verificationPresence._id}/reponses`,
        { signal, cache: "no-store" },
      );
      if (version !== versionPresence || numero !== numeroLecturePresence)
        return;
      afficherReponsesPresence(reponses);
    }
    actualiserTempsPresence();
    clearInterval(horlogePresence);
    if (resultat.statutSeance === "en_cours")
      horlogePresence = setInterval(actualiserTempsPresence, 1000);
    document.getElementById("presence-message").textContent = "";
  } catch (erreur) {
    if (version !== versionPresence || numero !== numeroLecturePresence) return;
    document.getElementById("presence-message").textContent = erreur.message;
    if ([401, 403, 404].includes(erreur.statut)) {
      arreterPresenceFormateur();
      return;
    }
  }
  if (
    version !== versionPresence ||
    numero !== numeroLecturePresence ||
    !informationsPresence
  )
    return;
  const maintenant = Date.now() + decalagePresence;
  // Aucun sondage périodique après la fin ; une seule attente si la séance est future.
  if (informationsPresence.statutSeance === "a_venir")
    lecturePresence = setTimeout(
      chargerPresenceFormateur,
      Math.min(
        2147483647,
        Math.max(1000, new Date(informationsPresence.debutSeance) - maintenant),
      ),
    );
  else if (maintenant < new Date(informationsPresence.finSeance))
    lecturePresence = setTimeout(
      chargerPresenceFormateur,
      Math.min(
        2000,
        Math.max(100, new Date(informationsPresence.finSeance) - maintenant),
      ),
    );
  else clearInterval(horlogePresence);
}
async function preparerPresenceFormateur(seance) {
  arreterPresenceFormateur();
  derniereSeancePresence = seance;
  informationsPresence = null;
  verificationPresence = null;
  zonePresenceFormateur.hidden = !["distance", "les_deux"].includes(
    seance.mode,
  );
  for (const id of ["presence-resume", "presence-reponses"])
    document.getElementById(id).replaceChildren();
  document.getElementById("presence-reponses-vide").textContent =
    "Aucune vérification lancée.";
  document.getElementById("presence-reponses-vide").hidden = false;
  document.getElementById("presence-temps").textContent = "";
  document.getElementById("presence-temps").hidden = true;
  document.getElementById("presence-lancer").hidden = true;
  if (zonePresenceFormateur.hidden) return;
  seancePresence = seance;
  controleurPresence = new AbortController();
  await chargerPresenceFormateur();
}
document
  .getElementById("presence-lancement")
  .addEventListener("submit", async (evenement) => {
    evenement.preventDefault();
    if (
      !seancePresence ||
      envoiVerification ||
      !evenement.target.reportValidity()
    )
      return;
    const bouton = document.getElementById("presence-lancer"),
      version = versionPresence;
    envoiVerification = true;
    bouton.disabled = true;
    try {
      const resultat = await appelerApi("/presences/verifications", {
        method: "POST",
        signal: controleurPresence.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          seance: seancePresence._id,
          delaiSecondes: Number(
            document.getElementById("presence-delai").value,
          ),
        }),
      });
      if (version !== versionPresence) return;
      verificationPresence = resultat.verification;
      await chargerPresenceFormateur();
      document.getElementById("presence-message").textContent =
        resultat.message;
    } catch (erreur) {
      if (version === versionPresence) {
        await chargerPresenceFormateur();
        document.getElementById("presence-message").textContent =
          erreur.message;
      }
    } finally {
      if (version === versionPresence) {
        envoiVerification = false;
        actualiserTempsPresence();
      }
    }
  });
window.addEventListener("pagehide", arreterPresenceFormateur);
window.addEventListener("pageshow", (evenement) => {
  if (
    evenement.persisted &&
    !document.getElementById("session-details-view").hidden
  ) {
    if (derniereSeancePresence)
      preparerPresenceFormateur(derniereSeancePresence);
  }
});
