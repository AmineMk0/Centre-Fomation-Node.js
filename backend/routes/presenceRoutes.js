const router = require("express").Router();
const { verifierAuthentification } = require("../middlewares/authentification");
const { verifierRole } = require("../middlewares/autorisation");
const {
  lancerVerification,
  recupererVerificationActive,
  confirmerPresence,
  recupererReponses,
  recupererHistoriqueVerifications,
} = require("../controllers/presenceController");
router.use(verifierAuthentification);
// Relire les confirmations et délais sans réponse conservée en cache.
router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
router.post("/verifications", verifierRole("formateur"), lancerVerification);
router.get(
  "/seance/:id/active",
  verifierRole("formateur", "apprenant"),
  recupererVerificationActive,
);
router.post(
  "/verifications/:id/confirmer",
  verifierRole("apprenant"),
  confirmerPresence,
);
router.get(
  "/verifications/:id/reponses",
  verifierRole("formateur"),
  recupererReponses,
);
router.get(
  "/seance/:id/historique",
  verifierRole("formateur"),
  recupererHistoriqueVerifications,
);
module.exports = router;
