const mongoose = require("mongoose");

function erreurConfiguration(message) {
  const erreur = new Error(message);
  erreur.messagePublique = message;
  return erreur;
}
function lireConfigurationMongo(uri = process.env.MONGODB_URI) {
  if (typeof uri !== "string" || !uri.trim() || uri.includes("<") || uri.includes("REMPLACER"))
    throw erreurConfiguration("Renseignez MONGODB_URI avec votre URI MongoDB Atlas dans backend/.env.");
  try {
    const client = new mongoose.mongo.MongoClient(uri.trim());
    const hotes = client.options.srvHost ? [client.options.srvHost] : client.options.hosts.map(hote => hote.host);
    if (!hotes.length || hotes.some(hote => !hote.toLowerCase().endsWith(".mongodb.net")))
      throw erreurConfiguration("MONGODB_URI doit désigner un cluster MongoDB Atlas. Aucune connexion locale de remplacement n'est autorisée.");
    const parametres = new URLSearchParams(uri.includes("?") ? uri.slice(uri.indexOf("?") + 1) : "");
    const tlsDesactive = [...parametres].some(([cle, valeur]) => ["tlsinsecure", "tlsallowinvalidcertificates", "tlsallowinvalidhostnames"].includes(cle.toLowerCase()) && valeur.toLowerCase() === "true" || ["tls", "ssl"].includes(cle.toLowerCase()) && valeur.toLowerCase() === "false");
    if (tlsDesactive) throw erreurConfiguration("La connexion Atlas doit utiliser TLS avec vérification du certificat et du nom d'hôte.");
    const autorite = uri.trim().slice(uri.trim().indexOf("://") + 3).split("?")[0];
    const base = autorite.includes("/") ? autorite.slice(autorite.indexOf("/") + 1) : "";
    return { uri: uri.trim(), options: { dbName: base ? decodeURIComponent(base) : "centre_formation", serverSelectionTimeoutMS: 10000, tls: true } };
  } catch (erreur) {
    if (erreur.messagePublique) throw erreur;
    throw erreurConfiguration("MONGODB_URI est invalide. Vérifiez l'URI fournie par MongoDB Atlas.");
  }
}
async function connecterBase() {
  const configuration = lireConfigurationMongo();
  try {
    await mongoose.connect(configuration.uri, configuration.options);
    console.log("Connexion à MongoDB Atlas réussie.");
  } catch {
    // Ne pas afficher les erreurs du pilote : elles peuvent contenir une URI.
    throw erreurConfiguration("Connexion à MongoDB Atlas impossible. Vérifiez l'URI, l'utilisateur de base de données et l'accès réseau Atlas.");
  }
}
module.exports = { connecterBase, lireConfigurationMongo };
