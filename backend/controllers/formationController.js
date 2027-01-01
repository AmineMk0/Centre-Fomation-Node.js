const mongoose = require("mongoose");
const Module = require("../models/Module");
const Seance = require("../models/Seance");
const Domaine = require("../models/Domaine");
const Formateur = require("../models/Formateur");
const { calculerPlacesDisponibles } = require("./inscriptionController");
const { lireDate, determinerStatutSeance } = require("../utils/seanceDates");
const {
  construireProgramme,
  verifierSelection,
} = require("./seanceController");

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
  if (erreur.statut)
    return res.status(erreur.statut).json({ message: erreur.message });
  console.error("Erreur du catalogue public :", erreur.name);
  return res.status(500).json({ message: "Une erreur interne est survenue." });
}
function lireTarif(texte) {
  if (!/^\d+(?:\.\d+)?$/.test(texte) || !Number.isFinite(Number(texte)))
    throw creerErreur("Les tarifs doivent être des nombres positifs ou nuls.");
  return Number(texte);
}
async function construireFiltres(parametres) {
  for (const nom of [
    "recherche",
    "domaine",
    "sousDomaine",
    "tarifMin",
    "tarifMax",
    "dateDebut",
    "dateFin",
    "formateur",
    "mode",
  ])
    if (parametres[nom] !== undefined && typeof parametres[nom] !== "string")
      throw creerErreur("Les filtres doivent être des textes simples.");
  const filtreModule = { statut: "valide" },
    filtreSeance = {};
  if (parametres.domaine) {
    verifierIdentifiant(parametres.domaine);
    const domaine = await Domaine.findById(parametres.domaine);
    if (!domaine) throw creerErreur("Le domaine sélectionné n'existe pas.");
    if (
      parametres.sousDomaine &&
      !domaine.sousDomaines.includes(parametres.sousDomaine)
    )
      throw creerErreur(
        "Le sous-domaine n'appartient pas au domaine sélectionné.",
      );
    filtreModule.domaine = domaine._id;
  }
  if (parametres.sousDomaine) {
    if (
      !parametres.domaine &&
      !(await Domaine.exists({ sousDomaines: parametres.sousDomaine }))
    )
      throw creerErreur("Le sous-domaine sélectionné n'existe pas.");
    filtreModule.sousDomaine = parametres.sousDomaine;
  }
  const filtreFormateur = { statut: "valide" };
  if (parametres.formateur) {
    verifierIdentifiant(parametres.formateur);
    filtreFormateur._id = parametres.formateur;
  }
  const formateurs = await Formateur.find(filtreFormateur).select("_id");
  filtreModule.formateur = {
    $in: formateurs.map((formateur) => formateur._id),
  };
  if (parametres.recherche?.trim()) {
    const recherche = parametres.recherche
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const domaines = await Domaine.find({
      nom: { $regex: recherche, $options: "i" },
    }).select("_id");
    filtreModule.$or = ["titre", "description", "sousDomaine"].map((champ) => ({
      [champ]: { $regex: recherche, $options: "i" },
    }));
    filtreModule.$or.push({
      domaine: { $in: domaines.map((domaine) => domaine._id) },
    });
  }
  const tarifMin = parametres.tarifMin
    ? lireTarif(parametres.tarifMin)
    : undefined;
  const tarifMax = parametres.tarifMax
    ? lireTarif(parametres.tarifMax)
    : undefined;
  if (tarifMin !== undefined && tarifMax !== undefined && tarifMin > tarifMax)
    throw creerErreur(
      "Le tarif minimum doit être inférieur ou égal au maximum.",
    );
  if (tarifMin !== undefined || tarifMax !== undefined) {
    filtreSeance.tarif = {};
    if (tarifMin !== undefined) filtreSeance.tarif.$gte = tarifMin;
    if (tarifMax !== undefined) filtreSeance.tarif.$lte = tarifMax;
  }
  const dateDebut = parametres.dateDebut
    ? lireDate(parametres.dateDebut)
    : null;
  const dateFin = parametres.dateFin ? lireDate(parametres.dateFin) : null;
  if (dateDebut && dateFin && dateDebut > dateFin)
    throw creerErreur("La date de début doit précéder la date de fin.");
  const maintenant = new Date();
  // La disponibilité horaire est vérifiée avec le fuseau du centre dans estDisponible.
  if (dateDebut || dateFin) {
    filtreSeance.date = {};
    if (dateDebut) filtreSeance.date.$gte = dateDebut;
    if (dateFin) filtreSeance.date.$lte = dateFin;
  }
  if (parametres.mode) {
    if (!["presentiel", "distance", "les_deux"].includes(parametres.mode))
      throw creerErreur("Mode de formation invalide.");
    filtreSeance.mode =
      parametres.mode === "les_deux"
        ? "les_deux"
        : { $in: [parametres.mode, "les_deux"] };
  }
  const exigerSeance = [
    "tarifMin",
    "tarifMax",
    "dateDebut",
    "dateFin",
    "mode",
  ].some((nom) => Boolean(parametres[nom]));
  filtreSeance.annulee = { $ne: true };
  return { filtreModule, filtreSeance, maintenant, exigerSeance };
}
function formationVisible(module) {
  return Boolean(
    module?.formateur?.statut === "valide" &&
    module.statut === "valide" &&
    module.domaine?.sousDomaines.includes(module.sousDomaine),
  );
}
function estDisponible(seance, module, maintenant) {
  if (!formationVisible(module) || seance.annulee) return false;
  try {
    if (!seance.formateur?.equals(module.formateur._id)) return false;
    if (!module.domaine.sousDomaines?.includes(module.sousDomaine))
      return false;
    verifierSelection(seance.chapitres, module);
    return determinerStatutSeance(seance, maintenant) === "a_venir";
  } catch {
    return false;
  }
}
async function chargerFormations(
  parametres = {},
  identifiantModule,
  identifiantSeance,
  inclureCompletes = false,
) {
  const { filtreModule, filtreSeance, maintenant, exigerSeance } =
    await construireFiltres(parametres);
  if (identifiantModule) filtreModule._id = identifiantModule;
  const modules = await Module.find(filtreModule)
    .select("titre description domaine sousDomaine formateur chapitres statut")
    .populate("domaine", "nom sousDomaines")
    .populate({
      path: "formateur",
      select: "nom prenom photo qualifications experiences domaines statut",
      populate: { path: "domaines.domaine", select: "nom" },
    })
    .sort({ titre: 1, _id: 1 });
  // La formation existe dans le catalogue même sans séance réservable.
  const formations = new Map(
    modules
      .filter(formationVisible)
      .map((module) => [String(module._id), { module, seances: [] }]),
  );
  filtreSeance.module = { $in: [...formations.keys()] };
  if (identifiantSeance) filtreSeance._id = identifiantSeance;
  // Tous les critères de séance appartiennent à ce même filtre MongoDB.
  const seances = await Seance.find(filtreSeance)
    .select(
      "formateur module chapitres date heureDebut heureFin duree tarif mode nombrePlaces annulee",
    )
    .sort({ date: 1, heureDebut: 1, _id: 1 });
  for (const seance of seances) {
    const formation = formations.get(String(seance.module));
    if (!formation || !estDisponible(seance, formation.module, maintenant))
      continue;
    const places = await calculerPlacesDisponibles(seance);
    if (inclureCompletes || places.placesDisponibles > 0)
      formation.seances.push(seance);
  }
  return [...formations.values()].filter(
    (formation) =>
      !(identifiantSeance || exigerSeance) || formation.seances.length > 0,
  );
}
function presenterFormateur(formateur, detail = false) {
  const informations = {
    _id: formateur._id,
    nom: formateur.nom,
    prenom: formateur.prenom,
    photo: formateur.photo,
  };
  if (detail)
    Object.assign(informations, {
      qualifications: formateur.qualifications,
      experiences: formateur.experiences,
      domaines: formateur.domaines
        .filter((specialite) => specialite.domaine)
        .map((specialite) => ({
          domaine: { _id: specialite.domaine._id, nom: specialite.domaine.nom },
          sousDomaine: specialite.sousDomaine,
        })),
    });
  return informations;
}
async function presenterSeancePublique(seance) {
  return {
    ...(await calculerPlacesDisponibles(seance)),
    _id: seance._id,
    date: seance.date,
    heureDebut: seance.heureDebut,
    heureFin: seance.heureFin,
    duree: seance.duree,
    tarif: seance.tarif,
    mode: seance.mode,
    nombrePlaces: seance.nombrePlaces,
  };
}
async function presenterFormation(formation, detail = false) {
  const { module, seances } = formation;
  const informations = {
    _id: module._id,
    titre: module.titre,
    description: module.description,
    domaine: { _id: module.domaine._id, nom: module.domaine.nom },
    sousDomaine: module.sousDomaine,
    formateur: presenterFormateur(module.formateur, detail),
    dureeTotale: module.dureeTotale,
    seances: await Promise.all(seances.map(presenterSeancePublique)),
  };
  if (detail)
    informations.chapitres = module.chapitres.map((chapitre) =>
      chapitre.toJSON(),
    );
  return informations;
}
async function listerFormations(req, res) {
  try {
    const formations = await chargerFormations(req.query);
    return res
      .status(200)
      .json(
        await Promise.all(
          formations.map((formation) => presenterFormation(formation)),
        ),
      );
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function chercherFormationParId(req, res) {
  try {
    verifierIdentifiant(req.params.id);
    const [formation] = await chargerFormations({}, req.params.id);
    if (!formation)
      throw creerErreur("Cette formation n'est pas disponible.", 404);
    return res.status(200).json(await presenterFormation(formation, true));
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function consulterSeance(req, res) {
  try {
    verifierIdentifiant(req.params.id);
    const seanceExistante = await Seance.findById(req.params.id).select(
      "module",
    );
    if (!seanceExistante)
      throw creerErreur("Cette séance n'est pas disponible.", 404);
    const [formation] = await chargerFormations(
      {},
      seanceExistante.module,
      req.params.id,
      true,
    );
    if (!formation)
      throw creerErreur("Cette séance n'est pas disponible.", 404);
    const seance = formation.seances[0],
      programme = construireProgramme(seance, formation.module);
    return res.status(200).json({
      ...(await presenterSeancePublique(seance)),
      module: {
        _id: formation.module._id,
        titre: formation.module.titre,
        description: formation.module.description,
        domaine: {
          _id: formation.module.domaine._id,
          nom: formation.module.domaine.nom,
        },
        sousDomaine: formation.module.sousDomaine,
      },
      formateur: presenterFormateur(formation.module.formateur),
      programme,
      dureePedagogique: programme.reduce(
        (total, chapitre) => total + chapitre.dureeTotale,
        0,
      ),
    });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function listerFormateursDisponibles(req, res) {
  try {
    const formations = await chargerFormations();
    const formateurs = new Map(
      formations.map((formation) => [
        String(formation.module.formateur._id),
        presenterFormateur(formation.module.formateur),
      ]),
    );
    return res.status(200).json([...formateurs.values()]);
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
module.exports = {
  listerFormations,
  chercherFormationParId,
  consulterSeance,
  listerFormateursDisponibles,
};
