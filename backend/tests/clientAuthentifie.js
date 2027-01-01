const { lireConfigurationMongo } = require("../db");
// Adaptateur des tests des étapes 2 à 8 : les identités choisies ici sont de vrais comptes de test.
// Aucune fonction de ce fichier n'est chargée par le serveur ou le frontend.
const { after } = require("node:test");
const mongoose = require("mongoose");
const path = require("node:path");
const crypto = require("node:crypto");
require("dotenv").config({
  path: path.join(__dirname, "../.env"),
  quiet: true,
});
const Administrateur = require("../models/Administrateur");
const comptes = new Map();
const adresse = "http://127.0.0.1:" + (process.env.PORT || 3001);
const motDePasseAdmin = crypto.randomBytes(24).toString("hex");
let administrateur, preparation;
async function connexionBase() {
  const configuration = lireConfigurationMongo();
  return mongoose.createConnection(configuration.uri, configuration.options).asPromise();
}
async function preparerAdministrateur() {
  if (!preparation)
    preparation = (async () => {
      const connexion = await connexionBase();
      try {
        const Modele = connexion.model("Administrateur", Administrateur.schema);
        administrateur = await Modele.create({
          nom: "Test authentifié",
          prenom: "Admin",
          email: `test_client_cfp_${process.pid}_${Date.now()}@example.com`,
          motDePasse: motDePasseAdmin,
        });
        return {
          id: String(administrateur._id),
          email: administrateur.email,
          motDePasse: motDePasseAdmin,
        };
      } finally {
        await connexion.close();
      }
    })();
  return preparation;
}
async function ouvrirSession(compte) {
  if (compte.cookie) return compte.cookie;
  const reponse = await fetch(adresse + "/auth/connexion", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-CFP-Requete": "1" },
    body: JSON.stringify({
      email: compte.email,
      motDePasse: compte.motDePasse,
    }),
  });
  if (!reponse.ok) return "";
  compte.cookie = reponse.headers.get("set-cookie").split(";")[0];
  return compte.cookie;
}
async function fetchAuthentifie(adresseDemandee, options = {}) {
  const url = new URL(adresseDemandee),
    chemin = url.pathname,
    methode = options.method || "GET";
  let donnees = {};
  if (typeof options.body === "string") {
    try {
      donnees = JSON.parse(options.body) || {};
    } catch {}
  } else if (options.body instanceof FormData)
    donnees = Object.fromEntries(options.body);
  const publicGet =
    methode === "GET" &&
    (/^\/formations(?:\/|$)/.test(chemin) ||
      /^\/domaines(?:\/|$)/.test(chemin) ||
      ["/formateurs/valides", "/modules/valides"].includes(chemin));
  const inscriptionPublique = [
    "/formateurs/inscription",
    "/apprenants/inscription",
  ].includes(chemin);
  let compte;
  if (!publicGet && !inscriptionPublique && chemin !== "/") {
    if (
      (/^\/modules(?:\/|$)/.test(chemin) &&
        !chemin.includes("/admin") &&
        !chemin.endsWith("/statut")) ||
      /^\/seances(?:\/|$)/.test(chemin)
    ) {
      const id = donnees.formateur || url.searchParams.get("formateur");
      compte = comptes.get(String(id));
      if (!compte)
        compte = [...comptes.values()].find(
          (compte) => compte.role === "formateur",
        );
    } else if (chemin.startsWith("/inscriptions")) {
      const id =
        donnees.apprenant ||
        url.searchParams.get("apprenant") ||
        url.searchParams.get("formateur") ||
        /\/formateur\/([^/]+)/.exec(chemin)?.[1] ||
        /\/apprenant\/([^/]+)/.exec(chemin)?.[1];
      compte = comptes.get(String(id));
      if (chemin.startsWith("/inscriptions/apprenant/"))
        compte = await preparerAdministrateur();
    } else compte = await preparerAdministrateur();
  }
  const entetes = new Headers(options.headers);
  entetes.set("X-CFP-Requete", "1");
  if (compte) entetes.set("Cookie", await ouvrirSession(compte));
  const reponse = await fetch(adresseDemandee, {
    ...options,
    headers: entetes,
  });
  if (inscriptionPublique && reponse.status === 201) {
    const resultat = await reponse.clone().json();
    const role = chemin.includes("formateurs") ? "formateur" : "apprenant",
      utilisateur = resultat[role];
    comptes.set(utilisateur._id, {
      id: utilisateur._id,
      role,
      email: utilisateur.email,
      motDePasse: donnees.motDePasse,
    });
  }
  return reponse;
}
after(async () => {
  if (!administrateur) return;
  const connexion = await connexionBase();
  try {
    await connexion
      .collection("administrateurs")
      .deleteOne({ _id: administrateur._id, email: administrateur.email });
  } finally {
    await connexion.close();
  }
});
module.exports = { fetchAuthentifie };
