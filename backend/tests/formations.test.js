const { connecterBase } = require("../db");
const { fetchAuthentifie } = require("./clientAuthentifie");
// Routes publiques testées sur le vrai serveur et MongoDB, sans données simulées.
const { test: tester } = require("node:test");
const verifier = require("node:assert/strict");
const mongoose = require("mongoose"),
  path = require("node:path");
require("dotenv").config({
  path: path.join(__dirname, "../.env"),
  quiet: true,
});
const Module = require("../models/Module"),
  Seance = require("../models/Seance"),
  Formateur = require("../models/Formateur"),
  Domaine = require("../models/Domaine");
const { dateHeureSeance } = require("../utils/seanceDates");
const adresse = "http://127.0.0.1:" + (process.env.PORT || 3001);

tester(
  "Consultation et filtres publics des formations sur MongoDB réel",
  async (contexte) => {
    const prefixe = `test_formation_cfp_${Date.now()}_`,
      domaines = [],
      formateurs = [],
      modules = [],
      seances = [];
    let domaine,
      autreDomaine,
      formateur,
      autreFormateur,
      sansSeance,
      module,
      autreModule,
      seanceA,
      seanceB,
      seanceDouble;
    const jour = new Date();
    jour.setDate(jour.getDate() + 10);
    const dateA = new Date(
      Date.UTC(jour.getFullYear(), jour.getMonth(), jour.getDate()),
    )
      .toISOString()
      .slice(0, 10);
    jour.setDate(jour.getDate() + 1);
    const dateB = new Date(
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
      if (methode === "GET" && chemin.startsWith("/formations"))
        verifier.equal(reponse.headers.get("cache-control"), "no-store");
      const resultat = {
        statut: reponse.status,
        donnees: await reponse.json(),
      };
      if (methode === "POST" && resultat.statut === 201) {
        if (chemin === "/domaines") domaines.push(resultat.donnees._id);
        if (chemin === "/formateurs/inscription")
          formateurs.push(resultat.donnees.formateur._id);
        if (chemin === "/modules") modules.push(resultat.donnees.module._id);
        if (chemin === "/seances") seances.push(resultat.donnees.seance._id);
      }
      return resultat;
    }
    async function inscrire(nom) {
      const resultat = await envoyer("POST", "/formateurs/inscription", {
        nom: prefixe + nom,
        prenom: "Test",
        email: `${prefixe}${nom}@example.com`,
        telephone: "0612345678",
        motDePasse: "Test_CFP_2027!",
        qualifications: ["Master test"],
        experiences: ["Expérience test"],
        domaines: [
          { domaine: domaine._id, sousDomaine: "Web" },
          { domaine: autreDomaine._id, sousDomaine: "Analyse" },
        ],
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
    async function creerModule(
      nom,
      proprietaire,
      domaineModule = domaine._id,
      sousDomaine = "Web",
    ) {
      const resultat = await envoyer("POST", "/modules", {
        titre: prefixe + nom,
        description: prefixe + "Description pédagogique",
        formateur: proprietaire,
        domaine: domaineModule,
        sousDomaine,
        chapitres: [
          {
            titre: "Introduction",
            elements: [
              { titre: "Présentation", duree: 20 },
              { titre: "Non sélectionné", duree: 30 },
            ],
          },
          { titre: "Pratique", elements: [{ titre: "Projet", duree: 40 }] },
        ],
      });
      verifier.equal(resultat.statut, 201);
      const module = resultat.donnees.module;
      verifier.equal(
        (
          await envoyer("PATCH", `/modules/${module._id}/statut`, {
            statut: "valide",
          })
        ).statut,
        200,
      );
      return module;
    }
    async function programmer(
      module,
      proprietaire,
      date,
      heureDebut,
      heureFin,
      tarif,
      mode,
    ) {
      const resultat = await envoyer("POST", "/seances", {
        formateur: proprietaire,
        module: module._id,
        chapitres: [
          {
            chapitre: module.chapitres[0]._id,
            elements: [module.chapitres[0].elements[0]._id],
          },
        ],
        date,
        heureDebut,
        heureFin,
        tarif,
        mode,
        nombrePlaces: 20,
      });
      verifier.equal(resultat.statut, 201);
      return resultat.donnees.seance;
    }
    async function catalogue(filtres = {}) {
      const resultat = await envoyer(
        "GET",
        `/formations?${new URLSearchParams({ recherche: prefixe, ...filtres })}`,
      );
      verifier.equal(resultat.statut, 200, JSON.stringify(resultat));
      return resultat.donnees;
    }
    function verifierPrive(valeur) {
      if (!valeur || typeof valeur !== "object") return;
      for (const [cle, contenu] of Object.entries(valeur)) {
        verifier.equal(
          [
            "motDePasse",
            "email",
            "telephone",
            "motifRefus",
            "statut",
            "__v",
            "placesRestantes",
          ].includes(cle),
          false,
          "Champ privé : " + cle,
        );
        verifierPrive(contenu);
      }
    }
    async function fixtureDirecte(donnees) {
      const document = await Seance.create(donnees);
      seances.push(String(document._id));
      return document;
    }
    try {
      await connecterBase();
      await contexte.test(
        "Ressources réelles : deux modules, trois formateurs et séances distinctes",
        async () => {
          domaine = (
            await envoyer("POST", "/domaines", {
              nom: prefixe + "Informatique",
              sousDomaines: ["Web"],
            })
          ).donnees;
          autreDomaine = (
            await envoyer("POST", "/domaines", {
              nom: prefixe + "Science",
              sousDomaines: ["Analyse"],
            })
          ).donnees;
          formateur = await inscrire("premier");
          autreFormateur = await inscrire("second");
          sansSeance = await inscrire("sansseance");
          module = await creerModule("JavaScript", formateur);
          autreModule = await creerModule(
            "Python",
            autreFormateur,
            autreDomaine._id,
            "Analyse",
          );
          seanceA = await programmer(
            module,
            formateur,
            dateA,
            "09:00",
            "10:00",
            100,
            "presentiel",
          );
          seanceB = await programmer(
            module,
            formateur,
            dateB,
            "09:00",
            "10:00",
            500,
            "distance",
          );
          seanceDouble = await programmer(
            autreModule,
            autreFormateur,
            dateA,
            "11:00",
            "13:00",
            250,
            "les_deux",
          );
        },
      );
      await contexte.test(
        "Catalogue réel groupé par module, virtuals et projections publiques",
        async () => {
          const formations = await catalogue();
          verifier.equal(formations.length, 2);
          const formation = formations.find(
            (formation) => formation._id === module._id,
          );
          verifier.equal(formation.seances.length, 2);
          verifier.equal(formation.dureeTotale, 90);
          verifier.equal(formation.chapitres, undefined);
          verifier.equal(formation.seances[0].nombrePlaces, 20);
          verifier.equal(formation.formateur.photo, "");
          verifierPrive(formations);
          verifier.equal(
            (
              await mongoose.connection.db
                .listCollections({ name: "formations" })
                .toArray()
            ).length,
            0,
          );
        },
      );
      await contexte.test(
        "Recherche littérale insensible à la casse par titre, description, domaine et sous-domaine",
        async () => {
          verifier.equal(
            (await catalogue({ recherche: prefixe + "javascript" })).length,
            1,
          );
          verifier.equal(
            (await catalogue({ recherche: prefixe + "Description" })).length,
            2,
          );
          verifier.equal(
            (await catalogue({ recherche: domaine.nom.toUpperCase() })).length,
            1,
          );
          const resultat = await catalogue({
            recherche: "Analyse",
            formateur: autreFormateur,
          });
          verifier.equal(resultat.length, 1);
          verifier.deepEqual(
            await catalogue({ recherche: prefixe + ".*" }),
            [],
          );
        },
      );
      await contexte.test(
        "Filtres domaine, sous-domaine, formateur et modes incluant les_deux",
        async () => {
          verifier.deepEqual(
            (await catalogue({ domaine: domaine._id, sousDomaine: "Web" })).map(
              (formation) => formation._id,
            ),
            [module._id],
          );
          verifier.deepEqual(
            (await catalogue({ formateur: autreFormateur })).map(
              (formation) => formation._id,
            ),
            [autreModule._id],
          );
          for (const mode of ["presentiel", "distance"]) {
            const formations = await catalogue({ mode });
            verifier.equal(formations.length, 2);
            const formation = formations.find(
              (formation) => formation._id === module._id,
            );
            verifier.equal(formation.seances.length, 1);
            verifier.equal(formation.seances[0].mode, mode);
          }
          const doubles = await catalogue({ mode: "les_deux" });
          verifier.equal(doubles.length, 1);
          verifier.equal(doubles[0]._id, autreModule._id);
        },
      );
      await contexte.test(
        "Tarifs et dates inclusifs, combinaisons correspondant à une même séance",
        async () => {
          const resultat = await catalogue({
            tarifMin: "100",
            tarifMax: "100",
            dateDebut: dateA,
            dateFin: dateA,
            mode: "presentiel",
            formateur,
          });
          verifier.equal(resultat.length, 1);
          verifier.deepEqual(
            resultat[0].seances.map((seance) => seance._id),
            [seanceA._id],
          );
          verifier.deepEqual(
            await catalogue({ tarifMax: "150", mode: "distance", formateur }),
            [],
          );
          verifier.deepEqual(
            await catalogue({ tarifMax: "150", dateDebut: dateB, formateur }),
            [],
          );
          verifier.deepEqual(
            await catalogue({ dateFin: dateA, mode: "distance", formateur }),
            [],
          );
          const dateEtTarif = await catalogue({
            tarifMin: "250",
            tarifMax: "500",
            dateDebut: dateB,
            dateFin: dateB,
          });
          verifier.equal(dateEtTarif.length, 1);
          verifier.equal(dateEtTarif[0].seances[0]._id, seanceB._id);
        },
      );
      await contexte.test(
        "Filtres invalides, identifiants, domaine absent, dates et tarifs incohérents",
        async () => {
          for (const filtres of [
            { domaine: "incorrect" },
            { domaine: new mongoose.Types.ObjectId().toString() },
            { domaine: domaine._id, sousDomaine: "Analyse" },
            { sousDomaine: "introuvable" },
            { formateur: "incorrect" },
            { mode: "hybride" },
            { tarifMin: "-1" },
            { tarifMax: "Infinity" },
            { tarifMin: "abc" },
            { tarifMin: "500", tarifMax: "100" },
            { dateDebut: "2027-02-30" },
            { dateDebut: dateB, dateFin: dateA },
          ])
            verifier.equal(
              (
                await envoyer(
                  "GET",
                  `/formations?${new URLSearchParams(filtres)}`,
                )
              ).statut,
              400,
              JSON.stringify(filtres),
            );
          verifier.equal(
            (await envoyer("GET", "/formations?recherche=a&recherche=b"))
              .statut,
            400,
          );
          verifier.deepEqual(
            await catalogue({ recherche: prefixe + "introuvable" }),
            [],
          );
          verifier.equal(
            (await envoyer("GET", "/formations/incorrect")).statut,
            400,
          );
          verifier.equal(
            (await envoyer("GET", "/formations/seances/incorrect")).statut,
            400,
          );
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/formations/${new mongoose.Types.ObjectId()}`,
              )
            ).statut,
            404,
          );
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/formations/seances/${new mongoose.Types.ObjectId()}`,
              )
            ).statut,
            404,
          );
        },
      );
      await contexte.test(
        "Détail complet de la formation et détail limité au programme sélectionné de la séance",
        async () => {
          const formation = await envoyer("GET", `/formations/${module._id}`);
          verifier.equal(formation.statut, 200);
          verifier.equal(formation.donnees.chapitres.length, 2);
          verifier.equal(formation.donnees.chapitres[0].elements.length, 2);
          verifier.equal(formation.donnees.chapitres[0].dureeTotale, 50);
          verifier.equal(formation.donnees.dureeTotale, 90);
          verifier.deepEqual(formation.donnees.formateur.qualifications, [
            "Master test",
          ]);
          verifier.equal(formation.donnees.formateur.domaines.length, 2);
          verifierPrive(formation.donnees);
          const seance = await envoyer(
            "GET",
            `/formations/seances/${seanceA._id}`,
          );
          verifier.equal(seance.statut, 200);
          verifier.equal(seance.donnees.programme.length, 1);
          verifier.equal(seance.donnees.programme[0].elements.length, 1);
          verifier.equal(seance.donnees.dureePedagogique, 20);
          verifier.equal(seance.donnees.duree, 60);
          verifier.equal(seance.donnees.module.chapitres, undefined);
          verifierPrive(seance.donnees);
        },
      );
      await contexte.test(
        "Formateurs disponibles sans doublons et sans profils dépourvus de module validé",
        async () => {
          const resultat = await envoyer("GET", "/formations/formateurs");
          verifier.equal(resultat.statut, 200);
          verifierPrive(resultat.donnees);
          const identifiants = resultat.donnees
            .filter((profil) => formateurs.includes(profil._id))
            .map((profil) => profil._id)
            .sort();
          verifier.deepEqual(identifiants, [formateur, autreFormateur].sort());
          verifier.equal(identifiants.includes(sansSeance), false);
        },
      );
      await contexte.test(
        "Séances passées et en cours exclues, références invalides ou propriétaire incohérent masqués",
        async () => {
          const base = await Seance.findById(seanceA._id).lean();
          delete base._id;
          const hier = new Date();
          hier.setDate(hier.getDate() - 1);
          const ancienne = await fixtureDirecte({
            ...base,
            date: new Date(
              Date.UTC(hier.getFullYear(), hier.getMonth(), hier.getDate()),
            ),
          });
          const invalide = await fixtureDirecte({
            ...base,
            chapitres: [
              {
                chapitre: new mongoose.Types.ObjectId(),
                elements: [module.chapitres[0].elements[0]._id],
              },
            ],
          });
          const elementInvalide = await fixtureDirecte({
            ...base,
            chapitres: [
              {
                chapitre: module.chapitres[0]._id,
                elements: [module.chapitres[1].elements[0]._id],
              },
            ],
          });
          const proprietaire = await fixtureDirecte({
            ...base,
            formateur: autreFormateur,
          });
          for (const seance of [
            ancienne,
            invalide,
            elementInvalide,
            proprietaire,
          ])
            verifier.equal(
              (await envoyer("GET", `/formations/seances/${seance._id}`))
                .statut,
              404,
            );
          const formations = await catalogue({ formateur });
          verifier.equal(formations[0].seances.length, 2);
          await Seance.deleteMany({
            _id: { $in: [invalide._id, elementInvalide._id, proprietaire._id] },
            formateur: { $in: formateurs },
          });
          const maintenant = new Date(),
            minutes = maintenant.getHours() * 60 + maintenant.getMinutes();
          if (minutes > 0 && minutes < 1439) {
            const heure = (valeur) =>
              `${String(Math.floor(valeur / 60)).padStart(2, "0")}:${String(valeur % 60).padStart(2, "0")}`;
            const enCours = await fixtureDirecte({
              ...base,
              date: new Date(
                Date.UTC(
                  maintenant.getFullYear(),
                  maintenant.getMonth(),
                  maintenant.getDate(),
                ),
              ),
              heureDebut: heure(minutes - 1),
              heureFin: heure(minutes + 1),
            });
            verifier.ok(
              dateHeureSeance(enCours.date, enCours.heureDebut) <= maintenant,
            );
            verifier.equal(
              (await envoyer("GET", `/formations/seances/${enCours._id}`))
                .statut,
              404,
            );
          }
        },
      );
      await contexte.test(
        "Formateur non validé, module en attente/refusé ou références disparues exclus à chaque consultation",
        async () => {
          for (const statut of ["en_attente", "refuse"]) {
            await Formateur.updateOne({ _id: formateur }, { $set: { statut } });
            verifier.deepEqual(await catalogue({ formateur }), []);
            verifier.equal(
              (await envoyer("GET", `/formations/${module._id}`)).statut,
              404,
            );
            verifier.equal(
              (await envoyer("GET", `/formations/seances/${seanceA._id}`))
                .statut,
              404,
            );
          }
          await Formateur.updateOne(
            { _id: formateur },
            { $set: { statut: "valide" } },
          );
          for (const statut of ["en_attente", "refuse"]) {
            await Module.updateOne(
              { _id: module._id },
              {
                $set: {
                  statut,
                  motifRefus: statut === "refuse" ? "Test refus" : "",
                },
              },
            );
            verifier.deepEqual(await catalogue({ formateur }), []);
            verifier.equal(
              (await envoyer("GET", `/formations/${module._id}`)).statut,
              404,
            );
          }
          await Module.updateOne(
            { _id: module._id },
            { $set: { statut: "valide", motifRefus: "" } },
          );
        },
      );
      await contexte.test(
        "Modification d'un module : disparition puis nouvelle validation et réapparition",
        async () => {
          const informations = (
            await envoyer(
              "GET",
              `/modules/${module._id}?formateur=${formateur}`,
            )
          ).donnees;
          informations.chapitres[0].elements[1].titre =
            "Contenu non sélectionné corrigé";
          const resultat = await envoyer("PUT", `/modules/${module._id}`, {
            ...informations,
            formateur,
            domaine: domaine._id,
          });
          verifier.equal(resultat.statut, 200);
          verifier.deepEqual(await catalogue({ formateur }), []);
          verifier.equal(
            (await envoyer("GET", `/formations/seances/${seanceA._id}`)).statut,
            404,
          );
          verifier.equal(
            (
              await envoyer("PATCH", `/modules/${module._id}/statut`, {
                statut: "valide",
              })
            ).statut,
            200,
          );
          verifier.equal((await catalogue({ formateur })).length, 1);
          verifier.equal(
            (await envoyer("GET", `/formations/${module._id}`)).statut,
            200,
          );
        },
      );
      await contexte.test(
        "Module sans séance visible ; références orphelines exclues",
        async () => {
          const seul = await creerModule("Sansséance", sansSeance);
          const detail = await envoyer("GET", `/formations/${seul._id}`);
          verifier.equal(detail.statut, 200);
          verifier.deepEqual(detail.donnees.seances, []);
          verifier.equal(detail.donnees.chapitres.length, 2);
          verifier.equal(detail.donnees.dureeTotale, 90);
          verifier.equal(detail.donnees.formateur._id, sansSeance);
          verifier.equal(
            (await catalogue({ formateur: sansSeance })).length,
            1,
          );
          verifier.deepEqual(
            await catalogue({ formateur: sansSeance, mode: "distance" }),
            [],
          );
          await programmer(
            seul,
            sansSeance,
            "2000-01-01",
            "13:00",
            "13:30",
            100,
            "distance",
          );
          const apres = await envoyer("GET", `/formations/${seul._id}`);
          verifier.equal(apres.statut, 200);
          verifier.deepEqual(apres.donnees.seances, []);
          verifier.equal(
            (await catalogue({ formateur: sansSeance })).length,
            1,
          );
          const future = await programmer(
            seul,
            sansSeance,
            dateA,
            "13:00",
            "13:30",
            100,
            "distance",
          );
          verifier.equal(
            (await envoyer("GET", `/formations/${seul._id}`)).donnees.seances
              .length,
            1,
          );
          await Seance.updateOne(
            { _id: future._id },
            { $set: { annulee: true } },
          );
          verifier.equal(
            (await envoyer("GET", `/formations/seances/${future._id}`)).statut,
            404,
          );
          verifier.deepEqual(
            (await envoyer("GET", `/formations/${seul._id}`)).donnees.seances,
            [],
          );
          verifier.equal(
            (await catalogue({ formateur: sansSeance })).length,
            1,
          );
          const formateurAvant = await Formateur.findById(formateur)
            .select("+motDePasse")
            .lean();
          await Formateur.collection.deleteOne({ _id: formateurAvant._id });
          try {
            verifier.equal(
              (await envoyer("GET", `/formations/${module._id}`)).statut,
              404,
            );
          } finally {
            await Formateur.collection.insertOne(formateurAvant);
          }
          const reference = new mongoose.Types.ObjectId();
          const orpheline = await fixtureDirecte({
            formateur,
            module: reference,
            chapitres: [
              {
                chapitre: new mongoose.Types.ObjectId(),
                elements: [new mongoose.Types.ObjectId()],
              },
            ],
            date: dateA,
            heureDebut: "14:00",
            heureFin: "15:00",
            tarif: 1,
            mode: "distance",
            nombrePlaces: 1,
          });
          verifier.equal(
            (await envoyer("GET", `/formations/seances/${orpheline._id}`))
              .statut,
            404,
          );
        },
      );
    } finally {
      if (mongoose.connection.readyState === 1) {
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
