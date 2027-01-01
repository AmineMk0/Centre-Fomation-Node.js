const router = require("express").Router();
const { verifierAuthentification } = require("../middlewares/authentification");
const { verifierRole } = require("../middlewares/autorisation");
const {
  soumettreQcm,
  listerResultatsApprenant,
  listerResultatsFormateur,
  consulterResultat,
} = require("../controllers/resultatQcmController");
router.use(verifierAuthentification);
router.post("/", verifierRole("apprenant"), soumettreQcm);
router.get("/apprenant", verifierRole("apprenant"), listerResultatsApprenant);
router.get("/formateur", verifierRole("formateur"), listerResultatsFormateur);
router.get("/:id", verifierRole("apprenant", "formateur"), consulterResultat);
module.exports = router;
