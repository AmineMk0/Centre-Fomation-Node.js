const Formateur = require("../models/Formateur");
const Apprenant = require("../models/Apprenant");
const Module = require("../models/Module");
const Domaine = require("../models/Domaine");
const Seance = require("../models/Seance");
const Inscription = require("../models/Inscription");
const Qcm = require("../models/Qcm");
require("../utils/seanceDates");

function filtresHoraires() {
  // Les dates de séance représentent un jour ; les horaires sont ceux du centre.
  const maintenant = new Date();
  const jour = new Date(
    Date.UTC(
      maintenant.getFullYear(),
      maintenant.getMonth(),
      maintenant.getDate(),
    ),
  );
  const heure = `${String(maintenant.getHours()).padStart(2, "0")}:${String(maintenant.getMinutes()).padStart(2, "0")}`;
  return {
    futures: {
      $or: [
        { date: { $gt: jour } },
        { date: jour, heureDebut: { $gt: heure } },
      ],
    },
    terminees: {
      $or: [{ date: { $lt: jour } }, { date: jour, heureFin: { $lte: heure } }],
    },
  };
}
function utilisateur(req) {
  return { nom: req.compte.nom, prenom: req.compte.prenom };
}
function erreurTableau(res, erreur) {
  console.error("Lecture du tableau de bord impossible :", erreur.name);
  return res.status(500).json({
    message:
      "Impossible de charger le tableau de bord. Réessayez ultérieurement.",
  });
}
const moduleMinimal = {
  path: "module",
  select: "titre",
  options: { lean: true },
};
async function recupererTableauBordAdmin(req, res) {
  try {
    const [
      nombreFormateurs,
      formateursEnAttente,
      nombreApprenants,
      nombreModules,
      modulesEnAttente,
      nombreDomaines,
      nombreInscriptions,
      demandesFormateurs,
      demandesModules,
      dernieresInscriptions,
    ] = await Promise.all([
      Formateur.countDocuments(),
      Formateur.countDocuments({ statut: "en_attente" }),
      Apprenant.countDocuments(),
      Module.countDocuments(),
      Module.countDocuments({ statut: "en_attente" }),
      Domaine.countDocuments(),
      Inscription.countDocuments(),
      Formateur.find({ statut: "en_attente" })
        .select("nom prenom domaines dateInscription")
        .populate("domaines.domaine", "nom")
        .sort({ dateInscription: -1, _id: -1 })
        .limit(5)
        .lean(),
      Module.find({ statut: "en_attente" })
        .select("titre formateur dateSoumission")
        .populate("formateur", "nom prenom")
        .sort({ dateSoumission: -1, _id: -1 })
        .limit(5)
        .lean(),
      Inscription.find()
        .select("apprenant seance dateInscription modeParticipation")
        .populate("apprenant", "nom prenom")
        .populate({
          path: "seance",
          select: "module date heureDebut",
          populate: moduleMinimal,
        })
        .sort({ dateInscription: -1, _id: -1 })
        .limit(5)
        .lean(),
    ]);
    return res.json({
      utilisateur: utilisateur(req),
      statistiques: {
        nombreFormateurs,
        formateursEnAttente,
        nombreApprenants,
        nombreModules,
        modulesEnAttente,
        nombreDomaines,
        nombreInscriptions,
      },
      demandesFormateurs,
      demandesModules,
      dernieresInscriptions,
    });
  } catch (erreur) {
    return erreurTableau(res, erreur);
  }
}
async function recupererTableauBordFormateur(req, res) {
  try {
    const formateur = req.utilisateur.id,
      { futures } = filtresHoraires();
    const idsSeances = await Seance.find({ formateur }).distinct("_id");
    const idsApprenants = await Inscription.find({
      seance: { $in: idsSeances },
    }).distinct("apprenant");
    const [
      nombreModules,
      modulesValides,
      modulesEnAttente,
      seancesAVenir,
      nombreApprenants,
      modules,
      prochainesSeances,
    ] = await Promise.all([
      Module.countDocuments({ formateur }),
      Module.countDocuments({ formateur, statut: "valide" }),
      Module.countDocuments({ formateur, statut: "en_attente" }),
      Seance.countDocuments({ formateur, ...futures }),
      Apprenant.countDocuments({ _id: { $in: idsApprenants } }),
      Module.find({ formateur })
        .select("titre statut")
        .sort({ _id: -1 })
        .limit(5)
        .lean(),
      Seance.find({ formateur, ...futures })
        .select("module date heureDebut heureFin mode nombrePlaces")
        .populate(moduleMinimal)
        .sort({ date: 1, heureDebut: 1, _id: 1 })
        .limit(5)
        .lean(),
    ]);
    // Le nombre d'inscriptions par séance est différent du nombre d'apprenants distincts.
    const effectifs = await Inscription.aggregate([
      { $match: { seance: { $in: prochainesSeances.map((s) => s._id) } } },
      { $group: { _id: "$seance", nombre: { $sum: 1 } } },
    ]);
    const nombres = new Map(effectifs.map((e) => [String(e._id), e.nombre]));
    for (const seance of prochainesSeances) {
      seance.nombreInscrits = nombres.get(String(seance._id)) || 0;
      seance.placesDisponibles = Math.max(
        0,
        seance.nombrePlaces - seance.nombreInscrits,
      );
    }
    return res.json({
      utilisateur: utilisateur(req),
      statistiques: {
        nombreModules,
        modulesValides,
        modulesEnAttente,
        seancesAVenir,
        nombreApprenants,
      },
      modules,
      prochainesSeances,
    });
  } catch (erreur) {
    return erreurTableau(res, erreur);
  }
}
async function recupererTableauBordApprenant(req, res) {
  try {
    const apprenant = req.utilisateur.id,
      { futures, terminees } = filtresHoraires();
    const idsSeances = await Inscription.find({ apprenant }).distinct("seance");
    const idsCommencees = await Seance.find({
      _id: { $in: idsSeances },
      $nor: [futures],
    }).distinct("_id");
    const [
      nombreInscriptions,
      seancesAVenir,
      seancesTerminees,
      qcmDisponibles,
      seances,
    ] = await Promise.all([
      Inscription.countDocuments({ apprenant }),
      Seance.countDocuments({ _id: { $in: idsSeances }, ...futures }),
      Seance.countDocuments({ _id: { $in: idsSeances }, ...terminees }),
      Qcm.countDocuments({ seance: { $in: idsCommencees } }),
      Seance.find({ _id: { $in: idsSeances }, ...futures })
        .select("module formateur date heureDebut heureFin mode")
        .populate(moduleMinimal)
        .populate("formateur", "nom prenom")
        .sort({ date: 1, heureDebut: 1, _id: 1 })
        .limit(5)
        .lean(),
    ]);
    const inscriptions = await Inscription.find({
      apprenant,
      seance: { $in: seances.map((s) => s._id) },
    })
      .select("seance modeParticipation")
      .lean();
    const prochainesSeances = seances.map((seance) => {
      const inscription = inscriptions.find((i) => i.seance.equals(seance._id));
      return {
        ...seance,
        inscription: inscription._id,
        modeParticipation: inscription.modeParticipation,
      };
    });
    return res.json({
      utilisateur: utilisateur(req),
      statistiques: {
        nombreInscriptions,
        seancesAVenir,
        seancesTerminees,
        qcmDisponibles,
      },
      prochainesSeances,
    });
  } catch (erreur) {
    return erreurTableau(res, erreur);
  }
}
module.exports = {
  recupererTableauBordAdmin,
  recupererTableauBordFormateur,
  recupererTableauBordApprenant,
};
