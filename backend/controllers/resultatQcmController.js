const Qcm = require("../models/Qcm"),
  ResultatQcm = require("../models/ResultatQcm");
const {
  creerErreur,
  verifierIdentifiant,
  repondreErreur,
  chercherQcm,
  verifierAccesApprenant,
  avecQcmReserve,
} = require("../utils/qcm");
function corrigerQcm(qcm, reponses) {
  if (!Array.isArray(reponses))
    throw creerErreur("Les réponses doivent être un tableau.");
  const choix = new Map();
  for (const reponse of reponses) {
    verifierIdentifiant(reponse?.question);
    const question = qcm.questions.id(reponse.question);
    if (!question)
      throw creerErreur("Une question envoyée n'appartient pas à ce QCM.");
    if (choix.has(String(question._id)))
      throw creerErreur("Une question ne peut recevoir qu'une réponse.");
    if (
      ["score", "pointsObtenus", "correcte", "bonneReponse"].some((nom) =>
        Object.hasOwn(reponse, nom),
      )
    )
      throw creerErreur(
        "La correction est calculée exclusivement par le serveur.",
      );
    let propositionChoisie = reponse.propositionChoisie ?? null;
    if (propositionChoisie !== null) {
      verifierIdentifiant(propositionChoisie);
      const proposition = question.propositions.id(propositionChoisie);
      if (!proposition)
        throw creerErreur("Cette proposition n'appartient pas à la question.");
      propositionChoisie = proposition._id;
    }
    choix.set(String(question._id), propositionChoisie);
  }
  return qcm.questions.map((question) => {
    const propositionChoisie = choix.get(String(question._id)) || null;
    const correcte =
      propositionChoisie !== null &&
      question.bonneReponse.equals(propositionChoisie);
    return {
      question: question._id,
      propositionChoisie,
      correcte,
      pointsObtenus: correcte ? question.points : 0,
    };
  });
}
function calculerScore(reponses) {
  return reponses.reduce((score, reponse) => score + reponse.pointsObtenus, 0);
}
const peuplement = [
  { path: "apprenant", select: "nom prenom" },
  {
    path: "qcm",
    populate: [
      { path: "formateur", select: "nom prenom" },
      {
        path: "seance",
        select: "module date heureDebut",
        populate: { path: "module", select: "titre", options: { lean: true } },
      },
    ],
  },
];
function presenterResultat(resultat, detail = false) {
  const qcm = resultat.qcm,
    seance = qcm.seance;
  const donnees = {
    _id: resultat._id,
    qcm: { _id: qcm._id, titre: qcm.titre },
    module: seance?.module || null,
    seance: seance
      ? { _id: seance._id, date: seance.date, heureDebut: seance.heureDebut }
      : null,
    formateur: qcm.formateur,
    apprenant: resultat.apprenant,
    score: resultat.score,
    totalPoints: resultat.totalPoints,
    pourcentage: resultat.pourcentage,
    datePassage: resultat.datePassage,
  };
  if (detail) {
    donnees.bonnesReponses = resultat.reponses.filter((r) => r.correcte).length;
    donnees.sansReponse = resultat.reponses.filter(
      (r) => r.propositionChoisie === null,
    ).length;
    donnees.incorrectes =
      resultat.reponses.length - donnees.bonnesReponses - donnees.sansReponse;
    donnees.correction = resultat.reponses.map((reponse) => {
      const question = qcm.questions.id(reponse.question);
      return {
        question: question._id,
        enonce: question.enonce,
        reponseChoisie:
          question.propositions.id(reponse.propositionChoisie)?.texte || null,
        bonneReponse: question.propositions.id(question.bonneReponse).texte,
        correcte: reponse.correcte,
        pointsObtenus: reponse.pointsObtenus,
        points: question.points,
      };
    });
  }
  return donnees;
}
async function chargerResultat(id) {
  const resultat = await ResultatQcm.findById(id).populate(peuplement);
  return presenterResultat(resultat, true);
}
function memesReponses(premieres, secondes) {
  return (
    JSON.stringify(
      premieres.map((r) => [
        String(r.question),
        r.propositionChoisie ? String(r.propositionChoisie) : null,
      ]),
    ) ===
    JSON.stringify(
      secondes.map((r) => [
        String(r.question),
        r.propositionChoisie ? String(r.propositionChoisie) : null,
      ]),
    )
  );
}
async function soumettreQcm(req, res) {
  let reponses, qcm;
  const donnees = req.body || {};
  try {
    verifierIdentifiant(donnees.qcm);
    if (
      typeof donnees.cleSoumission !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        donnees.cleSoumission,
      )
    )
      throw creerErreur("Une clé de soumission UUID est nécessaire.");
    if (
      [
        "score",
        "totalPoints",
        "pourcentage",
        "pointsObtenus",
        "bonneReponse",
        "correcte",
      ].some((nom) => Object.hasOwn(donnees, nom))
    )
      throw creerErreur(
        "Les scores et bonnes réponses sont calculés exclusivement par le serveur.",
      );
    donnees.cleSoumission = donnees.cleSoumission.toLowerCase();
    return await avecQcmReserve(donnees.qcm, async () => {
      qcm = await chercherQcm(donnees.qcm);
      await verifierAccesApprenant(qcm.seance, req.utilisateur.id);
      reponses = corrigerQcm(qcm, donnees.reponses);
      const existant = await ResultatQcm.findOne({
        apprenant: req.utilisateur.id,
        cleSoumission: donnees.cleSoumission,
      });
      if (existant) {
        if (
          !existant.qcm.equals(qcm._id) ||
          !memesReponses(existant.reponses, reponses)
        )
          throw creerErreur(
            "Cette clé correspond déjà à une autre soumission.",
            409,
          );
        return res.json({
          message: "Cette soumission est déjà enregistrée.",
          resultat: await chargerResultat(existant._id),
        });
      }
      if (
        await ResultatQcm.exists({
          apprenant: req.utilisateur.id,
          qcm: qcm._id,
        })
      )
        throw creerErreur(
          "Vous avez déjà soumis ce QCM. Consultez votre résultat.",
          409,
        );
      const resultat = await ResultatQcm.create({
        qcm: qcm._id,
        apprenant: req.utilisateur.id,
        reponses,
        score: calculerScore(reponses),
        totalPoints: qcm.totalPoints,
        cleSoumission: donnees.cleSoumission,
      });
      return res.status(201).json({
        message: "QCM corrigé et résultat enregistré.",
        resultat: await chargerResultat(resultat._id),
      });
    });
  } catch (erreur) {
    if (erreur.code === 11000 && qcm && reponses) {
      const existant = await ResultatQcm.findOne({
        apprenant: req.utilisateur.id,
        cleSoumission: donnees.cleSoumission,
      });
      if (
        existant?.qcm.equals(qcm._id) &&
        memesReponses(existant.reponses, reponses)
      )
        return res.json({
          message: "Cette soumission est déjà enregistrée.",
          resultat: await chargerResultat(existant._id),
        });
    }
    return repondreErreur(res, erreur);
  }
}
function filtrerResultats(resultats, parametres, formateur) {
  for (const nom of ["recherche", "module", "seance", "qcm", "apprenant"])
    if (parametres[nom] !== undefined && typeof parametres[nom] !== "string")
      throw creerErreur("Les filtres doivent être des textes simples.");
  for (const nom of ["module", "seance", "qcm", "apprenant"])
    if (parametres[nom]) verifierIdentifiant(parametres[nom]);
  const recherche = (parametres.recherche || "").trim().toLocaleLowerCase("fr");
  return resultats.filter((r) => {
    for (const nom of ["module", "seance", "qcm", "apprenant"])
      if (parametres[nom] && String(r[nom]?._id) !== parametres[nom])
        return false;
    const texte = formateur
      ? `${r.apprenant?.nom} ${r.apprenant?.prenom}`
      : `${r.qcm.titre} ${r.module?.titre}`;
    return texte.toLocaleLowerCase("fr").includes(recherche);
  });
}
async function listerResultats(req, res, formateur) {
  try {
    const filtre = formateur
      ? {
          qcm: {
            $in: await Qcm.find({ formateur: req.utilisateur.id }).distinct(
              "_id",
            ),
          },
        }
      : { apprenant: req.utilisateur.id };
    const documents = await ResultatQcm.find(filtre)
      .sort({ datePassage: -1, _id: -1 })
      .populate(peuplement);
    const tous = documents.map((r) => presenterResultat(r));
    const statistiques = {
      nombreResultats: tous.length,
      moyenne: tous.length
        ? tous.reduce((s, r) => s + r.pourcentage, 0) / tous.length
        : 0,
      meilleur: tous.length ? Math.max(...tous.map((r) => r.pourcentage)) : 0,
    };
    const filtres = {};
    for (const [champ, nom] of [
      ["module", "modules"],
      ["seance", "seances"],
      ["qcm", "qcm"],
      ["apprenant", "apprenants"],
    ])
      filtres[nom] = [
        ...new Map(
          tous
            .filter((r) => r[champ])
            .map((r) => [String(r[champ]._id), r[champ]]),
        ).values(),
      ];
    return res.json({
      resultats: filtrerResultats(tous, req.query, formateur),
      statistiques,
      filtres,
    });
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
async function listerResultatsApprenant(req, res) {
  return listerResultats(req, res, false);
}
async function listerResultatsFormateur(req, res) {
  return listerResultats(req, res, true);
}
async function consulterResultat(req, res) {
  try {
    verifierIdentifiant(req.params.id);
    const resultat = await ResultatQcm.findById(req.params.id).populate(
      peuplement,
    );
    if (!resultat) throw creerErreur("Résultat introuvable.", 404);
    const autorise =
      req.utilisateur.role === "apprenant"
        ? resultat.apprenant?._id.equals(req.utilisateur.id)
        : resultat.qcm?.formateur?._id.equals(req.utilisateur.id);
    if (!autorise)
      throw creerErreur("Ce résultat ne vous appartient pas.", 403);
    return res.json(presenterResultat(resultat, true));
  } catch (erreur) {
    return repondreErreur(res, erreur);
  }
}
module.exports = {
  soumettreQcm,
  corrigerQcm,
  calculerScore,
  listerResultatsApprenant,
  listerResultatsFormateur,
  consulterResultat,
};
