const mongoose = require("mongoose");
const propositionSchema = new mongoose.Schema(
  { texte: { type: String, required: true, trim: true } },
  { versionKey: false },
);
const questionSchema = new mongoose.Schema(
  {
    enonce: { type: String, required: true, trim: true },
    propositions: {
      type: [propositionSchema],
      validate: {
        validator(propositions) {
          return (
            propositions.length >= 2 &&
            new Set(
              propositions.map((p) =>
                p.texte
                  .trim()
                  .replace(/\s+/g, " ")
                  .normalize("NFC")
                  .toLocaleLowerCase("fr"),
              ),
            ).size === propositions.length
          );
        },
        message: "Prévoyez au moins deux propositions distinctes.",
      },
    },
    bonneReponse: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      validate: {
        validator(id) {
          return this.propositions.some((p) => p._id.equals(id));
        },
        message: "La bonne réponse doit appartenir à cette question.",
      },
    },
    points: {
      type: Number,
      required: true,
      validate: {
        validator: (valeur) => Number.isFinite(valeur) && valeur > 0,
        message: "Les points doivent être strictement positifs et finis.",
      },
    },
  },
  { versionKey: false },
);
const qcmSchema = new mongoose.Schema(
  {
    titre: { type: String, required: true, trim: true },
    seance: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Seance",
      required: true,
    },
    formateur: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Formateur",
      required: true,
    },
    questions: {
      type: [questionSchema],
      validate: {
        validator: (questions) =>
          questions.length > 0 &&
          Number.isFinite(questions.reduce((total, q) => total + q.points, 0)),
        message: "Prévoyez des questions avec un total de points fini.",
      },
    },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);
qcmSchema.virtual("totalPoints").get(function () {
  return this.questions.reduce((total, question) => total + question.points, 0);
});
qcmSchema.index({ formateur: 1, seance: 1 });
module.exports = mongoose.model("Qcm", qcmSchema);
