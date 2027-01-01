const mongoose = require("mongoose");
const reponseSchema = new mongoose.Schema(
  {
    question: { type: mongoose.Schema.Types.ObjectId, required: true },
    propositionChoisie: { type: mongoose.Schema.Types.ObjectId, default: null },
    correcte: { type: Boolean, required: true },
    pointsObtenus: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isFinite,
    },
  },
  { _id: false },
);
const resultatQcmSchema = new mongoose.Schema(
  {
    qcm: { type: mongoose.Schema.Types.ObjectId, ref: "Qcm", required: true },
    apprenant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Apprenant",
      required: true,
    },
    reponses: { type: [reponseSchema], required: true },
    score: { type: Number, required: true, min: 0, validate: Number.isFinite },
    totalPoints: {
      type: Number,
      required: true,
      validate: (valeur) => Number.isFinite(valeur) && valeur > 0,
    },
    datePassage: { type: Date, default: Date.now },
    // Une clé permet de réessayer le même envoi après une erreur réseau.
    cleSoumission: { type: String, required: true, select: false },
  },
  {
    versionKey: false,
    toJSON: {
      virtuals: true,
      transform(document, donnees) {
        delete donnees.cleSoumission;
        return donnees;
      },
    },
  },
);
resultatQcmSchema.virtual("pourcentage").get(function () {
  return (this.score / this.totalPoints) * 100;
});
resultatQcmSchema.index({ apprenant: 1, cleSoumission: 1 }, { unique: true });
resultatQcmSchema.index({ apprenant: 1, qcm: 1 }, { unique: true });
module.exports = mongoose.model("ResultatQcm", resultatQcmSchema);
