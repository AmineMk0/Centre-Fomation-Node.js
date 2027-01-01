const express = require("express");
const {
  ajouterDomaine,
  listerDomaines,
  chercherDomaineParId,
  modifierDomaine,
  supprimerDomaine,
} = require("../controllers/domaineController");

const routeur = express.Router();
const { verifierAuthentification } = require("../middlewares/authentification");
const { verifierRole } = require("../middlewares/autorisation");

routeur.post(
  "/",
  verifierAuthentification,
  verifierRole("admin"),
  ajouterDomaine,
);
routeur.get("/", listerDomaines);
routeur.get("/:id", chercherDomaineParId);
routeur.put(
  "/:id",
  verifierAuthentification,
  verifierRole("admin"),
  modifierDomaine,
);
routeur.delete(
  "/:id",
  verifierAuthentification,
  verifierRole("admin"),
  supprimerDomaine,
);

module.exports = routeur;
