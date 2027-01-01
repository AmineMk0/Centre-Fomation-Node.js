const mongoose = require("mongoose");
const Qcm = require("../models/Qcm"),
  Seance = require("../models/Seance"),
  Inscription = require("../models/Inscription");
const { determinerStatutSeance } = require("./seanceDates");
const qcmOccupes = new Set();
function creerErreur(message, statut = 400) {
  const erreur = new Error(message);
  erreur.statut = statut;
  return erreur;
}
function verifierIdentifiant(id) {
  if (!mongoose.isObjectIdOrHexString(id))
    throw creerErreur("Identifiant MongoDB invalide.");
}
function repondreErreur(res, erreur) {
  if (erreur.statut)
    return res.status(erreur.statut).json({ message: erreur.message });
  if (erreur.code === 11000)
    return res
      .status(409)
      .json({ message: "Cette soumission est déjà enregistrée." });
  if (erreur.name === "ValidationError")
    return res
      .status(400)
      .json({ message: "Les données du QCM sont invalides." });
  console.error("Erreur QCM :", erreur.name);
  return res.status(500).json({ message: "Une erreur interne est survenue." });
}
async function chercherQcm(id, formateur = null) {
  verifierIdentifiant(id);
  const qcm = await Qcm.findById(id);
  if (!qcm) throw creerErreur("QCM introuvable.", 404);
  if (formateur && !qcm.formateur.equals(formateur))
    throw creerErreur("Ce QCM ne vous appartient pas.", 403);
  return qcm;
}
async function verifierSeance(id, formateur) {
  verifierIdentifiant(id);
  const seance = await Seance.findById(id);
  if (!seance) throw creerErreur("Séance introuvable.", 404);
  if (!seance.formateur.equals(formateur))
    throw creerErreur("Cette séance ne vous appartient pas.", 403);
  return seance;
}
async function verifierAccesApprenant(seanceId, apprenant, exigerDebut = true) {
  verifierIdentifiant(seanceId);
  const seance = await Seance.findById(seanceId);
  if (!seance) throw creerErreur("Séance introuvable.", 404);
  if (!(await Inscription.exists({ seance: seance._id, apprenant })))
    throw creerErreur("Vous n'êtes pas inscrit à cette séance.", 403);
  if (exigerDebut && determinerStatutSeance(seance) === "a_venir")
    throw creerErreur("Le QCM sera accessible au début de la séance.", 403);
  return seance;
}
// Sérialiser les modifications et corrections dans le serveur unique du projet.
async function avecQcmReserve(id, traitement) {
  const cle = String(id).toLowerCase();
  if (qcmOccupes.has(cle))
    throw creerErreur("Un traitement de ce QCM est en cours. Réessayez.", 409);
  qcmOccupes.add(cle);
  try {
    return await traitement();
  } finally {
    qcmOccupes.delete(cle);
  }
}
async function peuplerQcm(qcm) {
  await qcm.populate([
    { path: "formateur", select: "nom prenom" },
    {
      path: "seance",
      select: "module date heureDebut heureFin",
      populate: { path: "module", select: "titre", options: { lean: true } },
    },
  ]);
  return qcm;
}
function informationsQcm(qcm) {
  return {
    _id: qcm._id,
    titre: qcm.titre,
    seance: qcm.seance,
    formateur: qcm.formateur,
    totalPoints: qcm.totalPoints,
    nombreQuestions: qcm.questions.length,
  };
}
module.exports = {
  creerErreur,
  verifierIdentifiant,
  repondreErreur,
  chercherQcm,
  verifierSeance,
  verifierAccesApprenant,
  avecQcmReserve,
  peuplerQcm,
  informationsQcm,
};
