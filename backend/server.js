const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const path = require("path");
const mongoose = require("mongoose");
const { connecterBase } = require("./db");
const domaineRoutes = require("./routes/domaineRoutes");
const formateurRoutes = require("./routes/formateurRoutes");
const moduleRoutes = require("./routes/moduleRoutes");
const seanceRoutes = require("./routes/seanceRoutes");
const formationRoutes = require("./routes/formationRoutes");
const apprenantRoutes = require("./routes/apprenantRoutes");
const inscriptionRoutes = require("./routes/inscriptionRoutes");

// Charger la configuration depuis le dossier backend.
dotenv.config({ path: path.join(__dirname, ".env"), quiet: true });

const app = express();
const port = process.env.PORT || 3001;

app.use(express.json());
const cookieParser = require("cookie-parser");
const {
  originesAutorisees,
  verifierRequete,
} = require("./middlewares/requetes");
const { verifierAuthentification } = require("./middlewares/authentification");
const { configurationSession } = require("./utils/session");
const { verifierEmailsExistants } = require("./utils/comptes");
app.use(cookieParser());
app.use(verifierRequete);
app.use(
  cors({
    origin: originesAutorisees(),
    credentials: true,
    allowedHeaders: ["Content-Type", "X-CFP-Requete"],
  }),
);
app.use("/auth", require("./routes/authentificationRoutes"));

app.get("/", (req, res) => {
  res.json({ message: "Le serveur CFP fonctionne." });
});

app.use("/domaines", domaineRoutes);
app.use("/formateurs", formateurRoutes);
app.use("/modules", moduleRoutes);
app.use("/seances", seanceRoutes);
app.use("/formations", formationRoutes);
app.use("/apprenants", apprenantRoutes);
app.use("/inscriptions", inscriptionRoutes);
app.use("/qcm", require("./routes/qcmRoutes"));
app.use("/evaluations", require("./routes/evaluationRoutes"));
app.use("/presences", require("./routes/presenceRoutes"));
app.use("/tableau-bord", require("./routes/tableauBordRoutes"));
app.use("/resultats-qcm", require("./routes/resultatQcmRoutes"));
app.use(
  "/uploads",
  express.static(path.join(__dirname, "uploads"), {
    dotfiles: "deny",
    index: false,
    setHeaders: (res) => res.setHeader("X-Content-Type-Options", "nosniff"),
  }),
);

// Servir le frontend sur la même origine que les cookies.
app.use((req, res, next) => {
  let chemin;
  try {
    chemin = path.posix
      .normalize(decodeURIComponent(req.path).replace(/\\/g, "/"))
      .toLowerCase();
  } catch {
    return res.status(400).json({ message: "Adresse invalide." });
  }
  const espace = /^\/pages\/(admin|formateur|apprenant)(?:\/|$)/.exec(
    chemin,
  )?.[1];
  if (!espace) return next();
  req.pagePrivee = true;
  verifierAuthentification(req, res, () => {
    res.set("Cache-Control", "no-store");
    if (req.utilisateur.role !== espace)
      return res.redirect(`/pages/${req.utilisateur.role}/dashboard.html`);
    next();
  });
});
app.use(
  express.static(path.join(__dirname, "../frontend"), {
    index: false,
    dotfiles: "deny",
  }),
);

app.use((req, res) => res.status(404).json({ message: "Ressource introuvable." }));

app.use((erreur, req, res, next) => {
  if (erreur.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Le JSON envoyé est invalide." });
  }
  if (erreur.type === "entity.too.large") return res.status(413).json({ message: "Le formulaire dépasse la taille maximale autorisée." });
  console.error("Erreur du serveur :", erreur.name);
  return res.status(500).json({ message: "Une erreur interne est survenue." });
});

async function demarrerServeur() {
  try {
    // Ne pas ouvrir le serveur HTTP si MongoDB est inaccessible.
    configurationSession();
    await connecterBase();
    // Attendre la création de l'index unique avant d'accepter les requêtes.
    await Promise.all(Object.values(mongoose.models).map(Modele => Modele.init()));
    await verifierEmailsExistants();
    const serveur = app.listen(port, "127.0.0.1", () => {
      console.log(`Serveur CFP démarré sur http://localhost:${port}`);
    });

    serveur.on("error", (error) => {
      console.error("Erreur du serveur HTTP :", error.message);
      process.exit(1);
    });
  } catch (erreur) {
    console.error("Démarrage annulé :", erreur.messagePublique || "Vérifiez la configuration, la connexion Atlas et les index de la base.");
    process.exit(1);
  }
}

if (require.main === module) demarrerServeur();
module.exports = { app, demarrerServeur };
