const filtresSeances = document.getElementById("sessions-filters");
const tableauSeances = document.getElementById("trainer-sessions-table-body");
let numeroRechercheSeance = 0;

function afficherSeances(seances) {
  tableauSeances.replaceChildren();
  seances.forEach((seance, index) => {
    const ligne = document
      .getElementById("ligne-seance")
      .content.firstElementChild.cloneNode(true);
    const cellules = ligne.querySelectorAll("td, th");
    [
      index + 1,
      seance.module?.titre || "Module indisponible",
      formaterDate(seance.date),
      `${seance.heureDebut} – ${seance.heureFin}`,
      formaterDuree(seance.duree),
      `${seance.tarif} DH`,
    ].forEach((valeur, numero) => (cellules[numero].textContent = valeur));
    ligne.querySelector(".session-mode-tag").textContent =
      modesSeance[seance.mode];
    cellules[7].textContent = seance.nombrePlaces;
    const statut = ligne.querySelector(".statut");
    statut.textContent = statutsSeance[seance.statut];
    statut.dataset.status = seance.statut;
    ligne.querySelectorAll("button").forEach((bouton) => {
      const action = bouton.dataset.seanceAction;
      if (action !== "consulter") bouton.disabled = seance.statut !== "a_venir";
      bouton.addEventListener("click", () => {
        if (action === "consulter") consulterSeance(seance._id);
        if (action === "modifier") modifierSeance(seance._id);
        if (action === "supprimer") supprimerSeance(seance._id);
      });
    });
    tableauSeances.append(ligne);
  });
  document.getElementById("sessions-empty").hidden = seances.length > 0;
  document.getElementById("sessions-results-count").textContent =
    `${seances.length} séance${seances.length > 1 ? "s" : ""} trouvée${seances.length > 1 ? "s" : ""}`;
}
async function chargerSeances() {
  const numero = ++numeroRechercheSeance;
  const parametres = new URLSearchParams(new FormData(filtresSeances));
  try {
    const seances = await appelerApi(`/seances?${parametres}`);
    if (numero === numeroRechercheSeance) afficherSeances(seances);
  } catch (erreur) {
    if (numero === numeroRechercheSeance) {
      tableauSeances.replaceChildren();
      document.getElementById("sessions-results-count").textContent = "";
      afficherMessage(erreur.message, true);
    }
  }
}
function afficherVueSeance(identifiant) {
  if (identifiant !== "session-details-view") arreterPresenceFormateur();
  for (const vue of [
    "sessions-list-view",
    "session-details-view",
    "session-edition-view",
  ])
    document.getElementById(vue).hidden = vue !== identifiant;
}
async function consulterSeance(identifiant) {
  try {
    const seance = await appelerApi(`/seances/${identifiant}`);
    document.getElementById("session-inscrits-link").href =
      `inscrits.html?seance=${seance._id}`;
    document.getElementById("session-details-name").textContent =
      seance.module?.titre || "Module indisponible";
    const informations = [
      ["Module", seance.module?.titre || "Module indisponible"],
      [
        "Formateur",
        seance.formateur
          ? `${seance.formateur.prenom} ${seance.formateur.nom}`
          : "Indisponible",
      ],
      ["Domaine", seance.module?.domaine?.nom || "Indisponible"],
      ["Sous-domaine", seance.module?.sousDomaine || "Indisponible"],
      ["Date", formaterDate(seance.date)],
      ["Horaires du centre", `${seance.heureDebut} – ${seance.heureFin}`],
      ["Durée programmée", formaterDuree(seance.duree)],
      ["Durée pédagogique estimée", formaterDuree(seance.dureePedagogique)],
      ["Tarif", `${seance.tarif} DH`],
      ["Mode", modesSeance[seance.mode]],
      ["Nombre total de places", seance.nombrePlaces],
      ["Statut", statutsSeance[seance.statut]],
    ];
    const zone = document.getElementById("session-details-summary");
    zone.replaceChildren();
    informations.forEach(([libelle, valeur]) => {
      const bloc = document.createElement("div"),
        titre = document.createElement("dt"),
        texte = document.createElement("dd");
      titre.textContent = libelle;
      texte.textContent = valeur;
      bloc.append(titre, texte);
      zone.append(bloc);
    });
    afficherProgrammeSeance(
      document.getElementById("session-details-content"),
      seance.programme,
    );
    afficherVueSeance("session-details-view");
    document.querySelector("#session-details-view h1").focus();
    await preparerPresenceFormateur(seance);
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}
async function ouvrirEditeurSeance(seance = null) {
  afficherMessage("");
  afficherVueSeance("session-edition-view");
  document.getElementById("session-edition-title").textContent = seance
    ? "Modifier la séance"
    : "Programmer une séance";
  await preparerFormulaireSeance(
    seance,
    async (resultat) => {
      afficherVueSeance("sessions-list-view");
      afficherMessage(resultat.message);
      await chargerSeances();
    },
    () => afficherVueSeance("sessions-list-view"),
  );
}
async function modifierSeance(identifiant) {
  try {
    await ouvrirEditeurSeance(await appelerApi(`/seances/${identifiant}`));
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}
async function supprimerSeance(identifiant) {
  if (!confirm("Voulez-vous vraiment supprimer cette séance ?")) return;
  try {
    const resultat = await appelerApi(`/seances/${identifiant}`, {
      method: "DELETE",
    });
    afficherMessage(resultat.message);
    await chargerSeances();
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}
async function rechercherSeances(evenement) {
  evenement?.preventDefault();
  afficherMessage("");
  await chargerSeances();
}
document
  .getElementById("session-details-back")
  .addEventListener("click", () => afficherVueSeance("sessions-list-view"));
document
  .getElementById("nouvelle-seance")
  .addEventListener("click", (evenement) => {
    evenement.preventDefault();
    ouvrirEditeurSeance();
  });
filtresSeances.addEventListener("submit", rechercherSeances);
document
  .getElementById("sessions-search")
  .addEventListener("input", rechercherSeances);
for (const champ of filtresSeances.querySelectorAll(
  "select, input[type='date']",
))
  champ.addEventListener("change", rechercherSeances);
chargerProfilFormateur()
  .then(async () => {
    await chargerSeances();
    const seance = parametresModule.get("seance");
    if (seance) await consulterSeance(seance);
  })
  .catch((erreur) => afficherMessage(erreur.message, true));
