const mongoose = require("mongoose");
const Module = require("../models/Module");
const Formateur = require("../models/Formateur");
const Domaine = require("../models/Domaine");
const Seance = require("../models/Seance");
const Inscription = require("../models/Inscription");
const { determinerStatutSeance } = require("../utils/seanceDates");

function creerErreur(message, statut = 400) {
  const erreur = new Error(message);
  erreur.statut = statut;
  return erreur;
}
function verifierIdentifiant(identifiant, nom) {
  if (!mongoose.isObjectIdOrHexString(identifiant))
    throw creerErreur(`Identifiant de ${nom} invalide.`);
}
function lireTexte(valeur, nom) {
  if (typeof valeur !== "string" || !valeur.trim())
    throw creerErreur(`Le champ ${nom} doit être un texte non vide.`);
  return valeur.trim().replace(/\s+/g, " ").normalize("NFC");
}
function repondreErreur(res, erreur) {
  if (erreur.statut)
    return res.status(erreur.statut).json({ message: erreur.message });
  if (erreur.name === "ValidationError")
    return res
      .status(400)
      .json({ message: "Le contenu du module est invalide." });
  if (erreur.name === "DocumentNotFoundError")
    return res.status(404).json({ message: "Module introuvable." });
  console.error("Erreur de gestion des modules :", erreur.name);
  return res.status(500).json({ message: "Une erreur interne est survenue." });
}
async function chercherFormateur(identifiant, exigerValidation = false) {
  verifierIdentifiant(identifiant, "formateur");
  const formateur = await Formateur.findById(identifiant);
  if (!formateur) throw creerErreur("Formateur introuvable.", 404);
  if (exigerValidation && formateur.statut !== "valide")
    throw creerErreur("Seul un formateur validé peut gérer des modules.", 403);
  return formateur;
}
async function verifierSpecialite(donnees, formateur) {
  verifierIdentifiant(donnees.domaine, "domaine");
  const domaine = await Domaine.findById(donnees.domaine);
  if (!domaine) throw creerErreur("Domaine introuvable.", 404);
  const texte = lireTexte(donnees.sousDomaine, "sous-domaine");
  const sousDomaine = domaine.sousDomaines.find(
    (nom) => nom.toLocaleLowerCase("fr") === texte.toLocaleLowerCase("fr"),
  );
  if (!sousDomaine)
    throw creerErreur("Ce sous-domaine n'appartient pas au domaine choisi.");
  if (
    !formateur.domaines.some(
      (specialite) =>
        specialite.domaine.equals(domaine._id) &&
        specialite.sousDomaine === sousDomaine,
    )
  )
    throw creerErreur(
      "Cette spécialité n'est pas enregistrée dans votre profil.",
      403,
    );
  return { domaine: domaine._id, sousDomaine };
}

