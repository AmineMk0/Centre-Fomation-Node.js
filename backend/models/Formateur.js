const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const formateurSchema = new mongoose.Schema(
  {
    nom: { type: String, required: true, trim: true },
    prenom: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    telephone: { type: String, required: true },
    dateInscription: { type: Date },
    motDePasse: { type: String, required: true, minlength: 8, select: false },
    photo: { type: String, default: "" },
    qualifications: [{ type: String, trim: true }],
    experiences: [{ type: String, trim: true }],
    domaines: {
      type: [
        new mongoose.Schema(
          {
            domaine: {
              type: mongoose.Schema.Types.ObjectId,
              ref: "Domaine",
              required: true,
            },
            sousDomaine: { type: String, required: true, trim: true },
          },
          { _id: false },
        ),
      ],
      validate: {
        validator: (domaines) => domaines.length > 0,
        message: "Choisissez au moins une spécialité.",
      },
    },
    statut: {
      type: String,
      enum: ["en_attente", "valide", "refuse"],
      default: "en_attente",
    },
  },
  {
    versionKey: false,
    // Même un document nouvellement créé ne doit jamais exposer son mot de passe.
    toJSON: {
      transform: (document, donnees) => {
        delete donnees.motDePasse;
        return donnees;
      },
    },
  },
);

formateurSchema.pre("save", async function hacherMotDePasse() {
  if (!this.isModified("motDePasse")) return;
  this.motDePasse = await bcrypt.hash(this.motDePasse, 12);
});

module.exports = mongoose.model("Formateur", formateurSchema);
