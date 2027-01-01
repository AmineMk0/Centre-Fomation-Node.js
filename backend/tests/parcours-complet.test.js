const { test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const crypto = require("node:crypto");
const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, "../.env"), quiet: true });
const { connecterBase } = require("../db");
const Administrateur = require("../models/Administrateur"), Domaine = require("../models/Domaine"), Formateur = require("../models/Formateur"), Apprenant = require("../models/Apprenant"), Module = require("../models/Module"), Seance = require("../models/Seance"), Inscription = require("../models/Inscription"), Qcm = require("../models/Qcm"), ResultatQcm = require("../models/ResultatQcm"), Evaluation = require("../models/Evaluation"), VerificationPresence = require("../models/VerificationPresence");
const adresse = `http://127.0.0.1:${process.env.PORT || 3001}`;

test("Parcours complet Atlas : les 19 étapes, sans données de remplacement", async contexte => {
  const prefixe = `test_parcours_${Date.now()}_`, motDePasse = crypto.randomBytes(20).toString("hex");
  let administrateur, domaine, formateur, moduleFormation, seance, apprenant, qcm;
  const admin = {}, enseignant = {}, eleve = {};
  const compte = nom => ({ nom: prefixe + nom, prenom: "Test", email: prefixe + nom + "@example.com", telephone: "0612345678", motDePasse });
  async function demander(methode, route, donnees, client = {}) {
    const r = await fetch(adresse + route, { method: methode, headers: { "Content-Type": "application/json", "X-CFP-Requete": "1", ...(client.cookie ? { Cookie: client.cookie } : {}) }, ...(donnees === undefined ? {} : { body: JSON.stringify(donnees) }) });
    const resultat = { statut: r.status, donnees: await r.json() };
    if (methode === "POST" && route === "/auth/connexion" && r.status === 200) client.cookie = r.headers.get("set-cookie").split(";")[0];
    return resultat;
  }
  async function connexion(client, email) { assert.equal((await demander("POST", "/auth/connexion", { email, motDePasse }, client)).statut, 200); }
  try {
    await connecterBase();
    // 1. Administrateur de test et connexion réelle.
    administrateur = await Administrateur.create(compte("Admin")); await connexion(admin, administrateur.email);
    // 2. Domaine et sous-domaine.
    const creationDomaine = await demander("POST", "/domaines", { nom: prefixe + "Informatique", sousDomaines: ["Web"] }, admin); assert.equal(creationDomaine.statut, 201); domaine = creationDomaine.donnees;
    // 3 et 4. Inscription puis validation du Formateur.
    const inscriptionFormateur = await demander("POST", "/formateurs/inscription", { ...compte("Formateur"), domaines: [{ domaine: domaine._id, sousDomaine: "Web" }] }); assert.equal(inscriptionFormateur.statut, 201); formateur = inscriptionFormateur.donnees.formateur;
    assert.equal((await demander("PATCH", `/formateurs/${formateur._id}/statut`, { statut: "valide" }, admin)).statut, 200); await connexion(enseignant, formateur.email);
    // 5 et 6. Module complet et validation administrative.
    const creationModule = await demander("POST", "/modules", { titre: prefixe + "Web", domaine: domaine._id, sousDomaine: "Web", chapitres: [{ titre: "Introduction", elements: [{ titre: "Premier exercice", duree: 60 }] }] }, enseignant); assert.equal(creationModule.statut, 201); moduleFormation = creationModule.donnees.module;
    assert.equal((await demander("PATCH", `/modules/${moduleFormation._id}/statut`, { statut: "valide" }, admin)).statut, 200);
    // 7. Programmation future : aucune inscription à une séance commencée.
    const future = new Date(Date.now() + 2 * 86400000);
    const programmation = await demander("POST", "/seances", { module: moduleFormation._id, date: future.toISOString().slice(0, 10), heureDebut: "10:00", heureFin: "11:00", tarif: 300, mode: "les_deux", nombrePlaces: 10, chapitres: [{ chapitre: moduleFormation.chapitres[0]._id, elements: [moduleFormation.chapitres[0].elements[0]._id] }] }, enseignant); assert.equal(programmation.statut, 201); seance = programmation.donnees.seance;
    // 8. Catalogue public.
    const catalogue = await demander("GET", "/formations"); assert.equal(catalogue.statut, 200); assert.ok(catalogue.donnees.some(f => f._id === moduleFormation._id));
    // 9 et 10. Compte Apprenant, connexion et réservation transactionnelle réelle.
    const inscriptionApprenant = await demander("POST", "/apprenants/inscription", compte("Apprenant")); assert.equal(inscriptionApprenant.statut, 201); apprenant = inscriptionApprenant.donnees.apprenant; await connexion(eleve, apprenant.email);
    assert.equal((await demander("POST", "/inscriptions", { seance: seance._id, modeParticipation: "distance" }, eleve)).statut, 201);
    // 11. Consultation des inscrits par le Formateur.
    const inscrits = await demander("GET", `/inscriptions/seance/${seance._id}`, undefined, enseignant); assert.equal(inscrits.statut, 200); assert.equal(inscrits.donnees.length, 1); assert.equal(inscrits.donnees[0].apprenant._id, apprenant._id);
    // Seule cette fixture change de phase temporelle, pour éviter une attente d'une journée.
    const maintenant = new Date(), jour = new Date(Date.UTC(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate()));
    await Seance.updateOne({ _id: seance._id }, { $set: { date: jour, heureDebut: "00:00", heureFin: "23:59" } });
    // 12 et 13. Demande réelle, réception et confirmation personnelle.
    const lancement = await demander("POST", "/presences/verifications", { seance: seance._id, delaiSecondes: 60 }, enseignant); assert.equal(lancement.statut, 201);
    const notification = await demander("GET", `/presences/seance/${seance._id}/active`, undefined, eleve); assert.equal(notification.donnees.verification._id, lancement.donnees.verification._id);
    assert.equal((await demander("POST", `/presences/verifications/${lancement.donnees.verification._id}/confirmer`, {}, eleve)).statut, 200);
    // 14. Création du QCM.
    const creationQcm = await demander("POST", "/qcm", { titre: prefixe + "QCM", seance: seance._id, questions: [{ enonce: "Quel langage structure une page web ?", points: 2, propositions: [{ texte: "HTML" }, { texte: "CSS" }], bonneReponseIndex: 0 }] }, enseignant); assert.equal(creationQcm.statut, 201); qcm = creationQcm.donnees.qcm;
    // 15 et 16. Passage sans bonne réponse exposée, correction par le backend.
    const questionnaire = await demander("GET", `/qcm/${qcm._id}/passer`, undefined, eleve); assert.equal(questionnaire.statut, 200); assert.ok(!JSON.stringify(questionnaire.donnees).includes('"bonneReponse"'));
    const question = questionnaire.donnees.questions[0];
    const soumission = await demander("POST", "/resultats-qcm", { qcm: qcm._id, cleSoumission: crypto.randomUUID(), reponses: [{ question: question._id, propositionChoisie: question.propositions[0]._id }] }, eleve); assert.equal(soumission.statut, 201); assert.equal(soumission.donnees.resultat.score, 2); assert.equal(soumission.donnees.resultat.totalPoints, 2);
    // 17. Fin de notre fixture puis évaluation avec la présence enregistrée.
    await Seance.updateOne({ _id: seance._id }, { $set: { date: new Date(jour.getTime() - 86400000) } });
    assert.equal((await demander("POST", "/evaluations", { seance: seance._id, note: 5, commentaire: "Séance utile." }, eleve)).statut, 201);
    // 18. Tableaux de bord actualisés depuis MongoDB.
    const tableauAdmin = await demander("GET", "/tableau-bord/admin", undefined, admin); assert.equal(tableauAdmin.statut, 200); assert.ok(tableauAdmin.donnees.statistiques.nombreModules >= 1);
    const tableauFormateur = await demander("GET", "/tableau-bord/formateur", undefined, enseignant); assert.equal(tableauFormateur.donnees.statistiques.nombreApprenants, 1);
    const tableauApprenant = await demander("GET", "/tableau-bord/apprenant", undefined, eleve); assert.equal(tableauApprenant.donnees.statistiques.nombreInscriptions, 1); assert.equal(tableauApprenant.donnees.statistiques.seancesTerminees, 1);
    // 19. Déconnexion des trois comptes.
    for (const client of [admin, enseignant, eleve]) { assert.equal((await demander("POST", "/auth/deconnexion", {}, client)).statut, 200); client.cookie = ""; assert.equal((await demander("GET", "/auth/moi", undefined, client)).statut, 401); }
    contexte.diagnostic("Les 19 étapes ont été exécutées avec HTTP et MongoDB Atlas ; les phases temporelles concernent uniquement la fixture de test.");
  } finally {
    if (mongoose.connection.readyState === 1) {
      if (seance) { await Evaluation.deleteMany({ seance: seance._id }); await VerificationPresence.deleteMany({ seance: seance._id }); await Inscription.deleteMany({ seance: seance._id }); await Seance.deleteOne({ _id: seance._id }); }
      if (qcm) { await ResultatQcm.deleteMany({ qcm: qcm._id }); await Qcm.deleteOne({ _id: qcm._id }); }
      if (moduleFormation) await Module.deleteOne({ _id: moduleFormation._id });
      if (formateur) await Formateur.deleteOne({ _id: formateur._id });
      if (apprenant) await Apprenant.deleteOne({ _id: apprenant._id });
      if (domaine) await Domaine.deleteOne({ _id: domaine._id });
      if (administrateur) await Administrateur.deleteOne({ _id: administrateur._id });
      await mongoose.disconnect();
    }
  }
});
