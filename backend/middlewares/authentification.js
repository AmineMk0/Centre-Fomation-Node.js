const mongoose = require("mongoose");
const { lireJeton } = require("../utils/session");
const { modelesComptes, chercherComptes } = require("../utils/comptes");
async function verifierAuthentification(req, res, next) {
  res.set("Cache-Control", "no-store");
  try {
    if (!req.cookies.cfp_session) return refuserConnexion(req, res);
    let contenu;
    try {
      contenu = lireJeton(req.cookies.cfp_session);
    } catch {
      return refuserConnexion(req, res);
    }
    if (!["admin", "formateur", "apprenant"].includes(contenu.role))
      return refuserConnexion(req, res);
    const Modele = modelesComptes[contenu.role];
    if (!Modele || !mongoose.isObjectIdOrHexString(contenu.id))
      return refuserConnexion(req, res);
    const utilisateur = await Modele.findById(contenu.id);
    if (
      !utilisateur ||
      (contenu.role === "formateur" && utilisateur.statut !== "valide")
    )
      return refuserConnexion(req, res);
    if ((await chercherComptes(utilisateur.email)).length !== 1)
      return refuserConnexion(req, res);
    req.utilisateur = { id: utilisateur._id, role: contenu.role };
    req.compte = utilisateur;
    next();
  } catch (erreur) {
    console.error("Vérification de session impossible :", erreur.name);
    res
      .status(500)
      .json({ message: "La vérification de la session est indisponible." });
  }
}
function refuserConnexion(req, res) {
  if (req.pagePrivee) return res.redirect("/pages/public/login.html");
  return res.status(401).json({ message: "Veuillez vous connecter." });
}
module.exports = { verifierAuthentification };
