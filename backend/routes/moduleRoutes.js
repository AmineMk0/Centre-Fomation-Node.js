const express = require("express");
const {
  ajouterModule,
  listerModules,
  chercherModuleParId,
  modifierModule,
  supprimerModule,
  listerModulesAdmin,
  consulterModuleAdmin,
  modifierStatutModule,
  listerModulesValides,
} = require("../controllers/moduleController");
const router = express.Router();

const { verifierAuthentification } = require("../middlewares/authentification");
const { verifierRole } = require("../middlewares/autorisation");
router.get("/valides", listerModulesValides);
router.get(
  "/admin",
  verifierAuthentification,
  verifierRole("admin"),
  listerModulesAdmin,
);
router.get(
  "/admin/:id",
  verifierAuthentification,
  verifierRole("admin"),
  consulterModuleAdmin,
);
router.patch(
  "/:id/statut",
  verifierAuthentification,
  verifierRole("admin"),
  modifierStatutModule,
);
router.use(verifierAuthentification, verifierRole("formateur"));
router.post("/", ajouterModule);
router.get("/", listerModules);
router.get("/:id", chercherModuleParId);
router.put("/:id", modifierModule);
router.delete("/:id", supprimerModule);

module.exports = router;
