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
const Administrateur = require("../models/Administrateur"),
  Formateur = require("../models/Formateur"),
  Apprenant = require("../models/Apprenant"),
  Module = require("../models/Module"),
  Domaine = require("../models/Domaine"),
  Seance = require("../models/Seance"),
  Inscription = require("../models/Inscription"),
  Qcm = require("../models/Qcm");
const adresse = `http://127.0.0.1:${process.env.PORT || 3001}`;
test("Tableaux de bord : compteurs MongoDB, dates, rôles et absence de fuite", async (contexte) => {
  const prefixe = `test_tableaux_${Date.now()}_`,
    motDePasse = crypto.randomBytes(20).toString("hex");
  const ids = { modules: [], seances: [], formateurs: [], apprenants: [] };
  let admin,
    idAdmin,
    formateur,
    autreFormateur,
    apprenant,
    autreApprenant,
    vide,
    domaine,
    modules = [],
    seances = [],
    donneesFormateur,
    donneesApprenant;
  const compte = (nom) => ({
    nom: prefixe + nom,
    prenom: "Test",
    email: prefixe + nom + "@example.com",
    telephone: "0612345678",
    motDePasse,
  });
  async function connecter(document) {
    const r = await fetch(adresse + "/auth/connexion", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CFP-Requete": "1" },
      body: JSON.stringify({ email: document.email, motDePasse }),
    });
    assert.equal(r.status, 200);
    return {
      id: String(document._id),
      cookie: r.headers.get("set-cookie").split(";")[0],
    };
  }
  async function envoyer(route, client, methode = "GET", corps) {
    const r = await fetch(adresse + route, {
      method: methode,
      headers: {
        "Content-Type": "application/json",
        "X-CFP-Requete": "1",
        ...(client ? { Cookie: client.cookie } : {}),
      },
      ...(corps ? { body: JSON.stringify(corps) } : {}),
    });
    return { statut: r.status, donnees: await r.json() };
  }
  async function creerModule(client, statut = "valide") {
    const m = await Module.create({
      titre: prefixe + ids.modules.length,
      formateur: client.id,
      domaine: domaine._id,
      sousDomaine: "Web",
      statut,
      ...(statut === "refuse" ? { motifRefus: "À corriger" } : {}),
      chapitres: [
        { titre: "Chapitre", elements: [{ titre: "Élément", duree: 60 }] },
      ],
    });
    ids.modules.push(m._id);
    return m;
  }
  async function creerSeance(
    m,
    date,
    heureDebut = "09:00",
    heureFin = "10:00",
  ) {
    const s = await Seance.create({
      module: m._id,
      formateur: m.formateur,
      chapitres: [
        {
          chapitre: m.chapitres[0]._id,
          elements: [m.chapitres[0].elements[0]._id],
        },
      ],
      date,
      heureDebut,
      heureFin,
      mode: "les_deux",
      tarif: 100,
      nombrePlaces: 10,
    });
    ids.seances.push(s._id);
    return s;
  }
  try {
    await connecterBase();
    await contexte.test(
      "Préparation isolée de vrais documents et comptes authentifiés",
      async () => {
        domaine = await Domaine.create({ nom: prefixe, sousDomaines: ["Web"] });
        const a = await Administrateur.create(compte("Admin"));
        idAdmin = a._id;
        admin = await connecter(a);
        for (const nom of ["Formateur", "AutreFormateur"]) {
          const f = await Formateur.create({
            ...compte(nom),
            statut: "valide",
            domaines: [{ domaine: domaine._id, sousDomaine: "Web" }],
          });
          ids.formateurs.push(f._id);
          if (!formateur) formateur = await connecter(f);
          else autreFormateur = await connecter(f);
        }
        for (const nom of ["Apprenant", "AutreApprenant", "Vide"]) {
          const a = await Apprenant.create(compte(nom));
          ids.apprenants.push(a._id);
          const client = await connecter(a);
          if (!apprenant) apprenant = client;
          else if (!autreApprenant) autreApprenant = client;
          else vide = client;
        }
        modules = [
          await creerModule(formateur),
          await creerModule(formateur, "en_attente"),
          await creerModule(formateur, "refuse"),
          await creerModule(autreFormateur, "en_attente"),
        ];
        const n = new Date(),
          jour = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
        seances = [
          await creerSeance(modules[0], "2098-01-02"),
          await creerSeance(modules[0], "2098-01-01"),
          await creerSeance(modules[0], "2001-01-01"),
          await creerSeance(modules[0], jour, "00:00", "23:59"),
          await creerSeance(modules[3], "2098-01-03"),
        ];
        // Ce sont seulement les inscriptions des fixtures, pas une réservation HTTP simulée.
        for (const s of seances)
          await Inscription.create({
            apprenant: apprenant.id,
            seance: s._id,
            modeParticipation: "distance",
          });
        await Inscription.create({
          apprenant: autreApprenant.id,
          seance: seances[0]._id,
          modeParticipation: "presentiel",
        });
        for (const s of [seances[0], seances[2], seances[3]]) {
          const bonne = new mongoose.Types.ObjectId();
          await Qcm.create({
            titre: prefixe,
            seance: s._id,
            formateur: formateur.id,
            questions: [
              {
                enonce: "Question",
                points: 1,
                propositions: [{ _id: bonne, texte: "Oui" }, { texte: "Non" }],
                bonneReponse: bonne,
              },
            ],
          });
        }
      },
    );
    await contexte.test(
      "Administrateur : six compteurs exacts et listes bornées",
      async () => {
        const r = await envoyer("/tableau-bord/admin", admin);
        assert.equal(r.statut, 200);
        const attendus = {
          nombreFormateurs: await Formateur.countDocuments(),
          formateursEnAttente: await Formateur.countDocuments({
            statut: "en_attente",
          }),
          nombreApprenants: await Apprenant.countDocuments(),
          nombreModules: await Module.countDocuments(),
          modulesEnAttente: await Module.countDocuments({
            statut: "en_attente",
          }),
          nombreDomaines: await Domaine.countDocuments(),
          nombreInscriptions: await Inscription.countDocuments(),
        };
        assert.deepEqual(r.donnees.statistiques, attendus);
        for (const cle of [
          "demandesFormateurs",
          "demandesModules",
          "dernieresInscriptions",
        ])
          assert.ok(r.donnees[cle].length <= 5);
        assert.ok(
          r.donnees.demandesModules.every((m) => m.titre && m.formateur),
        );
        assert.equal(r.donnees.utilisateur.prenom, "Test");
      },
    );
    await contexte.test(
      "Formateur : données propres, apprenants distincts et places réelles",
      async () => {
        const r = await envoyer("/tableau-bord/formateur", formateur);
        assert.equal(r.statut, 200);
        donneesFormateur = r.donnees;
        assert.deepEqual(r.donnees.statistiques, {
          nombreModules: 3,
          modulesValides: 1,
          modulesEnAttente: 1,
          seancesAVenir: 2,
          nombreApprenants: 2,
        });
        assert.deepEqual(
          r.donnees.prochainesSeances.map((s) => s._id),
          [String(seances[1]._id), String(seances[0]._id)],
        );
        assert.equal(r.donnees.prochainesSeances[1].nombreInscrits, 2);
        assert.equal(r.donnees.prochainesSeances[1].placesDisponibles, 8);
        assert.ok(
          r.donnees.modules.every((m) =>
            ids.modules.slice(0, 3).some((id) => String(id) === m._id),
          ),
        );
      },
    );
    await contexte.test(
      "Apprenant : cinq inscriptions, trois futures, une terminée, deux QCM accessibles",
      async () => {
        const r = await envoyer("/tableau-bord/apprenant", apprenant);
        assert.equal(r.statut, 200);
        donneesApprenant = r.donnees;
        assert.deepEqual(r.donnees.statistiques, {
          nombreInscriptions: 5,
          seancesAVenir: 3,
          seancesTerminees: 1,
          qcmDisponibles: 2,
        });
        assert.deepEqual(
          r.donnees.prochainesSeances.map((s) => s._id),
          [
            String(seances[1]._id),
            String(seances[0]._id),
            String(seances[4]._id),
          ],
        );
        assert.ok(
          r.donnees.prochainesSeances.every(
            (s) => s.modeParticipation === "distance" && s.formateur.nom,
          ),
        );
      },
    );
    await contexte.test(
      "Compte sans inscription : zéros réels et listes vides",
      async () => {
        const r = await envoyer("/tableau-bord/apprenant", vide);
        assert.deepEqual(r.donnees.statistiques, {
          nombreInscriptions: 0,
          seancesAVenir: 0,
          seancesTerminees: 0,
          qcmDisponibles: 0,
        });
        assert.deepEqual(r.donnees.prochainesSeances, []);
      },
    );
    await contexte.test(
      "Rôles, sessions et identifiants de tiers : aucun contournement",
      async () => {
        for (const role of ["admin", "formateur", "apprenant"]) {
          assert.equal((await envoyer(`/tableau-bord/${role}`)).statut, 401);
          for (const [client, r] of [
            [admin, "admin"],
            [formateur, "formateur"],
            [apprenant, "apprenant"],
          ])
            if (r !== role)
              assert.equal(
                (await envoyer(`/tableau-bord/${role}`, client)).statut,
                403,
              );
        }
        assert.deepEqual(
          (
            await envoyer(
              `/tableau-bord/formateur?formateur=${autreFormateur.id}`,
              formateur,
            )
          ).donnees,
          donneesFormateur,
        );
        assert.deepEqual(
          (
            await envoyer(
              `/tableau-bord/apprenant?apprenant=${autreApprenant.id}`,
              apprenant,
            )
          ).donnees,
          donneesApprenant,
        );
        await Formateur.updateOne(
          { _id: formateur.id },
          { $set: { statut: "en_attente" } },
        );
        assert.equal(
          (await envoyer("/tableau-bord/formateur", formateur)).statut,
          401,
        );
        await Formateur.updateOne(
          { _id: formateur.id },
          { $set: { statut: "valide" } },
        );
      },
    );
    await contexte.test(
      "Projections sans mot de passe, réponses QCM ou données personnelles de tiers",
      async () => {
        for (const [role, client] of [
          ["admin", admin],
          ["formateur", formateur],
          ["apprenant", apprenant],
        ]) {
          const texte = JSON.stringify(
            (await envoyer(`/tableau-bord/${role}`, client)).donnees,
          );
          for (const champ of [
            '"motDePasse"',
            '"bonneReponse"',
            '"questions"',
            '"telephone"',
          ])
            assert.ok(!texte.includes(champ), champ);
        }
      },
    );
    await contexte.test(
      "Dates attribuées aux nouvelles opérations, aucune date inventée sur les anciens documents",
      async () => {
        assert.equal(
          (await Module.findById(modules[0]._id).lean()).dateSoumission,
          undefined,
        );
        const f = await envoyer("/formateurs/inscription", undefined, "POST", {
          ...compte("Nouveau"),
          domaines: [{ domaine: domaine._id, sousDomaine: "Web" }],
          dateInscription: "2000-01-01",
        });
        assert.equal(f.statut, 201);
        ids.formateurs.push(f.donnees.formateur._id);
        assert.ok(
          new Date(f.donnees.formateur.dateInscription).getFullYear() > 2000,
        );
        const corps = {
          titre: prefixe + "API",
          domaine: String(domaine._id),
          sousDomaine: "Web",
          chapitres: [
            { titre: "Chapitre", elements: [{ titre: "Element", duree: 60 }] },
          ],
          dateSoumission: "2000-01-01",
        };
        const m = await envoyer("/modules", formateur, "POST", corps);
        assert.equal(m.statut, 201);
        ids.modules.push(m.donnees.module._id);
        assert.ok(
          new Date(m.donnees.module.dateSoumission).getFullYear() > 2000,
        );
        const modification = await envoyer(
          `/modules/${m.donnees.module._id}`,
          formateur,
          "PUT",
          corps,
        );
        assert.equal(modification.statut, 200);
        assert.ok(
          new Date(modification.donnees.module.dateSoumission) >=
            new Date(m.donnees.module.dateSoumission),
        );
      },
    );
    await contexte.test(
      "Listes limitées à cinq, compteurs indépendants des limites",
      async () => {
        for (let i = 0; i < 6; i++)
          await creerModule(autreFormateur, "en_attente");
        const r = await envoyer("/tableau-bord/formateur", autreFormateur);
        assert.equal(r.donnees.modules.length, 5);
        assert.equal(r.donnees.statistiques.nombreModules, 7);
        assert.equal(
          (await envoyer("/tableau-bord/admin", admin)).donnees.demandesModules
            .length,
          5,
        );
      },
    );
  } finally {
    if (mongoose.connection.readyState === 1) {
      await Qcm.deleteMany({ seance: { $in: ids.seances } });
      await Inscription.deleteMany({ seance: { $in: ids.seances } });
      await Seance.deleteMany({ _id: { $in: ids.seances } });
      await Module.deleteMany({ _id: { $in: ids.modules } });
      await Formateur.deleteMany({ _id: { $in: ids.formateurs } });
      await Apprenant.deleteMany({ _id: { $in: ids.apprenants } });
      if (domaine) await Domaine.deleteOne({ _id: domaine._id });
      if (idAdmin) await Administrateur.deleteOne({ _id: idAdmin });
      await mongoose.disconnect();
    }
  }
});
