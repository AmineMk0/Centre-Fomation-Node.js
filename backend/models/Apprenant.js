const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const apprenantSchema = new mongoose.Schema(
  {
    nom: { type: String, required: true, trim: true },
    prenom: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    telephone: { type: String, required: true, trim: true },
    motDePasse: { type: String, required: true, minlength: 8, select: false },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: {
      transform: (document, donnees) => {
        delete donnees.motDePasse;
        return donnees;
      },
    },
  },
);
apprenantSchema.pre("save", async function hacherMotDePasse() {
  if (this.isModified("motDePasse"))
    this.motDePasse = await bcrypt.hash(this.motDePasse, 12);
});
module.exports = mongoose.model("Apprenant", apprenantSchema);
