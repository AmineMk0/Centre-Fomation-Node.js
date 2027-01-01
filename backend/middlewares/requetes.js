function originesAutorisees() {
  return (
    process.env.FRONTEND_ORIGINES ||
    "http://127.0.0.1:3001,http://localhost:3001,http://127.0.0.1:5500,http://localhost:5500"
  )
    .split(",")
    .map((origine) => origine.trim())
    .filter(Boolean);
}
function verifierRequete(req, res, next) {
  const origine = req.get("Origin");
  if (origine && !originesAutorisees().includes(origine))
    return res
      .status(403)
      .json({ message: "Origine de la requête non autorisée." });
  // Un formulaire externe ne peut pas ajouter cet en-tête ; le navigateur impose alors une prérequête CORS.
  if (
    !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
    req.get("X-CFP-Requete") !== "1"
  )
    return res
      .status(403)
      .json({ message: "Requête refusée : protection CSRF manquante." });
  next();
}
module.exports = { originesAutorisees, verifierRequete };
