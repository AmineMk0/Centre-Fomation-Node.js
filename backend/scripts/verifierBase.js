const path = require("node:path");
const fs = require("node:fs");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.join(__dirname, "../.env"), quiet: true });
const { lireConfigurationMongo } = require("../db");
for (const fichier of fs.readdirSync(path.join(__dirname, "../models"))) if (fichier.endsWith(".js")) require(path.join(__dirname, "../models", fichier));

function valeursReference(document, chemin) {
  let valeurs = [document];
  for (const cle of chemin.split(".")) valeurs = valeurs.flatMap(v => Array.isArray(v?.[cle]) ? v[cle] : v?.[cle] === undefined ? [] : [v[cle]]);
  return valeurs.filter(Boolean);
}
async function verifierReferences(modele, chemin, cible) {
  const documents = await mongoose.model(modele).find().select(chemin).lean();
  const ids = new Set(documents.flatMap(d => valeursReference(d, chemin)).map(String));
  const valides = [...ids].filter(id => mongoose.isObjectIdOrHexString(id));
  const existants = await mongoose.model(cible).countDocuments({ _id: { $in: valides } });
  return { reference: `${modele}.${chemin}`, manquantes: ids.size - existants };
}
async function verifierBase() {
  try {
    const configuration = lireConfigurationMongo();
    // Lecture seule : ne créer ni collections ni index pendant cet audit.
    await mongoose.connect(configuration.uri, { ...configuration.options, autoCreate: false, autoIndex: false });
    const collections = await mongoose.connection.db.listCollections().toArray();
    let anomalies = 0;
    for (const Modele of Object.values(mongoose.models)) {
      const existe = collections.some(c => c.name === Modele.collection.name);
      if (!existe) { console.log(`${Modele.collection.name} : collection absente`); anomalies++; continue; }
      const index = await Modele.collection.indexes();
      const manquants = Modele.schema.indexes().filter(([cles, options]) => !index.some(i => JSON.stringify(i.key) === JSON.stringify(cles) && Boolean(i.unique) === Boolean(options.unique) && (!options.partialFilterExpression || JSON.stringify(i.partialFilterExpression) === JSON.stringify(options.partialFilterExpression)) && (!options.collation || Object.entries(options.collation).every(([k, v]) => i.collation?.[k] === v))));
      anomalies += manquants.length;
      console.log(`${Modele.collection.name} : ${await Modele.countDocuments()} document(s), ${index.length} index, ${manquants.length} index attendu(s) manquant(s)`);
    }
    const references = [
      ["Formateur", "domaines.domaine", "Domaine"], ["Module", "formateur", "Formateur"], ["Module", "domaine", "Domaine"], ["Seance", "module", "Module"], ["Seance", "formateur", "Formateur"],
      ["Inscription", "apprenant", "Apprenant"], ["Inscription", "seance", "Seance"], ["Inscription", "confirmeePar", "Formateur"], ["Qcm", "seance", "Seance"], ["Qcm", "formateur", "Formateur"],
      ["ResultatQcm", "qcm", "Qcm"], ["ResultatQcm", "apprenant", "Apprenant"], ["Evaluation", "seance", "Seance"], ["Evaluation", "apprenant", "Apprenant"],
      ["VerificationPresence", "seance", "Seance"], ["VerificationPresence", "formateur", "Formateur"], ["VerificationPresence", "reponses.apprenant", "Apprenant"],
    ];
    for (const reference of references) { const resultat = await verifierReferences(...reference); anomalies += resultat.manquantes; console.log(`${resultat.reference} : ${resultat.manquantes} référence(s) manquante(s)`); }
    const { verifierSelection } = require("../controllers/seanceController");
    let contenusInvalides = 0;
    for (const seance of await mongoose.model("Seance").find().populate("module", "formateur chapitres")) {
      if (!seance.module) continue;
      if (!seance.formateur.equals(seance.module.formateur)) contenusInvalides++;
      try { verifierSelection(seance.chapitres, seance.module); } catch { contenusInvalides++; }
    }
    for (const qcm of await mongoose.model("Qcm").find().populate("seance", "formateur")) {
      if (qcm.seance && !qcm.formateur.equals(qcm.seance.formateur)) contenusInvalides++;
      for (const question of qcm.questions) if (!question.propositions.id(question.bonneReponse)) contenusInvalides++;
    }
    for (const resultat of await mongoose.model("ResultatQcm").find().populate("qcm", "questions")) {
      if (!resultat.qcm) continue;
      for (const reponse of resultat.reponses) {
        const question = resultat.qcm.questions.id(reponse.question);
        if (!question || reponse.propositionChoisie && !question.propositions.id(reponse.propositionChoisie)) contenusInvalides++;
      }
    }
    anomalies += contenusInvalides;
    console.log(`Contenus pédagogiques et propriétaires : ${contenusInvalides} incohérence(s)`);
    console.log(`Audit Atlas terminé : ${anomalies} anomalie(s). Aucune donnée modifiée.`);
    if (anomalies) process.exitCode = 1;
  } catch (erreur) {
    console.error(erreur.messagePublique || "Audit Atlas impossible : vérifiez l'accès à la base. Aucune donnée modifiée."); process.exitCode = 1;
  } finally { await mongoose.disconnect(); }
}
verifierBase();
