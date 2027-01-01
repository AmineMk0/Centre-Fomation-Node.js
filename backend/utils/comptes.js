const Administrateur = require("../models/Administrateur");
const Formateur = require("../models/Formateur");
const Apprenant = require("../models/Apprenant");
const modelesComptes = {
  admin: Administrateur,
  formateur: Formateur,
  apprenant: Apprenant,
};
const emailsOccupes = new Set();
async function chercherComptes(email, avecMotDePasse = false) {
  const comptes = [];
  for (const [role, Modele] of Object.entries(modelesComptes)) {
    const requete = Modele.findOne({ email });
    if (avecMotDePasse) requete.select("+motDePasse");
    const utilisateur = await requete;
    if (utilisateur) comptes.push({ utilisateur, role });
  }
  return comptes;
}
// Verrou court partagé par les inscriptions dans ce processus Node.
async function avecEmailReserve(email, enregistrer) {
  if (emailsOccupes.has(email)) {
    const erreur = new Error("Cette adresse e-mail ne peut pas être utilisée.");
    erreur.statut = 409;
    throw erreur;
  }
  emailsOccupes.add(email);
  try {
    if ((await chercherComptes(email)).length) {
      const erreur = new Error(
        "Cette adresse e-mail ne peut pas être utilisée.",
      );
      erreur.statut = 409;
      throw erreur;
    }
    return await enregistrer();
  } finally {
    emailsOccupes.delete(email);
  }
}
async function verifierEmailsExistants() {
  const emails = new Map();
  for (const Modele of Object.values(modelesComptes)) {
    for (const compte of await Modele.find().select("email").lean()) {
      const email = compte.email.trim().toLowerCase();
      emails.set(email, (emails.get(email) || 0) + 1);
    }
  }
  const doublons = [...emails.values()].filter((nombre) => nombre > 1).length;
  if (doublons)
    console.error(
      `${doublons} adresse(s) e-mail présente(s) dans plusieurs rôles : connexions ambiguës refusées. Aucun compte supprimé.`,
    );
  return doublons;
}
module.exports = {
  modelesComptes,
  chercherComptes,
  avecEmailReserve,
  verifierEmailsExistants,
};
