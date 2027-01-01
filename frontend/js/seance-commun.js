const modesSeance = {
  presentiel: "Présentiel",
  distance: "À distance",
  les_deux: "Présentiel et à distance",
};
const statutsSeance = {
  a_venir: "À venir",
  en_cours: "En cours",
  terminee: "Terminée",
};
function formaterDate(date) {
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(date));
}
function calculerDureeSeance(heureDebut, heureFin) {
  if (
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(heureDebut) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(heureFin)
  )
    return 0;
  const minutes = (heure) =>
    Number(heure.slice(0, 2)) * 60 + Number(heure.slice(3));
  return Math.max(0, minutes(heureFin) - minutes(heureDebut));
}
function afficherProgrammeSeance(zone, programme) {
  zone.replaceChildren();
  programme.forEach((chapitre) => {
    const titre = document.createElement("h3");
    titre.textContent = `${chapitre.titre} — ${formaterDuree(chapitre.dureeTotale)}`;
    const liste = document.createElement("ul");
    chapitre.elements.forEach((element) => {
      const ligne = document.createElement("li");
      ligne.textContent = `${element.titre} — ${formaterDuree(element.duree)}`;
      liste.append(ligne);
    });
    zone.append(titre, liste);
  });
}
