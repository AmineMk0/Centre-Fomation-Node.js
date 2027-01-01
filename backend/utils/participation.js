const VerificationPresence = require("../models/VerificationPresence");

async function recupererConfirmationsDistance(apprenant) {
  const verifications = await VerificationPresence.find({
    "reponses.apprenant": apprenant,
  }).select("seance formateur reponses dateEnvoi dateExpiration");
  // Une réponse ponctuelle suffit pour l'évaluation ; elle ne prouve pas une présence continue.
  return new Set(
    verifications
      .filter((v) =>
        v.reponses.some(
          (r) =>
            r.apprenant.equals(apprenant) &&
            r.dateReponse >= v.dateEnvoi &&
            r.dateReponse < v.dateExpiration,
        ),
      )
      .map((v) => `${v.seance}:${v.formateur}`),
  );
}

function participationValidee(
  inscription,
  seance,
  confirmationsDistance = new Set(),
) {
  const formateur = seance.formateur?._id || seance.formateur;
  if (inscription.modeParticipation === "distance")
    return (
      ["distance", "les_deux"].includes(seance.mode) &&
      confirmationsDistance.has(`${seance._id}:${formateur}`)
    );
  // Le présentiel conserve la confirmation explicite du formateur de l'étape précédente.
  return (
    inscription.modeParticipation === "presentiel" &&
    inscription.participationConfirmee === true &&
    Boolean(inscription.confirmeePar?.equals(formateur)) &&
    inscription.dateConfirmationParticipation instanceof Date &&
    Number.isFinite(inscription.dateConfirmationParticipation.getTime())
  );
}
module.exports = { participationValidee, recupererConfirmationsDistance };
