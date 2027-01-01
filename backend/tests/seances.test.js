const { connecterBase } = require("../db");
const { fetchAuthentifie } = require("./clientAuthentifie");
// Tests réels sur le serveur et MongoDB locaux, uniquement avec nos propres fixtures.
const { test: tester } = require("node:test");
const verifier = require("node:assert/strict");
const mongoose = require("mongoose"),
  path = require("node:path");
require("dotenv").config({
  path: path.join(__dirname, "../.env"),
  quiet: true,
});
const Module = require("../models/Module"),
  Formateur = require("../models/Formateur"),
  Domaine = require("../models/Domaine"),
  Seance = require("../models/Seance");
const {
  calculerDureeSeance,
  determinerStatutSeance,
  dateHeureSeance,
} = require("../utils/seanceDates");
const adresse = "http://127.0.0.1:" + (process.env.PORT || 3001);

tester(
  "Programmation et protection des séances sur MongoDB réel",
  async (contexte) => {
    const prefixe = `test_seance_cfp_${Date.now()}_`,
      domaines = [],
      formateurs = [],
      modules = [],
      seances = [];
    let domaine,
      formateur,
      autreFormateur,
      module,
      autreModule,
      moduleEnAttente,
      seanceCreee;
    const jour = new Date();
    jour.setDate(jour.getDate() + 10);
    const dateFuture = `${jour.getFullYear()}-${String(jour.getMonth() + 1).padStart(2, "0")}-${String(jour.getDate()).padStart(2, "0")}`;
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
        motDePasse: "MotDePasseTest123!",
        domaines: [{ domaine: domaine._id, sousDomaine: "Web" }],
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
    async function creerModule(nom, proprietaire, valider = true) {
      const resultat = await envoyer("POST", "/modules", {
        titre: prefixe + nom,
        description: "Programme de test",
        domaine: domaine._id,
        sousDomaine: "Web",
        formateur: proprietaire,
        chapitres: [
          {
            titre: "Introduction",
            elements: [
              { titre: "Présentation", duree: 20 },
              { titre: "Exercice", duree: 30 },
              { titre: "Non sélectionné", duree: 15 },
            ],
          },
          {
            titre: "Pratique",
            elements: [
              { titre: "Projet", duree: 40 },
              { titre: "Autre exercice", duree: 10 },
            ],
          },
        ],
      });
      verifier.equal(resultat.statut, 201);
      if (valider)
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
    function exemple() {
      return {
        formateur,
        module: module._id,
        chapitres: [
          {
            chapitre: module.chapitres[0]._id,
            elements: [
              module.chapitres[0].elements[0]._id,
              module.chapitres[0].elements[1]._id,
            ],
          },
          {
            chapitre: module.chapitres[1]._id,
            elements: [module.chapitres[1].elements[0]._id],
          },
        ],
        date: dateFuture,
        heureDebut: "09:00",
        heureFin: "12:00",
        duree: 999,
        dureePedagogique: 999,
        statut: "terminee",
        tarif: 250,
        mode: "les_deux",
        nombrePlaces: 20,
        champInterdit: "ignoré",
      };
    }
    function detail(identifiant = seanceCreee._id, proprietaire = formateur) {
      return `/seances/${identifiant}?formateur=${proprietaire}`;
    }
    function programmeComplet(document) {
      return {
        titre: document.titre,
        description: document.description,
        formateur: document.formateur._id || document.formateur,
        domaine: document.domaine._id || document.domaine,
        sousDomaine: document.sousDomaine,
        chapitres: structuredClone(document.chapitres),
      };
    }
    try {
      await connecterBase();
      await contexte.test(
        "Vrais formateurs et modules validés, sans faux identifiant par défaut",
        async () => {
          const resultat = await envoyer("POST", "/domaines", {
            nom: prefixe + "Informatique",
            sousDomaines: ["Web"],
          });
          verifier.equal(resultat.statut, 201);
          domaine = resultat.donnees;
          formateur = await inscrire("premier");
          autreFormateur = await inscrire("second");
          module = await creerModule("JavaScript", formateur);
          autreModule = await creerModule("Autre", autreFormateur);
          moduleEnAttente = await creerModule("Attente", formateur, false);
        },
      );
      await contexte.test(
        "Création, sélection partielle de deux chapitres, durée imposée par les horaires",
        async () => {
          const resultat = await envoyer("POST", "/seances", exemple());
          verifier.equal(resultat.statut, 201, JSON.stringify(resultat));
          seanceCreee = resultat.donnees.seance;
          verifier.equal(seanceCreee.duree, 180);
          verifier.equal(seanceCreee.dureePedagogique, 90);
          verifier.equal(resultat.donnees.publication.visible, true);
          verifier.equal(
            resultat.donnees.publication.fuseau,
            "Africa/Casablanca",
          );
          verifier.ok(
            resultat.donnees.message.includes("publiée automatiquement"),
          );
          verifier.equal(seanceCreee.statut, "a_venir");
          verifier.equal(seanceCreee.programme.length, 2);
          verifier.equal(seanceCreee.programme[0].elements.length, 2);
          verifier.equal(seanceCreee.programme[1].elements.length, 1);
          verifier.equal(seanceCreee.module.chapitres, undefined);
          verifier.equal(seanceCreee.champInterdit, undefined);
          verifier.deepEqual(Object.keys(seanceCreee.formateur).sort(), [
            "_id",
            "nom",
            "prenom",
          ]);
          const document = await Seance.collection.findOne({
            _id: new mongoose.Types.ObjectId(seanceCreee._id),
          });
          verifier.equal(document.statut, undefined);
          verifier.equal(document.dureePedagogique, undefined);
          verifier.equal(document.programme, undefined);
          verifier.deepEqual(Object.keys(document.chapitres[0]).sort(), [
            "chapitre",
            "elements",
          ]);
          verifier.equal(document.chapitres[0].titre, undefined);
        },
      );
      await contexte.test(
        "13:00 à 13:30 : 30 minutes programmées et durée pédagogique indépendante",
        async () => {
          const resultat = await envoyer("POST", "/seances", {
            ...exemple(),
            heureDebut: "13:00",
            heureFin: "13:30",
          });
          verifier.equal(resultat.statut, 201, JSON.stringify(resultat));
          const seance = resultat.donnees.seance;
          verifier.equal(seance.heureDebut, "13:00");
          verifier.equal(seance.heureFin, "13:30");
          verifier.equal(seance.duree, 30);
          verifier.equal(seance.dureePedagogique, 90);
          const document = await Seance.findById(seance._id);
          verifier.equal(document.duree, 30);
          // Retirer seulement cette fixture pour conserver les créneaux des autres tests.
          verifier.equal(
            (await envoyer("DELETE", detail(seance._id))).statut,
            200,
          );
        },
      );
      await contexte.test(
        "Programmation acceptée avec une date passée ou un début déjà atteint aujourd'hui",
        async () => {
          const maintenant = new Date();
          const aujourdHui = `${maintenant.getFullYear()}-${String(maintenant.getMonth() + 1).padStart(2, "0")}-${String(maintenant.getDate()).padStart(2, "0")}`;
          for (const horaires of [
            { date: "2000-01-01", heureDebut: "13:00", heureFin: "13:30" },
            { date: aujourdHui, heureDebut: "00:00", heureFin: "23:59" },
          ]) {
            const resultat = await envoyer("POST", "/seances", {
              ...exemple(),
              ...horaires,
            });
            verifier.equal(resultat.statut, 201, JSON.stringify(resultat));
            const seance = resultat.donnees.seance;
            verifier.equal(seance.heureDebut, horaires.heureDebut);
            verifier.equal(seance.heureFin, horaires.heureFin);
            verifier.equal(seance.statut, determinerStatutSeance(seance));
            verifier.equal(resultat.donnees.publication.visible, false);
            verifier.ok(
              resultat.donnees.message.includes("n'est pas proposée"),
            );
            verifier.ok(await Seance.exists({ _id: seance._id }));
            // Cette fixture passée est retirée directement de la base de test isolée.
            await Seance.deleteOne({ _id: seance._id, formateur });
          }
        },
      );
      await contexte.test(
        "Dates, fuseau du centre, calculs et bornes des statuts temporels",
        async () => {
          verifier.equal(calculerDureeSeance("09:00", "12:00"), 180);
          verifier.equal(calculerDureeSeance("13:00", "13:30"), 30);
          const debut = dateHeureSeance(seanceCreee.date, "09:00"),
            fin = dateHeureSeance(seanceCreee.date, "12:00");
          verifier.equal(
            determinerStatutSeance(seanceCreee, new Date(debut.getTime() - 1)),
            "a_venir",
          );
          verifier.equal(
            determinerStatutSeance(seanceCreee, debut),
            "en_cours",
          );
          verifier.equal(
            determinerStatutSeance(seanceCreee, new Date(fin.getTime() - 1)),
            "en_cours",
          );
          verifier.equal(determinerStatutSeance(seanceCreee, fin), "terminee");
          verifier.equal(
            new Intl.DateTimeFormat("fr-FR", {
              hour: "2-digit",
              minute: "2-digit",
              timeZone: "Africa/Casablanca",
            }).format(debut),
            "09:00",
          );
          for (const date of [
            "2027-02-30",
            "2027-13-01",
            "09/01/2027",
            "2027-01-09T00:00:00Z",
            "",
            null,
          ])
            verifier.equal(
              (await envoyer("POST", "/seances", { ...exemple(), date }))
                .statut,
              400,
            );
          for (const [heureDebut, heureFin] of [
            ["9:00", "12:00"],
            ["24:00", "25:00"],
            ["09:60", "12:00"],
            ["09:00", "09:00"],
            ["12:00", "09:00"],
            ["23:00", "01:00"],
            ["13:00", "01:30"],
            ["13:00", "1:30 PM"],
            [null, "12:00"],
          ])
            verifier.equal(
              (
                await envoyer("POST", "/seances", {
                  ...exemple(),
                  heureDebut,
                  heureFin,
                })
              ).statut,
              400,
            );
        },
      );
      await contexte.test(
        "Refus des tarifs, modes et places invalides",
        async () => {
          for (const [champ, valeurs] of [
            ["tarif", [-1, "250", null, {}]],
            ["nombrePlaces", [0, -1, 1.5, "20", null]],
            ["mode", ["hybride", "invalide", null, []]],
          ])
            for (const valeur of valeurs)
              verifier.equal(
                (
                  await envoyer("POST", "/seances", {
                    ...exemple(),
                    [champ]: valeur,
                  })
                ).statut,
                400,
              );
        },
      );
      await contexte.test(
        "Module validé, propriétaire et formateur validé obligatoires",
        async () => {
          verifier.equal(
            (
              await envoyer("POST", "/seances", {
                ...exemple(),
                module: moduleEnAttente._id,
              })
            ).statut,
            403,
          );
          verifier.equal(
            (
              await envoyer("POST", "/seances", {
                ...exemple(),
                module: autreModule._id,
              })
            ).statut,
            403,
          );
          for (const champ of ["module"]) {
            verifier.equal(
              (
                await envoyer("POST", "/seances", {
                  ...exemple(),
                  [champ]: "invalide",
                })
              ).statut,
              400,
            );
            verifier.equal(
              (
                await envoyer("POST", "/seances", {
                  ...exemple(),
                  [champ]: new mongoose.Types.ObjectId().toString(),
                })
              ).statut,
              404,
            );
          }
          await Formateur.updateOne(
            { _id: formateur },
            { $set: { statut: "en_attente" } },
          );
          try {
            verifier.equal(
              (await envoyer("POST", "/seances", exemple())).statut,
              401,
            );
          } finally {
            await Formateur.updateOne(
              { _id: formateur },
              { $set: { statut: "valide" } },
            );
          }
        },
      );
      await contexte.test(
        "Sélections non vides, identifiants valides et liens chapitre/élément exacts sans doublons",
        async () => {
          const selection = exemple().chapitres[0];
          for (const chapitres of [
            [],
            {},
            [null],
            [{ ...selection, elements: [] }],
            [{ ...selection, elements: "texte" }],
            [{ chapitre: "invalide", elements: selection.elements }],
            [
              {
                chapitre: autreModule.chapitres[0]._id,
                elements: selection.elements,
              },
            ],
            [{ ...selection, elements: [module.chapitres[1].elements[0]._id] }],
            [selection, selection],
            [
              {
                ...selection,
                elements: [selection.elements[0], selection.elements[0]],
              },
            ],
            [{ ...selection, elements: ["incorrect"] }],
          ])
            verifier.equal(
              (await envoyer("POST", "/seances", { ...exemple(), chapitres }))
                .statut,
              400,
            );
        },
      );
      await contexte.test(
        "Conflits horaires, créneaux adjacents autorisés et conflits simultanés",
        async () => {
          for (const [heureDebut, heureFin] of [
            ["11:00", "13:00"],
            ["08:00", "10:00"],
            ["09:30", "10:00"],
            ["08:00", "13:00"],
          ])
            verifier.equal(
              (
                await envoyer("POST", "/seances", {
                  ...exemple(),
                  heureDebut,
                  heureFin,
                })
              ).statut,
              409,
            );
          verifier.equal(
            (
              await envoyer("POST", "/seances", {
                ...exemple(),
                heureDebut: "12:00",
                heureFin: "13:00",
                tarif: 0,
                mode: "distance",
              })
            ).statut,
            201,
          );
          const resultats = await Promise.all(
            [1, 2].map(() =>
              envoyer("POST", "/seances", {
                ...exemple(),
                heureDebut: "15:00",
                heureFin: "16:00",
              }),
            ),
          );
          verifier.deepEqual(
            resultats.map((resultat) => resultat.statut).sort(),
            [201, 409],
          );
        },
      );
      await contexte.test(
        "Liste privée, filtres MongoDB et statut, consultation du programme sélectionné",
        async () => {
          const liste = (
            await envoyer("GET", `/seances?formateur=${formateur}`)
          ).donnees;
          verifier.equal(liste.length, 3);
          for (const suffixe of [
            "&recherche=JavaScript",
            "&date=" + dateFuture,
            "&statut=a_venir",
          ])
            verifier.equal(
              (
                await envoyer(
                  "GET",
                  `/seances?formateur=${formateur}${suffixe}`,
                )
              ).donnees.length,
              3,
            );
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/seances?formateur=${formateur}&mode=distance`,
              )
            ).donnees.length,
            1,
          );
          verifier.deepEqual(
            (
              await envoyer(
                "GET",
                `/seances?formateur=${formateur}&recherche=${prefixe}.*`,
              )
            ).donnees,
            [],
          );
          verifier.deepEqual(
            (await envoyer("GET", `/seances?formateur=${autreFormateur}`))
              .donnees,
            [],
          );
          const detailSeance = await envoyer("GET", detail());
          verifier.equal(detailSeance.statut, 200);
          verifier.equal(
            detailSeance.donnees.programme[1].elements[0].titre,
            "Projet",
          );
          for (const methode of ["GET", "PUT", "DELETE"])
            verifier.equal(
              (
                await envoyer(
                  methode,
                  detail(seanceCreee._id, autreFormateur),
                  methode === "PUT"
                    ? { ...exemple(), formateur: autreFormateur }
                    : undefined,
                )
              ).statut,
              403,
            );
          verifier.equal(
            (await envoyer("GET", detail("incorrect"))).statut,
            400,
          );
          verifier.equal(
            (
              await envoyer(
                "GET",
                detail(new mongoose.Types.ObjectId().toString()),
              )
            ).statut,
            404,
          );
          for (const suffixe of [
            "statut=invalide",
            "date=incorrect",
            "mode=hybride",
            "recherche=a&recherche=b",
          ])
            verifier.equal(
              (
                await envoyer(
                  "GET",
                  `/seances?formateur=${formateur}&${suffixe}`,
                )
              ).statut,
              400,
            );
        },
      );
      await contexte.test(
        "Modification future, recalcul, auto-exclusion du conflit et protection du module",
        async () => {
          const resultat = await envoyer("PUT", `/seances/${seanceCreee._id}`, {
            ...exemple(),
            heureDebut: "09:00",
            heureFin: "11:30",
          });
          verifier.equal(resultat.statut, 200);
          verifier.equal(resultat.donnees.seance.duree, 150);
          verifier.equal(
            (
              await envoyer("PUT", `/seances/${seanceCreee._id}`, {
                ...exemple(),
                heureDebut: "12:30",
                heureFin: "13:30",
              })
            ).statut,
            409,
          );
          verifier.equal(
            (
              await envoyer(
                "DELETE",
                `/modules/${module._id}?formateur=${formateur}`,
              )
            ).statut,
            409,
          );
          for (const changer of [
            (donnees) => donnees.chapitres.shift(),
            (donnees) => donnees.chapitres[0].elements.shift(),
          ]) {
            const donnees = programmeComplet(module);
            changer(donnees);
            verifier.equal(
              (await envoyer("PUT", `/modules/${module._id}`, donnees)).statut,
              409,
            );
          }
          const donnees = programmeComplet(module);
          donnees.chapitres[0].elements[0].titre = "Présentation révisée";
          verifier.equal(
            (await envoyer("PUT", `/modules/${module._id}`, donnees)).statut,
            200,
          );
          verifier.equal(
            (await envoyer("GET", `/modules/valides`)).donnees.some(
              (document) => document._id === module._id,
            ),
            false,
          );
          verifier.equal(
            (await envoyer("PUT", `/seances/${seanceCreee._id}`, exemple()))
              .statut,
            403,
          );
          verifier.equal(
            (
              await envoyer("PATCH", `/modules/${module._id}/statut`, {
                statut: "valide",
              })
            ).statut,
            200,
          );
        },
      );
      await contexte.test(
        "Séances commencées/terminées : statut calculé, aucune modification/suppression ni altération du contenu utilisé",
        async () => {
          const existante = await Seance.findById(seanceCreee._id);
          const hier = new Date();
          hier.setDate(hier.getDate() - 1);
          const jourPasse = new Date(
            Date.UTC(hier.getFullYear(), hier.getMonth(), hier.getDate()),
          );
          const fixture = await Seance.create({
            ...existante.toObject(),
            _id: new mongoose.Types.ObjectId(),
            date: jourPasse,
          });
          seances.push(String(fixture._id));
          verifier.equal(
            (await envoyer("GET", detail(fixture._id))).donnees.statut,
            "terminee",
          );
          verifier.equal(
            (await envoyer("PUT", `/seances/${fixture._id}`, exemple())).statut,
            403,
          );
          verifier.equal(
            (await envoyer("DELETE", detail(fixture._id))).statut,
            403,
          );
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/seances?formateur=${formateur}&statut=terminee`,
              )
            ).donnees.length,
            1,
          );
          const moduleActuel = (
            await envoyer(
              "GET",
              `/modules/${module._id}?formateur=${formateur}`,
            )
          ).donnees;
          for (const changer of [
            (donnees) => (donnees.titre += "modifié"),
            (donnees) => (donnees.chapitres[0].titre += "modifié"),
            (donnees) => (donnees.chapitres[0].elements[0].titre += "modifié"),
            (donnees) => (donnees.chapitres[0].elements[0].duree += 1),
          ]) {
            const donnees = programmeComplet(moduleActuel);
            changer(donnees);
            verifier.equal(
              (await envoyer("PUT", `/modules/${module._id}`, donnees)).statut,
              409,
            );
          }
          const donnees = programmeComplet(moduleActuel);
          donnees.chapitres[0].elements[2].titre =
            "Contenu non utilisé modifiable";
          verifier.equal(
            (await envoyer("PUT", `/modules/${module._id}`, donnees)).statut,
            200,
          );
          await envoyer("PATCH", `/modules/${module._id}/statut`, {
            statut: "valide",
          });
          const aujourdHui = new Date();
          const maintenant =
            aujourdHui.getHours() * 60 + aujourdHui.getMinutes();
          if (maintenant > 0 && maintenant < 1439) {
            const heure = (minutes) =>
              `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
            const enCours = await Seance.create({
              ...existante.toObject(),
              _id: new mongoose.Types.ObjectId(),
              date: new Date(
                Date.UTC(
                  aujourdHui.getFullYear(),
                  aujourdHui.getMonth(),
                  aujourdHui.getDate(),
                ),
              ),
              heureDebut: heure(maintenant - 1),
              heureFin: heure(maintenant + 1),
            });
            seances.push(String(enCours._id));
            verifier.equal(
              (await envoyer("GET", detail(enCours._id))).donnees.statut,
              "en_cours",
            );
            verifier.equal(
              (await envoyer("DELETE", detail(enCours._id))).statut,
              403,
            );
          }
        },
      );
      await contexte.test(
        "Suppression d'une séance à venir et absence de suppression en cascade",
        async () => {
          verifier.equal((await envoyer("DELETE", detail())).statut, 200);
          verifier.equal((await envoyer("GET", detail())).statut, 404);
          verifier.equal(
            (
              await envoyer(
                "DELETE",
                `/modules/${module._id}?formateur=${formateur}`,
              )
            ).statut,
            409,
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
