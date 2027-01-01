const mongoose = require("mongoose");
const Seance = require("../models/Seance");
const Module = require("../models/Module");
const Formateur = require("../models/Formateur");
const Inscription = require("../models/Inscription");
const Qcm = require("../models/Qcm");
const Evaluation = require("../models/Evaluation");
const VerificationPresence = require("../models/VerificationPresence");
const {
  lireDate,
  calculerDureeSeance,
  dateHeureSeance,
  determinerStatutSeance,
} = require("../utils/seanceDates");
// Protection simple des écritures simultanées d'un formateur dans ce serveur local.
const formateursOccupes = new Set();

function creerErreur(message, statut = 400) {
  const erreur = new Error(message);
  erreur.statut = statut;
  return erreur;
}
function verifierIdentifiant(identifiant, nom) {
  if (!mongoose.isObjectIdOrHexString(identifiant))
    throw creerErreur(`Identifiant de ${nom} invalide.`);
}
function repondreErreur(res, erreur) {
  if (erreur.statut)
    return res.status(erreur.statut).json({ message: erreur.message });
  if (erreur.name === "ValidationError")
    return res
      .status(400)
      .json({ message: "Les informations de la séance sont invalides." });
  console.error("Erreur de gestion des séances :", erreur.name);
  return res.status(500).json({ message: "Une erreur interne est survenue." });
}
async function chercherFormateur(identifiant, exigerValidation = false) {
  verifierIdentifiant(identifiant, "formateur");
  const formateur = await Formateur.findById(identifiant);
  if (!formateur) throw creerErreur("Formateur introuvable.", 404);
  if (exigerValidation && formateur.statut !== "valide")
    throw creerErreur("Votre compte formateur doit être validé.", 403);
  return formateur;
}
async function chercherModule(identifiant, formateur) {
  verifierIdentifiant(identifiant, "module");
  const module = await Module.findById(identifiant);
  if (!module) throw creerErreur("Module introuvable.", 404);
  if (!module.formateur.equals(formateur._id))
    throw creerErreur("Ce module ne vous appartient pas.", 403);
  if (module.statut !== "valide")
    throw creerErreur(
      "Ce module doit être validé avant de programmer une séance.",
      403,
    );
  return module;
}
function verifierSelection(valeur, module) {
  if (!Array.isArray(valeur) || !valeur.length)
    throw creerErreur("Sélectionnez au moins un chapitre.");
  const chapitresVus = new Set(),
    elementsVus = new Set();
  return valeur.map((selection) => {
    verifierIdentifiant(selection?.chapitre, "chapitre");
    const chapitre = module.chapitres.id(selection.chapitre);
    if (!chapitre)
      throw creerErreur("Un chapitre sélectionné n'appartient pas au module.");
    const identifiant = String(chapitre._id);
    if (chapitresVus.has(identifiant))
      throw creerErreur("Un chapitre est sélectionné plusieurs fois.");
    chapitresVus.add(identifiant);
    if (!Array.isArray(selection.elements) || !selection.elements.length)
      throw creerErreur("Choisissez au moins un élément par chapitre.");
    const elements = selection.elements.map((identifiantElement) => {
      verifierIdentifiant(identifiantElement, "élément");
      const element = chapitre.elements.id(identifiantElement);
      if (!element)
        throw creerErreur(
          "Un élément sélectionné n'appartient pas au chapitre.",
        );
      const identifiant = String(element._id);
      if (elementsVus.has(identifiant))
        throw creerErreur("Un élément est sélectionné plusieurs fois.");
      elementsVus.add(identifiant);
      return element._id;
    });
    return { chapitre: chapitre._id, elements };
  });
}
function preparerSeance(donnees, formateur, module) {
  const date = lireDate(donnees.date);
  const duree = calculerDureeSeance(donnees.heureDebut, donnees.heureFin);
  dateHeureSeance(date, donnees.heureDebut);
  dateHeureSeance(date, donnees.heureFin);
  if (
    typeof donnees.tarif !== "number" ||
    !Number.isFinite(donnees.tarif) ||
    donnees.tarif < 0
  )
    throw creerErreur("Le tarif doit être un nombre positif ou nul.");
  if (!Number.isSafeInteger(donnees.nombrePlaces) || donnees.nombrePlaces < 1)
    throw creerErreur(
      "Le nombre de places doit être un entier strictement positif.",
    );
  if (!["presentiel", "distance", "les_deux"].includes(donnees.mode))
    throw creerErreur("Mode de formation invalide.");
  // Seuls les champs autorisés sont copiés ; aucune durée reçue n'est utilisée.
  return {
    formateur: formateur._id,
    module: module._id,
    chapitres: verifierSelection(donnees.chapitres, module),
    date,
    heureDebut: donnees.heureDebut,
    heureFin: donnees.heureFin,
    duree,
    tarif: donnees.tarif,
    mode: donnees.mode,
    nombrePlaces: donnees.nombrePlaces,
  };
}
async function verifierConflit(donnees, identifiant) {
  const filtre = {
    formateur: donnees.formateur,
    date: donnees.date,
    heureDebut: { $lt: donnees.heureFin },
    heureFin: { $gt: donnees.heureDebut },
  };
  if (identifiant) filtre._id = { $ne: identifiant };
  if (await Seance.exists(filtre))
    throw creerErreur("Vous avez déjà une séance sur ce créneau horaire.", 409);
}
async function trouverSeance(identifiant, identifiantFormateur) {
  verifierIdentifiant(identifiant, "séance");
  verifierIdentifiant(identifiantFormateur, "formateur");
  const seance = await Seance.findById(identifiant).select(
    "+compteurInscriptions",
  );
  if (!seance) throw creerErreur("Séance introuvable.", 404);
  if (!seance.formateur.equals(identifiantFormateur))
    throw creerErreur("Cette séance ne vous appartient pas.", 403);
  return seance;
}
function peuplerSeance(requete) {
  return requete.populate("formateur", "nom prenom").populate({
    path: "module",
    select: "titre description domaine sousDomaine chapitres statut",
    populate: { path: "domaine", select: "nom" },
  });
}
function construireProgramme(seance, module) {
  // Reconstituer uniquement les éléments sélectionnés, sans les dupliquer en base.
  return seance.chapitres.map((selection) => {
    const chapitre = module?.chapitres.id(selection.chapitre);
    if (!chapitre)
      return {
        _id: selection.chapitre,
        titre: "Chapitre indisponible",
        elements: [],
        dureeTotale: 0,
      };
    const elements = chapitre.elements
      .filter((element) =>
        selection.elements.some((identifiant) =>
          identifiant.equals(element._id),
        ),
      )
      .map((element) => ({
        _id: element._id,
        titre: element.titre,
        duree: element.duree,
      }));
    return {
      _id: chapitre._id,
      titre: chapitre.titre,
      elements,
      dureeTotale: elements.reduce(
        (total, element) => total + element.duree,
        0,
      ),
    };
  });
}
function presenterSeance(seance, maintenant = new Date()) {
  const donnees = seance.toObject();
  delete donnees.compteurInscriptions;
  const programme = construireProgramme(seance, seance.module);
  if (donnees.module) delete donnees.module.chapitres;
  return {
    ...donnees,
    statut: determinerStatutSeance(seance, maintenant),
    programme,
    dureePedagogique: programme.reduce(
      (total, chapitre) => total + chapitre.dureeTotale,
      0,
    ),
  };
}
async function enregistrerSeance(req, res, modification) {
  let identifiantReserve;
  try {
    const donnees = { ...req.body, formateur: req.utilisateur.id };
    const formateur = await chercherFormateur(donnees.formateur, true);
    const cle = String(formateur._id);
    if (formateursOccupes.has(cle))
      throw creerErreur(
        "Une programmation est déjà en cours pour ce formateur. Réessayez.",
        409,
      );
    formateursOccupes.add(cle);
    identifiantReserve = cle;
    const seance = modification
      ? await trouverSeance(req.params.id, formateur._id)
      : new Seance();
    if (modification && determinerStatutSeance(seance) !== "a_venir")
      throw creerErreur(
        "Seules les séances à venir peuvent être modifiées.",
        403,
      );
    const module = await chercherModule(donnees.module, formateur);
    const informations = preparerSeance(donnees, formateur, module);
    await verifierConflit(informations, modification ? seance._id : null);
    if (modification) {
      const nombreInscrits = await Inscription.countDocuments({
        seance: seance._id,
      });
      if (nombreInscrits) {
        const programme = (chapitres) =>
          JSON.stringify(
            chapitres.map((selection) => ({
              chapitre: String(selection.chapitre),
              elements: selection.elements.map(String),
            })),
          );
        if (
          !seance.module.equals(informations.module) ||
          programme(seance.chapitres) !== programme(informations.chapitres) ||
          seance.date.getTime() !== informations.date.getTime() ||
          seance.heureDebut !== informations.heureDebut ||
          seance.heureFin !== informations.heureFin ||
          seance.tarif !== informations.tarif
        )
          throw creerErreur(
            "Une séance ayant des inscrits ne peut plus changer de module, programme, date, horaires ou tarif.",
            409,
          );
        if (informations.nombrePlaces < nombreInscrits)
          throw creerErreur(
            "La capacité ne peut pas être inférieure au nombre d'inscrits.",
            409,
          );
        if (
          informations.mode !== "les_deux" &&
          (await Inscription.exists({
            seance: seance._id,
            modeParticipation: { $ne: informations.mode },
          }))
        )
          throw creerErreur(
            "Ce mode rendrait la participation d'un inscrit incompatible.",
            409,
          );
      }
      const compteur = seance.compteurInscriptions || 0;
      const resultat = await Seance.updateOne(
        {
          _id: seance._id,
          $or: [
            { compteurInscriptions: compteur },
            { compteurInscriptions: { $exists: false } },
          ],
        },
        { $set: informations },
        { runValidators: true },
      );
      if (!resultat.matchedCount)
        throw creerErreur(
          "Les inscriptions ont changé pendant la modification. Réessayez.",
          409,
        );
    } else {
      seance.set(informations);
      await seance.save();
    }
    const resultat = await peuplerSeance(Seance.findById(seance._id));
    const seancePresentee = presenterSeance(resultat);
    const visibleCatalogue = seancePresentee.statut === "a_venir";
    const informationPublication = visibleCatalogue
      ? "La formation validée reste visible dans le catalogue et cette séance est publiée automatiquement pour les inscriptions."
      : "La formation validée reste visible dans le catalogue. Cette séance est enregistrée, mais n'est pas proposée à l'inscription car son créneau a déjà commencé ou est terminé.";
    return res.status(modification ? 200 : 201).json({
      message: `${modification ? "Séance modifiée." : "Séance programmée."} ${informationPublication}`,
      seance: seancePresentee,
      publication: {
        visible: visibleCatalogue,
        information: informationPublication,
        fuseau: "Africa/Casablanca",
      },
    });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  } finally {
    if (identifiantReserve) formateursOccupes.delete(identifiantReserve);
  }
}
async function programmerSeance(req, res) {
  return enregistrerSeance(req, res, false);
}
async function modifierSeance(req, res) {
  return enregistrerSeance(req, res, true);
}
async function listerSeances(req, res) {
  try {
    const formateur = await chercherFormateur(req.utilisateur.id);
    const filtre = { formateur: formateur._id };
    for (const champ of ["recherche", "date", "mode", "statut"])
      if (
        req.query[champ] !== undefined &&
        typeof req.query[champ] !== "string"
      )
        throw creerErreur("Les filtres doivent être des textes.");
    if (req.query.date) filtre.date = lireDate(req.query.date);
    if (req.query.mode) {
      if (!["presentiel", "distance", "les_deux"].includes(req.query.mode))
        throw creerErreur("Mode de formation invalide.");
      filtre.mode = req.query.mode;
    }
    if (
      req.query.statut &&
      !["a_venir", "en_cours", "terminee"].includes(req.query.statut)
    )
      throw creerErreur("Statut temporel invalide.");
    if (req.query.recherche?.trim()) {
      const recherche = req.query.recherche
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const modules = await Module.find({
        formateur: formateur._id,
        titre: { $regex: recherche, $options: "i" },
      }).select("_id");
      filtre.module = { $in: modules.map((module) => module._id) };
    }
    const maintenant = new Date();
    const seances = await peuplerSeance(
      Seance.find(filtre).sort({ date: 1, heureDebut: 1, _id: 1 }),
    );
    const resultat = seances.map((seance) =>
      presenterSeance(seance, maintenant),
    );
    return res
      .status(200)
      .json(
        req.query.statut
          ? resultat.filter((seance) => seance.statut === req.query.statut)
          : resultat,
      );
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function chercherSeanceParId(req, res) {
  try {
    const seance = await trouverSeance(req.params.id, req.utilisateur.id);
    await seance.populate([
      { path: "formateur", select: "nom prenom" },
      {
        path: "module",
        select: "titre description domaine sousDomaine chapitres statut",
        populate: { path: "domaine", select: "nom" },
      },
    ]);
    const nombreInscrits = await Inscription.countDocuments({
      seance: seance._id,
    });
    return res.status(200).json({
      ...presenterSeance(seance),
      nombreInscrits,
      placesDisponibles: Math.max(0, seance.nombrePlaces - nombreInscrits),
    });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function supprimerSeance(req, res) {
  try {
    await chercherFormateur(req.utilisateur.id, true);
    const seance = await trouverSeance(req.params.id, req.utilisateur.id);
    if (
      (await Evaluation.exists({ seance: seance._id })) ||
      (await VerificationPresence.exists({ seance: seance._id }))
    )
      throw creerErreur(
        "Une séance ayant des évaluations ou des vérifications de présence ne peut pas être supprimée.",
        409,
      );
    if (await Qcm.exists({ seance: seance._id }))
      throw creerErreur(
        "Une séance associée à un QCM ne peut pas être supprimée.",
        409,
      );
    if (determinerStatutSeance(seance) !== "a_venir")
      throw creerErreur(
        "Seules les séances à venir peuvent être supprimées.",
        403,
      );
    if (await Inscription.exists({ seance: seance._id }))
      throw creerErreur(
        "Une séance ayant des inscriptions ne peut pas être supprimée.",
        409,
      );
    const resultat = await Seance.deleteOne({
      _id: seance._id,
      formateur: seance.formateur,
      $or: [
        { compteurInscriptions: seance.compteurInscriptions || 0 },
        { compteurInscriptions: { $exists: false } },
      ],
    });
    if (!resultat.deletedCount)
      throw creerErreur(
        "Les inscriptions ont changé pendant la suppression. Réessayez.",
        409,
      );
    return res.status(200).json({ message: "Séance supprimée." });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
module.exports = {
  presenterSeance,
  construireProgramme,
  verifierSelection,
  programmerSeance,
  listerSeances,
  chercherSeanceParId,
  modifierSeance,
  supprimerSeance,
  calculerDureeSeance,
  determinerStatutSeance,
};
