const router = require("express").Router();
const {
  inscrireSeance,
  confirmerParticipation,
  listerInscriptionsApprenant,
  listerInscritsSeance,
  listerInscritsFormateur,
  consulterInscription,
} = require("../controllers/inscriptionController");
const { verifierAuthentification } = require("../middlewares/authentification");
const { verifierRole } = require("../middlewares/autorisation");
router.use(verifierAuthentification);
router.patch(
  "/:id/participation",
  verifierRole("formateur"),
  confirmerParticipation,
);
router.post("/", verifierRole("apprenant"), inscrireSeance);
router.get(
  "/mes-inscriptions",
  verifierRole("apprenant"),
  listerInscriptionsApprenant,
);
router.get("/mes-inscrits", verifierRole("formateur"), listerInscritsFormateur);
router.get(
  "/apprenant/:id",
  verifierRole("admin"),
  listerInscriptionsApprenant,
);
router.get("/seance/:id", verifierRole("formateur"), listerInscritsSeance);
router.get(
  "/formateur/:id",
  verifierRole("formateur"),
  listerInscritsFormateur,
);
router.get(
  "/:id",
  verifierRole("apprenant", "formateur", "admin"),
  consulterInscription,
);
module.exports = router;
