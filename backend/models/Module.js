const mongoose = require("mongoose");

// Les chapitres et éléments sont enregistrés dans le document du module.
const elementSchema = new mongoose.Schema({
  titre: { type: String, required: true, trim: true },
  duree: {
    type: Number,
    required: true,
    min: 1,
    validate: {
      validator: Number.isSafeInteger,
      message: "La durée doit être un entier positif.",
    },
  },
});

const chapitreSchema = new mongoose.Schema(
  {
    titre: { type: String, required: true, trim: true },
    elements: {
      type: [elementSchema],
      validate: {
        validator: (elements) => elements.length > 0,
        message: "Un chapitre doit contenir au moins un élément.",
      },
    },
  },
  { toJSON: { virtuals: true }, id: false },
);

chapitreSchema.virtual("dureeTotale").get(function () {
  return this.elements.reduce((total, element) => total + element.duree, 0);
});

const moduleSchema = new mongoose.Schema(
  {
    titre: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: "" },
    dateSoumission: { type: Date },
    formateur: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Formateur",
      required: true,
    },
    domaine: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Domaine",
      required: true,
    },
    sousDomaine: { type: String, required: true, trim: true },
    chapitres: {
      type: [chapitreSchema],
      validate: {
        validator: (chapitres) => chapitres.length > 0,
        message: "Un module doit contenir au moins un chapitre.",
      },
    },
    statut: {
      type: String,
      enum: ["en_attente", "valide", "refuse"],
      default: "en_attente",
    },
    motifRefus: {
      type: String,
      trim: true,
      default: "",
      // get() fonctionne pour un document et pour une mise à jour validée.
      required: function () {
        return this.get("statut") === "refuse";
      },
    },
  },
  { toJSON: { virtuals: true }, id: false, versionKey: false },
);

// Une propriété calculée : dureeTotale ne prend aucune place dans MongoDB.
moduleSchema.virtual("dureeTotale").get(function () {
  return this.chapitres.reduce(
    (total, chapitre) => total + chapitre.dureeTotale,
    0,
  );
});

module.exports = mongoose.model("Module", moduleSchema);
