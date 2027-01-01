const express = require("express");
const {
  programmerSeance,
  listerSeances,
  chercherSeanceParId,
  modifierSeance,
  supprimerSeance,
} = require("../controllers/seanceController");
const router = express.Router();
const { verifierAuthentification } = require("../middlewares/authentification");
const { verifierRole } = require("../middlewares/autorisation");
router.use(verifierAuthentification, verifierRole("formateur"));
router.post("/", programmerSeance);
router.get("/", listerSeances);
router.get("/:id", chercherSeanceParId);
router.put("/:id", modifierSeance);
router.delete("/:id", supprimerSeance);
module.exports = router;
