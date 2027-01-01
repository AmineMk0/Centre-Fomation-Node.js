const { connecterBase } = require("../db");
const { fetchAuthentifie } = require("./clientAuthentifie");
// Tests réels : MongoDB et le backend doivent être démarrés.
const { test: tester } = require("node:test");
const verifier = require("node:assert/strict");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const sharp = require("sharp");
const fs = require("node:fs/promises");
const path = require("node:path");
const Formateur = require("../models/Formateur");
require("dotenv").config({
  path: path.join(__dirname, "../.env"),
  quiet: true,
});
const adresse = "http://127.0.0.1:" + (process.env.PORT || 3001);

tester(
  "Inscription et validation des formateurs sur MongoDB réel",
  async (contexte) => {
    const prefixe = `test_formateur_cfp_${Date.now()}_`;
    const identifiants = [],
      domainesCrees = [],
      photosCreees = [];
    const motDePasse = "Test_CFP_2026!";
    let domaineA, domaineB, premier, deuxieme, troisieme;
    await connecterBase();

    async function envoyer(methode, chemin, donnees) {
      const options = { method: methode };
      if (donnees instanceof FormData) options.body = donnees;
      else if (donnees !== undefined) {
        options.headers = { "Content-Type": "application/json" };
        options.body = JSON.stringify(donnees);
      }
      const reponse = await fetchAuthentifie(adresse + chemin, options);
      const resultat = {
        statut: reponse.status,
        donnees: await reponse.json(),
      };
      if (methode === "POST" && resultat.statut === 201) {
        if (chemin === "/domaines") domainesCrees.push(resultat.donnees._id);
        if (chemin === "/formateurs/inscription") {
          identifiants.push(resultat.donnees.formateur._id);
          if (resultat.donnees.formateur.photo)
            photosCreees.push(resultat.donnees.formateur.photo);
        }
      }
      return resultat;
    }
    function informations(suffixe) {
      return {
        nom: prefixe + "Nom",
        prenom: "Ahmed",
        email: prefixe + suffixe + "@example.com",
        telephone: "06 12 34 56 78",
        motDePasse,
        qualifications: [" Master ", "master", " "],
        experiences: ["3 ans en développement web"],
        domaines: [
          { domaine: domaineA, sousDomaine: "Web" },
          { domaine: domaineA, sousDomaine: "Data" },
          { domaine: domaineB, sousDomaine: "Réseaux" },
        ],
      };
    }
    async function inscrire(donnees, contenu, type = "image/png") {
      const formulaire = new FormData();
      for (const [nom, valeur] of Object.entries(donnees))
        formulaire.append(
          nom,
          Array.isArray(valeur) ? JSON.stringify(valeur) : valeur,
        );
      if (contenu)
        formulaire.append("photo", new Blob([contenu], { type }), "photo-test");
      return envoyer("POST", "/formateurs/inscription", formulaire);
    }
    function sansMotDePasse(donnees) {
      const texte = JSON.stringify(donnees);
      verifier.equal(texte.includes("motDePasse"), false);
      verifier.equal(texte.includes(motDePasse), false);
      verifier.equal(texte.includes("$2b$"), false);
    }
    try {
      await contexte.test("Domaines de test identifiables", async () => {
        const a = await envoyer("POST", "/domaines", {
          nom: prefixe + "Informatique",
          sousDomaines: ["Web", "Data", "Commun"],
        });
        const b = await envoyer("POST", "/domaines", {
          nom: prefixe + "Réseaux",
          sousDomaines: ["Réseaux", "Commun"],
        });
        verifier.equal(a.statut, 201);
        verifier.equal(b.statut, 201);
        domaineA = a.donnees._id;
        domaineB = b.donnees._id;
      });
      await contexte.test(
        "Inscription multipart, photo PNG et statut imposé",
        async () => {
          const png = await sharp({
            create: { width: 4, height: 4, channels: 3, background: "blue" },
          })
            .png()
            .toBuffer();
          const resultat = await inscrire(
            { ...informations("premier"), statut: "valide" },
            png,
          );
          verifier.equal(resultat.statut, 201);
          premier = resultat.donnees.formateur;
          verifier.equal(premier.statut, "en_attente");
          verifier.equal(premier.domaines.length, 3);
          verifier.deepEqual(premier.qualifications, ["Master"]);
          verifier.equal(premier.telephone, "0612345678");
          sansMotDePasse(resultat.donnees);
          verifier.match(
            premier.photo,
            /^\/uploads\/formateurs\/[a-f0-9-]+\.png$/,
          );
          const reponse = await fetchAuthentifie(adresse + premier.photo);
          verifier.equal(reponse.status, 200);
          verifier.match(reponse.headers.get("content-type"), /image\/png/);
          verifier.equal(
            (await sharp(Buffer.from(await reponse.arrayBuffer())).metadata())
              .format,
            "png",
          );
        },
      );
      await contexte.test(
        "Hachage réel, sélection masquée et absence de double hachage",
        async () => {
          const document = await Formateur.findById(premier._id).select(
            "+motDePasse",
          );
          verifier.notEqual(document.motDePasse, motDePasse);
          verifier.equal(
            await bcrypt.compare(motDePasse, document.motDePasse),
            true,
          );
          const empreinte = document.motDePasse;
          document.nom += " Vérifié";
          await document.save();
          verifier.equal(document.motDePasse, empreinte);
          verifier.equal(
            (await Formateur.findById(premier._id)).motDePasse,
            undefined,
          );
        },
      );
      await contexte.test(
        "E-mail en double et nettoyage du fichier après échec",
        async () => {
          const dossier = path.join(__dirname, "../uploads/formateurs");
          const avant = (await fs.readdir(dossier)).sort();
          const png = await sharp({
            create: { width: 3, height: 3, channels: 3, background: "red" },
          })
            .png()
            .toBuffer();
          const resultat = await inscrire(
            { ...informations("premier"), email: premier.email.toUpperCase() },
            png,
          );
          verifier.equal(resultat.statut, 409);
          sansMotDePasse(resultat.donnees);
          verifier.deepEqual((await fs.readdir(dossier)).sort(), avant);
        },
      );
      await contexte.test(
        "Champs personnels et tableaux invalides",
        async () => {
          const invalides = [
            { nom: " " },
            { prenom: "" },
            { email: "invalide" },
            { telephone: "abc" },
            { motDePasse: "court" },
            { motDePasse: "é".repeat(40) },
            { qualifications: "Master" },
            { qualifications: [12] },
            { experiences: [null] },
            { domaines: [] },
            { domaines: [{ domaine: "invalide", sousDomaine: "Web" }] },
            { domaines: [{ domaine: domaineA, sousDomaine: "Réseaux" }] },
            {
              domaines: [
                { domaine: domaineA, sousDomaine: "Web" },
                { domaine: domaineA, sousDomaine: "web" },
              ],
            },
          ];
          for (let i = 0; i < invalides.length; i++)
            verifier.equal(
              (
                await envoyer("POST", "/formateurs/inscription", {
                  ...informations("invalide" + i),
                  ...invalides[i],
                })
              ).statut,
              400,
            );
          verifier.equal(
            (
              await envoyer("POST", "/formateurs/inscription", {
                ...informations("absent"),
                domaines: [
                  { domaine: "000000000000000000000000", sousDomaine: "Web" },
                ],
              })
            ).statut,
            404,
          );
        },
      );
      await contexte.test(
        "Fichiers interdits, contenu falsifié, tronqué et limite 2 Mo",
        async () => {
          const png = await sharp({
            create: { width: 4, height: 4, channels: 3, background: "blue" },
          })
            .png()
            .toBuffer();
          for (const [contenu, type] of [
            [Buffer.from("<svg></svg>"), "image/svg+xml"],
            [Buffer.from("pas une image"), "image/png"],
            [png.subarray(0, 24), "image/png"],
            [png, "image/jpeg"],
            [Buffer.alloc(2 * 1024 * 1024 + 1), "image/png"],
          ]) {
            verifier.equal(
              (await inscrire(informations("fichier"), contenu, type)).statut,
              400,
            );
          }
        },
      );
      await contexte.test("Photos JPEG et WebP acceptées", async () => {
        for (const format of ["jpeg", "webp"]) {
          const contenu = await sharp({
            create: { width: 4, height: 4, channels: 3, background: "blue" },
          })
            .toFormat(format)
            .toBuffer();
          const resultat = await inscrire(
            informations(format),
            contenu,
            "image/" + format,
          );
          verifier.equal(resultat.statut, 201);
          sansMotDePasse(resultat.donnees);
          if (format === "jpeg") deuxieme = resultat.donnees.formateur;
          else troisieme = resultat.donnees.formateur;
        }
      });
      await contexte.test(
        "Liste, détail, recherche littérale et associations cohérentes",
        async () => {
          const liste = await envoyer(
            "GET",
            "/formateurs?recherche=" + prefixe,
          );
          verifier.equal(liste.statut, 200);
          verifier.equal(liste.donnees.length, 3);
          sansMotDePasse(liste.donnees);
          verifier.equal(
            liste.donnees[0].domaines[0].domaine.nom,
            prefixe + "Informatique",
          );
          const detail = await envoyer("GET", "/formateurs/" + premier._id);
          verifier.equal(detail.statut, 200);
          sansMotDePasse(detail.donnees);
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/formateurs?recherche=${prefixe}&domaine=${domaineA}&sousDomaine=R%C3%A9seaux`,
              )
            ).donnees.length,
            0,
          );
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/formateurs?recherche=${prefixe}&domaine=${domaineA}&sousDomaine=Web&statut=en_attente`,
              )
            ).donnees.length,
            3,
          );
          verifier.equal(
            (
              await envoyer(
                "GET",
                "/formateurs?recherche=" + encodeURIComponent(prefixe + ".*"),
              )
            ).donnees.length,
            0,
          );
          for (const chemin of [
            "/formateurs?domaine=abc",
            "/formateurs?statut=invalide",
            "/formateurs?recherche=a&recherche=b",
            "/formateurs/invalide",
          ]) {
            verifier.equal((await envoyer("GET", chemin)).statut, 400);
          }
          verifier.equal(
            (await envoyer("GET", "/formateurs/000000000000000000000000"))
              .statut,
            404,
          );
        },
      );
      await contexte.test(
        "Validation et réponse publique sans coordonnées privées",
        async () => {
          const avant = await envoyer("GET", "/formateurs/valides");
          verifier.equal(
            avant.donnees.some((valeur) => valeur._id === premier._id),
            false,
          );
          const resultat = await envoyer(
            "PATCH",
            `/formateurs/${premier._id}/statut`,
            { statut: "valide", nom: "Interdit" },
          );
          verifier.equal(resultat.statut, 200);
          verifier.equal(resultat.donnees.formateur.statut, "valide");
          sansMotDePasse(resultat.donnees);
          const reponsePublique = await envoyer("GET", "/formateurs/valides");
          const profil = reponsePublique.donnees.find(
            (valeur) => valeur._id === premier._id,
          );
          verifier.ok(profil);
          sansMotDePasse(reponsePublique.donnees);
          verifier.equal("email" in profil, false);
          verifier.equal("telephone" in profil, false);
          verifier.equal("statut" in profil, false);
          verifier.equal(profil.nom.includes("Vérifié"), true);
          verifier.equal(
            reponsePublique.donnees.some(
              (valeur) => valeur._id === deuxieme._id,
            ),
            false,
          );
          verifier.equal(
            (
              await envoyer("PATCH", `/formateurs/${premier._id}/statut`, {
                statut: "refuse",
              })
            ).statut,
            409,
          );
        },
      );
      await contexte.test(
        "Refus et transitions de statut contrôlées",
        async () => {
          verifier.equal(
            (
              await envoyer("PATCH", `/formateurs/${deuxieme._id}/statut`, {
                statut: "refuse",
              })
            ).statut,
            200,
          );
          verifier.equal(
            (
              await envoyer("PATCH", `/formateurs/${deuxieme._id}/statut`, {
                statut: "valide",
              })
            ).statut,
            409,
          );
          verifier.equal(
            (
              await envoyer("PATCH", `/formateurs/${troisieme._id}/statut`, {
                statut: "en_attente",
              })
            ).statut,
            409,
          );
          verifier.equal(
            (
              await envoyer("PATCH", `/formateurs/${troisieme._id}/statut`, {
                statut: "invalide",
              })
            ).statut,
            400,
          );
          verifier.equal(
            (
              await envoyer("PATCH", "/formateurs/invalide/statut", {
                statut: "valide",
              })
            ).statut,
            400,
          );
          verifier.equal(
            (
              await envoyer(
                "PATCH",
                "/formateurs/000000000000000000000000/statut",
                { statut: "valide" },
              )
            ).statut,
            404,
          );
          const resultats = await Promise.all([
            envoyer("PATCH", `/formateurs/${troisieme._id}/statut`, {
              statut: "valide",
            }),
            envoyer("PATCH", `/formateurs/${troisieme._id}/statut`, {
              statut: "refuse",
            }),
          ]);
          verifier.deepEqual(
            resultats.map((valeur) => valeur.statut).sort(),
            [200, 409],
          );
        },
      );
      await contexte.test(
        "Protection des domaines et sous-domaines référencés",
        async () => {
          verifier.equal(
            (await envoyer("DELETE", "/domaines/" + domaineA)).statut,
            409,
          );
          verifier.equal(
            (
              await envoyer("PUT", "/domaines/" + domaineA, {
                nom: prefixe + "Informatique",
                sousDomaines: ["Data", "Commun"],
              })
            ).statut,
            409,
          );
          verifier.equal(
            (
              await envoyer("PUT", "/domaines/" + domaineA, {
                nom: prefixe + "Informatique",
                sousDomaines: ["web", "Data", "Commun"],
              })
            ).statut,
            409,
          );
          verifier.equal(
            (
              await envoyer("PUT", "/domaines/" + domaineA, {
                nom: prefixe + "Domaine renommé",
                sousDomaines: ["Web", "Data", "Nouveau"],
              })
            ).statut,
            200,
          );
          verifier.equal(
            (await envoyer("GET", "/formateurs/" + premier._id)).donnees
              .domaines[0].domaine.nom,
            prefixe + "Domaine renommé",
          );
        },
      );
    } finally {
      // Nettoyer uniquement les comptes, photos et domaines créés par cette exécution.
      for (const identifiant of identifiants)
        await Formateur.deleteOne({
          _id: identifiant,
          email: { $regex: "^" + prefixe },
        });
      for (const photo of photosCreees)
        await fs
          .unlink(
            path.join(__dirname, "../uploads/formateurs", path.basename(photo)),
          )
          .catch(() => {});
      for (const identifiant of domainesCrees)
        await envoyer("DELETE", "/domaines/" + identifiant);
      await mongoose.disconnect();
    }
  },
);
