const router = require("express").Router();
const {
  inscrireApprenant,
  listerApprenants,
  chercherApprenantParId,
} = require("../controllers/apprenantController");
router.post("/inscription", inscrireApprenant);
const { verifierAuthentification } = require("../middlewares/authentification");
const { verifierRole } = require("../middlewares/autorisation");
router.use(verifierAuthentification, verifierRole("admin"));
router.get("/", listerApprenants);
router.get("/:id", chercherApprenantParId);
module.exports = router;
