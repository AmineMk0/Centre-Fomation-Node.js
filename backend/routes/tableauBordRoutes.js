const router = require("express").Router();
const { verifierAuthentification } = require("../middlewares/authentification");
const { verifierRole } = require("../middlewares/autorisation");
const {
  recupererTableauBordAdmin,
  recupererTableauBordFormateur,
  recupererTableauBordApprenant,
} = require("../controllers/tableauBordController");
router.use(verifierAuthentification);
router.get("/admin", verifierRole("admin"), recupererTableauBordAdmin);
router.get(
  "/formateur",
  verifierRole("formateur"),
  recupererTableauBordFormateur,
);
router.get(
  "/apprenant",
  verifierRole("apprenant"),
  recupererTableauBordApprenant,
);
module.exports = router;
