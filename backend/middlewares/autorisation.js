function verifierRole(...roles) {
  return (req, res, next) => {
    if (!req.utilisateur)
      return res.status(401).json({ message: "Veuillez vous connecter." });
    if (!roles.includes(req.utilisateur.role))
      return res
        .status(403)
        .json({ message: "Votre rôle ne permet pas cette opération." });
    next();
  };
}
module.exports = { verifierRole };
