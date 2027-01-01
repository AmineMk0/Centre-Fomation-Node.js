const mongoose = require("mongoose");
const evaluationSchema = new mongoose.Schema(
  {
    apprenant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Apprenant",
      required: true,
    },
    seance: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Seance",
      required: true,
    },
    note: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      validate: {
        validator: Number.isInteger,
        message: "La note doit être un entier de 1 à 5.",
      },
    },
    commentaire: { type: String, trim: true, default: "" },
    dateEvaluation: { type: Date, default: Date.now },
  },
  { versionKey: false },
);
// Cette contrainte empêche aussi deux envois simultanés.
evaluationSchema.index({ apprenant: 1, seance: 1 }, { unique: true });
module.exports = mongoose.model("Evaluation", evaluationSchema);
