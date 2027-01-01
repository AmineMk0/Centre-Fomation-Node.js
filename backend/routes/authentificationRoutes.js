const router = require("express").Router();
const {
  connecterUtilisateur,
  deconnecterUtilisateur,
  recupererUtilisateurConnecte,
} = require("../controllers/authentificationController");
const { verifierAuthentification } = require("../middlewares/authentification");
router.post("/connexion", connecterUtilisateur);
router.post("/deconnexion", deconnecterUtilisateur);
router.get("/moi", verifierAuthentification, recupererUtilisateurConnecte);
module.exports = router;
