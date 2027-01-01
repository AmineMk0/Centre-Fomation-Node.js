const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const { lireConfigurationMongo } = require("../db");

test("Configuration Atlas : valeurs absentes et exemples refusés", () => {
  for (const uri of ["", "   ", null, {}, "mongodb+srv://<CLUSTER>.mongodb.net/base"])
    assert.throws(() => lireConfigurationMongo(uri), erreur => Boolean(erreur.messagePublique));
});
test("Configuration Atlas : pas de serveur local ni de domaine étranger", () => {
  for (const uri of ["mongodb://localhost/base", "mongodb://127.0.0.1/base", "mongodb://[::1]/base", "mongodb+srv://cluster.example.org/base", "mongodb+srv://cluster.mongodb.net.example.org/base"])
    assert.throws(() => lireConfigurationMongo(uri), erreur => Boolean(erreur.messagePublique));
});
test("Configuration syntaxique uniquement : base par défaut et base explicite", () => {
  // Aucune de ces chaînes n'est utilisée pour ouvrir une connexion.
  assert.equal(lireConfigurationMongo("mongodb+srv://cluster.example.mongodb.net").options.dbName, "centre_formation");
  assert.equal(lireConfigurationMongo("mongodb+srv://cluster.example.mongodb.net/autre_base?retryWrites=true").options.dbName, "autre_base");
  assert.equal(lireConfigurationMongo("mongodb://ac-a.mongodb.net:27017,ac-b.mongodb.net:27017/base?replicaSet=atlas").options.dbName, "base");
});
test("Configuration Atlas : TLS obligatoire et certificats vérifiés", () => {
  assert.equal(lireConfigurationMongo("mongodb+srv://cluster.example.mongodb.net/base").options.tls, true);
  for (const option of ["tls=false", "ssl=false", "tlsInsecure=true", "tlsAllowInvalidCertificates=true", "tlsAllowInvalidHostnames=true"])
    assert.throws(() => lireConfigurationMongo(`mongodb+srv://cluster.example.mongodb.net/base?${option}`));
});
test("Démarrage réellement refusé sans Atlas ; aucun secret dans les erreurs", () => {
  for (const uri of ["", "mongodb://IDENTIFIANT_TEST:MOT_DE_PASSE_TEST@localhost:27017/base"]) {
    const resultat = spawnSync(process.execPath, [path.join(__dirname, "../server.js")], { env: { ...process.env, MONGODB_URI: uri, JWT_SECRET: "cle-non-confidentielle-uniquement-pour-les-tests-de-configuration", JWT_DUREE: "8h", PORT: "3099" }, encoding: "utf8", timeout: 20000, windowsHide: true });
    assert.equal(resultat.status, 1);
    const journal = resultat.stdout + resultat.stderr;
    assert.ok(journal.includes("Démarrage annulé"));
    assert.ok(!journal.includes("Serveur CFP démarré"));
    assert.ok(!journal.includes("IDENTIFIANT_TEST"));
    assert.ok(!journal.includes("MOT_DE_PASSE_TEST"));
  }
});
