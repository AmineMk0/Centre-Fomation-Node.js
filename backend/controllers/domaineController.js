const mongoose = require("mongoose");
const Domaine = require("../models/Domaine");
const Formateur = require("../models/Formateur");
const Module = require("../models/Module");

function nettoyerTexte(texte) {
  return texte.trim().replace(/\s+/g, " ").normalize("NFC");
}

// Vérifier les types avant que Mongoose ne convertisse les valeurs.
function validerDomaine(donnees) {
  if (
    !donnees ||
    typeof donnees.nom !== "string" ||
    !nettoyerTexte(donnees.nom)
  ) {
    return { erreur: "Le nom du domaine doit être une chaîne non vide." };
  }
  if (!Array.isArray(donnees.sousDomaines)) {
    return { erreur: "Les sous-domaines doivent être un tableau." };
  }
  if (
    donnees.sousDomaines.some(
      (nom) => typeof nom !== "string" || !nettoyerTexte(nom),
    )
  ) {
    return { erreur: "Chaque sous-domaine doit être une chaîne non vide." };
  }
  const sousDomaines = donnees.sousDomaines.map(nettoyerTexte);
  const noms = sousDomaines.map((nom) => nom.toLocaleLowerCase("fr"));
  if (noms.some((nom, index) => noms.indexOf(nom) !== index)) {
    return { erreur: "Les sous-domaines ne doivent pas être en double." };
  }
  return { nom: nettoyerTexte(donnees.nom), sousDomaines };
}

function repondreErreur(res, erreur) {
  if (erreur.code === 11000) {
    return res.status(409).json({ message: "Un domaine porte déjà ce nom." });
  }
  if (erreur.name === "ValidationError") {
    return res
      .status(400)
      .json({ message: Object.values(erreur.errors)[0].message });
  }
  console.error("Erreur de gestion des domaines :", erreur.message);
  return res.status(500).json({ message: "Une erreur interne est survenue." });
}

async function ajouterDomaine(req, res) {
  try {
    const donnees = validerDomaine(req.body);
    if (donnees.erreur)
      return res.status(400).json({ message: donnees.erreur });
    const domaine = await Domaine.create(donnees);
    return res.status(201).json(domaine);
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}

async function listerDomaines(req, res) {
  try {
    const recherche =
      req.query.recherche === undefined ? "" : req.query.recherche;
    if (typeof recherche !== "string") {
      return res
        .status(400)
        .json({ message: "La recherche doit être un texte." });
    }
    // Échapper les caractères spéciaux : la recherche reste du texte ordinaire.
    const texte = recherche.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const filtre = texte
      ? {
          $or: [
            { nom: { $regex: texte, $options: "i" } },
            { sousDomaines: { $regex: texte, $options: "i" } },
          ],
        }
      : {};
    const domaines = await Domaine.find(filtre)
      .collation({ locale: "fr", strength: 2 })
      .sort({ nom: 1 });
    return res.status(200).json(domaines);
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}

async function chercherDomaineParId(req, res) {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
      return res.status(400).json({ message: "Identifiant MongoDB invalide." });
    }
    const domaine = await Domaine.findById(req.params.id);
    if (!domaine)
      return res.status(404).json({ message: "Domaine introuvable." });
    return res.status(200).json(domaine);
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}

async function modifierDomaine(req, res) {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
      return res.status(400).json({ message: "Identifiant MongoDB invalide." });
    }
    const donnees = validerDomaine(req.body);
    if (donnees.erreur)
      return res.status(400).json({ message: donnees.erreur });
    const domaineExistant = await Domaine.findById(req.params.id);
    if (!domaineExistant)
      return res.status(404).json({ message: "Domaine introuvable." });
    const sousDomainesRetires = domaineExistant.sousDomaines.filter(
      (nom) => !donnees.sousDomaines.includes(nom),
    );
    if (
      sousDomainesRetires.length &&
      (await Formateur.exists({
        domaines: {
          $elemMatch: {
            domaine: req.params.id,
            sousDomaine: { $in: sousDomainesRetires },
          },
        },
      }))
    ) {
      return res.status(409).json({
        message:
          "Un sous-domaine retiré ou renommé est utilisé par un formateur.",
      });
    }
    if (
      sousDomainesRetires.length &&
      (await Module.exists({
        domaine: req.params.id,
        sousDomaine: { $in: sousDomainesRetires },
      }))
    ) {
      return res
        .status(409)
        .json({
          message:
            "Un sous-domaine retiré ou renommé est utilisé par un module.",
        });
    }
    const domaineModifie = await Domaine.findByIdAndUpdate(
      req.params.id,
      { $set: donnees },
      { returnDocument: "after", runValidators: true },
    );
    if (!domaineModifie)
      return res.status(404).json({ message: "Domaine introuvable." });
    return res.status(200).json(domaineModifie);
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}

async function supprimerDomaine(req, res) {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
      return res.status(400).json({ message: "Identifiant MongoDB invalide." });
    }
    if (await Formateur.exists({ "domaines.domaine": req.params.id })) {
      return res.status(409).json({
        message:
          "Ce domaine est utilisé par un formateur et ne peut pas être supprimé.",
      });
    }
    if (await Module.exists({ domaine: req.params.id })) {
      return res
        .status(409)
        .json({
          message:
            "Ce domaine est utilisé par un module et ne peut pas être supprimé.",
        });
    }
    const domaine = await Domaine.findByIdAndDelete(req.params.id);
    if (!domaine)
      return res.status(404).json({ message: "Domaine introuvable." });
    return res.status(200).json({ message: "Domaine supprimé." });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}

module.exports = {
  ajouterDomaine,
  listerDomaines,
  chercherDomaineParId,
  modifierDomaine,
  supprimerDomaine,
};
