const { connecterBase } = require("../db");
const { fetchAuthentifie } = require("./clientAuthentifie");
// Intégration réelle : lancer le serveur et MongoDB locaux avant ce fichier.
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

tester(
  "Validation administrative des modules sur MongoDB réel",
  async (contexte) => {
    const prefixe = `test_validation_cfp_${Date.now()}_`;
    const domaines = [],
      formateurs = [],
      modules = [];
    let domaine, autreDomaine, formateur, autreFormateur, aValider, aRefuser;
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
        domaines: [
          { domaine: domaine._id, sousDomaine: "Web" },
          { domaine: autreDomaine._id, sousDomaine: "Data" },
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
    function exemple(titre, proprietaire = formateur) {
      return {
        titre: prefixe + titre,
        description: "Description complète",
        formateur: proprietaire,
        domaine: domaine._id,
        sousDomaine: "Web",
        statut: "valide",
        motifRefus: "Interdit",
        chapitres: [
          {
            titre: "Introduction",
            elements: [
              { titre: "Présentation", duree: 20 },
              { titre: "Exercice", duree: 30 },
            ],
          },
          { titre: "Pratique", elements: [{ titre: "Projet", duree: 40 }] },
        ],
      };
    }
    async function creer(titre, proprietaire = formateur, changements = {}) {
      const resultat = await envoyer("POST", "/modules", {
        ...exemple(titre, proprietaire),
        ...changements,
      });
      verifier.equal(resultat.statut, 201);
      return resultat.donnees.module;
    }
    function decision(module) {
      return `/modules/${module._id}/statut`;
    }
    async function lirePublic() {
      const resultat = await envoyer("GET", "/modules/valides");
      verifier.equal(resultat.statut, 200);
      return resultat.donnees.filter((module) => modules.includes(module._id));
    }
    try {
      await connecterBase();
      await contexte.test(
        "Ressources de test réelles et création en attente, motif vide",
        async () => {
          domaine = (
            await envoyer("POST", "/domaines", {
              nom: prefixe + "Informatique",
              sousDomaines: ["Web", "Data"],
            })
          ).donnees;
          autreDomaine = (
            await envoyer("POST", "/domaines", {
              nom: prefixe + "Science",
              sousDomaines: ["Data"],
            })
          ).donnees;
          formateur = await inscrire("premier");
          autreFormateur = await inscrire("second");
          aValider = await creer("JavaScript");
          aRefuser = await creer("Python", autreFormateur, {
            domaine: autreDomaine._id,
            sousDomaine: "Data",
          });
          verifier.equal(aValider.statut, "en_attente");
          verifier.equal(aValider.motifRefus, "");
          verifier.deepEqual(await lirePublic(), []);
        },
      );
      await contexte.test(
        "Liste administrative, filtres et détail complet avec projections privées limitées",
        async () => {
          for (const filtre of ["", "&statut=en_attente"]) {
            const resultat = await envoyer(
              "GET",
              `/modules/admin?recherche=${prefixe}${filtre}`,
            );
            verifier.equal(resultat.statut, 200);
            verifier.equal(resultat.donnees.length, 2);
          }
          for (const filtre of [
            `recherche=${prefixe}javascript`,
            `recherche=${prefixe}&domaine=${domaine._id}&sousDomaine=Web`,
            `recherche=${prefixe}&formateur=${formateur}`,
          ]) {
            const resultat = await envoyer("GET", "/modules/admin?" + filtre);
            verifier.equal(resultat.statut, 200);
            verifier.deepEqual(
              resultat.donnees.map((module) => module._id),
              [aValider._id],
            );
          }
          verifier.deepEqual(
            (await envoyer("GET", `/modules/admin?recherche=${prefixe}.*`))
              .donnees,
            [],
          );
          verifier.deepEqual(
            (
              await envoyer(
                "GET",
                `/modules/admin?recherche=${prefixe}&domaine=${domaine._id}&sousDomaine=Data`,
              )
            ).donnees,
            [],
          );
          const resultat = await envoyer(
            "GET",
            `/modules/admin/${aValider._id}`,
          );
          verifier.equal(resultat.statut, 200);
          verifier.equal(resultat.donnees.description, "Description complète");
          verifier.equal(resultat.donnees.dureeTotale, 90);
          verifier.deepEqual(
            resultat.donnees.chapitres.map((chapitre) => chapitre.dureeTotale),
            [50, 40],
          );
          verifier.equal(
            resultat.donnees.chapitres[0].elements[1].titre,
            "Exercice",
          );
          verifier.deepEqual(Object.keys(resultat.donnees.formateur).sort(), [
            "_id",
            "nom",
            "prenom",
          ]);
          for (const filtre of [
            "statut=incorrect",
            "formateur=incorrect",
            "domaine=incorrect",
            "recherche=a&recherche=b",
          ])
            verifier.equal(
              (await envoyer("GET", "/modules/admin?" + filtre)).statut,
              400,
            );
        },
      );
      await contexte.test(
        "Identifiants invalides, ressources absentes, statuts interdits et motifs invalides",
        async () => {
          for (const chemin of [
            "/modules/admin/invalide",
            "/modules/invalide/statut",
          ])
            verifier.equal(
              (
                await envoyer(
                  chemin.endsWith("statut") ? "PATCH" : "GET",
                  chemin,
                  chemin.endsWith("statut") ? { statut: "valide" } : undefined,
                )
              ).statut,
              400,
            );
          const absent = new mongoose.Types.ObjectId().toString();
          verifier.equal(
            (await envoyer("GET", `/modules/admin/${absent}`)).statut,
            404,
          );
          verifier.equal(
            (
              await envoyer("PATCH", `/modules/${absent}/statut`, {
                statut: "valide",
              })
            ).statut,
            404,
          );
          for (const statut of [undefined, "brouillon", null, 12, {}])
            verifier.equal(
              (await envoyer("PATCH", decision(aValider), { statut })).statut,
              400,
            );
          verifier.equal(
            (
              await envoyer("PATCH", decision(aValider), {
                statut: "en_attente",
              })
            ).statut,
            409,
          );
          for (const motifRefus of [undefined, "", "  \n  ", 12, [], {}])
            verifier.equal(
              (
                await envoyer("PATCH", decision(aRefuser), {
                  statut: "refuse",
                  motifRefus,
                })
              ).statut,
              400,
            );
          verifier.equal(
            (await envoyer("GET", `/modules/admin/${aRefuser._id}`)).donnees
              .statut,
            "en_attente",
          );
        },
      );
      await contexte.test(
        "Validation d'un module et champs administratifs strictement limités",
        async () => {
          const resultat = await envoyer("PATCH", decision(aValider), {
            statut: "valide",
            motifRefus: "À ignorer",
            titre: "Pirate",
            chapitres: [],
            formateur: autreFormateur,
          });
          verifier.equal(resultat.statut, 200);
          verifier.equal(resultat.donnees.module.statut, "valide");
          verifier.equal(resultat.donnees.module.motifRefus, "");
          verifier.equal(resultat.donnees.module.titre, aValider.titre);
          verifier.equal(resultat.donnees.module.chapitres.length, 2);
          verifier.equal(resultat.donnees.module.formateur._id, formateur);
          verifier.equal(
            (
              await envoyer("PATCH", decision(aValider), {
                statut: "refuse",
                motifRefus: "Décision répétée",
              })
            ).statut,
            409,
          );
        },
      );
      await contexte.test(
        "Refus motivé enregistré, consultation du motif par son formateur",
        async () => {
          const resultat = await envoyer("PATCH", decision(aRefuser), {
            statut: "refuse",
            motifRefus: "  Compléter le chapitre 2.  ",
          });
          verifier.equal(resultat.statut, 200);
          verifier.equal(resultat.donnees.module.statut, "refuse");
          verifier.equal(
            resultat.donnees.module.motifRefus,
            "Compléter le chapitre 2.",
          );
          const document = await Module.findById(aRefuser._id);
          verifier.equal(document.motifRefus, "Compléter le chapitre 2.");
          const detail = await envoyer(
            "GET",
            `/modules/${aRefuser._id}?formateur=${autreFormateur}`,
          );
          verifier.equal(detail.statut, 200);
          verifier.equal(detail.donnees.motifRefus, document.motifRefus);
          verifier.equal(
            (await envoyer("PATCH", decision(aRefuser), { statut: "valide" }))
              .statut,
            409,
          );
        },
      );
      await contexte.test(
        "Modèle Mongoose : motif obligatoire pour un refus, y compris lors des mises à jour",
        async () => {
          const donnees = {
            ...exemple("Modèle"),
            statut: "refuse",
            motifRefus: "   ",
          };
          await verifier.rejects(new Module(donnees).validate(), {
            name: "ValidationError",
          });
          await verifier.rejects(
            Module.findByIdAndUpdate(
              aValider._id,
              { $set: { statut: "refuse", motifRefus: "  " } },
              { runValidators: true },
            ),
            { name: "ValidationError" },
          );
          verifier.equal(
            (await envoyer("GET", `/modules/admin/${aValider._id}`)).donnees
              .statut,
            "valide",
          );
        },
      );
      await contexte.test(
        "Route publique : uniquement module et formateur validés, sans informations internes",
        async () => {
          let publics = await lirePublic();
          verifier.deepEqual(
            publics.map((module) => module._id),
            [aValider._id],
          );
          verifier.equal(publics[0].dureeTotale, 90);
          verifier.equal(publics[0].motifRefus, undefined);
          verifier.equal(publics[0].statut, undefined);
          verifier.deepEqual(Object.keys(publics[0].formateur).sort(), [
            "_id",
            "nom",
            "prenom",
          ]);
          for (const statut of ["en_attente", "refuse"]) {
            await Formateur.updateOne({ _id: formateur }, { $set: { statut } });
            verifier.deepEqual(await lirePublic(), []);
          }
          await Formateur.updateOne(
            { _id: formateur },
            { $set: { statut: "valide" } },
          );
          verifier.equal((await lirePublic()).length, 1);
        },
      );
      await contexte.test(
        "Correction d'un refus et d'un module validé : attente et suppression du motif",
        async () => {
          for (const [module, proprietaire] of [
            [aValider, formateur],
            [aRefuser, autreFormateur],
          ]) {
            const detail = (
              await envoyer(
                "GET",
                `/modules/${module._id}?formateur=${proprietaire}`,
              )
            ).donnees;
            const resultat = await envoyer("PUT", `/modules/${module._id}`, {
              ...detail,
              formateur: proprietaire,
              domaine: detail.domaine._id,
              statut: "valide",
              motifRefus: "Injection",
              description: "Programme corrigé",
            });
            verifier.equal(resultat.statut, 200);
            verifier.equal(resultat.donnees.module.statut, "en_attente");
            verifier.equal(resultat.donnees.module.motifRefus, "");
            verifier.equal(
              resultat.donnees.module.chapitres[0]._id,
              module.chapitres[0]._id,
            );
          }
          verifier.deepEqual(await lirePublic(), []);
          verifier.equal(
            (await envoyer("PATCH", decision(aValider), { statut: "valide" }))
              .statut,
            200,
          );
          verifier.equal((await lirePublic()).length, 1);
        },
      );
      await contexte.test(
        "Deux décisions simultanées : un seul succès, un conflit",
        async () => {
          const module = await creer("Concurrence");
          const resultats = await Promise.all([
            envoyer("PATCH", decision(module), { statut: "valide" }),
            envoyer("PATCH", decision(module), {
              statut: "refuse",
              motifRefus: "À compléter",
            }),
          ]);
          verifier.deepEqual(
            resultats.map((resultat) => resultat.statut).sort(),
            [200, 409],
          );
          const document = await Module.findById(module._id);
          verifier.equal(
            document.motifRefus,
            document.statut === "refuse" ? "À compléter" : "",
          );
        },
      );
      await contexte.test(
        "Décision impossible pour un formateur non validé ou disparu, orphelin exclu du public",
        async () => {
          const module = await creer("Propriétaire");
          await Formateur.updateOne(
            { _id: formateur },
            { $set: { statut: "en_attente" } },
          );
          try {
            verifier.equal(
              (await envoyer("PATCH", decision(module), { statut: "valide" }))
                .statut,
              403,
            );
          } finally {
            await Formateur.updateOne(
              { _id: formateur },
              { $set: { statut: "valide" } },
            );
          }
          const identifiant = await inscrire("orphelin");
          const orphelin = await creer("Orphelin", identifiant);
          await Formateur.deleteOne({
            _id: identifiant,
            email: `${prefixe}orphelin@example.com`,
          });
          verifier.equal(
            (await envoyer("PATCH", decision(orphelin), { statut: "valide" }))
              .statut,
            404,
          );
          await Module.updateOne(
            { _id: orphelin._id },
            { $set: { statut: "valide" } },
          );
          verifier.equal(
            (await lirePublic()).some((module) => module._id === orphelin._id),
            false,
          );
        },
      );
    } finally {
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
  },
);
