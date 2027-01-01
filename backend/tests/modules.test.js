const { connecterBase } = require("../db");
const { fetchAuthentifie } = require("./clientAuthentifie");
// Tests d'intégration sur le serveur et MongoDB locaux réels, sans simulation.
const { test: tester } = require("node:test");
const verifier = require("node:assert/strict");
const mongoose = require("mongoose");
const path = require("node:path");
require("dotenv").config({
  path: path.join(__dirname, "../.env"),
  quiet: true,
});
const Module = require("../models/Module");
const Formateur = require("../models/Formateur");
const Domaine = require("../models/Domaine");
const adresse = "http://127.0.0.1:" + (process.env.PORT || 3001);

tester("Gestion des modules imbriqués sur MongoDB réel", async (contexte) => {
  const prefixe = `test_module_cfp_${Date.now()}_`;
  const domaines = [],
    formateurs = [],
    modules = [];
  let domaine,
    autreDomaine,
    formateur,
    autreFormateur,
    nonValide,
    refuse,
    moduleCree;
  async function envoyer(methode, chemin, donnees) {
    const reponse = await fetchAuthentifie(adresse + chemin, {
      method: methode,
      headers: { "Content-Type": "application/json" },
      body: donnees === undefined ? undefined : JSON.stringify(donnees),
    });
    const resultat = { statut: reponse.status, donnees: await reponse.json() };
    if (reponse.status === 201 && methode === "POST") {
      if (chemin === "/domaines") domaines.push(resultat.donnees._id);
      if (chemin === "/formateurs/inscription")
        formateurs.push(resultat.donnees.formateur._id);
      if (chemin === "/modules") modules.push(resultat.donnees.module._id);
    }
    return resultat;
  }
  async function inscrire(nom, statut) {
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
    if (statut)
      verifier.equal(
        (
          await envoyer("PATCH", `/formateurs/${identifiant}/statut`, {
            statut,
          })
        ).statut,
        200,
      );
    return identifiant;
  }
  function exemple() {
    return {
      titre: prefixe + "JavaScript",
      description: "Bases de JavaScript",
      formateur,
      domaine: domaine._id,
      sousDomaine: "Web",
      statut: "valide",
      dureeTotale: 1,
      champInterdit: "ignoré",
      chapitres: [
        {
          titre: "Introduction à JavaScript",
          dureeTotale: 1,
          elements: [
            { titre: "Présentation", duree: 20, champInterdit: "ignoré" },
            { titre: "Environnement", duree: 30 },
            { titre: "Premier script", duree: 40 },
          ],
        },
        {
          titre: "Manipulation du DOM",
          elements: [
            { titre: "Sélection", duree: 30 },
            { titre: "Modification", duree: 40 },
            { titre: "Événements", duree: 30 },
          ],
        },
      ],
    };
  }
  function chemin(identifiant = moduleCree._id, proprietaire = formateur) {
    return `/modules/${identifiant}?formateur=${proprietaire}`;
  }
  try {
    await connecterBase();
    await contexte.test(
      "Domaines et vrais formateurs de test identifiables",
      async () => {
        const resultat = await envoyer("POST", "/domaines", {
          nom: prefixe + "Informatique",
          sousDomaines: ["Web", "Data", "Libre"],
        });
        verifier.equal(resultat.statut, 201);
        domaine = resultat.donnees;
        autreDomaine = (
          await envoyer("POST", "/domaines", {
            nom: prefixe + "Réseaux",
            sousDomaines: ["Sécurité"],
          })
        ).donnees;
        formateur = await inscrire("valide", "valide");
        autreFormateur = await inscrire("autre", "valide");
        nonValide = await inscrire("attente");
        refuse = await inscrire("refuse", "refuse");
      },
    );
    await contexte.test(
      "Création de deux chapitres, six éléments, 90 + 100 = 190 min",
      async () => {
        const resultat = await envoyer("POST", "/modules", exemple());
        verifier.equal(resultat.statut, 201, JSON.stringify(resultat.donnees));
        moduleCree = resultat.donnees.module;
        verifier.equal(moduleCree.dureeTotale, 190);
        verifier.deepEqual(
          moduleCree.chapitres.map((chapitre) => chapitre.dureeTotale),
          [90, 100],
        );
        verifier.equal(moduleCree.statut, "en_attente");
        verifier.equal(moduleCree.formateur._id, formateur);
        verifier.equal(moduleCree.domaine.nom, domaine.nom);
        for (const chapitre of moduleCree.chapitres) {
          verifier.match(chapitre._id, /^[a-f0-9]{24}$/);
          chapitre.elements.forEach((element) =>
            verifier.match(element._id, /^[a-f0-9]{24}$/),
          );
        }
        verifier.equal(
          JSON.stringify(moduleCree).includes("motDePasse"),
          false,
        );
        verifier.equal(moduleCree.champInterdit, undefined);
      },
    );
    await contexte.test(
      "Durées virtuelles absentes de MongoDB, aucune collection enfant",
      async () => {
        const document = await Module.collection.findOne({
          _id: new mongoose.Types.ObjectId(moduleCree._id),
        });
        verifier.equal(document.dureeTotale, undefined);
        verifier.equal(document.chapitres[0].dureeTotale, undefined);
        verifier.equal(
          document.chapitres[0].elements[0].champInterdit,
          undefined,
        );
        const collections = (
          await mongoose.connection.db.listCollections().toArray()
        ).map((collection) => collection.name);
        verifier.equal(collections.includes("chapitres"), false);
        verifier.equal(collections.includes("elements"), false);
      },
    );
    await contexte.test(
      "Refus des durées négatives, nulles, décimales et des mauvais types",
      async () => {
        for (const duree of [
          -1,
          0,
          1.5,
          "20",
          null,
          true,
          Number.MAX_SAFE_INTEGER + 1,
        ]) {
          const donnees = exemple();
          donnees.chapitres[0].elements[0].duree = duree;
          verifier.equal(
            (await envoyer("POST", "/modules", donnees)).statut,
            400,
            String(duree),
          );
        }
      },
    );
    await contexte.test(
      "Titres obligatoires, tableaux non vides, champs imbriqués contrôlés",
      async () => {
        for (const changer of [
          (donnees) => (donnees.titre = " "),
          (donnees) => (donnees.titre = 42),
          (donnees) => (donnees.description = []),
          (donnees) => (donnees.chapitres = []),
          (donnees) => (donnees.chapitres = {}),
          (donnees) => (donnees.chapitres = [null]),
          (donnees) => (donnees.chapitres[0].titre = ""),
          (donnees) => (donnees.chapitres[0].elements = []),
          (donnees) => (donnees.chapitres[0].elements = "texte"),
          (donnees) => (donnees.chapitres[0].elements = [null]),
          (donnees) => (donnees.chapitres[0].elements[0].titre = " "),
          (donnees) =>
            (donnees.chapitres[0]._id =
              new mongoose.Types.ObjectId().toString()),
        ]) {
          const donnees = exemple();
          changer(donnees);
          verifier.equal(
            (await envoyer("POST", "/modules", donnees)).statut,
            400,
          );
        }
      },
    );
    await contexte.test(
      "Formateur réel et validé, domaine et spécialité autorisés",
      async () => {
        for (const [champ, valeur, code] of [
          ["formateur", nonValide, 401],
          ["formateur", refuse, 401],
          ["domaine", "invalide", 400],
          ["domaine", new mongoose.Types.ObjectId().toString(), 404],
          ["sousDomaine", "Inconnu", 400],
          ["sousDomaine", "Data", 403],
        ])
          verifier.equal(
            (
              await envoyer("POST", "/modules", {
                ...exemple(),
                [champ]: valeur,
              })
            ).statut,
            code,
          );
        verifier.equal(
          (
            await envoyer("POST", "/modules", {
              ...exemple(),
              domaine: autreDomaine._id,
              sousDomaine: "Sécurité",
            })
          ).statut,
          403,
        );
      },
    );
    await contexte.test(
      "Liste limitée au propriétaire, consultation et filtres MongoDB",
      async () => {
        for (const filtre of [
          "",
          "&recherche=javascript",
          "&domaine=" + domaine._id,
          "&sousDomaine=Web",
          "&statut=en_attente",
        ]) {
          const resultat = await envoyer(
            "GET",
            `/modules?formateur=${formateur}${filtre}`,
          );
          verifier.equal(resultat.statut, 200);
          verifier.deepEqual(
            resultat.donnees.map((module) => module._id),
            [moduleCree._id],
          );
          verifier.equal(resultat.donnees[0].dureeTotale, 190);
        }
        for (const filtre of [
          "&recherche=absent",
          "&recherche=" + prefixe + ".*",
          "&statut=valide",
          "&sousDomaine=Data",
          "&domaine=" + autreDomaine._id,
        ])
          verifier.deepEqual(
            (await envoyer("GET", `/modules?formateur=${formateur}${filtre}`))
              .donnees,
            [],
          );
        verifier.deepEqual(
          (await envoyer("GET", `/modules?formateur=${autreFormateur}`))
            .donnees,
          [],
        );
        verifier.equal(
          (await envoyer("GET", chemin())).donnees.chapitres.length,
          2,
        );
        verifier.equal(
          (await envoyer("GET", chemin(moduleCree._id, autreFormateur))).statut,
          403,
        );
        verifier.equal((await envoyer("GET", "/modules")).statut, 200);
        for (const suffixe of [
          `?formateur=${formateur}&statut=invalide`,
          `?formateur=${formateur}&domaine=invalide`,
          `?formateur=${formateur}&recherche=x&recherche=y`,
        ])
          verifier.equal(
            (await envoyer("GET", "/modules" + suffixe)).statut,
            400,
          );
        verifier.equal((await envoyer("GET", chemin("incorrect"))).statut, 400);
        verifier.equal(
          (
            await envoyer(
              "GET",
              chemin(new mongoose.Types.ObjectId().toString()),
            )
          ).statut,
          404,
        );
      },
    );
    await contexte.test(
      "Modification interdite aux autres propriétaires et formateurs non validés",
      async () => {
        verifier.equal(
          (
            await envoyer("PUT", `/modules/${moduleCree._id}`, {
              ...exemple(),
              formateur: autreFormateur,
            })
          ).statut,
          403,
        );
        verifier.equal(
          (await envoyer("DELETE", chemin(moduleCree._id, autreFormateur)))
            .statut,
          403,
        );
        await Formateur.updateOne(
          { _id: formateur },
          { $set: { statut: "refuse" } },
        );
        try {
          verifier.equal(
            (await envoyer("PUT", `/modules/${moduleCree._id}`, exemple()))
              .statut,
            401,
          );
          verifier.equal((await envoyer("DELETE", chemin())).statut, 401);
        } finally {
          await Formateur.updateOne(
            { _id: formateur },
            { $set: { statut: "valide" } },
          );
        }
      },
    );
    await contexte.test(
      "Modification complète, identifiants conservés, nouveaux identifiants et statut réinitialisé",
      async () => {
        // Préparer uniquement ce document de test pour vérifier la remise en attente, sans route administrative.
        await Module.updateOne(
          { _id: moduleCree._id },
          { $set: { statut: "valide" } },
        );
        const donnees = {
          ...exemple(),
          chapitres: structuredClone(moduleCree.chapitres),
        };
        donnees.chapitres[0].elements[0].duree = 25;
        donnees.chapitres[1].elements.pop();
        donnees.chapitres[0].elements.push({ titre: "Nouveau", duree: 10 });
        donnees.chapitres.push({
          titre: "Conclusion",
          elements: [{ titre: "Bilan", duree: 15 }],
        });
        const resultat = await envoyer(
          "PUT",
          `/modules/${moduleCree._id}`,
          donnees,
        );
        verifier.equal(resultat.statut, 200, JSON.stringify(resultat));
        const modifie = resultat.donnees.module;
        verifier.equal(modifie.statut, "en_attente");
        verifier.equal(modifie.dureeTotale, 190);
        verifier.equal(modifie.chapitres[0].dureeTotale, 105);
        verifier.equal(modifie.chapitres[1].dureeTotale, 70);
        verifier.equal(modifie.chapitres[0]._id, moduleCree.chapitres[0]._id);
        verifier.equal(
          modifie.chapitres[0].elements[0]._id,
          moduleCree.chapitres[0].elements[0]._id,
        );
        verifier.match(modifie.chapitres[2]._id, /^[a-f0-9]{24}$/);
        verifier.notEqual(
          modifie.chapitres[0].elements[3]._id,
          modifie.chapitres[0].elements[0]._id,
        );
        moduleCree = modifie;
      },
    );
    await contexte.test(
      "Identifiants pédagogiques étrangers, répétés ou invalides refusés, validation à la modification",
      async () => {
        for (const changer of [
          (donnees) => (donnees.chapitres[0]._id = "invalide"),
          (donnees) =>
            (donnees.chapitres[0]._id =
              new mongoose.Types.ObjectId().toString()),
          (donnees) => donnees.chapitres.push(donnees.chapitres[0]),
          (donnees) =>
            donnees.chapitres[0].elements.push(
              donnees.chapitres[0].elements[0],
            ),
          (donnees) =>
            (donnees.chapitres[0].elements[0]._id =
              new mongoose.Types.ObjectId().toString()),
          (donnees) => (donnees.chapitres[0].elements[0]._id = "incorrect"),
          (donnees) => (donnees.chapitres[0].elements[0].duree = -1),
          (donnees) => (donnees.chapitres[0].elements = []),
          (donnees) => (donnees.chapitres = []),
        ]) {
          const donnees = {
            ...exemple(),
            chapitres: structuredClone(moduleCree.chapitres),
          };
          changer(donnees);
          verifier.equal(
            (await envoyer("PUT", `/modules/${moduleCree._id}`, donnees))
              .statut,
            400,
          );
        }
        verifier.equal(
          (await envoyer("GET", chemin())).donnees.dureeTotale,
          190,
        );
        await verifier.rejects(
          new Module({
            ...exemple(),
            chapitres: [{ titre: "Vide", elements: [] }],
          }).validate(),
        );
      },
    );
    await contexte.test(
      "Protection des domaines référencés par un module indépendamment des formateurs",
      async () => {
        const profils = await Formateur.find({
          _id: { $in: formateurs },
        }).lean();
        await Formateur.updateMany(
          { _id: { $in: formateurs } },
          { $set: { domaines: [] } },
        );
        try {
          const suppression = await envoyer(
            "DELETE",
            `/domaines/${domaine._id}`,
          );
          verifier.equal(suppression.statut, 409);
          verifier.match(suppression.donnees.message, /module/);
          const modification = await envoyer(
            "PUT",
            `/domaines/${domaine._id}`,
            { nom: domaine.nom, sousDomaines: ["Data", "Libre"] },
          );
          verifier.equal(modification.statut, 409);
          verifier.match(modification.donnees.message, /module/);
          verifier.equal(
            (
              await envoyer("PUT", `/domaines/${domaine._id}`, {
                nom: domaine.nom,
                sousDomaines: ["web", "Data"],
              })
            ).statut,
            409,
          );
          verifier.equal(
            (
              await envoyer("PUT", `/domaines/${domaine._id}`, {
                nom: domaine.nom,
                sousDomaines: ["Web", "Data"],
              })
            ).statut,
            200,
          );
        } finally {
          for (const profil of profils)
            await Formateur.updateOne(
              { _id: profil._id },
              { $set: { domaines: profil.domaines } },
            );
        }
      },
    );
    await contexte.test(
      "Suppression du module et consultation introuvable",
      async () => {
        verifier.equal((await envoyer("DELETE", chemin())).statut, 200);
        verifier.equal((await envoyer("GET", chemin())).statut, 404);
        verifier.equal((await envoyer("DELETE", chemin())).statut, 404);
        verifier.equal(await Module.countDocuments({ _id: moduleCree._id }), 0);
      },
    );
  } finally {
    // Ne retirer que les documents dont les identifiants ont été créés par ce test.
    if (mongoose.connection.readyState === 1) {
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
});
