const multer = require("multer");
const sharp = require("sharp");

// Garder le fichier en mémoire : aucun fichier temporaire ne reste après un refus.
const reception = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 2 * 1024 * 1024,
    files: 1,
    fields: 15,
    fieldSize: 100 * 1024,
  },
  fileFilter: (req, fichier, suite) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(fichier.mimetype)) {
      return suite(
        new Error("La photo doit être au format JPEG, PNG ou WebP."),
      );
    }
    suite(null, true);
  },
}).single("photo");

function recevoirPhoto(req, res, next) {
  reception(req, res, async (erreur) => {
    if (erreur) {
      return res.status(400).json({
        message:
          erreur.code === "LIMIT_FILE_SIZE"
            ? "La photo ne doit pas dépasser 2 Mo."
            : erreur instanceof multer.MulterError
              ? "Le formulaire ou le fichier envoyé est invalide."
              : erreur.message,
      });
    }
    if (!req.file) return next();
    try {
      const image = sharp(req.file.buffer, {
        failOn: "warning",
        limitInputPixels: 25000000,
      });
      const informations = await image.metadata();
      const formats = {
        jpeg: "image/jpeg",
        png: "image/png",
        webp: "image/webp",
      };
      if (formats[informations.format] !== req.file.mimetype)
        throw new Error("format-invalide");
      // Décoder puis réencoder l'image entière, pas seulement vérifier son extension.
      req.photo = {
        contenu: await image.toFormat(informations.format).toBuffer(),
        extension: informations.format,
      };
      return next();
    } catch {
      return res.status(400).json({
        message:
          "Le contenu de la photo ne correspond pas à une image JPEG, PNG ou WebP valide.",
      });
    }
  });
}

module.exports = recevoirPhoto;
