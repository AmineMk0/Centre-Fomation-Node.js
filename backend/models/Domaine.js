const mongoose = require("mongoose");

const domaineSchema = new mongoose.Schema(
  {
    nom: {
      type: String,
      required: [true, "Le nom du domaine est obligatoire."],
      trim: true,
    },
    sousDomaines: {
      type: [
        {
          type: String,
          trim: true,
          required: [true, "Un sous-domaine ne peut pas être vide."],
        },
      ],
      default: [],
      validate: {
        validator: (sousDomaines) =>
          sousDomaines.every(
            (nom, index) =>
              sousDomaines.findIndex(
                (valeur) =>
                  valeur.toLocaleLowerCase("fr") ===
                  nom.toLocaleLowerCase("fr"),
              ) === index,
          ),
        message: "Les sous-domaines ne doivent pas être en double.",
      },
    },
  },
  { versionKey: false },
);

// L'unicité du nom est garantie par MongoDB, même si la casse change.
domaineSchema.index(
  { nom: 1 },
  { unique: true, collation: { locale: "fr", strength: 2 } },
);

module.exports = mongoose.model("Domaine", domaineSchema);
