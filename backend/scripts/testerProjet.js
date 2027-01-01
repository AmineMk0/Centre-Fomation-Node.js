const path = require("node:path");
const fs = require("node:fs");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const mongoose = require("mongoose");
require("dotenv").config({
  path: path.join(__dirname, "../.env"),
  quiet: true,
});
const { lireConfigurationMongo } = require("../db");

async function testerProjet() {
  let serveur,
    connexion,
    baseReservee = false;
  const nomBase = "cfp_" + crypto.randomUUID().replaceAll("-", "");
  try {
    const configuration = lireConfigurationMongo(
      process.env.MONGODB_TEST_URI || process.env.MONGODB_URI,
    );
    // Remplacer uniquement le nom de base, en conservant les paramètres et l'authentification.
    const correspondance =
      /^(mongodb(?:\+srv)?:\/\/[^/?]+)(?:\/[^?]*)?(\?.*)?$/.exec(
        configuration.uri,
      );
    if (!correspondance) throw new Error("URI Atlas invalide.");
    const uriTests =
      correspondance[1] + "/" + nomBase + (correspondance[2] || "");
    const tests = lireConfigurationMongo(uriTests);
    connexion = await mongoose
      .createConnection(tests.uri, tests.options)
      .asPromise();
    if (
      connexion.name !== nomBase ||
      (await connexion.db.listCollections().toArray()).length
    )
      throw new Error("La base de test doit être nouvelle et vide.");
    baseReservee = true;
    const environnement = {
      ...process.env,
      NODE_ENV: "test",
      MONGODB_URI: uriTests,
      PORT: "3031",
      PORT_TEST_AUTH: "3032",
    };
    await new Promise((resoudre, rejeter) => {
      serveur = spawn(
        process.execPath,
        [path.join(__dirname, "../server.js")],
        {
          env: environnement,
          stdio: ["ignore", "pipe", "pipe"],
          windowsHide: true,
        },
      );
      const attente = setTimeout(
        () => rejeter(new Error("Le serveur de test Atlas ne démarre pas.")),
        30000,
      );
      serveur.stdout.on("data", (sortie) => {
        if (String(sortie).includes("Serveur CFP démarré")) {
          clearTimeout(attente);
          resoudre();
        }
      });
      serveur.once("error", (erreur) => {
        clearTimeout(attente);
        rejeter(erreur);
      });
      serveur.once("exit", () => {
        clearTimeout(attente);
        rejeter(new Error("Le serveur de test Atlas s'est arrêté."));
      });
    });
    const fichiers = fs
      .readdirSync(path.join(__dirname, "../tests"))
      .filter((f) => f.endsWith(".test.js"))
      .sort()
      .map((f) => path.join(__dirname, "../tests", f));
    const code = await new Promise((resoudre, rejeter) => {
      const execution = spawn(
        process.execPath,
        ["--test", "--test-concurrency=1", ...fichiers],
        { env: environnement, stdio: "inherit", windowsHide: true },
      );
      execution.once("error", rejeter);
      execution.once("exit", resoudre);
    });
    process.exitCode = code === 0 ? 0 : 1;
  } catch (erreur) {
    console.error(
      erreur.messagePublique ||
        "Tests Atlas non exécutés : vérifiez la connexion et les droits de création de la base de test.",
    );
    process.exitCode = 1;
  } finally {
    if (serveur && serveur.exitCode === null)
      await new Promise((resoudre) => {
        serveur.once("exit", resoudre);
        serveur.kill();
      });
    // Cette base a été créée vide par cette exécution ; jamais la base de l'application.
    if (
      baseReservee &&
      connexion?.name === nomBase &&
      /^cfp_[a-f0-9]{32}$/.test(nomBase)
    )
      await connexion.dropDatabase();
    if (connexion) await connexion.close();
  }
}
testerProjet().catch(() => {
  console.error("Nettoyage des tests Atlas à vérifier.");
  process.exitCode = 1;
});
