const router = require("express").Router();
const { verifierAuthentification } = require("../middlewares/authentification");
const { verifierRole } = require("../middlewares/autorisation");
const {
  ajouterEvaluation,
  recupererMesEvaluations,
  recupererSeancesEvaluables,
  recupererEvaluationParId,
  calculerMoyenneEvaluations,
} = require("../controllers/evaluationController");
router.use(verifierAuthentification);
router.get(
  "/seance/:id/moyenne",
  verifierRole("formateur"),
  calculerMoyenneEvaluations,
);
router.use(verifierRole("apprenant"));
router.post("/", ajouterEvaluation);
router.get("/mes-evaluations", recupererMesEvaluations);
router.get("/seances-evaluables", recupererSeancesEvaluables);
router.get("/:id", recupererEvaluationParId);
module.exports = router;