function conserverIdentifiant(donnees, existant, identifiants) {
  if (donnees._id === undefined) return {};
  verifierIdentifiant(donnees._id, "contenu pédagogique");
  if (!existant || identifiants.has(String(donnees._id).toLowerCase()))
    throw creerErreur("Identifiant pédagogique inconnu ou répété.");
  identifiants.add(String(donnees._id).toLowerCase());
  return { _id: existant._id };
}
function recupererChapitres(valeur, moduleExistant) {
  if (!Array.isArray(valeur) || !valeur.length)
    throw creerErreur(
      "Le module doit contenir un tableau avec au moins un chapitre.",
    );
  const identifiants = new Set();
  return valeur.map((chapitre) => {
    if (!chapitre || typeof chapitre !== "object" || Array.isArray(chapitre))
      throw creerErreur("Chaque chapitre doit être un objet.");
    const chapitreExistant =
      chapitre._id && moduleExistant?.chapitres.id(chapitre._id);
    const identifiant = conserverIdentifiant(
      chapitre,
      chapitreExistant,
      identifiants,
    );
    const titre = lireTexte(chapitre.titre, "titre du chapitre");
    if (!Array.isArray(chapitre.elements) || !chapitre.elements.length)
      throw creerErreur(
        "Chaque chapitre doit contenir un tableau avec au moins un élément.",
      );
    const elements = chapitre.elements.map((element) => {
      if (!element || typeof element !== "object" || Array.isArray(element))
        throw creerErreur("Chaque élément doit être un objet.");
      const elementExistant =
        element._id && chapitreExistant?.elements.id(element._id);
      const identifiantElement = conserverIdentifiant(
        element,
        elementExistant,
        identifiants,
      );
      if (!Number.isSafeInteger(element.duree) || element.duree <= 0)
        throw creerErreur(
          "La durée de chaque élément doit être un entier strictement positif en minutes.",
        );
      return {
        ...identifiantElement,
        titre: lireTexte(element.titre, "titre de l'élément"),
        duree: element.duree,
      };
    });
    return { ...identifiant, titre, elements };
  });
}
async function preparerModule(donnees, formateur, moduleExistant) {
  const titre = lireTexte(donnees.titre, "titre du module");
  if (
    donnees.description !== undefined &&
    typeof donnees.description !== "string"
  )
    throw creerErreur("La description doit être un texte.");
  const specialite = await verifierSpecialite(donnees, formateur);
  const chapitres = recupererChapitres(donnees.chapitres, moduleExistant);
  const dureeTotale = chapitres.reduce(
    (total, chapitre) =>
      total +
      chapitre.elements.reduce((duree, element) => duree + element.duree, 0),
    0,
  );
  if (!Number.isSafeInteger(dureeTotale))
    throw creerErreur("La durée totale est trop élevée.");
  // Liste explicite des champs : le client ne peut imposer ni statut ni propriétaire.
  return {
    titre,
    description: (donnees.description || "").trim(),
    ...specialite,
    chapitres,
    statut: "en_attente",
    motifRefus: "",
  };
}
function peuplerModule(requete) {
  return requete.populate("domaine", "nom").populate("formateur", "nom prenom");
}
async function trouverModule(identifiant, identifiantFormateur) {
  verifierIdentifiant(identifiant, "module");
  verifierIdentifiant(identifiantFormateur, "formateur");
  const module = await Module.findById(identifiant);
  if (!module) throw creerErreur("Module introuvable.", 404);
  if (!module.formateur.equals(identifiantFormateur))
    throw creerErreur("Ce module n'appartient pas au formateur indiqué.", 403);
  return module;
}
async function ajouterModule(req, res) {
  try {
    const donnees = { ...req.body, formateur: req.utilisateur.id };
    const formateur = await chercherFormateur(donnees.formateur, true);
    const informations = await preparerModule(donnees, formateur);
    const module = await Module.create({
      ...informations,
      dateSoumission: new Date(),
      formateur: formateur._id,
    });
    await module.populate([
      { path: "domaine", select: "nom" },
      { path: "formateur", select: "nom prenom" },
    ]);
    return res.status(201).json({
      message: "Module enregistré et soumis à la validation.",
      module,
    });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
function construireFiltreModules(parametres) {
  const filtre = {};
  for (const champ of [
    "recherche",
    "formateur",
    "domaine",
    "sousDomaine",
    "statut",
  ]) {
    if (
      parametres[champ] !== undefined &&
      typeof parametres[champ] !== "string"
    )
      throw creerErreur("Les filtres doivent être des textes.");
  }
  if (parametres.recherche?.trim())
    filtre.titre = {
      $regex: parametres.recherche
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      $options: "i",
    };
  for (const champ of ["formateur", "domaine"]) {
    if (parametres[champ]) {
      verifierIdentifiant(parametres[champ], champ);
      filtre[champ] = parametres[champ];
    }
  }
  if (parametres.sousDomaine?.trim())
    filtre.sousDomaine = parametres.sousDomaine.trim();
  if (parametres.statut) {
    if (!["en_attente", "valide", "refuse"].includes(parametres.statut))
      throw creerErreur("Statut invalide.");
    filtre.statut = parametres.statut;
  }
  return filtre;
}
async function listerModules(req, res) {
  try {
    const formateur = await chercherFormateur(req.utilisateur.id);
    const filtre = construireFiltreModules({
      ...req.query,
      formateur: String(req.utilisateur.id),
    });
    filtre.formateur = formateur._id;
    const modules = await peuplerModule(
      Module.find(filtre).sort({ titre: 1, _id: 1 }),
    );
    return res.status(200).json(modules);
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function chercherModuleParId(req, res) {
  try {
    const module = await trouverModule(req.params.id, req.utilisateur.id);
    await module.populate([
      { path: "domaine", select: "nom" },
      { path: "formateur", select: "nom prenom" },
    ]);
    return res.status(200).json(module);
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function modifierModule(req, res) {
  try {
    const donnees = { ...req.body, formateur: req.utilisateur.id };
    const module = await trouverModule(req.params.id, donnees.formateur);
    const formateur = await chercherFormateur(donnees.formateur, true);
    const informations = await preparerModule(donnees, formateur, module);
    await verifierContenuUtilise(module, informations);
    module.set(informations);
    module.dateSoumission = new Date();
    // save() valide aussi les schémas imbriqués avant d'enregistrer.
    const moduleModifie = await module.save();
    await moduleModifie.populate([
      { path: "domaine", select: "nom" },
      { path: "formateur", select: "nom prenom" },
    ]);
    return res.status(200).json({
      message: "Module modifié et remis en attente de validation.",
      module: moduleModifie,
    });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function supprimerModule(req, res) {
  try {
    const module = await trouverModule(req.params.id, req.utilisateur.id);
    await chercherFormateur(req.utilisateur.id, true);
    if (await Seance.exists({ module: module._id }))
      throw creerErreur(
        "Ce module est associé à une séance et ne peut pas être supprimé.",
        409,
      );
    const resultat = await Module.deleteOne({
      _id: module._id,
      formateur: module.formateur,
    });
    if (!resultat.deletedCount) throw creerErreur("Module introuvable.", 404);
    return res.status(200).json({ message: "Module supprimé." });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function verifierContenuUtilise(module, informations) {
  const seances = await Seance.find({ module: module._id });
  for (const seance of seances) {
    const contenuFige =
      determinerStatutSeance(seance) !== "a_venir" ||
      Boolean(await Inscription.exists({ seance: seance._id }));
    if (
      contenuFige &&
      (module.titre !== informations.titre ||
        module.description !== informations.description ||
        !module.domaine.equals(informations.domaine) ||
        module.sousDomaine !== informations.sousDomaine)
    )
      throw creerErreur(
        "Les informations pédagogiques d'une séance commencée ou ayant des inscrits ne peuvent plus être modifiées.",
        409,
      );
    for (const selection of seance.chapitres) {
      const ancien = module.chapitres.id(selection.chapitre);
      const chapitre = informations.chapitres.find((chapitre) =>
        chapitre._id?.equals(selection.chapitre),
      );
      if (!chapitre)
        throw creerErreur(
          "Ce chapitre est utilisé dans une séance et ne peut pas être supprimé.",
          409,
        );
      if (contenuFige && chapitre.titre !== ancien.titre)
        throw creerErreur(
          "Le titre d'un chapitre utilisé dans une séance commencée ou ayant des inscrits est protégé.",
          409,
        );
      for (const identifiant of selection.elements) {
        const element = chapitre.elements.find((element) =>
          element._id?.equals(identifiant),
        );
        if (!element)
          throw creerErreur(
            "Cet élément est utilisé dans une séance et ne peut pas être supprimé.",
            409,
          );
        const ancienElement = ancien.elements.id(identifiant);
        if (
          contenuFige &&
          (element.titre !== ancienElement.titre ||
            element.duree !== ancienElement.duree)
        )
          throw creerErreur(
            "Un élément utilisé dans une séance commencée ou ayant des inscrits ne peut plus être modifié.",
            409,
          );
      }
    }
  }
}
async function listerModulesAdmin(req, res) {
  try {
    const filtre = construireFiltreModules(req.query);
    const modules = await peuplerModule(
      Module.find(filtre).sort({ titre: 1, _id: 1 }),
    );
    return res.status(200).json(modules);
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function consulterModuleAdmin(req, res) {
  try {
    verifierIdentifiant(req.params.id, "module");
    const module = await peuplerModule(Module.findById(req.params.id));
    if (!module) throw creerErreur("Module introuvable.", 404);
    return res.status(200).json(module);
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function modifierStatutModule(req, res) {
  try {
    verifierIdentifiant(req.params.id, "module");
    const statut = req.body?.statut;
    if (!["en_attente", "valide", "refuse"].includes(statut))
      throw creerErreur("Statut invalide.");
    if (statut === "en_attente")
      throw creerErreur(
        "Cette transition administrative n'est pas autorisée.",
        409,
      );
    const motifRefus =
      statut === "refuse"
        ? lireTexte(req.body?.motifRefus, "motif du refus")
        : "";
    const moduleExistant = await Module.findById(req.params.id);
    if (!moduleExistant) throw creerErreur("Module introuvable.", 404);
    if (moduleExistant.statut !== "en_attente")
      throw creerErreur(
        "Ce module a déjà été traité. Une nouvelle soumission est nécessaire.",
        409,
      );
    await chercherFormateur(moduleExistant.formateur, true);
    // Une seule décision peut remplacer le statut en_attente.
    const moduleModifie = await peuplerModule(
      Module.findOneAndUpdate(
        { _id: moduleExistant._id, statut: "en_attente" },
        { $set: { statut, motifRefus } },
        { returnDocument: "after", runValidators: true },
      ),
    );
    if (!moduleModifie)
      throw creerErreur("Le module a été traité ou supprimé entre-temps.", 409);
    return res.status(200).json({
      message: statut === "valide" ? "Module validé." : "Module refusé.",
      module: moduleModifie,
    });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function listerModulesValides(req, res) {
  try {
    const formateurs = await Formateur.find({ statut: "valide" }).select("_id");
    const modules = await peuplerModule(
      Module.find({
        statut: "valide",
        formateur: { $in: formateurs.map((formateur) => formateur._id) },
      })
        .select("titre description formateur domaine sousDomaine chapitres")
        .sort({ titre: 1, _id: 1 }),
    );
    return res.status(200).json(modules);
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
module.exports = {
  ajouterModule,
  listerModules,
  chercherModuleParId,
  modifierModule,
  supprimerModule,
  listerModulesAdmin,
  consulterModuleAdmin,
  modifierStatutModule,
  listerModulesValides,
};
