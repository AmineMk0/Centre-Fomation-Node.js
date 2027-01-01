const bcrypt = require("bcryptjs");
const crypto = require("node:crypto");
const mongoose = require("mongoose");
const Seance = require("../models/Seance");
const { determinerStatutSeance } = require("../utils/seanceDates");
const { chercherComptes } = require("../utils/comptes");
const {
  configurationSession,
  optionsCookie,
  creerJeton,
  presenterUtilisateur,
} = require("../utils/session");
const tentatives = new Map();
const empreinteInconnue = bcrypt.hash(
  crypto.randomBytes(32).toString("hex"),
  12,
);
async function connecterUtilisateur(req, res) {
  try {
    const maintenant = Date.now(),
      adresse = req.ip;
    for (const [cle, valeur] of tentatives)
      if (maintenant - valeur.debut > 15 * 60000) tentatives.delete(cle);
    const tentative = tentatives.get(adresse) || {
      debut: maintenant,
      nombre: 0,
    };
    if (tentative.nombre >= 10 || tentatives.size >= 10000) {
      res.set("Retry-After", "900");
      return res
        .status(429)
        .json({ message: "Trop de tentatives. Réessayez dans 15 minutes." });
    }
    tentative.nombre++;
    tentatives.set(adresse, tentative);
    const { email, motDePasse, seance } = req.body || {};
    if (
      typeof email !== "string" ||
      typeof motDePasse !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      !motDePasse ||
      Buffer.byteLength(motDePasse, "utf8") > 72
    )
      return res
        .status(400)
        .json({ message: "Adresse e-mail ou mot de passe invalide." });
    const comptes = await chercherComptes(email.trim().toLowerCase(), true);
    const compte = comptes.length === 1 ? comptes[0] : null;
    const motDePasseValide = await bcrypt.compare(
      motDePasse,
      compte ? compte.utilisateur.motDePasse : await empreinteInconnue,
    );
    if (!compte || !motDePasseValide)
      return res
        .status(401)
        .json({ message: "Adresse e-mail ou mot de passe incorrect." });
    const { utilisateur, role } = compte;
    if (role === "formateur" && utilisateur.statut !== "valide")
      return res.status(403).json({
        message:
          utilisateur.statut === "en_attente"
            ? "Votre compte est en attente de validation par l'administrateur."
            : "Votre demande d'inscription a été refusée.",
      });
    if (seance !== undefined) {
      if (!mongoose.isObjectIdOrHexString(seance))
        return res
          .status(400)
          .json({ message: "Identifiant de séance invalide." });
      const selection = await Seance.findById(seance)
        .populate("module", "statut")
        .populate("formateur", "statut");
      if (
        !selection ||
        selection.module?.statut !== "valide" ||
        selection.formateur?.statut !== "valide" ||
        determinerStatutSeance(selection) !== "a_venir"
      )
        return res
          .status(404)
          .json({ message: "Cette séance n'est plus disponible." });
    }
    const jeton = creerJeton(utilisateur, role);
    res.cookie("cfp_session", jeton, {
      ...optionsCookie(),
      maxAge: configurationSession().secondes * 1000,
    });
    res.set("Cache-Control", "no-store");
    tentatives.delete(adresse);
    return res.json({
      message: "Connexion réussie",
      utilisateur: presenterUtilisateur(utilisateur, role),
      ...(seance && role === "apprenant" ? { seance } : {}),
    });
  } catch (erreur) {
    console.error("Connexion impossible :", erreur.name);
    return res
      .status(500)
      .json({ message: "La connexion est momentanément indisponible." });
  }
}
async function deconnecterUtilisateur(req, res) {
  try {
    res.clearCookie("cfp_session", optionsCookie());
    return res.json({ message: "Déconnexion réussie." });
  } catch {
    return res.status(500).json({ message: "La déconnexion a échoué." });
  }
}
async function recupererUtilisateurConnecte(req, res) {
  try {
    res.set("Cache-Control", "no-store");
    return res.json({
      utilisateur: presenterUtilisateur(req.compte, req.utilisateur.role),
    });
  } catch {
    return res
      .status(500)
      .json({ message: "La consultation du compte a échoué." });
  }
}
module.exports = {
  connecterUtilisateur,
  deconnecterUtilisateur,
  recupererUtilisateurConnecte,
};
