// Affichages partagés entre les pages Modules du formateur et de l’administrateur.
function formaterDuree(minutes) {
  const heures = Math.floor(minutes / 60);
  const reste = minutes % 60;
  return heures ? `${heures} h${reste ? ` ${reste} min` : ""}` : `${reste} min`;
}
function afficherMessage(message, erreur = false) {
  const zone = document.getElementById("message-module");
  zone.textContent = message;
  zone.dataset.erreur = String(erreur);
}
