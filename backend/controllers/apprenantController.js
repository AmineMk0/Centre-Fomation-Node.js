const mongoose = require("mongoose");
const { avecEmailReserve } = require("../utils/comptes");
const Apprenant = require("../models/Apprenant");
const Inscription = require("../models/Inscription");
const Module = require("../models/Module");
const Seance = require("../models/Seance");
const { validerCompte } = require("../utils/informationsCompte");
const { chargerInscriptions } = require("./inscriptionController");
function repondreErreur(res, erreur) {
  if (erreur.code === 11000)
    return res.status(409).json({
      message: "Cette adresse e-mail est déjà utilisée par un apprenant.",
    });
  if (erreur.statut)
    return res.status(erreur.statut).json({ message: erreur.message });
  if (erreur.name === "ValidationError")
    return res
      .status(400)
      .json({ message: "Les informations de l'apprenant sont invalides." });
  console.error("Erreur de gestion des apprenants :", erreur.name);
  return res.status(500).json({ message: "Une erreur interne est survenue." });
}
function verifierIdentifiant(identifiant) {
  if (!mongoose.isObjectIdOrHexString(identifiant)) {
    const erreur = new Error("Identifiant MongoDB invalide.");
    erreur.statut = 400;
    throw erreur;
  }
}
async function inscrireApprenant(req, res) {
  try {
    const informations = validerCompte(req.body || {});
    const apprenant = await avecEmailReserve(informations.email, () =>
      Apprenant.create(informations),
    );
    return res.status(201).json({
      message:
        "Votre compte apprenant a été créé. Aucune connexion automatique n'a été effectuée.",
      apprenant,
    });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function listerApprenants(req, res) {
  try {
    const filtre = {};
    for (const champ of ["recherche", "domaine"])
      if (
        req.query[champ] !== undefined &&
        typeof req.query[champ] !== "string"
      ) {
        const erreur = new Error("Les filtres doivent être des textes.");
        erreur.statut = 400;
        throw erreur;
      }
    if (req.query.recherche?.trim()) {
      const recherche = req.query.recherche
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filtre.$or = ["nom", "prenom", "email"].map((champ) => ({
        [champ]: { $regex: recherche, $options: "i" },
      }));
    }
    if (req.query.domaine) {
      verifierIdentifiant(req.query.domaine);
      const modules = await Module.find({ domaine: req.query.domaine }).select(
        "_id",
      );
      const seances = await Seance.find({
        module: { $in: modules.map((module) => module._id) },
      }).select("_id");
      filtre._id = {
        $in: await Inscription.distinct("apprenant", {
          seance: { $in: seances.map((seance) => seance._id) },
        }),
      };
    }
    const apprenants = await Apprenant.find(filtre).sort({ nom: 1, prenom: 1 });
    const resultat = await Promise.all(
      apprenants.map(async (apprenant) => ({
        ...apprenant.toJSON(),
        nombreInscriptions: await Inscription.countDocuments({
          apprenant: apprenant._id,
        }),
      })),
    );
    return res.json(resultat);
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function chercherApprenantParId(req, res) {
  try {
    verifierIdentifiant(req.params.id);
    const apprenant = await Apprenant.findById(req.params.id);
    if (!apprenant)
      return res.status(404).json({ message: "Apprenant introuvable." });
    const inscriptions = await chargerInscriptions({
      apprenant: apprenant._id,
    });
    return res.json({
      ...apprenant.toJSON(),
      nombreInscriptions: inscriptions.length,
      inscriptions,
    });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
module.exports = {
  inscrireApprenant,
  listerApprenants,
  chercherApprenantParId,
};
