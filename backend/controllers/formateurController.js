const mongoose = require("mongoose");
const { avecEmailReserve } = require("../utils/comptes");
const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const Formateur = require("../models/Formateur");
const Domaine = require("../models/Domaine");
const { validerCompte } = require("../utils/informationsCompte");
const dossierPhotos = path.join(__dirname, "../uploads/formateurs");

function creerErreur(message, statut = 400) {
  const erreur = new Error(message);
  erreur.statut = statut;
  return erreur;
}
function nettoyerTexte(texte) {
  return texte.trim().replace(/\s+/g, " ").normalize("NFC");
}
function lireTableau(valeur, nom) {
  if (valeur === undefined) return [];
  if (typeof valeur === "string") {
    try {
      valeur = JSON.parse(valeur);
    } catch {
      throw creerErreur(`Le champ ${nom} doit contenir un tableau JSON.`);
    }
  }
  if (!Array.isArray(valeur))
    throw creerErreur(`Le champ ${nom} doit être un tableau.`);
  return valeur;
}
function nettoyerListe(valeur, nom) {
  const liste = lireTableau(valeur, nom);
  if (liste.some((texte) => typeof texte !== "string"))
    throw creerErreur(`Le champ ${nom} doit contenir des textes.`);
  const textes = liste.map(nettoyerTexte).filter(Boolean);
  return textes.filter(
    (texte, index) =>
      textes.findIndex(
        (valeur) =>
          valeur.toLocaleLowerCase("fr") === texte.toLocaleLowerCase("fr"),
      ) === index,
  );
}
function validerInformations(donnees) {
  const informations = validerCompte(donnees);
  informations.qualifications = nettoyerListe(
    donnees.qualifications,
    "qualifications",
  );
  informations.experiences = nettoyerListe(donnees.experiences, "experiences");
  return informations;
}
async function verifierDomaines(valeur) {
  const associations = lireTableau(valeur, "domaines");
  if (!associations.length)
    throw creerErreur("Choisissez au moins une spécialité.");
  const resultat = [];
  for (const association of associations) {
    if (!association || !mongoose.isObjectIdOrHexString(association.domaine))
      throw creerErreur("Identifiant de domaine invalide.");
    if (
      typeof association.sousDomaine !== "string" ||
      !association.sousDomaine.trim()
    )
      throw creerErreur("Choisissez un sous-domaine.");
    const domaine = await Domaine.findById(association.domaine);
    if (!domaine) throw creerErreur("Domaine introuvable.", 404);
    const sousDomaine = domaine.sousDomaines.find(
      (nom) =>
        nom.toLocaleLowerCase("fr") ===
        nettoyerTexte(association.sousDomaine).toLocaleLowerCase("fr"),
    );
    if (!sousDomaine)
      throw creerErreur(
        "Le sous-domaine ne correspond pas au domaine sélectionné.",
      );
    if (
      resultat.some(
        (valeur) =>
          valeur.domaine.equals(domaine._id) &&
          valeur.sousDomaine === sousDomaine,
      )
    )
      throw creerErreur("Une spécialité est sélectionnée plusieurs fois.");
    resultat.push({ domaine: domaine._id, sousDomaine });
  }
  return resultat;
}
async function enregistrerPhoto(photo) {
  if (!photo) return "";
  await fs.mkdir(dossierPhotos, { recursive: true });
  const nom = `${randomUUID()}.${photo.extension}`;
  const chemin = path.join(dossierPhotos, nom);
  try {
    await fs.writeFile(chemin, photo.contenu, { flag: "wx" });
  } catch (erreur) {
    if (erreur.code !== "EEXIST") await fs.unlink(chemin).catch(() => {});
    throw erreur;
  }
  return `/uploads/formateurs/${nom}`;
}
async function supprimerPhoto(photo) {
  if (!photo) return;
  try {
    await fs.unlink(path.join(dossierPhotos, path.basename(photo)));
  } catch (erreur) {
    if (erreur.code !== "ENOENT")
      console.error("Nettoyage de photo impossible :", erreur.code);
  }
}
function repondreErreur(res, erreur) {
  if (erreur.code === 11000)
    return res
      .status(409)
      .json({ message: "Cette adresse e-mail est déjà utilisée." });
  if (erreur.statut)
    return res.status(erreur.statut).json({ message: erreur.message });
  if (erreur.name === "ValidationError")
    return res
      .status(400)
      .json({ message: "Les informations du formateur sont invalides." });
  console.error(
    "Erreur de gestion des formateurs :",
    erreur.code || erreur.name,
  );
  return res.status(500).json({ message: "Une erreur interne est survenue." });
}
async function inscrireFormateur(req, res) {
  let photo = "";
  try {
    const informations = validerInformations(req.body || {});
    informations.domaines = await verifierDomaines(req.body.domaines);
    informations.statut = "en_attente";
    informations.dateInscription = new Date();
    photo = await enregistrerPhoto(req.photo);
    informations.photo = photo;
    const formateur = await avecEmailReserve(informations.email, () =>
      Formateur.create(informations),
    );
    return res.status(201).json({
      message:
        "Votre inscription a été enregistrée avec succès. Votre compte est en attente de validation par l'administrateur.",
      formateur,
    });
  } catch (erreur) {
    await supprimerPhoto(photo);
    return repondreErreur(res, erreur);
  }
}
function construireFiltre(parametres) {
  const filtre = {},
    association = {};
  for (const nom of ["recherche", "domaine", "sousDomaine", "statut"]) {
    if (parametres[nom] !== undefined && typeof parametres[nom] !== "string")
      throw creerErreur("Les filtres doivent être des textes.");
  }
  if (parametres.recherche?.trim()) {
    const recherche = parametres.recherche
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filtre.$or = ["nom", "prenom", "email"].map((nom) => ({
      [nom]: { $regex: recherche, $options: "i" },
    }));
  }
  if (parametres.statut) {
    if (!["en_attente", "valide", "refuse"].includes(parametres.statut))
      throw creerErreur("Statut invalide.");
    filtre.statut = parametres.statut;
  }
  if (parametres.domaine) {
    if (!mongoose.isObjectIdOrHexString(parametres.domaine))
      throw creerErreur("Identifiant de domaine invalide.");
    association.domaine = parametres.domaine;
  }
  if (parametres.sousDomaine?.trim())
    association.sousDomaine = parametres.sousDomaine.trim();
  // Domaine et sous-domaine doivent appartenir à la même association.
  if (Object.keys(association).length)
    filtre.domaines = { $elemMatch: association };
  return filtre;
}
async function listerFormateurs(req, res) {
  try {
    const filtre = construireFiltre(req.query);
    const formateurs = await Formateur.find(filtre)
      .populate("domaines.domaine", "nom")
      .sort({ nom: 1, prenom: 1 });
    return res.status(200).json(formateurs);
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function chercherFormateurParId(req, res) {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id))
      throw creerErreur("Identifiant de formateur invalide.");
    const formateur = await Formateur.findById(req.params.id).populate(
      "domaines.domaine",
      "nom",
    );
    if (!formateur) throw creerErreur("Formateur introuvable.", 404);
    return res.status(200).json(formateur);
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function modifierStatutFormateur(req, res) {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id))
      throw creerErreur("Identifiant de formateur invalide.");
    const statut = req.body?.statut;
    if (!["en_attente", "valide", "refuse"].includes(statut))
      throw creerErreur("Statut invalide.");
    if (statut === "en_attente")
      throw creerErreur("Cette transition de statut n'est pas autorisée.", 409);
    const formateurModifie = await Formateur.findOneAndUpdate(
      { _id: req.params.id, statut: "en_attente" },
      { $set: { statut } },
      { returnDocument: "after", runValidators: true },
    ).populate("domaines.domaine", "nom");
    if (!formateurModifie) {
      if (!(await Formateur.exists({ _id: req.params.id })))
        throw creerErreur("Formateur introuvable.", 404);
      throw creerErreur("Ce formateur a déjà été validé ou refusé.", 409);
    }
    return res.status(200).json({
      message: statut === "valide" ? "Formateur validé." : "Formateur refusé.",
      formateur: formateurModifie,
    });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function listerFormateursValides(req, res) {
  try {
    const formateurs = await Formateur.find({ statut: "valide" })
      .select("nom prenom photo qualifications experiences domaines")
      .populate("domaines.domaine", "nom")
      .sort({ nom: 1, prenom: 1 });
    return res.status(200).json(formateurs);
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
module.exports = {
  inscrireFormateur,
  listerFormateurs,
  chercherFormateurParId,
  modifierStatutFormateur,
  listerFormateursValides,
};
