const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { app } = require("../server");
let serveur, adresse;
before(async () => {
  // Serveur HTTP de test des refus uniquement : aucune connexion MongoDB simulée.
  serveur = await new Promise(resoudre => { const s = app.listen(0, "127.0.0.1", () => resoudre(s)); });
  adresse = `http://127.0.0.1:${serveur.address().port}`;
});
after(async () => { serveur.closeAllConnections(); await new Promise(resoudre => serveur.close(resoudre)); });
test("HTTP réel sans base : routes privées refusées sans session", async () => {
  for (const route of ["/tableau-bord/admin", "/tableau-bord/formateur", "/tableau-bord/apprenant", "/modules", "/seances", "/inscriptions/mes-inscriptions", "/qcm", "/resultats-qcm/apprenant", "/evaluations/mes-evaluations", "/presences/seance/000000000000000000000001/active", "/apprenants"])
    assert.equal((await fetch(adresse + route)).status, 401, route);
  assert.equal(mongoose.connection.readyState, 0);
});
test("HTTP réel : pages privées redirigées vers la connexion", async () => {
  for (const role of ["admin", "formateur", "apprenant"]) {
    const r = await fetch(`${adresse}/pages/${role}/dashboard.html`, { redirect: "manual" });
    assert.equal(r.status, 302); assert.equal(r.headers.get("location"), "/pages/public/login.html");
  }
});
test("HTTP réel : secrets et fichiers backend non accessibles", async () => {
  for (const route of ["/.env", "/backend/.env", "/package.json", "/db.js", "/pages/public/absente.html"]) {
    const r = await fetch(adresse + route); assert.equal(r.status, 404); assert.equal((await r.json()).message, "Ressource introuvable.");
  }
});
test("HTTP réel : CSRF et origines non autorisées refusés", async () => {
  assert.equal((await fetch(adresse + "/auth/deconnexion", { method: "POST" })).status, 403);
  assert.equal((await fetch(adresse + "/auth/moi", { headers: { Origin: "https://site-externe.example" } })).status, 403);
});
test("HTTP réel : JSON invalide et corps trop volumineux", async () => {
  const envoyer = corps => fetch(adresse + "/auth/deconnexion", { method: "POST", headers: { "Content-Type": "application/json", "X-CFP-Requete": "1" }, body: corps });
  assert.equal((await envoyer("{")).status, 400);
  const r = await envoyer(JSON.stringify({ texte: "a".repeat(110000) })); assert.equal(r.status, 413);
  assert.ok((await r.json()).message.includes("taille"));
});
test("HTTP réel : compte incomplet et faux contenu de photo refusés", async () => {
  const r = await fetch(adresse + "/apprenants/inscription", { method: "POST", headers: { "Content-Type": "application/json", "X-CFP-Requete": "1" }, body: "{}" }); assert.equal(r.status, 400);
  const donnees = new FormData(); donnees.append("photo", new Blob(["ceci n'est pas une image"], { type: "image/jpeg" }), "photo.jpg");
  assert.equal((await fetch(adresse + "/formateurs/inscription", { method: "POST", headers: { "X-CFP-Requete": "1" }, body: donnees })).status, 400);
  assert.equal(mongoose.connection.readyState, 0);
});
