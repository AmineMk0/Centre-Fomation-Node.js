// Même origine avec Express ; Live Server peut utiliser le port 5500 du même hôte.
const adresseServeur =
  location.port === "5500"
    ? `${location.protocol}//${location.hostname}:3001`
    : location.origin;
async function appelerApi(chemin, options = {}) {
  if (document.documentElement.hasAttribute("data-prive")) await connexionPrete;
  const entetes = new Headers(options.headers);
  if (options.method && !["GET", "HEAD"].includes(options.method.toUpperCase()))
    entetes.set("X-CFP-Requete", "1");
  let reponse;
  try {
    reponse = await fetch(adresseServeur + chemin, {
      ...options,
      headers: entetes,
      credentials: "include",
    });
  } catch {
    throw new Error(
      "Le serveur est inaccessible. Ouvrez le projet avec http://localhost:3001/index.html.",
    );
  }
  let donnees;
  try {
    donnees = await reponse.json();
  } catch {
    throw new Error(
      "La réponse du serveur est invalide. Vérifiez que le serveur CFP est démarré et que la route demandée existe.",
    );
  }
  if (!reponse.ok) {
    if (reponse.status === 401 && document.body.dataset.espace)
      location.replace(
        new URL("pages/public/login.html", racineAuthentification),
      );
    const erreur = new Error(donnees.message || "La demande a échoué.");
    erreur.statut = reponse.status;
    throw erreur;
  }
  return donnees;
}
