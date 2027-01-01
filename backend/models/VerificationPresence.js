const mongoose = require("mongoose");

const reponseSchema = new mongoose.Schema(
  {
    apprenant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Apprenant",
      required: true,
    },
    dateReponse: { type: Date, required: true },
  },
  { _id: false },
);

const verificationPresenceSchema = new mongoose.Schema(
  {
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
    dateEnvoi: { type: Date, required: true },
    dateExpiration: {
      type: Date,
      required: true,
      validate: {
        validator: function (date) {
          return date > this.dateEnvoi;
        },
        message: "L'expiration doit suivre l'envoi.",
      },
    },
    reponses: { type: [reponseSchema], default: [] },
    // Verrou technique pour l'index unique ; l'état affiché dépend toujours des dates.
    verrouActif: { type: Boolean, default: true, select: false },
  },
  { versionKey: false },
);

// Les verrous expirés sont libérés avant le prochain lancement, sans effacer l'historique.
verificationPresenceSchema.index(
  { seance: 1 },
  { unique: true, partialFilterExpression: { verrouActif: true } },
);
module.exports = mongoose.model(
  "VerificationPresence",
  verificationPresenceSchema,
);
