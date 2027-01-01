function nettoyerTexte(texte) {
  return texte.trim().replace(/\s+/g, " ").normalize("NFC");
}
function validerCompte(donnees, avecTelephone = true) {
  function refuser(message) {
    const erreur = new Error(message);
    erreur.statut = 400;
    throw erreur;
  }
  const informations = {};
  for (const champ of [
    "nom",
    "prenom",
    "email",
    ...(avecTelephone ? ["telephone"] : []),
    "motDePasse",
  ]) {
    if (typeof donnees[champ] !== "string" || !donnees[champ].trim())
      refuser(`Le champ ${champ} est obligatoire.`);
    informations[champ] =
      champ === "motDePasse" ? donnees[champ] : nettoyerTexte(donnees[champ]);
  }
  informations.email = informations.email.toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(informations.email))
    refuser("L'adresse e-mail est invalide.");
  if (avecTelephone) {
    informations.telephone = informations.telephone.replace(/[\s().-]/g, "");
    if (!/^\+?[0-9]{8,15}$/.test(informations.telephone))
      refuser("Le numéro de téléphone est invalide.");
  }
  if (informations.motDePasse.length < 8)
    refuser("Le mot de passe doit contenir au moins 8 caractères.");
  if (Buffer.byteLength(informations.motDePasse, "utf8") > 72)
    refuser("Le mot de passe ne doit pas dépasser 72 octets UTF-8.");
  return informations;
}
module.exports = { nettoyerTexte, validerCompte };
