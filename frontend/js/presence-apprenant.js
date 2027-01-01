// Une seule notification de présence, partagée par toutes les pages apprenant.
if (!document.getElementById("presence-dialog")) {
  document.body.insertAdjacentHTML(
    "beforeend",
    `
    <p id="presence-notification" class="sr-only" role="status"></p>
    <dialog id="presence-dialog" class="presence-modal" aria-labelledby="presence-titre">
      <header class="entete-modal"><h2 id="presence-titre">Confirmation de présence</h2><button type="button" class="bouton-icone" data-fermer aria-label="Fermer">×</button></header>
      <p id="presence-module"></p><p>Veuillez confirmer votre présence</p>
      <p id="presence-restant" role="timer"></p><p id="presence-erreur" role="alert"></p>
      <button id="presence-confirmer" type="button" class="bouton bouton-principal">Je suis présent</button>
    </dialog>`,
  );
}
if (!document.getElementById("presence-ouvrir")) {
  const bouton = document.getElementById("notifications");
  bouton.id = "presence-ouvrir";
  bouton.disabled = false;
  bouton.hidden = true;
  bouton.dataset.modal = "presence-dialog";
  bouton.setAttribute("aria-label", "Confirmer ma présence");
}
const modalPresence = document.getElementById("presence-dialog");
const demandesPresence = new Map(),
  demandesAffichees = new Set(),
  presencesConfirmees = new Set();
let demandePresence = null,
  minuteurPresence = null,
  compteurPresence = null,
  fermeturePresence = null;
let controleurNotifications = null,
  versionNotifications = 0,
  envoiPresence = false;

function tempsRestantPresence(demande) {
  return Math.max(
    0,
    Math.ceil(
      (new Date(demande.dateExpiration).getTime() -
        (demande.heureServeur + performance.now() - demande.recueA)) /
        1000,
    ),
  );
}
function afficherTempsPresenceApprenant() {
  if (!demandePresence || presencesConfirmees.has(demandePresence._id)) return;
  const secondes = tempsRestantPresence(demandePresence);
  document.getElementById("presence-restant").textContent = secondes
    ? `Temps restant : ${secondes} s`
    : envoiPresence
      ? "Confirmation en cours…"
      : "Le délai de confirmation est dépassé.";
  if (secondes === 0 && !envoiPresence) clearInterval(compteurPresence);
  document.getElementById("presence-confirmer").disabled =
    envoiPresence || secondes === 0;
}
function confirmerDemandePresence(demande) {
  const dejaConfirmee = presencesConfirmees.has(demande._id);
  presencesConfirmees.add(demande._id);
  demandesPresence.delete(String(demande.seance));
  if (demandePresence?._id !== demande._id || dejaConfirmee) return;
  clearInterval(compteurPresence);
  clearTimeout(fermeturePresence);
  document.getElementById("presence-confirmer").disabled = true;
  document.getElementById("presence-erreur").textContent = "";
  document.getElementById("presence-restant").textContent =
    "Présence confirmée avec succès";
  document.getElementById("presence-notification").textContent =
    "Présence confirmée avec succès";
  document.getElementById("presence-ouvrir").hidden = true;
  fermeturePresence = setTimeout(() => {
    if (demandePresence?._id === demande._id && modalPresence.open)
      modalPresence.close();
    afficherNotificationPresence();
  }, 1500);
}
function ouvrirDemandePresence(demande) {
  clearTimeout(fermeturePresence);
  demandePresence = demande;
  demandesAffichees.add(demande._id);
  document.getElementById("presence-module").textContent =
    demande.module?.titre || "Séance de formation";
  document.getElementById("presence-erreur").textContent = "";
  afficherTempsPresenceApprenant();
  if (!modalPresence.open)
    ouvrirModal(document.getElementById("presence-ouvrir"));
  clearInterval(compteurPresence);
  compteurPresence = setInterval(afficherTempsPresenceApprenant, 1000);
}
function afficherNotificationPresence() {
  const demande = [...demandesPresence.values()].find(
    (d) => tempsRestantPresence(d) > 0 && !presencesConfirmees.has(d._id),
  );
  document.getElementById("presence-ouvrir").hidden = !demande;
  if (!demande) {
    if (
      demandePresence &&
      !modalPresence.open &&
      !envoiPresence &&
      !presencesConfirmees.has(demandePresence._id) &&
      tempsRestantPresence(demandePresence) === 0
    )
      document.getElementById("presence-notification").textContent =
        "Délai de confirmation écoulé.";
    return;
  }
  document.getElementById("presence-notification").textContent =
    "Veuillez confirmer votre présence";
  if (
    (!modalPresence.open ||
      !demandePresence ||
      tempsRestantPresence(demandePresence) === 0) &&
    !demandesAffichees.has(demande._id)
  )
    ouvrirDemandePresence(demande);
}
function arreterNotificationsPresence() {
  versionNotifications++;
  clearTimeout(minuteurPresence);
  clearInterval(compteurPresence);
  clearTimeout(fermeturePresence);
  controleurNotifications?.abort();
  if (modalPresence.open) modalPresence.close();
}
async function surveillerPresences() {
  const version = versionNotifications;
  try {
    // Relire les inscriptions : une nouvelle réservation est surveillée sans recharger la page.
    const resultat = await appelerApi(
      "/inscriptions/mes-inscriptions?modeParticipation=distance",
      { signal: controleurNotifications.signal, cache: "no-store" },
    );
    if (version !== versionNotifications) return;
    demandesPresence.clear();
    for (const inscription of resultat.inscriptions.filter(
      (i) => i.seance.statut === "en_cours",
    )) {
      const debutLecture = performance.now();
      const active = await appelerApi(
        `/presences/seance/${inscription.seance._id}/active`,
        { signal: controleurNotifications.signal, cache: "no-store" },
      );
      if (version !== versionNotifications) return;
      const verification = active.verification;
      if (verification?.aRepondu) {
        // Le sondage peut voir la confirmation avant le retour du POST.
        if (!envoiPresence) confirmerDemandePresence(verification);
      } else if (verification && !presencesConfirmees.has(verification._id)) {
        const recueA = performance.now();
        const demande = {
          ...verification,
          module: active.module,
          heureServeur:
            new Date(active.heureServeur).getTime() +
            (recueA - debutLecture) / 2,
          recueA,
        };
        demandesPresence.set(inscription.seance._id, demande);
        if (demandePresence?._id === demande._id) demandePresence = demande;
      }
    }
    afficherNotificationPresence();
    afficherTempsPresenceApprenant();
  } catch (erreur) {
    if (version !== versionNotifications) return;
    document.getElementById("presence-notification").textContent =
      erreur.message;
    if (erreur.statut === 401) {
      arreterNotificationsPresence();
      return;
    }
  }
  if (version === versionNotifications)
    minuteurPresence = setTimeout(surveillerPresences, 2000);
}
async function preparerNotificationsPresence() {
  arreterNotificationsPresence();
  demandesPresence.clear();
  const version = versionNotifications;
  await connexionPrete;
  if (
    utilisateurConnecte?.role !== "apprenant" ||
    version !== versionNotifications
  )
    return;
  controleurNotifications = new AbortController();
  await surveillerPresences();
}

