const mongoose = require("mongoose");
const Evaluation = require("../models/Evaluation"),
  Inscription = require("../models/Inscription"),
  Seance = require("../models/Seance");
const { determinerStatutSeance } = require("../utils/seanceDates");
const {
  participationValidee,
  recupererConfirmationsDistance,
} = require("../utils/participation");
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
  if (erreur.code === 11000)
    return res
      .status(409)
      .json({ message: "Vous avez déjà évalué cette séance." });
  if (erreur.statut)
    return res.status(erreur.statut).json({ message: erreur.message });
  if (erreur.name === "ValidationError")
    return res
      .status(400)
      .json({ message: "Les informations de l'évaluation sont invalides." });
  console.error("Erreur de gestion des évaluations :", erreur.name);
  return res.status(500).json({ message: "Une erreur interne est survenue." });
}
const peuplementSeance = {
  path: "seance",
  select: "module formateur date heureDebut heureFin mode",
  populate: [
    { path: "module", select: "titre", options: { lean: true } },
    { path: "formateur", select: "nom prenom", options: { lean: true } },
  ],
};
function presenterSeance(seance) {
  return {
    _id: seance._id,
    module: seance.module,
    formateur: seance.formateur,
    date: seance.date,
    heureDebut: seance.heureDebut,
    heureFin: seance.heureFin,
  };
}
function presenterEvaluation(evaluation) {
  return {
    _id: evaluation._id,
    seance: presenterSeance(evaluation.seance),
    note: evaluation.note,
    commentaire: evaluation.commentaire || "",
    dateEvaluation: evaluation.dateEvaluation,
    statut: "evaluee",
  };
}
function filtrerLignes(lignes, parametres) {
  for (const nom of ["recherche", "module", "etat"])
    if (parametres[nom] !== undefined && typeof parametres[nom] !== "string")
      throw creerErreur("Les filtres doivent être des textes simples.");
  if (parametres.module) verifierIdentifiant(parametres.module);
  if (parametres.etat && !["evaluee", "a_evaluer"].includes(parametres.etat))
    throw creerErreur("État d'évaluation invalide.");
  const recherche = (parametres.recherche || "").trim().toLocaleLowerCase("fr");
  return lignes.filter(
    (ligne) =>
      (!parametres.module ||
        String(ligne.seance.module?._id) === parametres.module) &&
      (!parametres.etat || ligne.statut === parametres.etat) &&
      `${ligne.seance.module?.titre} ${ligne.seance.formateur?.nom} ${ligne.seance.formateur?.prenom}`
        .toLocaleLowerCase("fr")
        .includes(recherche),
  );
}
function modulesDesLignes(lignes) {
  return [
    ...new Map(
      lignes
        .filter((ligne) => ligne.seance.module)
        .map((ligne) => [String(ligne.seance.module._id), ligne.seance.module]),
    ).values(),
  ];
}
async function ajouterEvaluation(req, res) {
  try {
    const donnees = req.body || {};
    verifierIdentifiant(donnees.seance);
    if (!Number.isInteger(donnees.note) || donnees.note < 1 || donnees.note > 5)
      throw creerErreur(
        "La note doit être un nombre entier compris entre 1 et 5.",
      );
    if (
      donnees.commentaire !== undefined &&
      typeof donnees.commentaire !== "string"
    )
      throw creerErreur("Le commentaire doit être un texte.");
    const seance = await Seance.findById(donnees.seance);
    if (!seance) throw creerErreur("Séance introuvable.", 404);
    const inscription = await Inscription.findOne({
      apprenant: req.utilisateur.id,
      seance: seance._id,
    });
    if (!inscription)
      throw creerErreur("Vous n'êtes pas inscrit à cette séance.", 403);
    if (determinerStatutSeance(seance) !== "terminee")
      throw creerErreur(
        "Seules les séances terminées peuvent être évaluées.",
        403,
      );
    const confirmations =
      inscription.modeParticipation === "distance"
        ? await recupererConfirmationsDistance(req.utilisateur.id)
        : new Set();
    if (!participationValidee(inscription, seance, confirmations))
      throw creerErreur(
        inscription.modeParticipation === "distance"
          ? "Vous devez avoir confirmé au moins une demande de présence pendant cette séance à distance."
          : "Votre participation doit d'abord être confirmée par le formateur.",
        403,
      );
    const evaluation = await Evaluation.create({
      apprenant: req.utilisateur.id,
      seance: seance._id,
      note: donnees.note,
      commentaire: donnees.commentaire?.trim() || "",
    });
    await evaluation.populate(peuplementSeance);
    return res.status(201).json({
      message: "Votre évaluation a été enregistrée.",
      evaluation: presenterEvaluation(evaluation),
    });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function recupererMesEvaluations(req, res) {
  try {
    const evaluations = await Evaluation.find({ apprenant: req.utilisateur.id })
      .sort({ dateEvaluation: -1, _id: -1 })
      .populate(peuplementSeance);
    const lignes = evaluations
      .filter((evaluation) => evaluation.seance)
      .map(presenterEvaluation);
    const [statistiques] = await Evaluation.aggregate([
      {
        $match: { apprenant: new mongoose.Types.ObjectId(req.utilisateur.id) },
      },
      {
        $group: {
          _id: null,
          moyenne: { $avg: "$note" },
          nombreEvaluations: { $sum: 1 },
        },
      },
      { $project: { _id: 0 } },
    ]);
    return res.json({
      evaluations: filtrerLignes(lignes, req.query),
      statistiques: statistiques || { moyenne: null, nombreEvaluations: 0 },
      modules: modulesDesLignes(lignes),
    });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function recupererSeancesEvaluables(req, res) {
  try {
    const evaluations = await Evaluation.find({
      apprenant: req.utilisateur.id,
    }).distinct("seance");
    const inscriptions = await Inscription.find({
      apprenant: req.utilisateur.id,
      seance: { $nin: evaluations },
    }).populate(peuplementSeance);
    const confirmations = await recupererConfirmationsDistance(
      req.utilisateur.id,
    );
    const lignes = inscriptions
      .filter(
        (inscription) =>
          inscription.seance &&
          participationValidee(
            inscription,
            inscription.seance,
            confirmations,
          ) &&
          determinerStatutSeance(inscription.seance) === "terminee",
      )
      .map((inscription) => ({
        seance: presenterSeance(inscription.seance),
        statut: "a_evaluer",
      }))
      .sort(
        (a, b) =>
          b.seance.date - a.seance.date ||
          b.seance.heureDebut.localeCompare(a.seance.heureDebut),
      );
    return res.json({
      seances: filtrerLignes(lignes, req.query),
      nombreSeancesEvaluables: lignes.length,
      modules: modulesDesLignes(lignes),
    });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function recupererEvaluationParId(req, res) {
  try {
    verifierIdentifiant(req.params.id);
    const evaluation = await Evaluation.findById(req.params.id).populate(
      peuplementSeance,
    );
    if (!evaluation || !evaluation.seance)
      throw creerErreur("Évaluation introuvable.", 404);
    if (!evaluation.apprenant.equals(req.utilisateur.id))
      throw creerErreur("Cette évaluation ne vous appartient pas.", 403);
    return res.json(presenterEvaluation(evaluation));
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function calculerMoyenneEvaluations(req, res) {
  try {
    verifierIdentifiant(req.params.id);
    const seance = await Seance.findById(req.params.id);
    if (!seance) throw creerErreur("Séance introuvable.", 404);
    if (!seance.formateur.equals(req.utilisateur.id))
      throw creerErreur("Cette séance ne vous appartient pas.", 403);
    const [resultat] = await Evaluation.aggregate([
      { $match: { seance: new mongoose.Types.ObjectId(req.params.id) } },
      {
        $group: {
          _id: null,
          moyenne: { $avg: "$note" },
          nombreEvaluations: { $sum: 1 },
        },
      },
      { $project: { _id: 0 } },
    ]);
    return res.json(
      resultat || {
        moyenne: null,
        nombreEvaluations: 0,
        message: "Aucune évaluation",
      },
    );
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
module.exports = {
  ajouterEvaluation,
  recupererMesEvaluations,
  recupererSeancesEvaluables,
  recupererEvaluationParId,
  calculerMoyenneEvaluations,
};
