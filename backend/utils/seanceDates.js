// Les horaires saisis sont ceux du centre, indépendamment du fuseau du PC.
process.env.TZ = "Africa/Casablanca";

function erreurDate(message) {
  const erreur = new Error(message);
  erreur.statut = 400;
  return erreur;
}
function lireDate(valeur) {
  if (typeof valeur !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valeur))
    throw erreurDate("La date doit respecter le format AAAA-MM-JJ.");
  const date = new Date(valeur + "T00:00:00.000Z");
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== valeur
  )
    throw erreurDate("La date est invalide.");
  return date;
}
function calculerDureeSeance(heureDebut, heureFin) {
  const format = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (
    typeof heureDebut !== "string" ||
    typeof heureFin !== "string" ||
    !format.test(heureDebut) ||
    !format.test(heureFin)
  )
    throw erreurDate("Les horaires doivent respecter le format HH:mm.");
  const minutes = (heure) =>
    Number(heure.slice(0, 2)) * 60 + Number(heure.slice(3));
  const duree = minutes(heureFin) - minutes(heureDebut);
  if (duree <= 0)
    throw erreurDate(
      "L'heure de fin doit suivre l'heure de début le même jour.",
    );
  return duree;
}
function dateHeureSeance(date, heure) {
  const jour = new Date(date).toISOString().slice(0, 10);
  const instant = new Date(`${jour}T${heure}:00`);
  const horaire = `${String(instant.getHours()).padStart(2, "0")}:${String(instant.getMinutes()).padStart(2, "0")}`;
  if (
    !Number.isFinite(instant.getTime()) ||
    horaire !== heure ||
    instant.getDate() !== Number(jour.slice(8))
  )
    throw erreurDate(
      "Cet horaire n'existe pas dans le fuseau Africa/Casablanca à cette date.",
    );
  return instant;
}
function determinerStatutSeance(seance, maintenant = new Date()) {
  if (maintenant < dateHeureSeance(seance.date, seance.heureDebut))
    return "a_venir";
  if (maintenant < dateHeureSeance(seance.date, seance.heureFin))
    return "en_cours";
  return "terminee";
}
module.exports = {
  lireDate,
  calculerDureeSeance,
  dateHeureSeance,
  determinerStatutSeance,
};
