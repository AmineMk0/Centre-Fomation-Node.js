const { connecterBase } = require("../db");
const { fetchAuthentifie } = require("./clientAuthentifie");
const { test: tester } = require("node:test");
const verifier = require("node:assert/strict");
const mongoose = require("mongoose"),
  bcrypt = require("bcryptjs"),
  path = require("node:path");
require("dotenv").config({
  path: path.join(__dirname, "../.env"),
  quiet: true,
});
const Apprenant = require("../models/Apprenant"),
  Inscription = require("../models/Inscription"),
  Seance = require("../models/Seance"),
  Module = require("../models/Module"),
  Formateur = require("../models/Formateur"),
  Domaine = require("../models/Domaine");
const adresse = "http://127.0.0.1:" + (process.env.PORT || 3001);

tester(
  "Comptes et inscriptions réelles avec capacité transactionnelle",
  async (contexte) => {
    const prefixe = `test_inscription_cfp_${Date.now()}_`,
      apprenants = [],
      inscriptions = [],
      seances = [],
      modules = [],
      formateurs = [],
      domaines = [];
    let formateur,
      autreFormateur,
      module,
      autreModule,
      dernierePlace,
      doublon,
      presentiel,
      distance,
      autreSeance;
    const jour = new Date();
    jour.setDate(jour.getDate() + 15);
    const date = new Date(
      Date.UTC(jour.getFullYear(), jour.getMonth(), jour.getDate()),
    )
      .toISOString()
      .slice(0, 10);
    async function envoyer(methode, chemin, donnees) {
      const reponse = await fetchAuthentifie(adresse + chemin, {
        method: methode,
        headers: { "Content-Type": "application/json" },
        body: donnees === undefined ? undefined : JSON.stringify(donnees),
      });
      const resultat = {
        statut: reponse.status,
        donnees: await reponse.json(),
      };
      if (methode === "POST" && resultat.statut === 201) {
        if (chemin === "/apprenants/inscription")
          apprenants.push(resultat.donnees.apprenant._id);
        if (chemin === "/inscriptions")
          inscriptions.push(resultat.donnees.inscription._id);
        if (chemin === "/domaines") domaines.push(resultat.donnees._id);
        if (chemin === "/formateurs/inscription")
          formateurs.push(resultat.donnees.formateur._id);
        if (chemin === "/modules") modules.push(resultat.donnees.module._id);
        if (chemin === "/seances") seances.push(resultat.donnees.seance._id);
      }
      function verifierSecret(valeur) {
        if (!valeur || typeof valeur !== "object") return;
        verifier.equal(Object.hasOwn(valeur, "motDePasse"), false);
        for (const contenu of Object.values(valeur)) verifierSecret(contenu);
      }
      verifierSecret(resultat.donnees);
      return resultat;
    }
    function compte(numero) {
      return {
        nom: `  ${prefixe}Nom${numero}  `,
        prenom: "  Test  ",
        email: `${prefixe}${numero}@example.com`,
        telephone: "06 12 34 56 78",
        motDePasse: "MotDePasseTest123!",
        statut: "valide",
        confirmation: "ignorée",
      };
    }
    async function inscrire(
      seance,
      apprenant,
      modeParticipation = "presentiel",
    ) {
      return envoyer("POST", "/inscriptions", {
        apprenant,
        seance: seance._id,
        modeParticipation,
        compteurInscriptions: 999,
        dateInscription: "2000-01-01",
      });
    }
    async function creerFormateur(nom) {
      const resultat = await envoyer("POST", "/formateurs/inscription", {
        ...compte(nom),
        domaines: [{ domaine: domaines[0], sousDomaine: "Web" }],
      });
      verifier.equal(resultat.statut, 201);
      const identifiant = resultat.donnees.formateur._id;
      verifier.equal(
        (
          await envoyer("PATCH", `/formateurs/${identifiant}/statut`, {
            statut: "valide",
          })
        ).statut,
        200,
      );
      return identifiant;
    }
    async function creerModule(nom, proprietaire) {
      const resultat = await envoyer("POST", "/modules", {
        titre: prefixe + nom,
        description: "Contenu de test",
        formateur: proprietaire,
        domaine: domaines[0],
        sousDomaine: "Web",
        chapitres: [
          {
            titre: "Introduction",
            elements: [
              { titre: "Présentation", duree: 20 },
              { titre: "Autre", duree: 30 },
            ],
          },
        ],
      });
      verifier.equal(resultat.statut, 201);
      verifier.equal(
        (
          await envoyer(
            "PATCH",
            `/modules/${resultat.donnees.module._id}/statut`,
            { statut: "valide" },
          )
        ).statut,
        200,
      );
      return resultat.donnees.module;
    }
    async function programmer(
      heureDebut,
      mode,
      nombrePlaces = 10,
      programme = module,
      proprietaire = formateur,
    ) {
      const heureFin = `${String(Number(heureDebut.slice(0, 2)) + 1).padStart(2, "0")}:00`;
      const resultat = await envoyer("POST", "/seances", {
        formateur: proprietaire,
        module: programme._id,
        chapitres: [
          {
            chapitre: programme.chapitres[0]._id,
            elements: [programme.chapitres[0].elements[0]._id],
          },
        ],
        date,
        heureDebut,
        heureFin,
        tarif: 100,
        mode,
        nombrePlaces,
      });
      verifier.equal(resultat.statut, 201);
      return resultat.donnees.seance;
    }
    function informationsSeance(seance) {
      return {
        formateur,
        module: module._id,
        chapitres: seance.chapitres,
        date: seance.date.slice(0, 10),
        heureDebut: seance.heureDebut,
        heureFin: seance.heureFin,
        tarif: seance.tarif,
        mode: seance.mode,
        nombrePlaces: seance.nombrePlaces,
      };
    }
    try {
      await connecterBase();
      const configuration = await mongoose.connection.db
        .admin()
        .command({ hello: 1 });
      await contexte.test(
        "Création de vrais comptes, hachage, timestamps et champs autorisés",
        async () => {
          for (let numero = 0; numero < 6; numero++) {
            const resultat = await envoyer(
              "POST",
              "/apprenants/inscription",
              compte(numero),
            );
            verifier.equal(resultat.statut, 201);
            verifier.equal(resultat.donnees.apprenant.statut, undefined);
            verifier.equal(resultat.donnees.apprenant.confirmation, undefined);
            verifier.ok(resultat.donnees.apprenant.createdAt);
            verifier.equal(resultat.donnees.apprenant.telephone, "0612345678");
          }
          const document = await Apprenant.findById(apprenants[0]).select(
            "+motDePasse",
          );
          const empreinte = document.motDePasse;
          verifier.equal(
            await bcrypt.compare(compte(0).motDePasse, empreinte),
            true,
          );
          document.prenom = "Test corrigé";
          await document.save();
          verifier.equal(
            (await Apprenant.findById(apprenants[0]).select("+motDePasse"))
              .motDePasse,
            empreinte,
          );
          verifier.equal(
            (await Apprenant.findById(apprenants[0])).motDePasse,
            undefined,
          );
          verifier.equal(
            (
              await envoyer("POST", "/apprenants/inscription", {
                ...compte(0),
                email: compte(0).email.toUpperCase(),
              })
            ).statut,
            409,
          );
        },
      );
      await contexte.test(
        "Validation des identités et index unique apprenant-séance",
        async () => {
          for (const [champ, valeur] of [
            ["nom", " "],
            ["prenom", 4],
            ["email", "incorrect"],
            ["telephone", "abc"],
            ["motDePasse", "court"],
            ["motDePasse", "a".repeat(73)],
          ])
            verifier.equal(
              (
                await envoyer("POST", "/apprenants/inscription", {
                  ...compte("invalide"),
                  [champ]: valeur,
                })
              ).statut,
              400,
            );
          const indexes = await Inscription.collection.indexes();
          verifier.ok(
            indexes.some(
              (index) =>
                index.unique &&
                index.key.apprenant === 1 &&
                index.key.seance === 1,
            ),
          );
        },
      );
      await contexte.test(
        "Domaines, formateurs, modules et séances de test réels",
        async () => {
          verifier.equal(
            (
              await envoyer("POST", "/domaines", {
                nom: prefixe + "Informatique",
                sousDomaines: ["Web"],
              })
            ).statut,
            201,
          );
          formateur = await creerFormateur("formateur");
          autreFormateur = await creerFormateur("autre");
          module = await creerModule("JavaScript", formateur);
          autreModule = await creerModule("Python", autreFormateur);
          dernierePlace = await programmer("09:00", "les_deux", 1);
          doublon = await programmer("11:00", "les_deux");
          presentiel = await programmer("13:00", "presentiel");
          distance = await programmer("15:00", "distance");
          autreSeance = await programmer(
            "09:00",
            "distance",
            10,
            autreModule,
            autreFormateur,
          );
        },
      );
      if (!configuration.setName && configuration.msg !== "isdbgrid") {
        await contexte.test(
          "Instance autonome : refus explicite, aucune inscription ni réservation créée",
          async () => {
            const resultat = await inscrire(dernierePlace, apprenants[0]);
            verifier.equal(resultat.statut, 500);
            verifier.match(resultat.donnees.message, /replica set/);
            verifier.equal(
              await Inscription.countDocuments({ seance: dernierePlace._id }),
              0,
            );
            verifier.equal(
              (
                await Seance.findById(dernierePlace._id).select(
                  "+compteurInscriptions",
                )
              ).compteurInscriptions,
              0,
            );
          },
        );
        contexte.diagnostic(
          "Les scénarios transactionnels nécessitent un replica set ; ils ne sont pas déclarés réussis sur cette instance autonome.",
        );
        return;
      }
      await contexte.test(
        "Dernière place : quatre inscriptions simultanées, exactement un succès",
        async () => {
          const resultats = await Promise.all(
            apprenants
              // Garder les apprenants 2 et 3 indépendants pour les consultations suivantes.
              .filter((apprenant, index) => index !== 2 && index !== 3)
              .map((apprenant, index) =>
                inscrire(
                  dernierePlace,
                  apprenant,
                  index % 2 ? "distance" : "presentiel",
                ),
              ),
          );
          verifier.deepEqual(
            resultats.map((resultat) => resultat.statut).sort(),
            [201, 409, 409, 409],
          );
          verifier.equal(
            await Inscription.countDocuments({ seance: dernierePlace._id }),
            1,
          );
          const document = await Seance.findById(dernierePlace._id).select(
            "+compteurInscriptions",
          );
          verifier.equal(document.nombrePlaces, 1);
          verifier.equal(document.compteurInscriptions, 1);
          const publicSeance = await envoyer(
            "GET",
            `/formations/seances/${dernierePlace._id}`,
          );
          verifier.equal(publicSeance.donnees.nombreInscrits, 1);
          verifier.equal(publicSeance.donnees.placesDisponibles, 0);
          verifier.equal(
            JSON.stringify(publicSeance.donnees).includes("@example.com"),
            false,
          );
        },
      );
      await contexte.test(
        "Même apprenant simultané : un succès, aucun doublon ni place consommée en plus",
        async () => {
          const resultats = await Promise.all(
            [1, 2, 3, 4].map(() => inscrire(doublon, apprenants[0])),
          );
          verifier.deepEqual(
            resultats.map((resultat) => resultat.statut).sort(),
            [201, 409, 409, 409],
          );
          verifier.equal(
            await Inscription.countDocuments({ seance: doublon._id }),
            1,
          );
          verifier.equal(
            (await Seance.findById(doublon._id).select("+compteurInscriptions"))
              .compteurInscriptions,
            1,
          );
          await Seance.updateOne(
            { _id: doublon._id },
            { $set: { compteurInscriptions: 0 } },
          );
          verifier.equal(
            (await inscrire(doublon, apprenants[1], "distance")).statut,
            201,
          );
          verifier.equal(
            (await Seance.findById(doublon._id).select("+compteurInscriptions"))
              .compteurInscriptions,
            2,
          );
        },
      );
      await contexte.test(
        "Présentiel, distance, compatibilité des modes et valeurs non autorisées",
        async () => {
          verifier.equal(
            (await inscrire(presentiel, apprenants[2], "presentiel")).statut,
            201,
          );
          verifier.equal(
            (await inscrire(distance, apprenants[2], "distance")).statut,
            201,
          );
          verifier.equal(
            (await inscrire(presentiel, apprenants[3], "distance")).statut,
            400,
          );
          verifier.equal(
            (await inscrire(distance, apprenants[3], "presentiel")).statut,
            400,
          );
          verifier.equal(
            (await inscrire(doublon, apprenants[3], "les_deux")).statut,
            400,
          );
          verifier.equal(
            (await inscrire(autreSeance, apprenants[3], "distance")).statut,
            201,
          );
          const inscription = await Inscription.findOne({
            apprenant: apprenants[2],
            seance: presentiel._id,
          });
          verifier.ok(inscription.dateInscription.getFullYear() > 2000);
          verifier.equal(inscription.compteurInscriptions, undefined);
        },
      );
      await contexte.test(
        "Séance passée, module ou formateur non validé et références invalides refusés",
        async () => {
          for (const champ of ["seance"])
            verifier.equal(
              (
                await envoyer("POST", "/inscriptions", {
                  apprenant: apprenants[5],
                  seance: doublon._id,
                  modeParticipation: "distance",
                  [champ]: "incorrect",
                })
              ).statut,
              400,
            );
          await Module.updateOne(
            { _id: module._id },
            { $set: { statut: "en_attente" } },
          );
          verifier.equal((await inscrire(doublon, apprenants[5])).statut, 403);
          await Module.updateOne(
            { _id: module._id },
            { $set: { statut: "valide" } },
          );
          await Formateur.updateOne(
            { _id: formateur },
            { $set: { statut: "refuse" } },
          );
          verifier.equal((await inscrire(doublon, apprenants[5])).statut, 403);
          await Formateur.updateOne(
            { _id: formateur },
            { $set: { statut: "valide" } },
          );
          const hier = new Date();
          hier.setDate(hier.getDate() - 1);
          await Seance.updateOne(
            { _id: presentiel._id },
            {
              $set: {
                date: new Date(
                  Date.UTC(hier.getFullYear(), hier.getMonth(), hier.getDate()),
                ),
              },
            },
          );
          verifier.equal(
            (await inscrire(presentiel, apprenants[5])).statut,
            403,
          );
        },
      );
      await contexte.test(
        "Inscriptions privées, prochaines séances, historique trié et contrôle du propriétaire",
        async () => {
          const resultat = await envoyer(
            "GET",
            `/inscriptions/apprenant/${apprenants[2]}`,
          );
          verifier.equal(resultat.statut, 200);
          verifier.equal(resultat.donnees.statistiques.nombreInscriptions, 2);
          const futures = await envoyer(
            "GET",
            `/inscriptions/apprenant/${apprenants[2]}?statut=a_venir`,
          );
          verifier.equal(futures.donnees.inscriptions.length, 1);
          verifier.equal(
            futures.donnees.inscriptions[0].seance._id,
            distance._id,
          );
          const historique = await envoyer(
            "GET",
            `/inscriptions/apprenant/${apprenants[2]}?statut=terminee`,
          );
          verifier.equal(historique.donnees.inscriptions.length, 1);
          verifier.equal(
            historique.donnees.inscriptions[0].seance._id,
            presentiel._id,
          );
          const id = historique.donnees.inscriptions[0]._id;
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/inscriptions/${id}?apprenant=${apprenants[2]}`,
              )
            ).donnees.seance.programme[0].elements.length,
            1,
          );
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/inscriptions/${id}?apprenant=${apprenants[5]}`,
              )
            ).statut,
            403,
          );
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/inscriptions/${id}?formateur=${autreFormateur}`,
              )
            ).statut,
            403,
          );
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/inscriptions/apprenant/${apprenants[2]}?modeParticipation=distance`,
              )
            ).donnees.inscriptions.length,
            1,
          );
        },
      );
      await contexte.test(
        "Listes formateur et administrateur avec compteurs réellement issus de MongoDB",
        async () => {
          const inscrits = await envoyer(
            "GET",
            `/inscriptions/formateur/${formateur}`,
          );
          verifier.equal(inscrits.statut, 200);
          verifier.ok(
            inscrits.donnees.every(
              (inscription) => inscription.seance.formateur._id === formateur,
            ),
          );
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/inscriptions/seance/${doublon._id}?formateur=${autreFormateur}`,
              )
            ).statut,
            403,
          );
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/inscriptions/seance/${doublon._id}?formateur=${formateur}`,
              )
            ).donnees.length,
            2,
          );
          const apprenant = await envoyer(
            "GET",
            `/apprenants/${apprenants[0]}`,
          );
          verifier.equal(apprenant.statut, 200);
          verifier.equal(
            apprenant.donnees.nombreInscriptions,
            await Inscription.countDocuments({ apprenant: apprenants[0] }),
          );
          const liste = await envoyer(
            "GET",
            `/apprenants?recherche=${prefixe}`,
          );
          verifier.equal(liste.donnees.length, 6);
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/apprenants?recherche=${compte(0).email.toUpperCase()}`,
              )
            ).donnees.length,
            1,
          );
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/inscriptions/formateur/${formateur}?seance=${doublon._id}&recherche=${prefixe}`,
              )
            ).donnees.length,
            2,
          );
        },
      );
      await contexte.test(
        "Séance réservée : suppression, capacité insuffisante, mode incompatible et contenu protégés",
        async () => {
          verifier.equal(
            (
              await envoyer(
                "DELETE",
                `/seances/${doublon._id}?formateur=${formateur}`,
              )
            ).statut,
            409,
          );
          for (const changement of [
            { nombrePlaces: 1 },
            { mode: "presentiel" },
            { tarif: 300 },
            { heureFin: "12:30" },
            { date: "2030-01-01" },
            {
              chapitres: [
                {
                  chapitre: module.chapitres[0]._id,
                  elements: [module.chapitres[0].elements[1]._id],
                },
              ],
            },
          ])
            verifier.equal(
              (
                await envoyer("PUT", `/seances/${doublon._id}`, {
                  ...informationsSeance(doublon),
                  ...changement,
                })
              ).statut,
              409,
            );
          verifier.equal(
            (
              await envoyer("PUT", `/seances/${doublon._id}`, {
                ...informationsSeance(doublon),
                nombrePlaces: 30,
                compteurInscriptions: 999,
              })
            ).statut,
            200,
          );
          verifier.equal(
            (await Seance.findById(doublon._id).select("+compteurInscriptions"))
              .compteurInscriptions,
            2,
          );
          const informations = (
            await envoyer(
              "GET",
              `/modules/${module._id}?formateur=${formateur}`,
            )
          ).donnees;
          informations.chapitres[0].elements[0].titre =
            "Modification interdite";
          verifier.equal(
            (
              await envoyer("PUT", `/modules/${module._id}`, {
                ...informations,
                formateur,
                domaine: domaines[0],
              })
            ).statut,
            409,
          );
        },
      );
    } finally {
      if (mongoose.connection.readyState === 1) {
        await Inscription.deleteMany({ apprenant: { $in: apprenants } });
        await Apprenant.deleteMany({
          _id: { $in: apprenants },
          email: { $regex: "^" + prefixe },
        });
        await Seance.deleteMany({
          _id: { $in: seances },
          formateur: { $in: formateurs },
        });
        await Module.deleteMany({
          _id: { $in: modules },
          titre: { $regex: "^" + prefixe },
        });
        await Formateur.deleteMany({
          _id: { $in: formateurs },
          email: { $regex: "^" + prefixe },
        });
        await Domaine.deleteMany({
          _id: { $in: domaines },
          nom: { $regex: "^" + prefixe },
        });
        await mongoose.disconnect();
      }
    }
  },
);
