const mongoose = require("mongoose");
const VerificationPresence = require("../models/VerificationPresence");
const Seance = require("../models/Seance");
const Inscription = require("../models/Inscription");
const {
  dateHeureSeance,
  determinerStatutSeance,
} = require("../utils/seanceDates");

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
      .json({ message: "Une vérification est déjà active pour cette séance." });
  if (erreur.statut)
    return res.status(erreur.statut).json({ message: erreur.message });
  if (erreur.name === "ValidationError")
    return res
      .status(400)
      .json({ message: "Les informations de la vérification sont invalides." });
  console.error("Erreur de vérification de présence :", erreur.name);
  return res.status(500).json({ message: "Une erreur interne est survenue." });
}
async function chercherSeance(id, utilisateur) {
  verifierIdentifiant(id);
  const seance = await Seance.findById(id).populate({
    path: "module",
    select: "titre",
    options: { lean: true },
  });
  if (!seance) throw creerErreur("Séance introuvable.", 404);
  if (utilisateur.role === "formateur") {
    if (!seance.formateur.equals(utilisateur.id))
      throw creerErreur("Cette séance ne vous appartient pas.", 403);
  } else {
    const inscription = await Inscription.findOne({
      seance: seance._id,
      apprenant: utilisateur.id,
    });
    if (!inscription || inscription.modeParticipation !== "distance")
      throw creerErreur(
        "Vous devez être inscrit à distance à cette séance.",
        403,
      );
  }
  if (!["distance", "les_deux"].includes(seance.mode))
    throw creerErreur(
      "Cette séance ne permet pas la participation à distance.",
      403,
    );
  return seance;
}
function informationsSeance(seance) {
  const maintenant = new Date();
  return {
    heureServeur: maintenant,
    statutSeance: determinerStatutSeance(seance, maintenant),
    debutSeance: dateHeureSeance(seance.date, seance.heureDebut),
    finSeance: dateHeureSeance(seance.date, seance.heureFin),
  };
}
function presenterVerification(verification, apprenant) {
  return {
    _id: verification._id,
    seance: verification.seance,
    dateEnvoi: verification.dateEnvoi,
    dateExpiration: verification.dateExpiration,
    ...(apprenant
      ? {
          aRepondu: verification.reponses.some((reponse) =>
            reponse.apprenant.equals(apprenant),
          ),
        }
      : {}),
  };
}
async function chercherVerification(id, utilisateur) {
  verifierIdentifiant(id);
  const verification = await VerificationPresence.findById(id);
  if (!verification) throw creerErreur("Vérification introuvable.", 404);
  const seance = await chercherSeance(verification.seance, utilisateur);
  if (!verification.formateur.equals(seance.formateur))
    throw creerErreur(
      "Vérification incompatible avec le formateur de la séance.",
      403,
    );
  return { verification, seance };
}
async function inscriptionsDistance(seance) {
  return Inscription.find({ seance, modeParticipation: "distance" }).populate(
    "apprenant",
    "nom prenom",
  );
}
function resumerVerification(
  verification,
  inscriptions,
  maintenant,
  enCours = true,
) {
  const concernes = new Set(
    inscriptions.filter((i) => i.apprenant).map((i) => String(i.apprenant._id)),
  );
  const nombreConfirmations = verification.reponses.filter((r) =>
    concernes.has(String(r.apprenant)),
  ).length;
  const nombreConcernes = concernes.size;
  return {
    ...presenterVerification(verification),
    active: enCours && verification.dateExpiration > maintenant,
    nombreConcernes,
    nombreConfirmations,
    nombreManquants: nombreConcernes - nombreConfirmations,
    tauxReponse: nombreConcernes
      ? (nombreConfirmations / nombreConcernes) * 100
      : 0,
  };
}
async function lancerVerification(req, res) {
  try {
    const seance = await chercherSeance(req.body?.seance, req.utilisateur);
    const delai =
      req.body.delaiSecondes === undefined ? 60 : req.body.delaiSecondes;
    if (!Number.isInteger(delai) || delai < 1 || delai > 600)
      throw creerErreur("Le délai doit être un entier de 1 à 600 secondes.");
    const maintenant = new Date();
    if (determinerStatutSeance(seance, maintenant) !== "en_cours")
      throw creerErreur("La séance doit être en cours.", 403);
    const expiration = new Date(
      Math.min(
        maintenant.getTime() + delai * 1000,
        dateHeureSeance(seance.date, seance.heureFin).getTime(),
      ),
    );
    await VerificationPresence.updateMany(
      {
        seance: seance._id,
        dateExpiration: { $lte: maintenant },
        verrouActif: true,
      },
      { $set: { verrouActif: false } },
    );
    const verification = await VerificationPresence.create({
      seance: seance._id,
      formateur: req.utilisateur.id,
      dateEnvoi: maintenant,
      dateExpiration: expiration,
    });
    const inscriptions = await inscriptionsDistance(seance._id);
    return res.status(201).json({
      message: "La demande de confirmation de présence a été envoyée.",
      ...informationsSeance(seance),
      verification: resumerVerification(verification, inscriptions, new Date()),
    });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function recupererVerificationActive(req, res) {
  try {
    const seance = await chercherSeance(req.params.id, req.utilisateur),
      informations = informationsSeance(seance);
    const verification =
      informations.statutSeance === "en_cours"
        ? await VerificationPresence.findOne({
            seance: seance._id,
            formateur: seance.formateur,
            dateEnvoi: { $lte: informations.heureServeur },
            dateExpiration: { $gt: informations.heureServeur },
          }).sort({ dateEnvoi: -1 })
        : null;
    return res.json({
      ...informations,
      module: seance.module,
      verification: verification
        ? presenterVerification(
            verification,
            req.utilisateur.role === "apprenant" ? req.utilisateur.id : null,
          )
        : null,
    });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function confirmerPresence(req, res) {
  try {
    // Une seule horloge : l'heure Express à la réception de la confirmation.
    const maintenant = new Date();
    const { verification, seance } = await chercherVerification(
      req.params.id,
      req.utilisateur,
    );
    if (
      verification.reponses.some((r) => r.apprenant.equals(req.utilisateur.id))
    )
      throw creerErreur(
        "Votre présence est déjà confirmée pour cette vérification.",
        409,
      );
    if (
      determinerStatutSeance(seance, maintenant) !== "en_cours" ||
      verification.dateExpiration <= maintenant ||
      verification.dateEnvoi > maintenant
    )
      throw creerErreur(
        "Le délai de confirmation est dépassé ou la séance n'est pas en cours.",
        410,
      );
    // Le filtre et l'ajout s'effectuent dans une seule écriture atomique MongoDB.
    const confirmation = await VerificationPresence.findOneAndUpdate(
      {
        _id: verification._id,
        "reponses.apprenant": { $ne: req.utilisateur.id },
        // Ne pas utiliser $$NOW : l'horloge Atlas peut différer de celle d'Express.
        dateEnvoi: { $lte: maintenant },
        dateExpiration: { $gt: maintenant },
      },
      {
        $push: {
          reponses: { apprenant: req.utilisateur.id, dateReponse: maintenant },
        },
      },
      { returnDocument: "after", runValidators: true },
    );
    if (!confirmation) {
      const existe = await VerificationPresence.exists({
        _id: verification._id,
        "reponses.apprenant": req.utilisateur.id,
      });
      throw creerErreur(
        existe
          ? "Votre présence est déjà confirmée pour cette vérification."
          : "Le délai de confirmation est dépassé.",
        existe ? 409 : 410,
      );
    }
    return res.json({
      message: "Présence confirmée avec succès",
      heureServeur: new Date(),
      dateReponse: maintenant,
    });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function recupererReponses(req, res) {
  try {
    const { verification, seance } = await chercherVerification(
      req.params.id,
      req.utilisateur,
    );
    const inscriptions = await inscriptionsDistance(seance._id),
      informations = informationsSeance(seance);
    const verifications = await VerificationPresence.find({
      seance: seance._id,
      formateur: req.utilisateur.id,
    }).select("reponses.apprenant");
    const apprenants = inscriptions
      .filter((i) => i.apprenant)
      .map((inscription) => {
        const reponse = verification.reponses.find((r) =>
          r.apprenant.equals(inscription.apprenant._id),
        );
        const nombreConfirmations = verifications.filter((v) =>
          v.reponses.some((r) => r.apprenant.equals(inscription.apprenant._id)),
        ).length;
        return {
          apprenant: inscription.apprenant,
          statut: reponse
            ? "confirmee"
            : informations.statutSeance === "en_cours" &&
                verification.dateExpiration > informations.heureServeur
              ? "en_attente"
              : "non_confirmee",
          dateReponse: reponse?.dateReponse || null,
          nombreConfirmations,
          nombreVerifications: verifications.length,
          tauxReponse: verifications.length
            ? (nombreConfirmations / verifications.length) * 100
            : 0,
        };
      });
    return res.json({
      ...informations,
      verification: resumerVerification(
        verification,
        inscriptions,
        informations.heureServeur,
        informations.statutSeance === "en_cours",
      ),
      apprenants,
    });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function recupererHistoriqueVerifications(req, res) {
  try {
    const seance = await chercherSeance(req.params.id, req.utilisateur),
      informations = informationsSeance(seance);
    const verifications = await VerificationPresence.find({
      seance: seance._id,
      formateur: req.utilisateur.id,
    }).sort({ dateEnvoi: -1, _id: -1 });
    const inscriptions = await inscriptionsDistance(seance._id);
    return res.json({
      ...informations,
      verifications: verifications.map((v) =>
        resumerVerification(
          v,
          inscriptions,
          informations.heureServeur,
          informations.statutSeance === "en_cours",
        ),
      ),
    });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
module.exports = {
  lancerVerification,
  recupererVerificationActive,
  confirmerPresence,
  recupererReponses,
  recupererHistoriqueVerifications,
};
