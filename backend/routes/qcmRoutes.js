const router = require("express").Router();
const { verifierAuthentification } = require("../middlewares/authentification");
const { verifierRole } = require("../middlewares/autorisation");
const {
  ajouterQcm,
  listerQcmFormateur,
  consulterQcmFormateur,
  modifierQcm,
  supprimerQcm,
  listerQcmSeance,
  consulterQcmApprenant,
} = require("../controllers/qcmController");
router.use(verifierAuthentification);
router.get("/seance/:id", verifierRole("apprenant"), listerQcmSeance);
router.get("/:id/passer", verifierRole("apprenant"), consulterQcmApprenant);
router.use(verifierRole("formateur"));
router.post("/", ajouterQcm);
router.get("/", listerQcmFormateur);
router.get("/:id", consulterQcmFormateur);
router.put("/:id", modifierQcm);
router.delete("/:id", supprimerQcm);
module.exports = router;
