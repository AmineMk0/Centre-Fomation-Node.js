const path = require("node:path");
require("dotenv").config({
  path: path.join(__dirname, "../.env"),
  quiet: true,
});
const mongoose = require("mongoose");
const Administrateur = require("../models/Administrateur");
const { connecterBase } = require("../db");
const { avecEmailReserve } = require("../utils/comptes");
const { validerCompte } = require("../utils/informationsCompte");
async function creerAdministrateur() {
  try {
    const informations = validerCompte(
      {
        nom: process.env.ADMIN_NOM,
        prenom: process.env.ADMIN_PRENOM,
        email: process.env.ADMIN_EMAIL,
        motDePasse: process.env.ADMIN_MOT_DE_PASSE,
      },
      false,
    );
    await connecterBase();
    await Administrateur.init();
    if (await Administrateur.exists({ email: informations.email })) {
      console.log(
        "Cet administrateur existe déjà. Son mot de passe est conservé.",
      );
      return;
    }
    await avecEmailReserve(informations.email, () =>
      Administrateur.create(informations),
    );
    console.log("Administrateur créé.");
  } catch (erreur) {
    console.error(
      "Création impossible :",
      erreur.statut
        ? erreur.message
        : "Vérifier les variables ADMIN et la connexion MongoDB.",
    );
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
creerAdministrateur();
