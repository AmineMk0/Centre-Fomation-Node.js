const express = require("express");
const {
  listerFormations,
  chercherFormationParId,
  consulterSeance,
  listerFormateursDisponibles,
} = require("../controllers/formationController");
const router = express.Router();
// Les disponibilités et les validations sont relues à chaque consultation publique.
router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
router.get("/", listerFormations);
router.get("/formateurs", listerFormateursDisponibles);
router.get("/seances/:id", consulterSeance);
router.get("/:id", chercherFormationParId);
module.exports = router;
