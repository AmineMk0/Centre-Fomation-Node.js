const express = require("express");
const recevoirPhoto = require("../middlewares/photoFormateur");
const {
  inscrireFormateur,
  listerFormateurs,
  chercherFormateurParId,
  modifierStatutFormateur,
  listerFormateursValides,
} = require("../controllers/formateurController");
const routeur = express.Router();
const { verifierAuthentification } = require("../middlewares/authentification");
const { verifierRole } = require("../middlewares/autorisation");
routeur.post("/inscription", recevoirPhoto, inscrireFormateur);
routeur.get(
  "/",
  verifierAuthentification,
  verifierRole("admin"),
  listerFormateurs,
);
routeur.get(
  "/moi",
  verifierAuthentification,
  verifierRole("formateur"),
  (req, res) => {
    req.params.id = String(req.utilisateur.id);
    return chercherFormateurParId(req, res);
  },
);
routeur.get("/valides", listerFormateursValides);
routeur.get(
  "/:id",
  verifierAuthentification,
  verifierRole("admin"),
  chercherFormateurParId,
);
routeur.patch(
  "/:id/statut",
  verifierAuthentification,
  verifierRole("admin"),
  modifierStatutFormateur,
);
module.exports = routeur;
