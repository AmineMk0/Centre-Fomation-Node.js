const mongoose = require("mongoose");
const { participationValidee } = require("../utils/participation");
const Inscription = require("../models/Inscription");
const Apprenant = require("../models/Apprenant");
const Seance = require("../models/Seance");
const Formateur = require("../models/Formateur");
const { determinerStatutSeance } = require("../utils/seanceDates");
const { verifierSelection, presenterSeance } = require("./seanceController");

function creerErreur(message, statut = 400) {
  const erreur = new Error(message);
  erreur.statut = statut;
  return erreur;
}
function verifierIdentifiant(identifiant) {
  if (!mongoose.isObjectIdOrHexString(identifiant))
    throw creerErreur("Identifiant MongoDB invalide.");
}
function repondreErreur(res, erreur) {
  if (erreur.code === 11000)
    return res
      .status(409)
      .json({ message: "Cet apprenant est déjà inscrit à cette séance." });
  if (erreur.statut)
    return res.status(erreur.statut).json({ message: erreur.message });
  if (erreur.name === "ValidationError")
    return res
      .status(400)
      .json({ message: "Les informations de l'inscription sont invalides." });
  console.error("Erreur de gestion des inscriptions :", erreur.name);
  return res.status(500).json({ message: "Une erreur interne est survenue." });
}
async function calculerPlacesDisponibles(seance, session = null) {
  const nombreInscrits = await Inscription.countDocuments({
    seance: seance._id,
  }).session(session);
  return {
    nombrePlaces: seance.nombrePlaces,
    nombreInscrits,
    placesDisponibles: Math.max(0, seance.nombrePlaces - nombreInscrits),
  };
}
async function verifierInscription(donnees, session = null) {
  for (const champ of ["apprenant", "seance"])
    verifierIdentifiant(donnees[champ]);
  if (!["presentiel", "distance"].includes(donnees.modeParticipation))
    throw creerErreur(
      "Choisissez un mode de participation : présentiel ou à distance.",
    );
  if (!(await Apprenant.exists({ _id: donnees.apprenant }).session(session)))
    throw creerErreur("Apprenant introuvable.", 404);
  const seance = await Seance.findById(donnees.seance)
    .session(session)
    .populate({ path: "module", select: "formateur statut chapitres" })
    .populate({ path: "formateur", select: "statut" });
  if (!seance) throw creerErreur("Séance introuvable.", 404);
  if (seance.annulee) throw creerErreur("Cette séance est annulée.", 403);
  if (
    !seance.module ||
    !seance.formateur ||
    !seance.module.formateur.equals(seance.formateur._id) ||
    seance.module.statut !== "valide" ||
    seance.formateur.statut !== "valide"
  )
    throw creerErreur("Cette séance n'est pas ouverte aux inscriptions.", 403);
  if (determinerStatutSeance(seance) !== "a_venir")
    throw creerErreur("La séance a déjà commencé ou est terminée.", 403);
  verifierSelection(seance.chapitres, seance.module);
  if (seance.mode !== "les_deux" && seance.mode !== donnees.modeParticipation)
    throw creerErreur(
      "Ce mode de participation est incompatible avec la séance.",
      400,
    );
  if (
    await Inscription.exists({
      apprenant: donnees.apprenant,
      seance: seance._id,
    }).session(session)
  )
    throw creerErreur("Vous êtes déjà inscrit à cette séance.", 409);
  const places = await calculerPlacesDisponibles(seance, session);
  if (!places.placesDisponibles) throw creerErreur("Séance complète.", 409);
  return { seance, places };
}
async function inscrireSeance(req, res) {
  let session;
  try {
    const donnees = { ...req.body, apprenant: req.utilisateur.id };
    await verifierInscription(donnees);
    const configuration = await mongoose.connection.db
      .admin()
      .command({ hello: 1 });
    if (!configuration.setName && configuration.msg !== "isdbgrid")
      throw creerErreur(
        "Les inscriptions sécurisées nécessitent MongoDB en replica set ou Atlas. Aucune inscription n'a été créée.",
        500,
      );
    session = await mongoose.startSession();
    let inscriptionCreee;
    await session.withTransaction(
      async () => {
        const { seance, places } = await verifierInscription(donnees, session);
        // Initialiser/réconcilier le compteur depuis les inscriptions réelles.
        await Seance.updateOne(
          { _id: seance._id },
          { $set: { compteurInscriptions: places.nombreInscrits } },
          { session },
        );
        const reservation = await Seance.updateOne(
          {
            _id: seance._id,
            compteurInscriptions: { $lt: seance.nombrePlaces },
          },
          { $inc: { compteurInscriptions: 1 } },
          { session },
        );
        if (!reservation.modifiedCount)
          throw creerErreur("Séance complète.", 409);
        [inscriptionCreee] = await Inscription.create(
          [
            {
              apprenant: donnees.apprenant,
              seance: seance._id,
              modeParticipation: donnees.modeParticipation,
            },
          ],
          { session },
        );
      },
      { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } },
    );
    const seance = await Seance.findById(donnees.seance);
    return res.status(201).json({
      message: "Votre inscription à la séance est enregistrée.",
      inscription: inscriptionCreee,
      ...(await calculerPlacesDisponibles(seance)),
    });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  } finally {
    if (session) await session.endSession();
  }
}
async function chargerInscriptions(filtre) {
  const inscriptions = await Inscription.find(filtre)
    .populate("apprenant", "nom prenom email telephone")
    .populate({
      path: "seance",
      select:
        "formateur module chapitres date heureDebut heureFin duree tarif mode nombrePlaces",
      populate: [
        { path: "formateur", select: "nom prenom" },
        {
          path: "module",
          select: "titre description domaine sousDomaine chapitres statut",
          populate: { path: "domaine", select: "nom" },
        },
      ],
    });
  return inscriptions
    .filter((inscription) => inscription.seance)
    .map((inscription) => ({
      _id: inscription._id,
      apprenant: inscription.apprenant,
      seance: presenterSeance(inscription.seance),
      modeParticipation: inscription.modeParticipation,
      dateInscription: inscription.dateInscription,
      participationConfirmee: participationValidee(
        inscription,
        inscription.seance,
      ),
      dateConfirmationParticipation: inscription.dateConfirmationParticipation,
    }));
}
function filtrerInscriptions(inscriptions, parametres, espace) {
  for (const nom of [
    "recherche",
    "module",
    "seance",
    "modeParticipation",
    "statut",
  ])
    if (parametres[nom] !== undefined && typeof parametres[nom] !== "string")
      throw creerErreur("Les filtres doivent être des textes simples.");
  for (const nom of ["module", "seance"])
    if (parametres[nom]) verifierIdentifiant(parametres[nom]);
  if (
    parametres.statut &&
    !["a_venir", "en_cours", "terminee"].includes(parametres.statut)
  )
    throw creerErreur("Statut temporel invalide.");
  if (
    parametres.modeParticipation &&
    !["presentiel", "distance"].includes(parametres.modeParticipation)
  )
    throw creerErreur("Mode de participation invalide.");
  const recherche = (parametres.recherche || "").trim().toLocaleLowerCase("fr");
  return inscriptions.filter((inscription) => {
    if (
      parametres.module &&
      String(inscription.seance.module?._id) !== parametres.module
    )
      return false;
    if (
      parametres.seance &&
      String(inscription.seance._id) !== parametres.seance
    )
      return false;
    if (
      parametres.modeParticipation &&
      inscription.modeParticipation !== parametres.modeParticipation
    )
      return false;
    if (parametres.statut && inscription.seance.statut !== parametres.statut)
      return false;
    const texte =
      espace === "formateur"
        ? `${inscription.apprenant?.nom} ${inscription.apprenant?.prenom} ${inscription.apprenant?.email}`
        : `${inscription.seance.module?.titre} ${inscription.seance.formateur?.nom} ${inscription.seance.formateur?.prenom}`;
    return texte.toLocaleLowerCase("fr").includes(recherche);
  });
}
function trierInscriptions(inscriptions, inverse = false) {
  return inscriptions.sort((premiere, seconde) => {
    const comparaison = (
      premiere.seance.date.toISOString() + premiere.seance.heureDebut
    ).localeCompare(
      seconde.seance.date.toISOString() + seconde.seance.heureDebut,
    );
    return inverse ? -comparaison : comparaison;
  });
}
async function listerInscriptionsApprenant(req, res) {
  try {
    const identifiant =
      req.utilisateur.role === "admin" ? req.params.id : req.utilisateur.id;
    verifierIdentifiant(identifiant);
    if (!(await Apprenant.exists({ _id: identifiant })))
      throw creerErreur("Apprenant introuvable.", 404);
    const toutes = await chargerInscriptions({ apprenant: identifiant });
    const futures = trierInscriptions(
      toutes.filter((inscription) => inscription.seance.statut === "a_venir"),
    );
    const statistiques = {
      nombreInscriptions: toutes.length,
      nombreAVenir: futures.length,
      nombreTerminees: toutes.filter(
        (inscription) => inscription.seance.statut === "terminee",
      ).length,
      prochaineSeance: futures[0]?.seance || null,
    };
    const modules = [
      ...new Map(
        toutes
          .filter((inscription) => inscription.seance.module)
          .map((inscription) => [
            String(inscription.seance.module._id),
            {
              _id: inscription.seance.module._id,
              titre: inscription.seance.module.titre,
            },
          ]),
      ).values(),
    ];
    const inscriptions = trierInscriptions(
      filtrerInscriptions(toutes, req.query, "apprenant"),
      req.query.statut === "terminee",
    );
    return res.json({ inscriptions, statistiques, modules });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function listerInscritsFormateur(req, res) {
  try {
    const identifiant = req.utilisateur.id;
    if (req.params.id && !identifiant.equals(req.params.id))
      throw creerErreur(
        "Accès interdit aux inscrits d'un autre formateur.",
        403,
      );
    if (!(await Formateur.exists({ _id: identifiant })))
      throw creerErreur("Formateur introuvable.", 404);
    const seances = await Seance.find({ formateur: identifiant }).select("_id");
    const inscriptions = await chargerInscriptions({
      seance: { $in: seances.map((seance) => seance._id) },
    });
    return res.json(filtrerInscriptions(inscriptions, req.query, "formateur"));
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function listerInscritsSeance(req, res) {
  try {
    verifierIdentifiant(req.params.id);
    const seance = await Seance.findById(req.params.id);
    if (!seance) throw creerErreur("Séance introuvable.", 404);
    if (!seance.formateur.equals(req.utilisateur.id))
      throw creerErreur("Cette séance ne vous appartient pas.", 403);
    return res.json(await chargerInscriptions({ seance: seance._id }));
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function consulterInscription(req, res) {
  try {
    verifierIdentifiant(req.params.id);
    const proprietaire = req.utilisateur.id;
    const [inscription] = await chargerInscriptions({ _id: req.params.id });
    if (!inscription) throw creerErreur("Inscription introuvable.", 404);
    const autorise =
      req.utilisateur.role === "admin" ||
      (req.utilisateur.role === "apprenant"
        ? inscription.apprenant?._id.equals(proprietaire)
        : inscription.seance.formateur?._id.equals(proprietaire));
    if (!autorise)
      throw creerErreur("Cette inscription ne vous appartient pas.", 403);
    return res.json(inscription);
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function confirmerParticipation(req, res) {
  try {
    verifierIdentifiant(req.params.id);
    const inscription = await Inscription.findById(req.params.id);
    if (!inscription) throw creerErreur("Inscription introuvable.", 404);
    const seance = await Seance.findById(inscription.seance);
    if (!seance) throw creerErreur("Séance introuvable.", 404);
    if (!seance.formateur.equals(req.utilisateur.id))
      throw creerErreur("Cette séance ne vous appartient pas.", 403);
    if (inscription.modeParticipation !== "presentiel")
      throw creerErreur(
        "La confirmation manuelle concerne uniquement le présentiel. Utilisez les vérifications de présence pour la participation à distance.",
        403,
      );
    if (determinerStatutSeance(seance) !== "terminee")
      throw creerErreur(
        "Confirmez la participation uniquement après la fin de la séance.",
        403,
      );
    if (participationValidee(inscription, seance))
      return res.json({
        message: "Participation déjà confirmée.",
        participationConfirmee: true,
        dateConfirmationParticipation:
          inscription.dateConfirmationParticipation,
      });
    const confirmation = await Inscription.findOneAndUpdate(
      { _id: inscription._id, participationConfirmee: { $ne: true } },
      {
        $set: {
          participationConfirmee: true,
          confirmeePar: req.utilisateur.id,
          dateConfirmationParticipation: new Date(),
        },
      },
      { returnDocument: "after", runValidators: true },
    );
    if (!confirmation)
      throw creerErreur(
        "Une confirmation existe déjà. Actualisez la consultation.",
        409,
      );
    return res.json({
      message: "Participation en présentiel confirmée.",
      participationConfirmee: true,
      dateConfirmationParticipation: confirmation.dateConfirmationParticipation,
    });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
module.exports = {
  confirmerParticipation,
  inscrireSeance,
  listerInscriptionsApprenant,
  listerInscritsSeance,
  listerInscritsFormateur,
  consulterInscription,
  calculerPlacesDisponibles,
  chargerInscriptions,
};
