const { connecterBase } = require("../db");
const { test: tester } = require("node:test");
const verifier = require("node:assert/strict");
const mongoose = require("mongoose"),
  bcrypt = require("bcryptjs"),
  jwt = require("jsonwebtoken");
const { execFileSync, spawn } = require("node:child_process");
const path = require("node:path"),
  crypto = require("node:crypto");
require("dotenv").config({
  path: path.join(__dirname, "../.env"),
  quiet: true,
});
const Administrateur = require("../models/Administrateur"),
  Formateur = require("../models/Formateur"),
  Apprenant = require("../models/Apprenant"),
  Domaine = require("../models/Domaine"),
  Module = require("../models/Module"),
  Seance = require("../models/Seance"),
  Inscription = require("../models/Inscription");
const portTest = process.env.PORT_TEST_AUTH || "3002";
const adresse = "http://127.0.0.1:" + portTest;
tester(
  "Authentification réelle et séparation des trois rôles",
  async (contexte) => {
    const prefixe = `test_auth_cfp_${Date.now()}_`,
      motDePasse = crypto.randomBytes(24).toString("hex");
    const ids = {
      administrateurs: [],
      formateurs: [],
      apprenants: [],
      domaines: [],
      modules: [],
      seances: [],
    };
    const clients = {
      admin: {},
      formateur: {},
      autreFormateur: {},
      apprenant: {},
      autreApprenant: {},
      attente: {},
      refuse: {},
    };
    let domaine, module, seance, inscription, serveurTest;
    async function envoyer(
      methode,
      chemin,
      donnees,
      client = {},
      entetes = {},
    ) {
      const reponse = await fetch(adresse + chemin, {
        method: methode,
        redirect: "manual",
        headers: {
          "Content-Type": "application/json",
          "X-CFP-Requete": "1",
          ...(client.cookie ? { Cookie: client.cookie } : {}),
          ...entetes,
        },
        ...(donnees === undefined ? {} : { body: JSON.stringify(donnees) }),
      });
      const type = reponse.headers.get("content-type") || "";
      const resultat = {
        statut: reponse.status,
        donnees: type.includes("application/json")
          ? await reponse.json()
          : await reponse.text(),
        entetes: reponse.headers,
      };
      function verifierSecrets(objet) {
        if (!objet || typeof objet !== "object") return;
        for (const [cle, valeur] of Object.entries(objet)) {
          verifier.ok(
            !["motDePasse", "token", "jeton"].includes(cle),
            "Secret dans la réponse",
          );
          verifierSecrets(valeur);
        }
      }
      verifierSecrets(resultat.donnees);
      return resultat;
    }
    async function connecter(client, informations = {}) {
      const resultat = await envoyer("POST", "/auth/connexion", {
        email: client.email,
        motDePasse,
        ...informations,
      });
      if (resultat.statut === 200)
        client.cookie = resultat.entetes.get("set-cookie").split(";")[0];
      return resultat;
    }
    function informations(nom) {
      return {
        nom: prefixe + nom,
        prenom: "Test",
        email: prefixe + nom + "@example.com",
        telephone: "0612345678",
        motDePasse,
      };
    }
    try {
      // Un processus serveur distinct isole le test de limitation des autres suites.
      await new Promise((resoudre, rejeter) => {
        serveurTest = spawn(
          process.execPath,
          [path.join(__dirname, "../server.js")],
          {
            env: { ...process.env, PORT: portTest },
            stdio: ["ignore", "pipe", "pipe"],
            windowsHide: true,
          },
        );
        const delai = setTimeout(
          () => rejeter(new Error("Le serveur de test ne démarre pas.")),
          15000,
        );
        serveurTest.stdout.on("data", (sortie) => {
          if (String(sortie).includes("Serveur CFP démarré")) {
            clearTimeout(delai);
            resoudre();
          }
        });
        serveurTest.once("error", (erreur) => {
          clearTimeout(delai);
          rejeter(erreur);
        });
        serveurTest.once("exit", (code) => {
          clearTimeout(delai);
          rejeter(new Error("Serveur de test arrêté : " + code));
        });
      });
      await connecterBase();
      await contexte.test(
        "Script premier administrateur : création, hachage et seconde exécution sans changement",
        async () => {
          const environnement = {
            ...process.env,
            ADMIN_NOM: prefixe + "Admin",
            ADMIN_PRENOM: "Test",
            ADMIN_EMAIL: prefixe + "admin@example.com",
            ADMIN_MOT_DE_PASSE: motDePasse,
          };
          execFileSync(
            process.execPath,
            [path.join(__dirname, "../scripts/creerAdministrateur.js")],
            { env: environnement, encoding: "utf8" },
          );
          const admin = await Administrateur.findOne({
            email: environnement.ADMIN_EMAIL,
          }).select("+motDePasse");
          ids.administrateurs.push(admin._id);
          clients.admin.email = admin.email;
          verifier.ok(await bcrypt.compare(motDePasse, admin.motDePasse));
          environnement.ADMIN_MOT_DE_PASSE = "AutreMotDePasse123!";
          execFileSync(
            process.execPath,
            [path.join(__dirname, "../scripts/creerAdministrateur.js")],
            { env: environnement, encoding: "utf8" },
          );
          verifier.equal(
            (await Administrateur.findById(admin._id).select("+motDePasse"))
              .motDePasse,
            admin.motDePasse,
          );
          admin.prenom = "Corrigé";
          await admin.save();
          verifier.equal(
            admin.motDePasse,
            (await Administrateur.findById(admin._id).select("+motDePasse"))
              .motDePasse,
          );
        },
      );
      await contexte.test(
        "Connexion Administrateur : rôle du serveur, JWT minimal et cookie HttpOnly",
        async () => {
          const resultat = await connecter(clients.admin, {
            role: "apprenant",
          });
          verifier.equal(resultat.statut, 200);
          verifier.equal(resultat.donnees.utilisateur.role, "admin");
          const cookie = resultat.entetes.get("set-cookie");
          verifier.match(cookie, /HttpOnly/i);
          verifier.match(cookie, /SameSite=Lax/i);
          verifier.match(cookie, /Max-Age=28800/);
          const contenu = jwt.verify(
            clients.admin.cookie.slice("cfp_session=".length),
            process.env.JWT_SECRET,
            { algorithms: ["HS256"] },
          );
          verifier.deepEqual(Object.keys(contenu).sort(), [
            "aud",
            "exp",
            "iat",
            "id",
            "iss",
            "role",
          ]);
          verifier.equal(contenu.exp - contenu.iat, 28800);
          verifier.equal(
            (await envoyer("GET", "/auth/moi", undefined, clients.admin))
              .donnees.utilisateur.role,
            "admin",
          );
        },
      );
      await contexte.test(
        "Inscription des rôles et refus des emails utilisés dans une autre collection",
        async () => {
          domaine = (
            await envoyer(
              "POST",
              "/domaines",
              { nom: prefixe + "Domaine", sousDomaines: ["Web"] },
              clients.admin,
            )
          ).donnees;
          ids.domaines.push(domaine._id);
          for (const cle of [
            "formateur",
            "autreFormateur",
            "attente",
            "refuse",
          ]) {
            const resultat = await envoyer("POST", "/formateurs/inscription", {
              ...informations(cle),
              domaines: [{ domaine: domaine._id, sousDomaine: "Web" }],
              statut: "valide",
              role: "admin",
            });
            verifier.equal(resultat.statut, 201);
            verifier.equal(resultat.donnees.formateur.statut, "en_attente");
            ids.formateurs.push(resultat.donnees.formateur._id);
            clients[cle].id = resultat.donnees.formateur._id;
            clients[cle].email = informations(cle).email;
            if (cle !== "attente")
              verifier.equal(
                (
                  await envoyer(
                    "PATCH",
                    `/formateurs/${clients[cle].id}/statut`,
                    { statut: cle === "refuse" ? "refuse" : "valide" },
                    clients.admin,
                  )
                ).statut,
                200,
              );
          }
          for (const cle of ["apprenant", "autreApprenant"]) {
            const resultat = await envoyer(
              "POST",
              "/apprenants/inscription",
              informations(cle),
            );
            verifier.equal(resultat.statut, 201);
            ids.apprenants.push(resultat.donnees.apprenant._id);
            clients[cle].id = resultat.donnees.apprenant._id;
            clients[cle].email = informations(cle).email;
            verifier.equal(resultat.entetes.get("set-cookie"), null);
          }
          verifier.equal(
            (
              await envoyer("POST", "/apprenants/inscription", {
                ...informations("collision"),
                email: clients.formateur.email,
              })
            ).statut,
            409,
          );
          verifier.equal(
            (
              await envoyer("POST", "/formateurs/inscription", {
                ...informations("collision"),
                email: clients.apprenant.email,
                domaines: [{ domaine: domaine._id, sousDomaine: "Web" }],
              })
            ).statut,
            409,
          );
          verifier.equal(
            (
              await envoyer("POST", "/apprenants/inscription", {
                ...informations("collision"),
                email: clients.admin.email,
              })
            ).statut,
            409,
          );
        },
      );
      await contexte.test(
        "Formateurs en attente/refusé bloqués seulement après contrôle du mot de passe",
        async () => {
          verifier.equal(
            (await connecter(clients.attente, { motDePasse: "Incorrect123!" }))
              .statut,
            401,
          );
          const attente = await connecter(clients.attente);
          verifier.equal(attente.statut, 403);
          verifier.match(attente.donnees.message, /attente de validation/);
          const refus = await connecter(clients.refuse);
          verifier.equal(refus.statut, 403);
          verifier.match(refus.donnees.message, /refusée/);
          for (const cle of [
            "formateur",
            "autreFormateur",
            "apprenant",
            "autreApprenant",
          ])
            verifier.equal((await connecter(clients[cle])).statut, 200);
        },
      );
      await contexte.test(
        "Identifiants incorrects génériques et ambiguïté existante refusée sans supprimer les comptes",
        async () => {
          const mauvaise = await connecter(clients.apprenant, {
            motDePasse: "Incorrect123!",
          });
          const absente = await connecter({
            email: prefixe + "inconnu@example.com",
          });
          verifier.equal(mauvaise.statut, 401);
          verifier.deepEqual(absente.donnees, mauvaise.donnees);
          const doublon = await Apprenant.create({
            ...informations("doublon"),
            email: clients.formateur.email,
          });
          ids.apprenants.push(doublon._id);
          verifier.equal((await connecter(clients.formateur)).statut, 401);
          verifier.equal(
            (await envoyer("GET", "/auth/moi", undefined, clients.formateur))
              .statut,
            401,
          );
          await Apprenant.deleteOne({ _id: doublon._id });
          verifier.equal((await connecter(clients.formateur)).statut, 200);
        },
      );
      await contexte.test(
        "Absence, altération et expiration du JWT refusées ; utilisateur supprimé ou formateur dévalidé refusé",
        async () => {
          verifier.equal((await envoyer("GET", "/auth/moi")).statut, 401);
          for (const jeton of [
            "invalide",
            jwt.sign(
              { id: clients.apprenant.id, role: "apprenant" },
              "une_autre_cle_de_test",
            ),
            jwt.sign(
              { id: clients.apprenant.id, role: "apprenant" },
              process.env.JWT_SECRET,
              { expiresIn: -1, issuer: "cfp", audience: "cfp-web" },
            ),
            jwt.sign(
              { id: String(new mongoose.Types.ObjectId()), role: "apprenant" },
              process.env.JWT_SECRET,
              { expiresIn: "1h", issuer: "cfp", audience: "cfp-web" },
            ),
          ])
            verifier.equal(
              (
                await envoyer("GET", "/auth/moi", undefined, {
                  cookie: "cfp_session=" + jeton,
                })
              ).statut,
              401,
            );
          await Formateur.updateOne(
            { _id: clients.formateur.id },
            { $set: { statut: "refuse" } },
          );
          verifier.equal(
            (await envoyer("GET", "/modules", undefined, clients.formateur))
              .statut,
            401,
          );
          await Formateur.updateOne(
            { _id: clients.formateur.id },
            { $set: { statut: "valide" } },
          );
        },
      );
      await contexte.test(
        "Routes publiques conservées, routes administratives séparées et CSRF/CORS contrôlés",
        async () => {
          for (const chemin of [
            "/domaines",
            "/formateurs/valides",
            "/modules/valides",
            "/formations",
            "/formations/formateurs",
          ])
            verifier.equal((await envoyer("GET", chemin)).statut, 200);
          for (const chemin of [
            "/formateurs",
            "/apprenants",
            "/modules/admin",
            "/modules",
            "/seances",
            "/inscriptions/mes-inscriptions",
          ])
            verifier.equal((await envoyer("GET", chemin)).statut, 401);
          for (const cle of ["formateur", "apprenant"])
            for (const chemin of [
              "/formateurs",
              "/apprenants",
              "/modules/admin",
            ])
              verifier.equal(
                (await envoyer("GET", chemin, undefined, clients[cle])).statut,
                403,
              );
          verifier.equal(
            (
              await envoyer(
                "POST",
                "/domaines",
                { nom: prefixe + "Interdit", sousDomaines: [] },
                clients.apprenant,
              )
            ).statut,
            403,
          );
          verifier.equal(
            (
              await envoyer(
                "POST",
                "/auth/deconnexion",
                undefined,
                clients.admin,
                { "X-CFP-Requete": "" },
              )
            ).statut,
            403,
          );
          verifier.equal(
            (
              await envoyer(
                "POST",
                "/auth/deconnexion",
                undefined,
                clients.admin,
                { Origin: "https://externe.example" },
              )
            ).statut,
            403,
          );
          const cors = await envoyer(
            "GET",
            "/domaines",
            undefined,
            {},
            { Origin: "http://127.0.0.1:5500" },
          );
          verifier.equal(
            cors.entetes.get("access-control-allow-origin"),
            "http://127.0.0.1:5500",
          );
          verifier.equal(
            cors.entetes.get("access-control-allow-credentials"),
            "true",
          );
        },
      );
      await contexte.test(
        "Modules et séances : propriétaire authentifié imposé, accès croisé refusé",
        async () => {
          const creation = await envoyer(
            "POST",
            "/modules",
            {
              titre: prefixe + "Module",
              description: "Programme réel",
              domaine: domaine._id,
              sousDomaine: "Web",
              formateur: clients.autreFormateur.id,
              chapitres: [
                {
                  titre: "Introduction",
                  elements: [
                    { titre: "Élément sélectionné", duree: 30 },
                    { titre: "Autre élément", duree: 30 },
                  ],
                },
              ],
            },
            clients.formateur,
          );
          verifier.equal(creation.statut, 201);
          module = creation.donnees.module;
          ids.modules.push(module._id);
          verifier.equal(module.formateur._id, clients.formateur.id);
          for (const methode of ["GET", "PUT", "DELETE"])
            verifier.equal(
              (
                await envoyer(
                  methode,
                  `/modules/${module._id}?formateur=${clients.formateur.id}`,
                  methode === "PUT"
                    ? { formateur: clients.formateur.id }
                    : undefined,
                  clients.autreFormateur,
                )
              ).statut,
              403,
            );
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/modules?formateur=${clients.formateur.id}`,
                undefined,
                clients.autreFormateur,
              )
            ).donnees.length,
            0,
          );
          verifier.equal(
            (
              await envoyer(
                "PATCH",
                `/modules/${module._id}/statut`,
                { statut: "valide" },
                clients.apprenant,
              )
            ).statut,
            403,
          );
          verifier.equal(
            (
              await envoyer(
                "PATCH",
                `/modules/${module._id}/statut`,
                { statut: "valide" },
                clients.admin,
              )
            ).statut,
            200,
          );
          const date = new Date();
          date.setDate(date.getDate() + 20);
          const creationSeance = await envoyer(
            "POST",
            "/seances",
            {
              formateur: clients.autreFormateur.id,
              module: module._id,
              chapitres: [
                {
                  chapitre: module.chapitres[0]._id,
                  elements: [module.chapitres[0].elements[0]._id],
                },
              ],
              date: date.toISOString().slice(0, 10),
              heureDebut: "09:00",
              heureFin: "10:00",
              tarif: 150,
              mode: "les_deux",
              nombrePlaces: 2,
            },
            clients.formateur,
          );
          verifier.equal(creationSeance.statut, 201);
          seance = creationSeance.donnees.seance;
          ids.seances.push(seance._id);
          verifier.equal(seance.formateur._id, clients.formateur.id);
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/seances/${seance._id}?formateur=${clients.formateur.id}`,
                undefined,
                clients.autreFormateur,
              )
            ).statut,
            403,
          );
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/inscriptions/seance/${seance._id}?formateur=${clients.formateur.id}`,
                undefined,
                clients.autreFormateur,
              )
            ).statut,
            403,
          );
        },
      );
      await contexte.test(
        "Parcours de séance : identifiant validé, absence de redirection externe et refus des autres rôles",
        async () => {
          verifier.equal(
            (
              await connecter(clients.apprenant, {
                seance: "https://externe.example",
              })
            ).statut,
            400,
          );
          const resultat = await connecter(clients.apprenant, {
            seance: seance._id,
            redirection: "https://externe.example",
          });
          verifier.equal(resultat.statut, 200);
          verifier.equal(resultat.donnees.seance, seance._id);
          verifier.equal(resultat.donnees.redirection, undefined);
          for (const cle of ["admin", "formateur"])
            verifier.equal(
              (
                await envoyer(
                  "POST",
                  "/inscriptions",
                  { seance: seance._id, modeParticipation: "distance" },
                  clients[cle],
                )
              ).statut,
              403,
            );
        },
      );
      await contexte.test(
        "Inscription authentifiée et consultation limitée au bon apprenant",
        async () => {
          const configuration = await mongoose.connection.db
            .admin()
            .command({ hello: 1 });
          const resultat = await envoyer(
            "POST",
            "/inscriptions",
            {
              apprenant: clients.autreApprenant.id,
              seance: seance._id,
              modeParticipation: "distance",
            },
            clients.apprenant,
          );
          if (!configuration.setName && configuration.msg !== "isdbgrid") {
            verifier.equal(resultat.statut, 500);
            contexte.diagnostic(
              "Standalone : inscription transactionnelle refusée, scénario complet réservé au replica set.",
            );
            return;
          }
          verifier.equal(resultat.statut, 201);
          inscription = resultat.donnees.inscription;
          verifier.equal(inscription.apprenant, clients.apprenant.id);
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/inscriptions/${inscription._id}?apprenant=${clients.apprenant.id}`,
                undefined,
                clients.autreApprenant,
              )
            ).statut,
            403,
          );
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/inscriptions/apprenant/${clients.apprenant.id}`,
                undefined,
                clients.autreApprenant,
              )
            ).statut,
            403,
          );
          const liste = await envoyer(
            "GET",
            `/inscriptions/mes-inscriptions?apprenant=${clients.apprenant.id}`,
            undefined,
            clients.autreApprenant,
          );
          verifier.equal(liste.donnees.inscriptions.length, 0);
          verifier.equal(
            (
              await envoyer(
                "POST",
                "/inscriptions",
                { seance: seance._id, modeParticipation: "distance" },
                clients.apprenant,
              )
            ).statut,
            409,
          );
          verifier.equal(
            (
              await envoyer(
                "GET",
                "/inscriptions/mes-inscrits",
                undefined,
                clients.formateur,
              )
            ).donnees.length,
            1,
          );
          const detail = await envoyer(
            "GET",
            `/inscriptions/${inscription._id}`,
            undefined,
            clients.apprenant,
          );
          verifier.equal(detail.statut, 200);
          verifier.equal(detail.donnees.seance.programme[0].elements.length, 1);
          verifier.equal(
            (
              await envoyer(
                "GET",
                `/apprenants/${clients.apprenant.id}`,
                undefined,
                clients.admin,
              )
            ).donnees.nombreInscriptions,
            1,
          );
          verifier.equal(
            (
              await envoyer(
                "DELETE",
                `/seances/${seance._id}`,
                undefined,
                clients.formateur,
              )
            ).statut,
            409,
          );
        },
      );
      await contexte.test(
        "Fichiers privés protégés, y compris URL encodée ; déconnexion efface le cookie sans révoquer un JWT copié",
        async () => {
          for (const chemin of [
            "/pages/admin/dashboard.html",
            "/pages/%61dmin/dashboard.html",
            "/pages/apprenant/dashboard.html",
          ])
            verifier.equal((await envoyer("GET", chemin)).statut, 302);
          verifier.equal(
            (
              await envoyer(
                "GET",
                "/pages/admin/dashboard.html",
                undefined,
                clients.apprenant,
              )
            ).entetes.get("location"),
            "/pages/apprenant/dashboard.html",
          );
          verifier.equal(
            (
              await envoyer(
                "GET",
                "/pages/admin/dashboard.html",
                undefined,
                clients.admin,
              )
            ).statut,
            200,
          );
          const ancienneSession = clients.apprenant.cookie;
          const resultat = await envoyer(
            "POST",
            "/auth/deconnexion",
            undefined,
            clients.apprenant,
          );
          verifier.equal(resultat.statut, 200);
          verifier.match(resultat.entetes.get("set-cookie"), /cfp_session=;/);
          verifier.match(resultat.entetes.get("set-cookie"), /HttpOnly/i);
          clients.apprenant.cookie = "";
          verifier.equal(
            (
              await envoyer(
                "GET",
                "/inscriptions/mes-inscriptions",
                undefined,
                clients.apprenant,
              )
            ).statut,
            401,
          );
          verifier.equal(
            (
              await envoyer("GET", "/auth/moi", undefined, {
                cookie: ancienneSession,
              })
            ).statut,
            200,
          );
        },
      );
      await contexte.test(
        "Limitation réelle à dix tentatives de connexion par fenêtre de quinze minutes",
        async () => {
          await connecter(clients.admin);
          for (let numero = 0; numero < 10; numero++)
            verifier.equal(
              (await connecter({ email: prefixe + "absent@example.com" }))
                .statut,
              401,
            );
          verifier.equal(
            (await connecter({ email: prefixe + "absent@example.com" })).statut,
            429,
          );
        },
      );
    } finally {
      await Inscription.deleteMany({ apprenant: { $in: ids.apprenants } });
      for (const [cle, Modele] of Object.entries({
        seances: Seance,
        modules: Module,
        domaines: Domaine,
        formateurs: Formateur,
        apprenants: Apprenant,
        administrateurs: Administrateur,
      }))
        if (ids[cle].length)
          await Modele.deleteMany({ _id: { $in: ids[cle] } });
      await mongoose.disconnect();
      if (serveurTest) serveurTest.kill();
    }
  },
);
