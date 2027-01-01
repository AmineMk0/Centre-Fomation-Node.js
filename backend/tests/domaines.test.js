const { fetchAuthentifie } = require("./clientAuthentifie");
// Tests d'intégration : démarrer le backend et une vraie instance MongoDB avant ce fichier.
const { test: tester } = require("node:test");
const verifier = require("node:assert/strict");
const adresse = "http://127.0.0.1:" + (process.env.PORT || 3001) + "/domaines";

tester(
  "Gestion des domaines avec de vraies requêtes HTTP",
  async (contexte) => {
    const prefixe = `TEST_CFP_${Date.now()}_`;
    const identifiants = [];
    let identifiant;

    async function envoyer(methode, chemin = "", donnees) {
      const reponse = await fetchAuthentifie(adresse + chemin, {
        method: methode,
        headers: { "Content-Type": "application/json" },
        body: donnees === undefined ? undefined : JSON.stringify(donnees),
      });
      const resultat = {
        statut: reponse.status,
        donnees: await reponse.json(),
      };
      // Garder uniquement les identifiants créés par ce test, même si une assertion échoue.
      if (methode === "POST" && resultat.statut === 201)
        identifiants.push(resultat.donnees._id);
      return resultat;
    }

    try {
      await contexte.test("Création et nettoyage des espaces", async () => {
        const resultat = await envoyer("POST", "", {
          nom: `  ${prefixe}Informatique  `,
          sousDomaines: ["  Web   moderne ", "Data Science"],
        });
        verifier.equal(resultat.statut, 201);
        identifiant = resultat.donnees._id;
        verifier.match(identifiant, /^[a-f0-9]{24}$/);
        verifier.equal(resultat.donnees.nom, prefixe + "Informatique");
        verifier.deepEqual(resultat.donnees.sousDomaines, [
          "Web moderne",
          "Data Science",
        ]);
        verifier.deepEqual(Object.keys(resultat.donnees).sort(), [
          "_id",
          "nom",
          "sousDomaines",
        ]);
      });
      await contexte.test(
        "Refus d'un nom existant sans distinction de casse",
        async () => {
          verifier.equal(
            (
              await envoyer("POST", "", {
                nom: prefixe.toLowerCase() + "informatique",
                sousDomaines: [],
              })
            ).statut,
            409,
          );
        },
      );
      await contexte.test(
        "Refus des données et sous-domaines invalides",
        async () => {
          const donneesInvalides = [
            null,
            {},
            { nom: " ", sousDomaines: [] },
            { nom: 123, sousDomaines: [] },
            { nom: prefixe + "Type" },
            { nom: prefixe + "Type", sousDomaines: "Web" },
            { nom: prefixe + "Type", sousDomaines: [null] },
            { nom: prefixe + "Type", sousDomaines: [123] },
            { nom: prefixe + "Type", sousDomaines: [" "] },
            { nom: prefixe + "Type", sousDomaines: [" WEB ", "web"] },
          ];
          for (const donnees of donneesInvalides)
            verifier.equal((await envoyer("POST", "", donnees)).statut, 400);
        },
      );
      await contexte.test("Liste et consultation par identifiant", async () => {
        const liste = await envoyer("GET");
        verifier.equal(liste.statut, 200);
        verifier.ok(
          liste.donnees.some((domaine) => domaine._id === identifiant),
        );
        verifier.equal(
          (await envoyer("GET", `/${identifiant}`)).donnees.nom,
          prefixe + "Informatique",
        );
      });
      await contexte.test(
        "Recherche par nom et sous-domaine, insensible à la casse",
        async () => {
          const parNom = await envoyer(
            "GET",
            `?recherche=${encodeURIComponent(prefixe.toLowerCase() + "informatique")}`,
          );
          verifier.deepEqual(
            parNom.donnees.map((domaine) => domaine._id),
            [identifiant],
          );
          const parSousDomaine = await envoyer(
            "GET",
            "?recherche=WEB%20MODERNE",
          );
          verifier.ok(
            parSousDomaine.donnees.some(
              (domaine) => domaine._id === identifiant,
            ),
          );
          verifier.equal(
            (await envoyer("GET", "?recherche=web&recherche=data")).statut,
            400,
          );
        },
      );
      await contexte.test(
        "La recherche traite les caractères regex comme du texte",
        async () => {
          const nom = prefixe + ".* [web] (v1) + ?";
          const creation = await envoyer("POST", "", { nom, sousDomaines: [] });
          verifier.equal(creation.statut, 201);
          const resultat = await envoyer(
            "GET",
            `?recherche=${encodeURIComponent(nom)}`,
          );
          verifier.deepEqual(
            resultat.donnees.map((domaine) => domaine._id),
            [creation.donnees._id],
          );
          verifier.equal(
            (
              await envoyer(
                "GET",
                `?recherche=${encodeURIComponent(prefixe + "[absent]")}`,
              )
            ).donnees.length,
            0,
          );
        },
      );
      await contexte.test(
        "Deux créations simultanées ne produisent pas de doublon",
        async () => {
          const resultats = await Promise.all([
            envoyer("POST", "", {
              nom: prefixe + "Concurrent",
              sousDomaines: [],
            }),
            envoyer("POST", "", {
              nom: prefixe.toLowerCase() + "concurrent",
              sousDomaines: [],
            }),
          ]);
          verifier.deepEqual(
            resultats.map((resultat) => resultat.statut).sort(),
            [201, 409],
          );
        },
      );
      await contexte.test(
        "Modification avec validations et conflit de nom",
        async () => {
          const resultat = await envoyer("PUT", `/${identifiant}`, {
            nom: prefixe + "Modifié",
            sousDomaines: [" Node.js "],
          });
          verifier.equal(resultat.statut, 200);
          verifier.deepEqual(resultat.donnees.sousDomaines, ["Node.js"]);
          verifier.equal(
            (
              await envoyer("PUT", `/${identifiant}`, {
                nom: prefixe + "Concurrent",
                sousDomaines: [],
              })
            ).statut,
            409,
          );
          verifier.equal(
            (
              await envoyer("PUT", `/${identifiant}`, {
                nom: " ",
                sousDomaines: [],
              })
            ).statut,
            400,
          );
          verifier.equal(
            (
              await envoyer("PUT", `/${identifiant}`, {
                nom: prefixe + "Modifié",
                sousDomaines: ["A", "a"],
              })
            ).statut,
            400,
          );
          verifier.equal(
            (await envoyer("GET", `/${identifiant}`)).donnees.nom,
            prefixe + "Modifié",
          );
        },
      );
      await contexte.test(
        "Identifiants invalides ou introuvables",
        async () => {
          for (const methode of ["GET", "PUT", "DELETE"]) {
            const donnees =
              methode === "PUT"
                ? { nom: prefixe + "Absent", sousDomaines: [] }
                : undefined;
            verifier.equal(
              (await envoyer(methode, "/invalide", donnees)).statut,
              400,
            );
            verifier.equal(
              (await envoyer(methode, "/000000000000000000000000", donnees))
                .statut,
              404,
            );
          }
        },
      );
      await contexte.test("JSON incorrect et suppression", async () => {
        const reponse = await fetchAuthentifie(adresse, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{",
        });
        verifier.equal(reponse.status, 400);
        verifier.ok((await reponse.json()).message);
        verifier.equal(
          (await envoyer("DELETE", `/${identifiant}`)).statut,
          200,
        );
        verifier.equal((await envoyer("GET", `/${identifiant}`)).statut, 404);
      });
    } finally {
      // Ne jamais supprimer les documents qui existaient avant ces tests.
      for (const identifiantCree of identifiants)
        await envoyer("DELETE", `/${identifiantCree}`);
    }
  },
);
