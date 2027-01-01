const mongoose = require("mongoose");
const Qcm = require("../models/Qcm"),
  ResultatQcm = require("../models/ResultatQcm");
const { nettoyerTexte } = require("../utils/informationsCompte");
const { determinerStatutSeance } = require("../utils/seanceDates");
const {
  creerErreur,
  verifierIdentifiant,
  repondreErreur,
  chercherQcm,
  verifierSeance,
  verifierAccesApprenant,
  avecQcmReserve,
  peuplerQcm,
  informationsQcm,
} = require("../utils/qcm");
function lireTexte(texte) {
  if (typeof texte !== "string" || !texte.trim())
    throw creerErreur("Les titres, énoncés et propositions sont obligatoires.");
  return nettoyerTexte(texte);
}
function recupererQuestions(valeur, qcm = null) {
  if (!Array.isArray(valeur) || !valeur.length)
    throw creerErreur("Ajoutez au moins une question.");
  const ids = new Set();
  return valeur.map((donnees) => {
    if (!donnees || typeof donnees !== "object")
      throw creerErreur("Question invalide.");
    let ancienne;
    if (donnees._id !== undefined) {
      verifierIdentifiant(donnees._id);
      ancienne = qcm?.questions.id(donnees._id);
      if (!ancienne || ids.has(String(ancienne._id)))
        throw creerErreur("Question étrangère ou répétée.");
      ids.add(String(ancienne._id));
    }
    if (!Number.isFinite(donnees.points) || donnees.points <= 0)
      throw creerErreur(
        "Le nombre de points doit être strictement positif et fini.",
      );
    if (!Array.isArray(donnees.propositions) || donnees.propositions.length < 2)
      throw creerErreur(
        "Chaque question doit avoir au moins deux propositions.",
      );
    const idsPropositions = new Set();
    const propositions = donnees.propositions.map((proposition) => {
      let id = new mongoose.Types.ObjectId();
      if (proposition?._id !== undefined) {
        verifierIdentifiant(proposition._id);
        const ancienneProposition = ancienne?.propositions.id(proposition._id);
        if (
          !ancienneProposition ||
          idsPropositions.has(String(ancienneProposition._id))
        )
          throw creerErreur("Proposition étrangère ou répétée.");
        id = ancienneProposition._id;
        idsPropositions.add(String(id));
      }
      return { _id: id, texte: lireTexte(proposition?.texte) };
    });
    if (
      new Set(propositions.map((p) => p.texte.toLocaleLowerCase("fr"))).size !==
      propositions.length
    )
      throw creerErreur(
        "Les propositions d'une question doivent être distinctes.",
      );
    const index = donnees.bonneReponseIndex;
    if (!Number.isInteger(index) || index < 0 || index >= propositions.length)
      throw creerErreur("Sélectionnez une seule bonne réponse valide.");
    if (donnees.bonneReponse !== undefined) {
      verifierIdentifiant(donnees.bonneReponse);
      if (!propositions[index]._id.equals(donnees.bonneReponse))
        throw creerErreur(
          "La bonne réponse ne correspond pas à la proposition sélectionnée.",
        );
    }
    return {
      _id: ancienne?._id || new mongoose.Types.ObjectId(),
      enonce: lireTexte(donnees.enonce),
      propositions,
      bonneReponse: propositions[index]._id,
      points: donnees.points,
    };
  });
}
async function ajouterQcm(req, res) {
  try {
    const donnees = req.body || {};
    await verifierSeance(donnees.seance, req.utilisateur.id);
    const qcm = await Qcm.create({
      titre: lireTexte(donnees.titre),
      seance: donnees.seance,
      formateur: req.utilisateur.id,
      questions: recupererQuestions(donnees.questions),
    });
    await peuplerQcm(qcm);
    return res.status(201).json({ message: "QCM créé.", qcm });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function listerQcmFormateur(req, res) {
  try {
    const filtre = { formateur: req.utilisateur.id };
    if (req.query.seance) {
      verifierIdentifiant(req.query.seance);
      filtre.seance = req.query.seance;
    }
    const qcm = await Qcm.find(filtre).sort({ createdAt: -1, _id: -1 });
    const resultat = await Promise.all(
      qcm.map(async (qcm) => ({
        ...informationsQcm(await peuplerQcm(qcm)),
        nombreResultats: await ResultatQcm.countDocuments({ qcm: qcm._id }),
      })),
    );
    return res.json(resultat);
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function consulterQcmFormateur(req, res) {
  try {
    const qcm = await chercherQcm(req.params.id, req.utilisateur.id);
    await peuplerQcm(qcm);
    return res.json({
      ...qcm.toJSON(),
      nombreResultats: await ResultatQcm.countDocuments({ qcm: qcm._id }),
    });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function modifierQcm(req, res) {
  try {
    verifierIdentifiant(req.params.id);
    return await avecQcmReserve(req.params.id, async () => {
      const qcm = await chercherQcm(req.params.id, req.utilisateur.id),
        donnees = req.body || {};
      await verifierSeance(donnees.seance, req.utilisateur.id);
      const questions = recupererQuestions(donnees.questions, qcm);
      const comparer = (questions) =>
        JSON.stringify(
          questions.map((q) => ({
            _id: String(q._id),
            enonce: q.enonce,
            propositions: q.propositions.map((p) => ({
              _id: String(p._id),
              texte: p.texte,
            })),
            bonneReponse: String(q.bonneReponse),
            points: q.points,
          })),
        );
      if (
        (await ResultatQcm.exists({ qcm: qcm._id })) &&
        (!qcm.seance.equals(donnees.seance) ||
          comparer(qcm.questions) !== comparer(questions))
      )
        throw creerErreur(
          "Ce QCM possède des résultats : sa séance, ses questions, réponses et points sont protégés.",
          409,
        );
      qcm.set({
        titre: lireTexte(donnees.titre),
        seance: donnees.seance,
        questions,
      });
      await qcm.save();
      await peuplerQcm(qcm);
      return res.json({ message: "QCM modifié.", qcm });
    });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function supprimerQcm(req, res) {
  try {
    verifierIdentifiant(req.params.id);
    return await avecQcmReserve(req.params.id, async () => {
      const qcm = await chercherQcm(req.params.id, req.utilisateur.id);
      if (await ResultatQcm.exists({ qcm: qcm._id }))
        throw creerErreur(
          "Un QCM ayant des résultats ne peut pas être supprimé.",
          409,
        );
      await qcm.deleteOne();
      return res.json({ message: "QCM supprimé." });
    });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function listerQcmSeance(req, res) {
  try {
    const seance = await verifierAccesApprenant(
      req.params.id,
      req.utilisateur.id,
      false,
    );
    const qcm = await Qcm.find({ seance: seance._id }).sort({ createdAt: 1 });
    const resultats = await ResultatQcm.find({
      apprenant: req.utilisateur.id,
      qcm: { $in: qcm.map((q) => q._id) },
    }).select("qcm");
    return res.json(
      qcm.map((qcm) => ({
        _id: qcm._id,
        titre: qcm.titre,
        nombreQuestions: qcm.questions.length,
        totalPoints: qcm.totalPoints,
        accessible:
          determinerStatutSeance(seance) !== "a_venir" &&
          !resultats.some((r) => r.qcm.equals(qcm._id)),
        resultat: resultats.find((r) => r.qcm.equals(qcm._id))?._id || null,
        raison:
          determinerStatutSeance(seance) === "a_venir"
            ? "Disponible au début de la séance"
            : "",
      })),
    );
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function consulterQcmApprenant(req, res) {
  try {
    const qcm = await chercherQcm(req.params.id);
    await verifierAccesApprenant(qcm.seance, req.utilisateur.id);
    await peuplerQcm(qcm);
    // Liste blanche explicite : aucune bonne réponse avant la soumission.
    const resultat = await ResultatQcm.findOne({
      qcm: qcm._id,
      apprenant: req.utilisateur.id,
    }).select("_id");
    if (resultat)
      return res.json({ ...informationsQcm(qcm), resultat: resultat._id });
    return res.json({
      ...informationsQcm(qcm),
      questions: qcm.questions.map((question) => ({
        _id: question._id,
        enonce: question.enonce,
        points: question.points,
        propositions: question.propositions.map((p) => ({
          _id: p._id,
          texte: p.texte,
        })),
      })),
    });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
module.exports = {
  ajouterQcm,
  listerQcmFormateur,
  consulterQcmFormateur,
  modifierQcm,
  supprimerQcm,
  listerQcmSeance,
  consulterQcmApprenant,
};