document
  .getElementById("presence-ouvrir")
  .addEventListener("click", (evenement) => {
    evenement.stopPropagation();
    const demande = [...demandesPresence.values()].find(
      (d) => tempsRestantPresence(d) > 0 && !presencesConfirmees.has(d._id),
    );
    if (demande) ouvrirDemandePresence(demande);
  });
document
  .getElementById("presence-confirmer")
  .addEventListener("click", async () => {
    if (
      !demandePresence ||
      envoiPresence ||
      tempsRestantPresence(demandePresence) === 0
    )
      return;
    envoiPresence = true;
    afficherTempsPresenceApprenant();
    const demande = demandePresence,
      version = versionNotifications;
    try {
      await appelerApi(`/presences/verifications/${demande._id}/confirmer`, {
        method: "POST",
        signal: controleurNotifications.signal,
      });
      if (version !== versionNotifications) return;
      confirmerDemandePresence(demande);
      afficherNotificationPresence();
    } catch (erreur) {
      if (version !== versionNotifications) return;
      if (erreur.statut === 410) {
        // Le délai n'est affiché qu'une fois, dans la zone du compte à rebours.
        demandePresence.dateExpiration = new Date(0).toISOString();
        document.getElementById("presence-erreur").textContent = "";
      } else if (erreur.statut === 409) {
        confirmerDemandePresence(demande);
      } else {
        document.getElementById("presence-erreur").textContent = erreur.message;
      }
    } finally {
      envoiPresence = false;
      afficherTempsPresenceApprenant();
    }
  });
modalPresence.addEventListener("close", () => {
  if (!modalPresence.open) clearInterval(compteurPresence);
});
window.addEventListener("pagehide", arreterNotificationsPresence);
window.addEventListener("pageshow", (evenement) => {
  if (evenement.persisted) preparerNotificationsPresence();
});
preparerNotificationsPresence();
