// Les trois pages partagent la lecture Fetch et les petits éléments d'affichage.
function lienTableau(texte, adresse, classe = "lien-texte") {
  const lien = document.createElement("a");
  lien.textContent = texte;
  lien.href = adresse;
  lien.className = classe;
  return lien;
}
function iconeTableau(classe) {
  const icone = document.createElement("i");
  icone.className = classe;
  icone.setAttribute("aria-hidden", "true");
  return icone;
}
function actionTableau(libelle, adresse, icone) {
  const lien = lienTableau("", adresse, "bouton-icone");
  lien.title = libelle;
  lien.setAttribute("aria-label", libelle);
  lien.append(iconeTableau(icone));
  return lien;
}
function celluleTableau(ligne, valeur) {
  const cellule = document.createElement("td");
  if (valeur instanceof Node) cellule.append(valeur);
  else cellule.textContent = valeur;
  ligne.append(cellule);
}
function nomTableau(personne) {
  return personne ? `${personne.prenom} ${personne.nom}` : "Indisponible";
}
function afficherLignesTableau(id, lignes, construire, idVide) {
  const zone = document.getElementById(id);
  zone.replaceChildren();
  lignes.forEach((donnees, index) => {
    const ligne = document.createElement("tr");
    for (const valeur of construire(donnees, index))
      celluleTableau(ligne, valeur);
    zone.append(ligne);
  });
  document.getElementById(idVide).hidden = lignes.length > 0;
}
function dateTableau(date) {
  return date ? formaterDate(date) : "Non renseignée";
}
function afficherTableauAdmin(donnees) {
  afficherLignesTableau(
    "pending-trainers-list",
    donnees.demandesFormateurs,
    (f, i) => [
      i + 1,
      nomTableau(f),
      f.domaines.map((d) => d.sousDomaine).join(", "),
      dateTableau(f.dateInscription),
      lienTableau("Consulter", "formateurs.html", "admin-consult-button"),
    ],
    "pending-trainers-empty",
  );
  afficherLignesTableau(
    "pending-modules-list",
    donnees.demandesModules,
    (m, i) => [
      i + 1,
      m.titre,
      nomTableau(m.formateur),
      dateTableau(m.dateSoumission),
      lienTableau(
        "Consulter",
        "validation-modules.html",
        "admin-consult-button",
      ),
    ],
    "pending-modules-empty",
  );
}
function afficherTableauFormateur(donnees) {
  document.getElementById("trainer-greeting-name").textContent = nomTableau(
    donnees.utilisateur,
  );
  const statuts = {
    valide: "Validé",
    en_attente: "En attente",
    refuse: "Refusé",
  };
  afficherLignesTableau(
    "trainer-courses-list",
    donnees.modules,
    (m) => {
      const statut = document.createElement("span"),
        actions = document.createElement("div");
      statut.className = "statut";
      statut.dataset.status = m.statut;
      statut.textContent = statuts[m.statut];
      actions.className = "actions-tableau";
      actions.append(
        actionTableau(
          "Consulter le module",
          "modules.html",
          "fa-regular fa-eye",
        ),
        actionTableau(
          "Modifier le module",
          `ajouter-module.html?module=${m._id}`,
          "fa-solid fa-pen",
        ),
      );
      return [m.titre, statut, actions];
    },
    "trainer-courses-empty",
  );
  const zone = document.getElementById("trainer-sessions-list");
  zone.replaceChildren();
  for (const seance of donnees.prochainesSeances) {
    const ligne = document.createElement("li"),
      titre = document.createElement("h3"),
      details = document.createElement("p"),
      places = document.createElement("p");
    titre.append(
      lienTableau(
        seance.module?.titre || "Module indisponible",
        `seances.html?seance=${seance._id}`,
      ),
    );
    details.textContent = `${formaterDate(seance.date)} · ${seance.heureDebut}–${seance.heureFin} · ${modesSeance[seance.mode]}`;
    places.textContent = `${seance.nombreInscrits} inscrit(s) · ${seance.placesDisponibles} place(s) disponible(s)`;
    ligne.append(
      titre,
      details,
      places,
      lienTableau("Apprenants inscrits", `inscrits.html?seance=${seance._id}`),
    );
    zone.append(ligne);
  }
  document.getElementById("trainer-sessions-empty").hidden =
    donnees.prochainesSeances.length > 0;
}
function afficherTableauApprenant(donnees) {
  document.getElementById("learner-first-name").textContent =
    donnees.utilisateur.prenom;
  const zone = document.getElementById("learner-course-list");
  zone.replaceChildren();
  for (const seance of donnees.prochainesSeances) {
    const ligne = document.createElement("li"),
      lien = lienTableau("", "prochaines-seances.html", "learner-course"),
      titre = document.createElement("span");
    titre.className = "learner-course-title";
    const nom = document.createElement("span"),
      details = document.createElement("small");
    nom.textContent = seance.module?.titre || "Module indisponible";
    details.textContent = `${nomTableau(seance.formateur)} · ${formaterDate(seance.date)} · ${seance.heureDebut}–${seance.heureFin} · ${modesSeance[seance.modeParticipation]}`;
    titre.append(nom, document.createElement("br"), details);
    const icone = document.createElement("span");
    icone.className = "learner-course-icon";
    icone.append(iconeTableau("fa-regular fa-calendar"));
    lien.append(
      icone,
      titre,
      iconeTableau("fa-solid fa-arrow-right learner-course-arrow"),
    );
    ligne.append(lien);
    zone.append(ligne);
  }
  const vide = document.getElementById("learner-courses-empty");
  vide.hidden = donnees.prochainesSeances.length > 0;
  vide.querySelector("p").textContent =
    donnees.statistiques.nombreInscriptions === 0
      ? "Aucune inscription"
      : "Aucune séance à venir";
  const prochaine = donnees.prochainesSeances[0];
  document.getElementById("next-session-content").hidden = !prochaine;
  document.getElementById("next-session-empty").hidden = Boolean(prochaine);
  if (prochaine) {
    document.getElementById("next-session-date").textContent = formaterDate(
      prochaine.date,
    );
    document.getElementById("next-session-date").dateTime =
      prochaine.date.slice(0, 10);
    document.getElementById("next-session-time").textContent =
      `${prochaine.heureDebut}–${prochaine.heureFin}`;
    document.getElementById("next-session-mode").textContent =
      modesSeance[prochaine.modeParticipation];
    document.getElementById("next-session-course").textContent =
      prochaine.module?.titre || "Module indisponible";
    document.getElementById("next-session-trainer").textContent = nomTableau(
      prochaine.formateur,
    );
  }
}
async function chargerTableauBord() {
  await connexionPrete;
  if (
    !utilisateurConnecte ||
    utilisateurConnecte.role !== document.body.dataset.espace
  )
    return;
  for (const compteur of document.querySelectorAll("[data-compteur]"))
    compteur.textContent = "—";
  for (const id of [
    "pending-trainers-list",
    "pending-modules-list",
    "trainer-courses-list",
    "trainer-sessions-list",
    "learner-course-list",
  ])
    document.getElementById(id)?.replaceChildren();
  document.querySelectorAll(".message-vide").forEach((zone) => {
    zone.hidden = true;
  });
  const prochaine = document.getElementById("next-session-content");
  if (prochaine) prochaine.hidden = true;
  try {
    const role = utilisateurConnecte.role,
      donnees = await appelerApi(`/tableau-bord/${role}`);
    for (const compteur of document.querySelectorAll("[data-compteur]"))
      compteur.textContent = donnees.statistiques[compteur.dataset.compteur];
    if (role === "admin") afficherTableauAdmin(donnees);
    if (role === "formateur") afficherTableauFormateur(donnees);
    if (role === "apprenant") afficherTableauApprenant(donnees);
    afficherMessage("");
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}
chargerTableauBord();
window.addEventListener("pageshow", (evenement) => {
  if (evenement.persisted) chargerTableauBord();
});
