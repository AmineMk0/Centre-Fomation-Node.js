function ajouterCellulesInscription(ligne, valeurs) {
  valeurs.forEach((valeur) => {
    const cellule = document.createElement("td");
    cellule.textContent = valeur;
    ligne.append(cellule);
  });
}
function afficherResumeInscription(zone, inscription, avecApprenant = false) {
  const seance = inscription.seance;
  const informations = [
    ["Module", seance.module?.titre || "Indisponible"],
    [
      "Formateur",
      seance.formateur
        ? `${seance.formateur.prenom} ${seance.formateur.nom}`
        : "Indisponible",
    ],
    ["Domaine", seance.module?.domaine?.nom || "Indisponible"],
    ["Sous-domaine", seance.module?.sousDomaine || "Indisponible"],
    ["Date", formaterDate(seance.date)],
    ["Horaires", `${seance.heureDebut}–${seance.heureFin}`],
    ["Durée programmée", formaterDuree(seance.duree)],
    ["Durée pédagogique", formaterDuree(seance.dureePedagogique)],
    ["Mode de participation", modesSeance[inscription.modeParticipation]],
    ["Tarif", `${seance.tarif} DH`],
    ["État", statutsSeance[seance.statut]],
    ["Date d'inscription", formaterDate(inscription.dateInscription)],
  ];
  if (avecApprenant && inscription.apprenant)
    informations.unshift(
      [
        "Apprenant",
        `${inscription.apprenant.prenom} ${inscription.apprenant.nom}`,
      ],
      ["Email", inscription.apprenant.email],
      ["Téléphone", inscription.apprenant.telephone],
    );
  afficherInformationsInscription(zone, informations);
}
function afficherInformationsInscription(zone, informations) {
  zone.replaceChildren();
  informations.forEach(([nom, valeur]) => {
    const bloc = document.createElement("div"),
      titre = document.createElement("dt"),
      texte = document.createElement("dd");
    titre.textContent = nom;
    texte.textContent = valeur;
    bloc.append(titre, texte);
    zone.append(bloc);
  });
}
function boutonConsulterInscription(identifiant, consulter, modal) {
  const bouton = document.createElement("button");
  bouton.type = "button";
  bouton.className = "bouton-icone";
  bouton.dataset.modal = modal;
  bouton.setAttribute("aria-label", "Consulter les détails");
  const icone = document.createElement("i");
  icone.className = "fa-regular fa-eye";
  icone.setAttribute("aria-hidden", "true");
  bouton.append(icone);
  bouton.addEventListener("click", (evenement) => {
    evenement.stopPropagation();
    consulter(identifiant, bouton);
  });
  return bouton;
}
