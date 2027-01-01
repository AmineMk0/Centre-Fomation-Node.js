let numeroSelectionSeance = 0;
function afficherProgramme(chapitres) {
  const liste = document.getElementById("module-list");
  liste.replaceChildren();
  chapitres.forEach((chapitre, index) => {
    const ligne = document.createElement("tr"),
      numero = document.createElement("td"),
      contenu = document.createElement("th"),
      duree = document.createElement("td");
    numero.className = "module-number";
    numero.textContent = String(index + 1).padStart(2, "0");
    contenu.scope = "row";
    const titre = document.createElement("span");
    titre.textContent = chapitre.titre;
    const elements = document.createElement("ul");
    elements.className = "elements-publics";
    chapitre.elements.forEach((element) => {
      const texte = document.createElement("li");
      texte.textContent = `${element.titre} — ${formaterDuree(element.duree)}`;
      elements.append(texte);
    });
    contenu.append(titre, elements);
    duree.textContent = formaterDuree(chapitre.dureeTotale);
    ligne.append(numero, contenu, duree);
    liste.append(ligne);
  });
}
function afficherFormateur(formateur) {
  document.getElementById("trainer-name").textContent =
    `${formateur.prenom} ${formateur.nom}`;
  document.getElementById("trainer-specialty").textContent = formateur.domaines
    .map(
      (specialite) => `${specialite.domaine.nom} · ${specialite.sousDomaine}`,
    )
    .join(" / ");
  document.getElementById("trainer-qualifications").textContent =
    formateur.qualifications.join(" · ") || "Qualifications non renseignées.";
  document.getElementById("trainer-experience").textContent =
    formateur.experiences.join(" · ") || "Expériences non renseignées.";
  afficherPhotoFormateur(
    document.getElementById("trainer-photo"),
    document.getElementById("trainer-avatar"),
    formateur,
  );
}
function afficherSeances(seances) {
  const liste = document.getElementById("session-list");
  liste.replaceChildren();
  if (!seances.length) {
    const ligne = liste.insertRow();
    const cellule = ligne.insertCell();
    cellule.colSpan = 6;
    cellule.textContent = "Aucune séance disponible pour le moment";
  }
  document.querySelectorAll("[data-inscription]").forEach((lien) => {
    const disponible = seances.length > 0;
    lien.setAttribute("aria-disabled", String(!disponible));
    lien.href = "#formation-sessions";
    if (!seances.some((s) => s._id === lien.dataset.seance))
      delete lien.dataset.seance;
    const texte = [...lien.childNodes].find(
      (n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim(),
    );
    if (texte)
      texte.textContent = disponible
        ? "S’inscrire maintenant"
        : "Aucune séance disponible";
  });
  seances.forEach((seance) => {
    const ligne = document.createElement("tr");
    for (const valeur of [
      formaterDate(seance.date),
      `${seance.heureDebut} – ${seance.heureFin} · ${formaterDuree(seance.duree)}`,
      modesSeance[seance.mode],
      `${seance.tarif} DH`,
      `${seance.placesDisponibles} / ${seance.nombrePlaces}`,
    ]) {
      const cellule = document.createElement("td");
      cellule.textContent = valeur;
      ligne.append(cellule);
    }
    const cellule = document.createElement("td"),
      bouton = document.createElement("button");
    bouton.className = "bouton bouton-contour bouton-petit";
    bouton.type = "button";
    bouton.textContent = seance.placesDisponibles ? "Choisir" : "Consulter";
    bouton.dataset.seance = seance._id;
    bouton.dataset.modal = "seance-publique";
    bouton.setAttribute(
      "aria-label",
      `Choisir la séance du ${formaterDate(seance.date)} à ${seance.heureDebut}`,
    );
    bouton.addEventListener("click", (evenement) => {
      evenement.stopPropagation();
      consulterSeance(seance._id, bouton);
    });
    cellule.append(bouton);
    ligne.append(cellule);
    liste.append(ligne);
  });
}
async function consulterSeance(identifiant, bouton) {
  if (envoiSeance) return;
  await connexionPrete;
  const numero = ++numeroSelectionSeance;
  try {
    const seance = await appelerApi(`/formations/seances/${identifiant}`, {
      cache: "no-store",
    });
    if (numero !== numeroSelectionSeance) return;
    await preparerConfirmationSeance(seance);
    if (numero !== numeroSelectionSeance) return;
    document.getElementById("formation-price").textContent =
      `${seance.tarif} DH`;
    document.querySelectorAll("[data-inscription]").forEach((lien) => {
      lien.href = "#formation-sessions";
      lien.dataset.seance = seance._id;
    });
    // L'URL garde la sélection lors du retour après connexion, sans stockage local.
    const adresse = new URL(location.href);
    adresse.searchParams.set("id", seance.module._id);
    adresse.searchParams.set("seance", seance._id);
    history.replaceState(null, "", adresse);
    document.querySelectorAll("[data-seance]").forEach((choix) => {
      if (choix.tagName === "BUTTON")
        choix.setAttribute(
          "aria-pressed",
          String(choix.dataset.seance === seance._id),
        );
    });
    afficherMessage("");
    ouvrirModal(bouton);
  } catch (erreur) {
    document.querySelectorAll("[data-inscription]").forEach((lien) => {
      lien.href = "#formation-sessions";
      delete lien.dataset.seance;
    });
    afficherMessage(erreur.message, true);
  }
}
async function consulterFormation(reouvrirSelection = true) {
  const parametres = new URLSearchParams(location.search);
  let identifiant = parametres.get("id");
  const selection = parametres.get("seance");
  if (
    (!identifiant && !selection) ||
    (identifiant && !/^[a-f0-9]{24}$/i.test(identifiant)) ||
    (selection && !/^[a-f0-9]{24}$/i.test(selection))
  ) {
    afficherMessage("Choisissez une formation depuis le catalogue.", true);
    return;
  }
  try {
    if (!identifiant) {
      const seance = await appelerApi(`/formations/seances/${selection}`);
      identifiant = seance.module._id;
    }
    const formation = await appelerApi(`/formations/${identifiant}`);
    document.title = `${formation.titre} — CFP`;
    document.getElementById("formation-breadcrumb").textContent =
      formation.titre;
    document.getElementById("formation-category").textContent =
      formation.domaine.nom;
    document.getElementById("formation-title").textContent = formation.titre;
    document.getElementById("formation-description").textContent =
      formation.description || "Description non renseignée.";
    document.getElementById("formation-duration").textContent = formaterDuree(
      formation.dureeTotale,
    );
    document.getElementById("formation-mode").textContent =
      [
        ...new Set(formation.seances.map((seance) => modesSeance[seance.mode])),
      ].join(" / ") || "À programmer";
    document.getElementById("formation-level").textContent =
      "Niveau non renseigné";
    document.getElementById("programme-total").textContent = formaterDuree(
      formation.dureeTotale,
    );
    document.getElementById("formation-price").textContent = formation.seances
      .length
      ? `À partir de ${Math.min(...formation.seances.map((seance) => seance.tarif))} DH`
      : "À venir";
    afficherProgramme(formation.chapitres);
    afficherFormateur(formation.formateur);
    afficherSeances(formation.seances);
    document
      .querySelectorAll("[data-detail-public]")
      .forEach((zone) => (zone.hidden = false));
    afficherMessage("");
    if (selection && reouvrirSelection) {
      const bouton = document.querySelector(
        `#session-list [data-seance="${selection}"]`,
      );
      if (bouton) await consulterSeance(selection, bouton);
      else
        afficherMessage(
          "Cette séance n'est plus disponible pour cette formation.",
          true,
        );
    }
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}
document.querySelectorAll("[data-inscription]").forEach((bouton) => {
  bouton.addEventListener("click", (evenement) => {
    if (bouton.getAttribute("aria-disabled") === "true") {
      evenement.preventDefault();
      return;
    }
    if (!bouton.dataset.seance) return;
    evenement.preventDefault();
    consulterSeance(bouton.dataset.seance, bouton);
  });
});
consulterFormation();

setInterval(() => {
  if (
    !document.hidden &&
    !envoiSeance &&
    !document.getElementById("seance-publique").open
  )
    consulterFormation(false);
}, 15000);
