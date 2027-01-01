const { connecterBase } = require("../db");
const { test: tester } = require("node:test");
const verifier = require("node:assert/strict"),
  mongoose = require("mongoose"),
  crypto = require("node:crypto"),
  path = require("node:path");
require("dotenv").config({
  path: path.join(__dirname, "../.env"),
  quiet: true,
});
const Qcm = require("../models/Qcm"),
  ResultatQcm = require("../models/ResultatQcm"),
  Administrateur = require("../models/Administrateur"),
  Formateur = require("../models/Formateur"),
  Apprenant = require("../models/Apprenant"),
  Domaine = require("../models/Domaine"),
  Module = require("../models/Module"),
  Seance = require("../models/Seance"),
  Inscription = require("../models/Inscription");
const adresse = "http://127.0.0.1:" + (process.env.PORT || 3001);
tester(
  "QCM réels : création, confidentialité, correction pondérée et résultats",
  async (contexte) => {
    const prefixe = `test_qcm_cfp_${Date.now()}_`,
      motDePasse = crypto.randomBytes(20).toString("hex");
    const ids = {
      admin: [],
      formateur: [],
      apprenant: [],
      domaine: [],
      module: [],
      seance: [],
      qcm: [],
    };
    const admin = {},
      formateur = {},
      autreFormateur = {},
      apprenant = {},
      autreApprenant = {},
      nonInscrit = {};
    let seance, future, autreSeance, qcm, autreQcm, resultat, demande;
    async function envoyer(methode, chemin, donnees, client = {}) {
      const reponse = await fetch(adresse + chemin, {
        method: methode,
        headers: {
          "Content-Type": "application/json",
          "X-CFP-Requete": "1",
          ...(client.cookie ? { Cookie: client.cookie } : {}),
        },
        ...(donnees === undefined ? {} : { body: JSON.stringify(donnees) }),
      });
      const resultat = {
        statut: reponse.status,
        donnees: await reponse.json(),
      };
      if (methode === "POST" && reponse.status === 201) {
        const cle = {
          "/formateurs/inscription": "formateur",
          "/apprenants/inscription": "apprenant",
          "/domaines": "domaine",
          "/modules": "module",
          "/seances": "seance",
          "/qcm": "qcm",
        }[chemin];
        if (cle) ids[cle].push((resultat.donnees[cle] || resultat.donnees)._id);
      }
      return resultat;
    }
    async function connecter(client, email) {
      const reponse = await fetch(adresse + "/auth/connexion", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CFP-Requete": "1" },
        body: JSON.stringify({ email, motDePasse }),
      });
      verifier.equal(reponse.status, 200);
      client.cookie = reponse.headers.get("set-cookie").split(";")[0];
      client.id = (await reponse.json()).utilisateur.id;
    }
    const compte = (nom) => ({
      nom: prefixe + nom,
      prenom: "Test",
      email: prefixe + nom + "@example.com",
      telephone: "0612345678",
      motDePasse,
    });
    function questions() {
      return [2, 3, 5].map((points, index) => ({
        enonce: `Question ${index + 1}`,
        points,
        propositions: [{ texte: "Oui" }, { texte: "Non" }, { texte: "Autre" }],
        bonneReponseIndex: 0,
      }));
    }
    function donneesEdition(qcm) {
      return {
        titre: qcm.titre,
        seance: qcm.seance._id,
        questions: qcm.questions.map((q) => ({
          _id: q._id,
          enonce: q.enonce,
          points: q.points,
          propositions: q.propositions.map((p) => ({
            _id: p._id,
            texte: p.texte,
          })),
          bonneReponseIndex: q.propositions.findIndex(
            (p) => p._id === q.bonneReponse,
          ),
        })),
      };
    }
    async function creerQcm(seance, client = formateur) {
      const r = await envoyer(
        "POST",
        "/qcm",
        {
          titre: prefixe + "Évaluation",
          seance: seance._id,
          questions: questions(),
          totalPoints: 9999,
          formateur: autreFormateur.id,
        },
        client,
      );
      verifier.equal(r.statut, 201, r.donnees.message);
      return r.donnees.qcm;
    }
    try {
      await connecterBase();
      await contexte.test(
        "Vrais comptes, séances et inscriptions de test identifiables",
        async () => {
          const document = await Administrateur.create({
            nom: prefixe + "Admin",
            prenom: "Test",
            email: compte("Admin").email,
            motDePasse,
          });
          ids.admin.push(document._id);
          await connecter(admin, document.email);
          const domaine = (
            await envoyer(
              "POST",
              "/domaines",
              { nom: prefixe + "Domaine", sousDomaines: ["Web"] },
              admin,
            )
          ).donnees;
          const modules = [];
          for (const [client, nom] of [
            [formateur, "Formateur"],
            [autreFormateur, "AutreFormateur"],
          ]) {
            const r = await envoyer("POST", "/formateurs/inscription", {
              ...compte(nom),
              domaines: [{ domaine: domaine._id, sousDomaine: "Web" }],
            });
            verifier.equal(r.statut, 201);
            await envoyer(
              "PATCH",
              `/formateurs/${r.donnees.formateur._id}/statut`,
              { statut: "valide" },
              admin,
            );
            await connecter(client, compte(nom).email);
            const creation = await envoyer(
              "POST",
              "/modules",
              {
                titre: prefixe + nom,
                description: "Programme",
                domaine: domaine._id,
                sousDomaine: "Web",
                chapitres: [
                  {
                    titre: "Chapitre",
                    elements: [{ titre: "Élément", duree: 30 }],
                  },
                ],
              },
              client,
            );
            verifier.equal(creation.statut, 201);
            modules.push(creation.donnees.module);
            await envoyer(
              "PATCH",
              `/modules/${creation.donnees.module._id}/statut`,
              { statut: "valide" },
              admin,
            );
          }
          for (const [client, nom] of [
            [apprenant, "Apprenant"],
            [autreApprenant, "AutreApprenant"],
            [nonInscrit, "NonInscrit"],
          ]) {
            verifier.equal(
              (await envoyer("POST", "/apprenants/inscription", compte(nom)))
                .statut,
              201,
            );
            await connecter(client, compte(nom).email);
          }
          const jour = new Date();
          jour.setDate(jour.getDate() + 20);
          async function programmer(module, client, heure) {
            const r = await envoyer(
              "POST",
              "/seances",
              {
                module: module._id,
                chapitres: [
                  {
                    chapitre: module.chapitres[0]._id,
                    elements: [module.chapitres[0].elements[0]._id],
                  },
                ],
                date: jour.toISOString().slice(0, 10),
                heureDebut: `${heure}:00`,
                heureFin: `${Number(heure) + 1}:00`,
                tarif: 150,
                mode: "les_deux",
                nombrePlaces: 10,
              },
              client,
            );
            verifier.equal(r.statut, 201, r.donnees.message);
            return r.donnees.seance;
          }
          seance = await programmer(modules[0], formateur, "10");
          future = await programmer(modules[0], formateur, "12");
          autreSeance = await programmer(modules[1], autreFormateur, "10");
          const configuration = await mongoose.connection.db
            .admin()
            .command({ hello: 1 });
          for (const client of [apprenant, autreApprenant])
            for (const s of [seance, future]) {
              if (configuration.setName || configuration.msg === "isdbgrid")
                verifier.equal(
                  (
                    await envoyer(
                      "POST",
                      "/inscriptions",
                      { seance: s._id, modeParticipation: "distance" },
                      client,
                    )
                  ).statut,
                  201,
                );
              else
                await Inscription.create({
                  apprenant: client.id,
                  seance: s._id,
                  modeParticipation: "distance",
                });
            }
          if (!configuration.setName && configuration.msg !== "isdbgrid")
            contexte.diagnostic(
              "Standalone : les inscriptions de test sont préparées directement dans MongoDB ; aucune réservation transactionnelle n'est annoncée comme réussie.",
            );
        },
      );
      await contexte.test(
        "Création imbriquée, une bonne proposition, points 2+3+5, virtual et absence de collections enfants",
        async () => {
          qcm = await creerQcm(seance);
          autreQcm = await creerQcm(autreSeance, autreFormateur);
          verifier.equal(qcm.totalPoints, 10);
          verifier.equal(qcm.formateur._id, formateur.id);
          verifier.equal(qcm.questions.length, 3);
          verifier.ok(qcm.createdAt && qcm.updatedAt);
          for (const question of qcm.questions)
            verifier.equal(question.bonneReponse, question.propositions[0]._id);
          const brut = await Qcm.collection.findOne({
            _id: new mongoose.Types.ObjectId(qcm._id),
          });
          verifier.equal(brut.totalPoints, undefined);
          const noms = (
            await mongoose.connection.db.listCollections().toArray()
          ).map((c) => c.name);
          verifier.equal(noms.includes("questions"), false);
          verifier.equal(noms.includes("propositions"), false);
        },
      );
      await contexte.test(
        "Données invalides, tableaux, doublons, bonnes réponses et points refusés",
        async () => {
          const valide = {
            titre: prefixe + "Invalide",
            seance: seance._id,
            questions: questions(),
          };
          for (const donnees of [
            { ...valide, titre: " " },
            { ...valide, seance: "invalide" },
            { ...valide, questions: {} },
            { ...valide, questions: [] },
          ])
            verifier.equal(
              (await envoyer("POST", "/qcm", donnees, formateur)).statut,
              400,
            );
          for (const changement of [
            { enonce: " " },
            { points: 0 },
            { points: -1 },
            { points: "2" },
            { points: null },
            { propositions: [] },
            { propositions: {} },
            { propositions: [{ texte: "Seule" }] },
            { propositions: [{ texte: "Oui" }, { texte: " OUI " }] },
            { propositions: [{ texte: "" }, { texte: "Non" }] },
            { bonneReponseIndex: -1 },
            { bonneReponseIndex: 3 },
            { bonneReponseIndex: [0, 1] },
            { bonneReponse: String(new mongoose.Types.ObjectId()) },
          ])
            verifier.equal(
              (
                await envoyer(
                  "POST",
                  "/qcm",
                  {
                    ...valide,
                    questions: [{ ...questions()[0], ...changement }],
                  },
                  formateur,
                )
              ).statut,
              400,
            );
          verifier.equal(
            (
              await envoyer(
                "POST",
                "/qcm",
                { ...valide, seance: autreSeance._id },
                formateur,
              )
            ).statut,
            403,
          );
          const modele = new Qcm({
            titre: "Test modèle",
            seance: seance._id,
            formateur: formateur.id,
            questions: [
              {
                enonce: "?",
                points: 1,
                propositions: [{ texte: "A" }, { texte: "B" }],
                bonneReponse: new mongoose.Types.ObjectId(),
              },
            ],
          });
          await verifier.rejects(modele.validate());
        },
      );
      await contexte.test(
        "Authentification, rôles, propriétaires, accès non inscrit et séance future",
        async () => {
          verifier.equal((await envoyer("GET", "/qcm")).statut, 401);
          verifier.equal(
            (await envoyer("GET", "/qcm", undefined, admin)).statut,
            403,
          );
          verifier.equal(
            (await envoyer("GET", "/qcm", undefined, apprenant)).statut,
            403,
          );
          verifier.equal(
            (await envoyer("GET", `/qcm/${qcm._id}`, undefined, autreFormateur))
              .statut,
            403,
          );
          verifier.equal(
            (
              await envoyer(
                "DELETE",
                `/qcm/${qcm._id}`,
                undefined,
                autreFormateur,
              )
            ).statut,
            403,
          );
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/qcm/${qcm._id}/passer`,
                undefined,
                nonInscrit,
              )
            ).statut,
            403,
          );
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/qcm/seance/${seance._id}`,
                undefined,
                nonInscrit,
              )
            ).statut,
            403,
          );
          const liste = await envoyer(
            "GET",
            `/qcm/seance/${seance._id}`,
            undefined,
            apprenant,
          );
          verifier.equal(liste.statut, 200);
          verifier.equal(liste.donnees[0].accessible, false);
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/qcm/${qcm._id}/passer`,
                undefined,
                apprenant,
              )
            ).statut,
            403,
          );
          verifier.equal(
            (
              await envoyer(
                "POST",
                "/resultats-qcm",
                {
                  qcm: qcm._id,
                  reponses: [],
                  cleSoumission: crypto.randomUUID(),
                },
                apprenant,
              )
            ).statut,
            403,
          );
          const hier = new Date();
          hier.setDate(hier.getDate() - 1);
          await Seance.updateOne(
            { _id: seance._id },
            {
              $set: {
                date: new Date(
                  Date.UTC(hier.getFullYear(), hier.getMonth(), hier.getDate()),
                ),
              },
            },
          );
        },
      );
      await contexte.test(
        "Consultation apprenant après début sans aucune bonne réponse dans le JSON",
        async () => {
          const resultat = await envoyer(
            "GET",
            `/qcm/${qcm._id}/passer`,
            undefined,
            apprenant,
          );
          verifier.equal(resultat.statut, 200);
          function verifierAbsence(valeur) {
            if (!valeur || typeof valeur !== "object") return;
            for (const [cle, contenu] of Object.entries(valeur)) {
              verifier.notEqual(cle, "bonneReponse");
              verifier.notEqual(cle, "correcte");
              verifierAbsence(contenu);
            }
          }
          verifierAbsence(resultat.donnees);
          verifier.equal(resultat.donnees.questions[0].propositions.length, 3);
          verifier.equal(resultat.donnees.totalPoints, 10);
          verifier.equal(
            (await envoyer("GET", `/qcm/${qcm._id}`, undefined, formateur))
              .donnees.questions[0].bonneReponse,
            qcm.questions[0].propositions[0]._id,
          );
        },
      );
      await contexte.test(
        "Questions répétées, étrangères, propositions étrangères et falsification des notes refusées",
        async () => {
          const reponse = {
            question: qcm.questions[0]._id,
            propositionChoisie: qcm.questions[0].propositions[0]._id,
          };
          const base = {
            qcm: qcm._id,
            cleSoumission: crypto.randomUUID(),
            reponses: [reponse],
          };
          for (const donnees of [
            { ...base, score: 999 },
            { ...base, totalPoints: 999 },
            { ...base, pourcentage: 100 },
            { ...base, reponses: {} },
            { ...base, reponses: [reponse, reponse] },
            {
              ...base,
              reponses: [
                reponse,
                { ...reponse, question: reponse.question.toUpperCase() },
              ],
            },
            {
              ...base,
              reponses: [{ ...reponse, question: autreQcm.questions[0]._id }],
            },
            {
              ...base,
              reponses: [
                {
                  ...reponse,
                  propositionChoisie: qcm.questions[1].propositions[0]._id,
                },
              ],
            },
            { ...base, reponses: [{ ...reponse, pointsObtenus: 100 }] },
            {
              ...base,
              reponses: [{ ...reponse, propositionChoisie: "invalide" }],
            },
            { ...base, cleSoumission: "" },
          ])
            verifier.equal(
              (await envoyer("POST", "/resultats-qcm", donnees, apprenant))
                .statut,
              400,
            );
          verifier.equal(await ResultatQcm.countDocuments({ qcm: qcm._id }), 0);
        },
      );
      await contexte.test(
        "Correction réelle de l'exemple pondéré : 7 / 10 = 70 %",
        async () => {
          demande = {
            qcm: qcm._id,
            cleSoumission: crypto.randomUUID(),
            reponses: qcm.questions.map((question, index) => ({
              question: question._id,
              propositionChoisie:
                question.propositions[index === 1 ? 1 : 0]._id,
            })),
          };
          const r = await envoyer(
            "POST",
            "/resultats-qcm",
            { ...demande, apprenant: autreApprenant.id },
            apprenant,
          );
          verifier.equal(r.statut, 201, r.donnees.message);
          resultat = r.donnees.resultat;
          verifier.equal(resultat.score, 7);
          verifier.equal(resultat.totalPoints, 10);
          verifier.equal(resultat.pourcentage, 70);
          verifier.equal(resultat.bonnesReponses, 2);
          verifier.equal(resultat.incorrectes, 1);
          verifier.equal(resultat.sansReponse, 0);
          verifier.equal(resultat.correction[1].pointsObtenus, 0);
          const brut = await ResultatQcm.collection.findOne({
            _id: new mongoose.Types.ObjectId(resultat._id),
          });
          verifier.equal(String(brut.apprenant), apprenant.id);
          verifier.equal(brut.pourcentage, undefined);
          verifier.equal(brut.nom, undefined);
          verifier.equal(brut.totalPoints, 10);
          verifier.equal(resultat.cleSoumission, undefined);
        },
      );
      await contexte.test(
        "Idempotence du même envoi et refus de toute deuxième tentative",
        async () => {
          const relectures = await Promise.all(
            [1, 2, 3, 4].map(() =>
              envoyer("POST", "/resultats-qcm", demande, apprenant),
            ),
          );
          verifier.ok(relectures.every((r) => [200, 409].includes(r.statut)));
          verifier.equal(await ResultatQcm.countDocuments({ qcm: qcm._id }), 1);
          verifier.equal(
            (
              await envoyer(
                "POST",
                "/resultats-qcm",
                {
                  ...demande,
                  cleSoumission: demande.cleSoumission.toUpperCase(),
                },
                apprenant,
              )
            ).statut,
            200,
          );
          const nouveau = { ...demande, cleSoumission: crypto.randomUUID() };
          const simultanees = await Promise.all(
            [1, 2, 3, 4].map(() =>
              envoyer("POST", "/resultats-qcm", nouveau, apprenant),
            ),
          );
          verifier.ok(simultanees.every((r) => r.statut === 409));
          verifier.equal(await ResultatQcm.countDocuments({ qcm: qcm._id }), 1);
          verifier.equal(
            (
              await envoyer(
                "POST",
                "/resultats-qcm",
                { ...demande, reponses: [] },
                apprenant,
              )
            ).statut,
            409,
          );
          verifier.equal(
            (
              await envoyer(
                "POST",
                "/resultats-qcm",
                { ...demande, cleSoumission: crypto.randomUUID() },
                apprenant,
              )
            ).statut,
            409,
          );
        },
      );
      await contexte.test(
        "Réponses absentes : zéro point, sans réponse distinct des erreurs",
        async () => {
          const r = await envoyer(
            "POST",
            "/resultats-qcm",
            {
              qcm: qcm._id,
              cleSoumission: crypto.randomUUID(),
              reponses: [
                {
                  question: qcm.questions[0]._id,
                  propositionChoisie: qcm.questions[0].propositions[0]._id,
                },
              ],
            },
            autreApprenant,
          );
          verifier.equal(r.statut, 201);
          verifier.equal(r.donnees.resultat.score, 2);
          verifier.equal(r.donnees.resultat.sansReponse, 2);
          verifier.equal(r.donnees.resultat.incorrectes, 0);
          const vide = await envoyer(
            "POST",
            "/resultats-qcm",
            { qcm: qcm._id, cleSoumission: crypto.randomUUID(), reponses: [] },
            autreApprenant,
          );
          verifier.equal(vide.statut, 409);
          verifier.equal(
            await ResultatQcm.countDocuments({
              qcm: qcm._id,
              apprenant: autreApprenant.id,
            }),
            1,
          );
        },
      );
      await contexte.test(
        "Listes privées, statistiques réelles, filtres et consultation de la correction",
        async () => {
          const liste = await envoyer(
            "GET",
            "/resultats-qcm/apprenant",
            undefined,
            apprenant,
          );
          verifier.equal(liste.statut, 200);
          verifier.equal(liste.donnees.resultats.length, 1);
          verifier.equal(liste.donnees.statistiques.moyenne, 70);
          const r = await envoyer(
            "GET",
            `/resultats-qcm/${resultat._id}`,
            undefined,
            apprenant,
          );
          verifier.equal(r.statut, 200);
          verifier.equal(r.donnees.correction.length, 3);
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/resultats-qcm/${resultat._id}`,
                undefined,
                autreApprenant,
              )
            ).statut,
            403,
          );
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/resultats-qcm/${resultat._id}`,
                undefined,
                autreFormateur,
              )
            ).statut,
            403,
          );
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/resultats-qcm/${resultat._id}`,
                undefined,
                admin,
              )
            ).statut,
            403,
          );
          for (const filtre of [
            `qcm=${qcm._id}`,
            `seance=${seance._id}`,
            `module=${qcm.seance.module._id}`,
          ])
            verifier.equal(
              (
                await envoyer(
                  "GET",
                  `/resultats-qcm/formateur?${filtre}`,
                  undefined,
                  formateur,
                )
              ).donnees.resultats.length,
              2,
            );
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/resultats-qcm/formateur?apprenant=${apprenant.id}`,
                undefined,
                formateur,
              )
            ).donnees.resultats.length,
            1,
          );
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/resultats-qcm/formateur?recherche=${encodeURIComponent(prefixe + "AutreApprenant")}`,
                undefined,
                formateur,
              )
            ).donnees.resultats.length,
            1,
          );
          verifier.equal(
            (
              await envoyer(
                "GET",
                "/resultats-qcm/formateur",
                undefined,
                autreFormateur,
              )
            ).donnees.resultats.length,
            0,
          );
          verifier.equal(
            (
              await envoyer(
                "GET",
                "/resultats-qcm/apprenant?module=invalide",
                undefined,
                apprenant,
              )
            ).statut,
            400,
          );
        },
      );
      await contexte.test(
        "QCM déjà passés : questions, propositions, bonnes réponses, points et suppression protégés",
        async () => {
          const edition = donneesEdition(qcm);
          for (const champ of [
            "enonce",
            "points",
            "bonneReponseIndex",
            "propositions",
          ]) {
            const copie = structuredClone(edition);
            if (champ === "enonce") copie.questions[0].enonce = "Altération";
            if (champ === "points") copie.questions[0].points = 4;
            if (champ === "bonneReponseIndex")
              copie.questions[0].bonneReponseIndex = 1;
            if (champ === "propositions")
              copie.questions[0].propositions[0].texte = "Altération";
            verifier.equal(
              (await envoyer("PUT", `/qcm/${qcm._id}`, copie, formateur))
                .statut,
              409,
            );
          }
          verifier.equal(
            (await envoyer("DELETE", `/qcm/${qcm._id}`, undefined, formateur))
              .statut,
            409,
          );
          verifier.equal(
            (
              await envoyer(
                "PUT",
                `/qcm/${qcm._id}`,
                { ...edition, titre: prefixe + "Titre corrigé" },
                formateur,
              )
            ).statut,
            200,
          );
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/resultats-qcm/${resultat._id}`,
                undefined,
                apprenant,
              )
            ).donnees.score,
            7,
          );
        },
      );
      await contexte.test(
        "Modification et suppression sans résultat ; suppression d'une séance associée refusée",
        async () => {
          const jetable = await creerQcm(future);
          const edition = donneesEdition(jetable);
          edition.questions[0].enonce = "Question modifiée";
          verifier.equal(
            (await envoyer("PUT", `/qcm/${jetable._id}`, edition, formateur))
              .statut,
            200,
          );
          verifier.equal(
            (
              await envoyer(
                "DELETE",
                `/seances/${future._id}`,
                undefined,
                formateur,
              )
            ).statut,
            409,
          );
          verifier.equal(
            (
              await envoyer(
                "DELETE",
                `/qcm/${jetable._id}`,
                undefined,
                formateur,
              )
            ).statut,
            200,
          );
          verifier.equal(
            (await envoyer("GET", `/qcm/${jetable._id}`, undefined, formateur))
              .statut,
            404,
          );
        },
      );
    } finally {
      ids.qcm.push(
        ...(await Qcm.find({
          formateur: { $in: ids.formateur },
          titre: { $regex: "^" + prefixe },
        }).distinct("_id")),
      );
      await ResultatQcm.deleteMany({ qcm: { $in: ids.qcm } });
      await Qcm.deleteMany({ _id: { $in: ids.qcm } });
      await Inscription.deleteMany({ apprenant: { $in: ids.apprenant } });
      for (const [nom, Modele] of Object.entries({
        seance: Seance,
        module: Module,
        formateur: Formateur,
        apprenant: Apprenant,
        domaine: Domaine,
        admin: Administrateur,
      }))
        if (ids[nom].length)
          await Modele.deleteMany({ _id: { $in: ids[nom] } });
      await mongoose.disconnect();
    }
  },
);
