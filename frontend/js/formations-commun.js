const racinePublique = new URL("../", document.currentScript.src);
const imagesCatalogue = [
  "web-development.jpg",
  "artificial-intelligence.jpg",
  "networks.jpg",
  "project-management.jpg",
];

function lienFormation(identifiant) {
  const lien = new URL("pages/public/detail-formation.html", racinePublique);
  lien.searchParams.set("id", identifiant);
  return lien.href;
}
function afficherFormations(zone, formations) {
  zone.replaceChildren();
  formations.forEach((formation, index) => {
    const carte = document.createElement("article");
    carte.className = "carte-formation";
    // Structure constante ; les textes reçus sont affectés avec textContent.
    carte.innerHTML = `<div class="image-formation"><img width="800" height="533" loading="lazy" alt="Illustration du catalogue de formation"><span class="categorie-formation"></span></div><div class="contenu-formation"><h3></h3><div class="infos-formation"><span class="duree-publique"></span><span class="modes-publics"></span></div><p class="prix-formation"></p><p class="places-formation"></p><a class="bouton bouton-contour bouton-petit">Voir la formation <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></a></div>`;
    carte.querySelector("img").src = new URL(
      `assets/images/${imagesCatalogue[index % imagesCatalogue.length]}`,
      racinePublique,
    ).href;
    carte.querySelector(".categorie-formation").textContent =
      formation.domaine.nom;
    carte.querySelector("h3").textContent = formation.titre;
    carte.querySelector(".duree-publique").textContent = formaterDuree(
      formation.dureeTotale,
    );
    carte.querySelector(".modes-publics").textContent =
      [
        ...new Set(formation.seances.map((seance) => modesSeance[seance.mode])),
      ].join(" / ") || "Séances à programmer";
    const tarif = Math.min(...formation.seances.map((seance) => seance.tarif));
    carte.querySelector(".prix-formation").textContent = formation.seances
      .length
      ? `À partir de ${tarif} DH`
      : "Tarif à venir";
    const places = formation.seances.reduce(
      (total, seance) => total + seance.placesDisponibles,
      0,
    );
    carte.querySelector(".places-formation").textContent = places
      ? `${places} places disponibles sur ${formation.seances.length} séance(s)`
      : "Aucune séance disponible pour le moment";
    const lien = carte.querySelector("a");
    lien.href = lienFormation(formation._id);
    lien.setAttribute("aria-label", `Voir la formation ${formation.titre}`);
    zone.append(carte);
  });
}
function afficherPhotoFormateur(photo, avatar, formateur) {
  photo.hidden = !formateur.photo;
  avatar.hidden = Boolean(formateur.photo);
  if (formateur.photo) {
    photo.src = adresseServeur + formateur.photo;
    photo.alt = `Photo de ${formateur.prenom} ${formateur.nom}`;
  } else
    avatar.textContent = formateur.prenom.charAt(0) + formateur.nom.charAt(0);
}
