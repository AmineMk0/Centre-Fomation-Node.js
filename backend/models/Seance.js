const mongoose = require("mongoose");
const { calculerDureeSeance } = require("../utils/seanceDates");

const selectionSchema = new mongoose.Schema(
  {
    // Ces identifiants désignent des sous-documents du module, sans collection dédiée.
    chapitre: { type: mongoose.Schema.Types.ObjectId, required: true },
    elements: {
      type: [{ type: mongoose.Schema.Types.ObjectId }],
      validate: {
        validator: (elements) => elements.length > 0,
        message: "Sélectionnez au moins un élément.",
      },
    },
  },
  { _id: false },
);

const seanceSchema = new mongoose.Schema(
  {
    formateur: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Formateur",
      required: true,
    },
    module: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Module",
      required: true,
    },
    chapitres: {
      type: [selectionSchema],
      validate: {
        validator: (chapitres) => chapitres.length > 0,
        message: "Sélectionnez au moins un chapitre.",
      },
    },
    date: { type: Date, required: true },
    heureDebut: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):[0-5]\d$/,
    },
    heureFin: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):[0-5]\d$/,
    },
    duree: { type: Number, min: 1 },
    tarif: { type: Number, required: true, min: 0 },
    mode: {
      type: String,
      required: true,
      enum: ["presentiel", "distance", "les_deux"],
    },
    nombrePlaces: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isSafeInteger,
        message: "Le nombre de places doit être un entier positif.",
      },
    },
    // Une séance annulée reste enregistrée mais n'est plus réservable.
    annulee: { type: Boolean, default: false },
    // Compteur technique écrit uniquement dans la transaction d'inscription.
    compteurInscriptions: { type: Number, min: 0, default: 0, select: false },
  },
  { versionKey: false },
);

// Le modèle recalcule également la durée avant sa validation.
seanceSchema.pre("validate", function () {
  this.duree = calculerDureeSeance(this.heureDebut, this.heureFin);
});
seanceSchema.index({ formateur: 1, date: 1 });
module.exports = mongoose.model("Seance", seanceSchema);
