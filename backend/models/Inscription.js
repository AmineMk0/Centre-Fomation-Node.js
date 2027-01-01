const mongoose = require("mongoose");
const inscriptionSchema = new mongoose.Schema(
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
    modeParticipation: {
      type: String,
      enum: ["presentiel", "distance"],
      required: true,
    },
    // Une inscription ne constitue pas une preuve de participation.
    participationConfirmee: { type: Boolean, default: false },
    confirmeePar: { type: mongoose.Schema.Types.ObjectId, ref: "Formateur" },
    dateConfirmationParticipation: { type: Date },
    dateInscription: { type: Date, default: Date.now },
  },
  { versionKey: false },
);
// Cette contrainte reste valable même pour deux requêtes simultanées.
inscriptionSchema.index({ apprenant: 1, seance: 1 }, { unique: true });
module.exports = mongoose.model("Inscription", inscriptionSchema);
