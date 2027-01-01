const jwt = require("jsonwebtoken");
function configurationSession() {
  if (
    !process.env.JWT_SECRET ||
    process.env.JWT_SECRET.startsWith("REMPLACER") ||
    Buffer.byteLength(process.env.JWT_SECRET) < 32
  )
    throw new Error(
      "Configurer JWT_SECRET avec au moins 32 octets aléatoires.",
    );
  const duree = /^(\d+)(s|m|h|d)$/.exec(process.env.JWT_DUREE || "8h");
  const secondes =
    duree && Number(duree[1]) * { s: 1, m: 60, h: 3600, d: 86400 }[duree[2]];
  if (!secondes || secondes > 86400)
    throw new Error(
      "JWT_DUREE doit être comprise entre 1 seconde et 24 heures.",
    );
  return { secret: process.env.JWT_SECRET, secondes };
}
function optionsCookie() {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  };
}
function creerJeton(utilisateur, role) {
  const configuration = configurationSession();
  return jwt.sign({ id: String(utilisateur._id), role }, configuration.secret, {
    algorithm: "HS256",
    expiresIn: configuration.secondes,
    issuer: "cfp",
    audience: "cfp-web",
  });
}
function lireJeton(jeton) {
  return jwt.verify(jeton, configurationSession().secret, {
    algorithms: ["HS256"],
    issuer: "cfp",
    audience: "cfp-web",
  });
}
function presenterUtilisateur(utilisateur, role) {
  return {
    id: utilisateur._id,
    nom: utilisateur.nom,
    prenom: utilisateur.prenom,
    role,
    ...(role === "formateur" && utilisateur.photo
      ? { photo: utilisateur.photo }
      : {}),
  };
}
module.exports = {
  configurationSession,
  optionsCookie,
  creerJeton,
  lireJeton,
  presenterUtilisateur,
};
