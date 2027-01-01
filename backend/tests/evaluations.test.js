const { connecterBase } = require("../db");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const crypto = require("node:crypto");
const mongoose = require("mongoose");
require("dotenv").config({
  path: path.join(__dirname, "../.env"),
  quiet: true,
});
const Evaluation = require("../models/Evaluation");
const Inscription = require("../models/Inscription");
const Seance = require("../models/Seance");
const Module = require("../models/Module");
const Domaine = require("../models/Domaine");
const Formateur = require("../models/Formateur");
const Apprenant = require("../models/Apprenant");
const Administrateur = require("../models/Administrateur");
const adresse = `http://127.0.0.1:${process.env.PORT || 3001}`;

test("Évaluations réelles : participation, confidentialité et moyenne MongoDB", async (contexte) => {
  // Chaque exécution possède ses propres comptes et ne supprime que ses documents.
  const prefixe = `test_evaluation_${Date.now()}_`;
  const motDePasse = crypto.randomBytes(20).toString("hex");
  const ids = { comptes: [], formateurs: [], seances: [] };
  let domaine, module, admin, formateur, autreFormateur, apprenants, nonInscrit;
  let terminee, future, distance, enCours, seconde, inscription, evaluation;
  const compte = (nom) => ({
    nom: prefixe + nom,
    prenom: "Test",
    email: prefixe + nom + "@example.com",
    telephone: "0612345678",
    motDePasse,
  });
  async function requete(methode, route, donnees, client, csrf = true) {
    const reponse = await fetch(adresse + route, {
      method: methode,
      headers: {
        "Content-Type": "application/json",
        ...(csrf ? { "X-CFP-Requete": "1" } : {}),
        ...(client ? { Cookie: client.cookie } : {}),
      },
      ...(donnees === undefined ? {} : { body: JSON.stringify(donnees) }),
    });
    const texte = await reponse.text();
    return {
      statut: reponse.status,
      donnees: reponse.headers.get("content-type")?.includes("json")
        ? JSON.parse(texte)
        : texte,
    };
  }
  async function connecter(document) {
    const reponse = await fetch(adresse + "/auth/connexion", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CFP-Requete": "1" },
      body: JSON.stringify({ email: document.email, motDePasse }),
    });
    assert.equal(reponse.status, 200, await reponse.clone().text());
    return {
      id: String(document._id),
      cookie: reponse.headers.get("set-cookie").split(";")[0],
      email: document.email,
    };
  }
  async function creerSeance(mode = "presentiel") {
    const chapitre = module.chapitres[0];
    const seance = await Seance.create({
      formateur: formateur.id,
      module: module._id,
      chapitres: [
        { chapitre: chapitre._id, elements: [chapitre.elements[0]._id] },
      ],
      date: "2098-01-15",
      heureDebut: "09:00",
      heureFin: "10:00",
      tarif: 100,
      mode,
      nombrePlaces: 20,
    });
    ids.seances.push(seance._id);
    return seance;
  }
  async function inscrire(client, seance, modeParticipation = "presentiel") {
    if (configurationReplica) {
      const reponse = await requete(
        "POST",
        "/inscriptions",
        {
          seance: seance._id,
          modeParticipation,
          participationConfirmee: true,
          confirmeePar: formateur.id,
        },
        client,
      );
      assert.equal(reponse.statut, 201, JSON.stringify(reponse.donnees));
      assert.equal(reponse.donnees.inscription.participationConfirmee, false);
      return reponse.donnees.inscription;
    }
    return Inscription.create({
      apprenant: client.id,
      seance: seance._id,
      modeParticipation,
    });
  }
  const noter = (client, seance, note, commentaire) =>
    requete(
      "POST",
      "/evaluations",
      {
        seance: seance._id,
        note,
        ...(commentaire === undefined ? {} : { commentaire }),
        apprenant: nonInscrit.id,
        dateEvaluation: "2000-01-01",
      },
      client,
    );
  let configurationReplica = false;
  try {
    await connecterBase();
    await Evaluation.init();
    const configuration = await mongoose.connection.db
      .admin()
      .command({ hello: 1 });
    configurationReplica = Boolean(
      configuration.setName || configuration.msg === "isdbgrid",
    );
    if (!configurationReplica)
      contexte.diagnostic(
        "MongoDB standalone : inscriptions de test préparées directement ; la transaction d'inscription n'est pas simulée.",
      );

    await contexte.test(
      "Comptes isolés et inscriptions réelles sans preuve de participation automatique",
      async () => {
        domaine = await Domaine.create({
          nom: prefixe + "Domaine",
          sousDomaines: ["Web"],
        });
        for (const nom of ["Formateur", "AutreFormateur"]) {
          const document = await Formateur.create({
            ...compte(nom),
            domaines: [{ domaine: domaine._id, sousDomaine: "Web" }],
            statut: "valide",
          });
          ids.formateurs.push(document._id);
          const client = await connecter(document);
          if (!formateur) formateur = client;
          else autreFormateur = client;
        }
        const administrateur = await Administrateur.create(compte("Admin"));
        admin = await connecter(administrateur);
        apprenants = [];
        for (const nom of ["Cinq", "Quatre", "Trois", "NonInscrit"]) {
          const document = await Apprenant.create(compte(nom));
          ids.comptes.push(document._id);
          const client = await connecter(document);
          if (nom === "NonInscrit") nonInscrit = client;
          else apprenants.push(client);
        }
        module = await Module.create({
          titre: prefixe + "Web",
          formateur: formateur.id,
          domaine: domaine._id,
          sousDomaine: "Web",
          statut: "valide",
          chapitres: [
            {
              titre: "Introduction",
              elements: [{ titre: "Exercice", duree: 60 }],
            },
          ],
        });
        terminee = await creerSeance();
        future = await creerSeance();
        distance = await creerSeance("les_deux");
        enCours = await creerSeance();
        seconde = await creerSeance();
        for (const client of apprenants) {
          const document = await inscrire(client, terminee);
          if (!inscription) inscription = document;
        }
        await inscrire(apprenants[0], future);
        await inscrire(apprenants[0], distance, "distance");
        await inscrire(apprenants[0], enCours);
        await inscrire(apprenants[0], seconde);
        await Seance.updateMany(
          { _id: { $in: [terminee._id, distance._id, seconde._id] } },
          { $set: { date: new Date("2001-01-15") } },
        );
        const maintenant = new Date();
        const jour = `${maintenant.getFullYear()}-${String(maintenant.getMonth() + 1).padStart(2, "0")}-${String(maintenant.getDate()).padStart(2, "0")}`;
        await Seance.updateOne(
          { _id: enCours._id },
          {
            $set: {
              date: new Date(jour),
              heureDebut: "00:00",
              heureFin: "23:59",
            },
          },
        );
        const r = await requete(
          "GET",
          "/evaluations/seances-evaluables",
          undefined,
          apprenants[0],
        );
        assert.equal(r.statut, 200);
        assert.equal(r.donnees.seances.length, 0);
      },
    );
    await contexte.test(
      "Refus sans inscription, sans participation et avant la fin",
      async () => {
        for (const [client, seance] of [
          [nonInscrit, terminee],
          [apprenants[0], terminee],
          [apprenants[0], future],
          [apprenants[0], enCours],
          [apprenants[0], distance],
        ])
          assert.equal((await noter(client, seance, 5)).statut, 403);
      },
    );
    await contexte.test(
      "Confirmation réservée au formateur propriétaire, au présentiel terminé",
      async () => {
        const route = `/inscriptions/${inscription._id}/participation`;
        for (const client of [apprenants[0], autreFormateur, admin])
          assert.equal((await requete("PATCH", route, {}, client)).statut, 403);
        assert.equal((await requete("PATCH", route)).statut, 401);
        for (const seance of [future, distance, enCours]) {
          const i = await Inscription.findOne({ seance: seance._id });
          assert.equal(
            (
              await requete(
                "PATCH",
                `/inscriptions/${i._id}/participation`,
                {},
                formateur,
              )
            ).statut,
            403,
          );
        }
        const r = await requete(
          "PATCH",
          route,
          { confirmeePar: autreFormateur.id },
          formateur,
        );
        assert.equal(r.statut, 200);
        assert.equal(r.donnees.participationConfirmee, true);
        const preuve = await Inscription.findById(inscription._id);
        assert.equal(String(preuve.confirmeePar), formateur.id);
        assert.ok(preuve.dateConfirmationParticipation instanceof Date);
        const repete = await requete("PATCH", route, {}, formateur);
        assert.equal(repete.statut, 200);
        assert.equal(
          repete.donnees.dateConfirmationParticipation,
          r.donnees.dateConfirmationParticipation,
        );
        const liste = await requete(
          "GET",
          "/evaluations/seances-evaluables",
          undefined,
          apprenants[0],
        );
        assert.equal(liste.donnees.seances.length, 1);
        assert.equal(liste.donnees.seances[0].seance._id, String(terminee._id));
      },
    );
    await contexte.test(
      "Un indicateur brut sans provenance ou à distance ne constitue pas une preuve",
      async () => {
        const i = await Inscription.findOne({
          apprenant: apprenants[0].id,
          seance: distance._id,
        });
        await Inscription.updateOne(
          { _id: i._id },
          {
            $set: {
              participationConfirmee: true,
              confirmeePar: formateur.id,
              dateConfirmationParticipation: new Date(),
            },
          },
        );
        assert.equal((await noter(apprenants[0], distance, 5)).statut, 403);
        const autre = await Inscription.findOne({
          apprenant: apprenants[0].id,
          seance: seconde._id,
        });
        await Inscription.updateOne(
          { _id: autre._id },
          { $set: { participationConfirmee: true } },
        );
        assert.equal((await noter(apprenants[0], seconde, 5)).statut, 403);
        await Inscription.updateOne(
          { _id: autre._id },
          { $set: { participationConfirmee: false } },
        );
      },
    );
    await contexte.test(
      "Notes invalides, commentaire invalide et identifiants incorrects refusés",
      async () => {
        for (const note of [0, 6, -1, 2.5, "4", true, null])
          assert.equal(
            (await noter(apprenants[0], terminee, note)).statut,
            400,
          );
        for (const commentaire of [null, {}, []])
          assert.equal(
            (await noter(apprenants[0], terminee, 5, commentaire)).statut,
            400,
          );
        assert.equal(
          (
            await requete(
              "POST",
              "/evaluations",
              { seance: "invalide", note: 5 },
              apprenants[0],
            )
          ).statut,
          400,
        );
        assert.equal(
          (
            await requete(
              "GET",
              "/evaluations/invalide",
              undefined,
              apprenants[0],
            )
          ).statut,
          400,
        );
        assert.equal(
          (
            await requete(
              "GET",
              `/evaluations/${new mongoose.Types.ObjectId()}`,
              undefined,
              apprenants[0],
            )
          ).statut,
          404,
        );
      },
    );
    await contexte.test(
      "Enregistrement réel, commentaire nettoyé et propriétaire issu de l'authentification",
      async () => {
        const r = await noter(
          apprenants[0],
          terminee,
          5,
          "  Séance très utile.  ",
        );
        assert.equal(r.statut, 201, JSON.stringify(r.donnees));
        evaluation = r.donnees.evaluation;
        assert.equal(evaluation.commentaire, "Séance très utile.");
        assert.equal(evaluation.note, 5);
        const document = await Evaluation.findById(evaluation._id).lean();
        assert.equal(String(document.apprenant), apprenants[0].id);
        assert.ok(document.dateEvaluation.getFullYear() > 2000);
        assert.equal(document.moyenne, undefined);
        const eligibles = await requete(
          "GET",
          "/evaluations/seances-evaluables",
          undefined,
          apprenants[0],
        );
        assert.equal(eligibles.donnees.seances.length, 0);
      },
    );
    await contexte.test(
      "Une seule évaluation, y compris deux envois simultanés",
      async () => {
        assert.equal((await noter(apprenants[0], terminee, 1)).statut, 409);
        const i = await Inscription.findOne({
          apprenant: apprenants[1].id,
          seance: terminee._id,
        });
        assert.equal(
          (
            await requete(
              "PATCH",
              `/inscriptions/${i._id}/participation`,
              {},
              formateur,
            )
          ).statut,
          200,
        );
        const reponses = await Promise.all([
          noter(apprenants[1], terminee, 4),
          noter(apprenants[1], terminee, 4),
        ]);
        assert.deepEqual(reponses.map((r) => r.statut).sort(), [201, 409]);
        assert.equal(
          await Evaluation.countDocuments({
            apprenant: apprenants[1].id,
            seance: terminee._id,
          }),
          1,
        );
        const document = await Evaluation.findOne({
          apprenant: apprenants[1].id,
        });
        assert.equal(document.commentaire, "");
        assert.equal((await Evaluation.findById(evaluation._id)).note, 5);
      },
    );
    await contexte.test(
      "Moyenne MongoDB des notes 5, 4, 3 : exactement 4/5, aucun avis personnel exposé",
      async () => {
        const i = await Inscription.findOne({
          apprenant: apprenants[2].id,
          seance: terminee._id,
        });
        await requete(
          "PATCH",
          `/inscriptions/${i._id}/participation`,
          {},
          formateur,
        );
        assert.equal((await noter(apprenants[2], terminee, 3)).statut, 201);
        const r = await requete(
          "GET",
          `/evaluations/seance/${terminee._id}/moyenne`,
          undefined,
          formateur,
        );
        assert.deepEqual(r.donnees, { moyenne: 4, nombreEvaluations: 3 });
        const vide = await requete(
          "GET",
          `/evaluations/seance/${future._id}/moyenne`,
          undefined,
          formateur,
        );
        assert.deepEqual(vide.donnees, {
          moyenne: null,
          nombreEvaluations: 0,
          message: "Aucune évaluation",
        });
        assert.equal(
          (
            await requete(
              "GET",
              `/evaluations/seance/${terminee._id}/moyenne`,
              undefined,
              autreFormateur,
            )
          ).statut,
          403,
        );
      },
    );
    await contexte.test(
      "Consultation personnelle et filtres backend, sans fuite des autres apprenants",
      async () => {
        const r = await requete(
          "GET",
          "/evaluations/mes-evaluations",
          undefined,
          apprenants[0],
        );
        assert.equal(r.statut, 200);
        assert.equal(r.donnees.evaluations.length, 1);
        assert.deepEqual(r.donnees.statistiques, {
          moyenne: 5,
          nombreEvaluations: 1,
        });
        assert.equal(
          (
            await requete(
              "GET",
              `/evaluations/${evaluation._id}`,
              undefined,
              apprenants[0],
            )
          ).statut,
          200,
        );
        assert.equal(
          (
            await requete(
              "GET",
              `/evaluations/${evaluation._id}`,
              undefined,
              apprenants[1],
            )
          ).statut,
          403,
        );
        for (const filtre of [
          "recherche=aucun-resultat",
          "etat=a_evaluer",
          `module=${new mongoose.Types.ObjectId()}`,
        ])
          assert.equal(
            (
              await requete(
                "GET",
                `/evaluations/mes-evaluations?${filtre}`,
                undefined,
                apprenants[0],
              )
            ).donnees.evaluations.length,
            0,
          );
        assert.equal(
          (
            await requete(
              "GET",
              `/evaluations/mes-evaluations?module=${module._id}`,
              undefined,
              apprenants[0],
            )
          ).donnees.evaluations.length,
          1,
        );
        assert.equal(
          (
            await requete(
              "GET",
              "/evaluations/mes-evaluations?etat=invalide",
              undefined,
              apprenants[0],
            )
          ).statut,
          400,
        );
        const vide = await requete(
          "GET",
          "/evaluations/mes-evaluations",
          undefined,
          nonInscrit,
        );
        assert.deepEqual(vide.donnees.statistiques, {
          moyenne: null,
          nombreEvaluations: 0,
        });
      },
    );
    await contexte.test(
      "Routes protégées, contrôle CSRF et absence de modification/suppression",
      async () => {
        for (const route of [
          "/evaluations/mes-evaluations",
          "/evaluations/seances-evaluables",
          `/evaluations/${evaluation._id}`,
          `/evaluations/seance/${terminee._id}/moyenne`,
        ])
          assert.equal((await requete("GET", route)).statut, 401);
        for (const client of [admin, formateur])
          assert.equal(
            (
              await requete(
                "GET",
                "/evaluations/mes-evaluations",
                undefined,
                client,
              )
            ).statut,
            403,
          );
        for (const client of [admin, apprenants[0]])
          assert.equal(
            (
              await requete(
                "GET",
                `/evaluations/seance/${terminee._id}/moyenne`,
                undefined,
                client,
              )
            ).statut,
            403,
          );
        assert.equal(
          (
            await requete(
              "POST",
              "/evaluations",
              { seance: terminee._id, note: 5 },
              apprenants[0],
              false,
            )
          ).statut,
          403,
        );
        for (const methode of ["PUT", "DELETE"])
          assert.equal(
            (
              await requete(
                methode,
                `/evaluations/${evaluation._id}`,
                { note: 1 },
                apprenants[0],
              )
            ).statut,
            404,
          );
        assert.equal((await Evaluation.findById(evaluation._id)).note, 5);
        const index = await Evaluation.collection.indexes();
        assert.ok(
          index.some(
            (i) => i.unique && i.key.apprenant === 1 && i.key.seance === 1,
          ),
        );
      },
    );
  } finally {
    if (mongoose.connection.readyState === 1) {
      await Evaluation.deleteMany({ seance: { $in: ids.seances } });
      await Inscription.deleteMany({ seance: { $in: ids.seances } });
      await Seance.deleteMany({ _id: { $in: ids.seances } });
      if (module) await Module.deleteOne({ _id: module._id });
      if (domaine) await Domaine.deleteOne({ _id: domaine._id });
      await Apprenant.deleteMany({ _id: { $in: ids.comptes } });
      await Formateur.deleteMany({ _id: { $in: ids.formateurs } });
      if (admin) await Administrateur.deleteOne({ _id: admin.id });
      await mongoose.disconnect();
    }
  }
});
