const { connecterBase } = require("../db");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const path = require("node:path");
const crypto = require("node:crypto");
require("dotenv").config({
  path: path.join(__dirname, "../.env"),
  quiet: true,
});
const VerificationPresence = require("../models/VerificationPresence");
const Evaluation = require("../models/Evaluation");
const Seance = require("../models/Seance");
const Inscription = require("../models/Inscription");
const Module = require("../models/Module");
const Domaine = require("../models/Domaine");
const Formateur = require("../models/Formateur");
const Apprenant = require("../models/Apprenant");
const Administrateur = require("../models/Administrateur");
const { dateHeureSeance } = require("../utils/seanceDates");
const adresse = `http://127.0.0.1:${process.env.PORT || 3001}`;

test("Présences à distance réelles : délais, concurrence, confidentialité et évaluations", async (contexte) => {
  const prefixe = `test_presence_${Date.now()}_`,
    motDePasse = crypto.randomBytes(20).toString("hex");
  const ids = { apprenants: [], formateurs: [], seances: [] };
  let domaine,
    module,
    admin,
    idAdmin,
    formateur,
    autreFormateur,
    apprenants = [],
    presentiel,
    nonInscrit;
  let mixte, future, passee, surPlace, courte, verification, suivante, replica;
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
    };
  }
  async function creerSeance(mode = "les_deux") {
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
      nombrePlaces: 30,
    });
    ids.seances.push(seance._id);
    return seance;
  }
  async function inscrire(client, seance, modeParticipation = "distance") {
    if (replica) {
      const r = await requete(
        "POST",
        "/inscriptions",
        { seance: seance._id, modeParticipation },
        client,
      );
      assert.equal(r.statut, 201, JSON.stringify(r.donnees));
    } else
      await Inscription.create({
        apprenant: client.id,
        seance: seance._id,
        modeParticipation,
      });
  }
  const lancer = (seance = mixte, delaiSecondes = 60, client = formateur) =>
    requete(
      "POST",
      "/presences/verifications",
      {
        seance: seance._id,
        delaiSecondes,
        formateur: autreFormateur.id,
        dateEnvoi: "2000-01-01",
        dateExpiration: "2098-01-01",
      },
      client,
    );
  const confirmer = (client, demande = verification, donnees = {}) =>
    requete(
      "POST",
      `/presences/verifications/${demande._id}/confirmer`,
      donnees,
      client,
    );
  const noter = (client, note = 5) =>
    requete("POST", "/evaluations", { seance: mixte._id, note }, client);
  const jourLocal = (date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  try {
    await connecterBase();
    await VerificationPresence.init();
    replica = Boolean(
      (await mongoose.connection.db.admin().command({ hello: 1 })).setName,
    );
    if (!replica)
      contexte.diagnostic(
        "MongoDB standalone : inscriptions de test explicites préparées directement ; aucune réservation HTTP n'est simulée.",
      );
    await contexte.test(
      "Vrais comptes, séances et inscriptions isolées",
      async () => {
        domaine = await Domaine.create({ nom: prefixe, sousDomaines: ["Web"] });
        const documentAdmin = await Administrateur.create(compte("Admin"));
        idAdmin = documentAdmin._id;
        admin = await connecter(documentAdmin);
        for (const nom of ["Formateur", "AutreFormateur"]) {
          const document = await Formateur.create({
            ...compte(nom),
            statut: "valide",
            domaines: [{ domaine: domaine._id, sousDomaine: "Web" }],
          });
          ids.formateurs.push(document._id);
          if (!formateur) formateur = await connecter(document);
          else autreFormateur = await connecter(document);
        }
        for (const nom of [
          "DistanceA",
          "DistanceB",
          "DistanceC",
          "DistanceD",
          "Presentiel",
          "NonInscrit",
        ]) {
          const document = await Apprenant.create(compte(nom));
          ids.apprenants.push(document._id);
          const client = await connecter(document);
          if (nom === "Presentiel") presentiel = client;
          else if (nom === "NonInscrit") nonInscrit = client;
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
        mixte = await creerSeance();
        future = await creerSeance("distance");
        passee = await creerSeance("distance");
        surPlace = await creerSeance("presentiel");
        courte = await creerSeance("distance");
        for (const client of apprenants) await inscrire(client, mixte);
        await inscrire(presentiel, mixte, "presentiel");
        for (const seance of [future, passee, courte])
          await inscrire(apprenants[0], seance);
        await inscrire(apprenants[0], surPlace, "presentiel");
        const jour = jourLocal(new Date());
        await Seance.updateMany(
          { _id: { $in: [mixte._id, surPlace._id, courte._id] } },
          {
            $set: {
              date: new Date(jour),
              heureDebut: "00:00",
              heureFin: "23:59",
            },
          },
        );
        await Seance.updateOne(
          { _id: passee._id },
          { $set: { date: new Date("2001-01-15") } },
        );
      },
    );
    await contexte.test(
      "Authentification, rôles, propriétaire validé et protection CSRF",
      async () => {
        assert.equal(
          (
            await requete("POST", "/presences/verifications", {
              seance: mixte._id,
            })
          ).statut,
          401,
        );
        for (const client of [admin, apprenants[0]])
          assert.equal((await lancer(mixte, 60, client)).statut, 403);
        assert.equal((await lancer(mixte, 60, autreFormateur)).statut, 403);
        assert.equal(
          (
            await requete(
              "POST",
              "/presences/verifications",
              { seance: mixte._id },
              formateur,
              false,
            )
          ).statut,
          403,
        );
        await Formateur.updateOne(
          { _id: formateur.id },
          { $set: { statut: "en_attente" } },
        );
        assert.equal((await lancer()).statut, 401);
        await Formateur.updateOne(
          { _id: formateur.id },
          { $set: { statut: "valide" } },
        );
      },
    );
    await contexte.test(
      "Seulement les séances en cours permettant la distance ; délai et identifiants validés",
      async () => {
        for (const seance of [future, passee, surPlace])
          assert.equal((await lancer(seance)).statut, 403);
        for (const delai of [0, -1, 601, 2.5, "60", null])
          assert.equal((await lancer(mixte, delai)).statut, 400);
        assert.equal(
          (
            await requete(
              "POST",
              "/presences/verifications",
              { seance: "invalide" },
              formateur,
            )
          ).statut,
          400,
        );
        assert.equal(
          (
            await requete(
              "GET",
              `/presences/seance/${new mongoose.Types.ObjectId()}/active`,
              undefined,
              formateur,
            )
          ).statut,
          404,
        );
        const vide = await requete(
          "GET",
          `/presences/seance/${mixte._id}/active`,
          undefined,
          apprenants[0],
        );
        assert.equal(vide.statut, 200);
        assert.equal(vide.donnees.verification, null);
      },
    );
    await contexte.test(
      "Lancements simultanés : une seule demande active garantie par MongoDB",
      async () => {
        const reponses = await Promise.all([
          lancer(mixte, 60),
          lancer(mixte, 60),
        ]);
        assert.deepEqual(reponses.map((r) => r.statut).sort(), [201, 409]);
        const r = reponses.find((r) => r.statut === 201);
        verification = r.donnees.verification;
        assert.equal(verification.nombreConcernes, 4);
        assert.equal(verification.nombreConfirmations, 0);
        assert.equal(
          new Date(verification.dateExpiration) -
            new Date(verification.dateEnvoi),
          60000,
        );
        const document = await VerificationPresence.findById(
          verification._id,
        ).lean();
        assert.equal(String(document.formateur), formateur.id);
        assert.ok(document.dateEnvoi.getFullYear() > 2000);
        for (const champ of [
          "nombreConcernes",
          "nombreConfirmations",
          "tauxReponse",
          "active",
        ])
          assert.equal(document[champ], undefined);
        assert.equal(
          await VerificationPresence.countDocuments({ seance: mixte._id }),
          1,
        );
      },
    );
    await contexte.test(
      "Notification privée : apprenant inscrit à distance uniquement, sans liste des réponses",
      async () => {
        const r = await requete(
          "GET",
          `/presences/seance/${mixte._id}/active`,
          undefined,
          apprenants[0],
        );
        assert.equal(r.statut, 200);
        assert.equal(r.donnees.verification._id, verification._id);
        assert.equal(r.donnees.verification.aRepondu, false);
        assert.equal(r.donnees.verification.reponses, undefined);
        assert.equal(r.donnees.module.titre, module.titre);
        for (const client of [nonInscrit, presentiel, autreFormateur, admin])
          assert.equal(
            (
              await requete(
                "GET",
                `/presences/seance/${mixte._id}/active`,
                undefined,
                client,
              )
            ).statut,
            403,
          );
        for (const client of [nonInscrit, presentiel])
          assert.equal((await confirmer(client)).statut, 403);
      },
    );
    await contexte.test(
      "Confirmation atomique et identité imposée malgré les requêtes simultanées",
      async () => {
        const reponses = await Promise.all(
          Array.from({ length: 5 }, () =>
            confirmer(apprenants[0], verification, {
              apprenant: apprenants[3].id,
              dateReponse: "2000-01-01",
            }),
          ),
        );
        assert.equal(reponses.filter((r) => r.statut === 200).length, 1);
        assert.equal(
          reponses.find((r) => r.statut === 200).donnees.message,
          "Présence confirmée avec succès",
        );
        assert.equal(reponses.filter((r) => r.statut === 409).length, 4);
        const document = await VerificationPresence.findById(verification._id);
        assert.equal(document.reponses.length, 1);
        assert.equal(String(document.reponses[0].apprenant), apprenants[0].id);
        assert.ok(
          document.reponses[0].dateReponse >= document.dateEnvoi &&
            document.reponses[0].dateReponse < document.dateExpiration,
        );
        const r = await requete(
          "GET",
          `/presences/seance/${mixte._id}/active`,
          undefined,
          apprenants[0],
        );
        assert.equal(r.donnees.verification.aRepondu, true);
      },
    );
    await contexte.test(
      "Réponses différentes simultanées conservées, sans écrasement",
      async () => {
        const reponses = await Promise.all([
          confirmer(apprenants[1]),
          confirmer(apprenants[2]),
        ]);
        assert.deepEqual(
          reponses.map((r) => r.statut),
          [200, 200],
        );
        assert.equal(
          (await VerificationPresence.findById(verification._id)).reponses
            .length,
          3,
        );
        assert.equal(
          (await noter(apprenants[0])).statut,
          403,
          "Une présence ne permet pas d'évaluer une séance encore en cours.",
        );
      },
    );
    await contexte.test(
      "Réponses et historique : 4 concernés, 3 confirmations, 1 attente, taux de 75 %",
      async () => {
        const r = await requete(
          "GET",
          `/presences/verifications/${verification._id}/reponses`,
          undefined,
          formateur,
        );
        assert.equal(r.statut, 200);
        assert.equal(r.donnees.apprenants.length, 4);
        assert.equal(
          r.donnees.apprenants.filter((a) => a.statut === "confirmee").length,
          3,
        );
        assert.equal(
          r.donnees.apprenants.find((a) => a.apprenant._id === apprenants[3].id)
            .statut,
          "en_attente",
        );
        assert.equal(r.donnees.verification.tauxReponse, 75);
        assert.equal(r.donnees.verification.nombreManquants, 1);
        for (const client of [autreFormateur, apprenants[0], admin])
          assert.equal(
            (
              await requete(
                "GET",
                `/presences/verifications/${verification._id}/reponses`,
                undefined,
                client,
              )
            ).statut,
            403,
          );
        const historique = await requete(
          "GET",
          `/presences/seance/${mixte._id}/historique`,
          undefined,
          formateur,
        );
        assert.equal(historique.donnees.verifications.length, 1);
        assert.equal(
          historique.donnees.verifications[0].nombreConfirmations,
          3,
        );
        assert.equal(
          (
            await requete(
              "GET",
              `/presences/seance/${mixte._id}/historique`,
              undefined,
              autreFormateur,
            )
          ).statut,
          403,
        );
      },
    );
    await contexte.test(
      "Expiration réelle : réponse refusée, notification retirée et absence non confirmée",
      async () => {
        await new Promise((resolve) =>
          setTimeout(
            resolve,
            Math.max(0, new Date(verification.dateExpiration) - Date.now()) +
              150,
          ),
        );
        assert.equal((await confirmer(apprenants[3])).statut, 410);
        const active = await requete(
          "GET",
          `/presences/seance/${mixte._id}/active`,
          undefined,
          apprenants[3],
        );
        assert.equal(active.donnees.verification, null);
        const r = await requete(
          "GET",
          `/presences/verifications/${verification._id}/reponses`,
          undefined,
          formateur,
        );
        assert.equal(
          r.donnees.apprenants.find((a) => a.apprenant._id === apprenants[3].id)
            .statut,
          "non_confirmee",
        );
        assert.equal(
          (await VerificationPresence.findById(verification._id)).reponses
            .length,
          3,
        );
      },
    );
    await contexte.test(
      "Plusieurs demandes successives, délai par défaut et historique conservé",
      async () => {
        const r = await requete(
          "POST",
          "/presences/verifications",
          { seance: mixte._id },
          formateur,
        );
        assert.equal(r.statut, 201, JSON.stringify(r.donnees));
        suivante = r.donnees.verification;
        assert.equal(
          new Date(suivante.dateExpiration) - new Date(suivante.dateEnvoi),
          60000,
        );
        assert.notEqual(suivante._id, verification._id);
        assert.equal((await confirmer(apprenants[0], suivante)).statut, 200);
        const h = await requete(
          "GET",
          `/presences/seance/${mixte._id}/historique`,
          undefined,
          formateur,
        );
        assert.deepEqual(
          h.donnees.verifications.map((v) => v._id),
          [suivante._id, verification._id],
        );
        assert.equal(h.donnees.verifications[0].nombreConfirmations, 1);
        assert.equal(h.donnees.verifications[1].nombreConfirmations, 3);
        const reponses = await requete(
          "GET",
          `/presences/verifications/${suivante._id}/reponses`,
          undefined,
          formateur,
        );
        const taux = new Map(
          reponses.donnees.apprenants.map((a) => [
            a.apprenant._id,
            a.tauxReponse,
          ]),
        );
        assert.equal(taux.get(apprenants[0].id), 100);
        assert.equal(taux.get(apprenants[1].id), 50);
        assert.equal(taux.get(apprenants[3].id), 0);
        const index = await VerificationPresence.collection.indexes();
        assert.ok(
          index.some(
            (i) =>
              i.unique &&
              i.key.seance === 1 &&
              i.partialFilterExpression?.verrouActif === true,
          ),
        );
      },
    );
    await contexte.test(
      "Le délai ne dépasse jamais l'heure de fin de la séance",
      async () => {
        // Préparer la borne juste avant ce contrôle, indépendamment des tests précédents.
        const maintenant = new Date(),
          prochain = new Date(Date.now() + 120000);
        const fin =
          jourLocal(prochain) === jourLocal(maintenant)
            ? `${String(prochain.getHours()).padStart(2, "0")}:${String(prochain.getMinutes()).padStart(2, "0")}`
            : "23:59";
        await Seance.updateOne(
          { _id: courte._id },
          { $set: { date: new Date(jourLocal(maintenant)), heureFin: fin } },
        );
        const r = await lancer(courte, 600);
        assert.equal(r.statut, 201);
        const document = await Seance.findById(courte._id);
        assert.equal(
          new Date(r.donnees.verification.dateExpiration).getTime(),
          dateHeureSeance(document.date, document.heureFin).getTime(),
        );
      },
    );
    await contexte.test(
      "Évaluations après la fin : une confirmation suffit, sans changer les autres règles",
      async () => {
        // Avancer uniquement l'état de notre séance de test, sans attendre toute sa durée.
        await Seance.updateOne(
          { _id: mixte._id },
          { $set: { date: new Date("2001-01-15") } },
        );
        for (const client of apprenants.slice(0, 3)) {
          const eligibles = await requete(
            "GET",
            "/evaluations/seances-evaluables",
            undefined,
            client,
          );
          assert.ok(
            eligibles.donnees.seances.some(
              (i) => i.seance._id === String(mixte._id),
            ),
          );
        }
        assert.equal(
          (
            await requete(
              "GET",
              "/evaluations/seances-evaluables",
              undefined,
              apprenants[3],
            )
          ).donnees.seances.length,
          0,
        );
        for (let i = 0; i < 3; i++)
          assert.equal((await noter(apprenants[i], 5 - i)).statut, 201);
        assert.equal((await noter(apprenants[0])).statut, 409);
        assert.equal((await noter(apprenants[3])).statut, 403);
        const moyenne = await requete(
          "GET",
          `/evaluations/seance/${mixte._id}/moyenne`,
          undefined,
          formateur,
        );
        assert.deepEqual(moyenne.donnees, { moyenne: 4, nombreEvaluations: 3 });
        assert.equal((await confirmer(apprenants[3], suivante)).statut, 410);
        assert.equal((await lancer()).statut, 403);
      },
    );
    await contexte.test(
      "Un indicateur manuel à distance ne remplace pas une réponse enregistrée",
      async () => {
        const inscription = await Inscription.findOne({
          apprenant: apprenants[3].id,
          seance: mixte._id,
        });
        await Inscription.updateOne(
          { _id: inscription._id },
          {
            $set: {
              participationConfirmee: true,
              confirmeePar: formateur.id,
              dateConfirmationParticipation: new Date(),
            },
          },
        );
        assert.equal((await noter(apprenants[3])).statut, 403);
        assert.equal(
          (
            await requete(
              "PATCH",
              `/inscriptions/${inscription._id}/participation`,
              {},
              formateur,
            )
          ).statut,
          403,
        );
        assert.equal((await noter(nonInscrit)).statut, 403);
      },
    );
  } finally {
    if (mongoose.connection.readyState === 1) {
      await VerificationPresence.deleteMany({ seance: { $in: ids.seances } });
      await Evaluation.deleteMany({ seance: { $in: ids.seances } });
      await Inscription.deleteMany({ seance: { $in: ids.seances } });
      await Seance.deleteMany({ _id: { $in: ids.seances } });
      if (module) await Module.deleteOne({ _id: module._id });
      if (domaine) await Domaine.deleteOne({ _id: domaine._id });
      await Apprenant.deleteMany({ _id: { $in: ids.apprenants } });
      await Formateur.deleteMany({ _id: { $in: ids.formateurs } });
      if (idAdmin) await Administrateur.deleteOne({ _id: idAdmin });
      await mongoose.disconnect();
    }
  }
});
