// Un seul formulaire HTML partagé par la programmation et la modification.
// Ce texte est constant : les données MongoDB sont affectées aux champs ensuite.
const formulaireSeanceHtml = `
        <form
          class="formulaire session-form"
          id="session-form"
          method="post"
          novalidate
        >
          <section
            class="training-section"
            aria-labelledby="module-selection-title"
          >
            <div class="training-section-heading">
              <span class="training-section-number" aria-hidden="true">1</span>
              <h2 id="module-selection-title">Sélection du module</h2>
              <span class="training-section-line" aria-hidden="true"></span>
            </div>
            <div class="ligne-champs session-module-filters">
              <div class="champ">
                <label for="session-domain"
                  >Domaine <span aria-hidden="true">*</span></label
                ><select id="session-domain"><option value="">Tous les domaines</option></select>
              </div>
              <div class="champ">
                <label for="session-subdomain"
                  >Sous-domaine <span aria-hidden="true">*</span></label
                ><select id="session-subdomain"><option value="">Tous les sous-domaines</option></select>
              </div>
            </div>
            <div class="champ session-module-field">
              <label for="session-module"
                >Module <span aria-hidden="true">*</span></label
              ><select id="session-module" name="module" required><option value="">Sélectionner un module</option></select>
            </div>
          </section>

          <section
            class="training-section"
            aria-labelledby="session-content-title"
          >
            <div class="training-section-heading">
              <span class="training-section-number" aria-hidden="true">2</span>
              <h2 id="session-content-title">Contenu de la séance</h2>
              <span class="training-section-line" aria-hidden="true"></span>
            </div>
            <p class="session-content-intro">
              Sélectionnez les chapitres et les éléments à aborder lors de cette
              séance.
            </p>
            <div
              class="tableau-defilement"
              id="session-content-scroll"
              role="region"
              aria-labelledby="session-content-title"
              tabindex="0"
            >
              <table class="tableau session-content-table">
                <caption class="sr-only">
                  Contenu pédagogique du module choisi
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Chapitre / Élément</th>
                    <th scope="col">Durée estimée</th>
                  </tr>
                </thead><tbody id="session-programme"></tbody>


              </table>
            </div>

            <p class="session-content-total">
              Durée pédagogique estimée :
              <output
                id="selected-content-duration"
                aria-live="polite"
                aria-atomic="true"
                >0 min</output
              >
            </p>
          </section>

          <section
            class="training-section"
            aria-labelledby="session-information-title"
          >
            <div class="training-section-heading">
              <span class="training-section-number" aria-hidden="true">3</span>
              <h2 id="session-information-title">Informations de la séance</h2>
              <span class="training-section-line" aria-hidden="true"></span>
            </div>
            <p id="heure-centre" class="session-content-intro"></p>
            <p id="publication-seance" class="session-content-intro" role="status"></p>
            <div class="session-time-fields">
              <div class="champ">
                <label for="session-date"
                  >Date <span aria-hidden="true">*</span></label
                ><input
                  id="session-date"
                  name="date"
                  type="date"
                  required
                  value=""
                />
              </div>
              <div class="champ">
                <label for="session-start"
                  >Heure de début <span aria-hidden="true">*</span></label
                ><input
                  id="session-start"
                  name="heureDebut"
                  type="text"
                  readonly
                  aria-expanded="false"
                  aria-controls="horaire-panneau"
                  maxlength="5"
                  pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
                  placeholder="HH:mm"
                  title="Horaire sur 24 heures, par exemple 13:00"
                  required
                  value=""
                />
              </div>
              <div class="champ">
                <label for="session-end"
                  >Heure de fin <span aria-hidden="true">*</span></label
                ><input
                  id="session-end"
                  name="heureFin"
                  type="text"
                  readonly
                  aria-expanded="false"
                  aria-controls="horaire-panneau"
                  maxlength="5"
                  pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
                  placeholder="HH:mm"
                  title="Horaire sur 24 heures, par exemple 13:30"
                  required
                  value=""
                />
              </div>
              <div class="champ">
                <label for="session-duration">Durée</label
                ><input
                  id="session-duration"
                  type="text"
                  readonly
                  placeholder="—"
                  value=""
                />
              </div>
            </div>
            <p id="message-durees" role="status"></p>
            <div class="session-extra-fields">
              <div class="champ">
                <label for="session-price"
                  >Tarif (DH) <span aria-hidden="true">*</span></label
                ><input
                  id="session-price"
                  name="tarif"
                  type="number"
                  min="0"
                  step="0.01"
                  inputmode="decimal"
                  required
                  value=""
                />
              </div>
              <fieldset class="session-mode-field">
                <legend>
                  Mode de formation <span aria-hidden="true">*</span>
                </legend>
                <div class="session-mode-options">
                  <label
                    ><input
                      type="radio"
                      name="mode"
                      value="presentiel"
                      required
                      checked
                    />Présentiel</label
                  ><label
                    ><input type="radio" name="mode" value="distance" />À
                    distance</label
                  ><label
                    ><input type="radio" name="mode" value="les_deux" />Présentiel et à distance</label
                  >
                </div>
              </fieldset>
              <div class="champ">
                <label for="session-capacity"
                  >Nombre total de places
                  <span aria-hidden="true">*</span></label
                ><input
                  id="session-capacity"
                  name="nombrePlaces"
                  type="number"
                  min="1"
                  step="1"
                  inputmode="numeric"
                  required
                  value=""
                />
              </div>
            </div>
          </section>

          <div class="session-submit-row"><button class="bouton bouton-contour" type="button" id="session-cancel" hidden>Annuler</button>
            <button
              class="bouton bouton-principal session-submit"
              id="schedule-session"
              type="submit"
              disabled
              title="Enregistrer la séance"
            >
              Programmer la séance
            </button>
          </div>
        </form>
        <div id="horaire-panneau" class="horaire-panneau" role="group" aria-labelledby="horaire-titre" hidden>
          <span id="horaire-titre">Choisir un horaire</span>
          <div><label for="horaire-heures">Heures</label><select id="horaire-heures" aria-label="Heures de 00 à 23"></select></div>
          <div><label for="horaire-minutes">Minutes</label><select id="horaire-minutes" aria-label="Minutes de 00 à 59"></select></div>
          <button id="horaire-valider" class="bouton bouton-contour" type="button">OK</button>
        </div>
`;

let formulaireSeance,
  modulesSeance = [],
  moduleSeance = null,
  seanceEnEdition = null;
let apresEnregistrementSeance,
  sauvegardeSeanceEnCours = false,
  numeroChargementModule = 0;

function afficherElements(chapitre, zone) {
  chapitre.elements.forEach((element) => {
    const ligne = document.createElement("tr");
    ligne.className = "session-element-row";
    ligne.id = `contenu-${element._id}`;
    const cellule = document.createElement("td"),
      duree = document.createElement("td");
    const label = document.createElement("label");
    label.className = "session-element-label";
    const choix = document.createElement("input");
    choix.type = "checkbox";
    choix.className = "session-element-checkbox";
    choix.id = `element-${element._id}`;
    choix.value = element._id;
    choix.name = "elementsSelectionnes";
    choix.dataset.chapitre = chapitre._id;
    choix.dataset.duree = element.duree;
    label.append(choix, document.createTextNode(element.titre));
    cellule.append(label);
    duree.textContent = formaterDuree(element.duree);
    ligne.append(cellule, duree);
    zone.append(ligne);
  });
}
function afficherChapitres(module) {
  moduleSeance = module;
  const zone = document.getElementById("session-programme");
  zone.replaceChildren();
  for (const [index, chapitre] of (module?.chapitres || []).entries()) {
    const ligne = document.createElement("tr");
    ligne.className = "session-chapter-row";
    const cellule = document.createElement("td"),
      duree = document.createElement("td"),
      groupe = document.createElement("div");
    groupe.className = "session-chapter-label";
    const bouton = document.createElement("button");
    bouton.type = "button";
    bouton.className = "session-chapter-toggle";
    bouton.dataset.replier = ".session-chapter-elements";
    bouton.setAttribute("aria-expanded", "true");
    bouton.setAttribute(
      "aria-controls",
      chapitre.elements.map((element) => `contenu-${element._id}`).join(" "),
    );
    bouton.setAttribute("aria-label", `Réduire le chapitre ${index + 1}`);
    const icone = document.createElement("i");
    icone.className = "fa-solid fa-chevron-down";
    icone.setAttribute("aria-hidden", "true");
    bouton.append(icone);
    const label = document.createElement("label"),
      choix = document.createElement("input");
    choix.type = "checkbox";
    choix.className = "session-chapter-checkbox";
    choix.value = chapitre._id;
    choix.name = "chapitresSelectionnes";
    choix.id = `chapitre-${chapitre._id}`;
    label.append(
      choix,
      document.createTextNode(`Chapitre ${index + 1} : ${chapitre.titre}`),
    );
    groupe.append(bouton, label);
    cellule.append(groupe);
    duree.textContent = formaterDuree(chapitre.dureeTotale);
    ligne.append(cellule, duree);
    zone.append(ligne);
    afficherElements(chapitre, zone);
  }
  actualiserDureeProgrammee();
}
function synchroniserChapitres() {
  for (const choix of formulaireSeance.querySelectorAll(
    ".session-chapter-checkbox",
  )) {
    const elements = [
      ...formulaireSeance.querySelectorAll(
        `.session-element-checkbox[data-chapitre="${choix.value}"]`,
      ),
    ];
    choix.checked = elements.every((element) => element.checked);
    choix.indeterminate =
      !choix.checked && elements.some((element) => element.checked);
  }
}
function calculerDureePedagogique() {
  const duree = [
    ...formulaireSeance.querySelectorAll(".session-element-checkbox:checked"),
  ].reduce((total, choix) => total + Number(choix.dataset.duree), 0);
  document.getElementById("selected-content-duration").textContent =
    formaterDuree(duree);
  return duree;
}
function recupererElementsSelectionnes() {
  const chapitres = new Map();
  for (const choix of formulaireSeance.querySelectorAll(
    ".session-element-checkbox:checked",
  )) {
    if (!chapitres.has(choix.dataset.chapitre))
      chapitres.set(choix.dataset.chapitre, []);
    chapitres.get(choix.dataset.chapitre).push(choix.value);
  }
  return [...chapitres].map(([chapitre, elements]) => ({ chapitre, elements }));
}
function actualiserPublicationSeance() {
  const maintenant = new Date();
  const format = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Africa/Casablanca",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parties = format.formatToParts(maintenant);
  const lire = (nom) => parties.find((p) => p.type === nom).value;
  const instantCentre = `${lire("year")}-${lire("month")}-${lire("day")}T${lire("hour")}:${lire("minute")}`;
  document.getElementById("heure-centre").textContent =
    `Horaires du centre : Africa/Casablanca. Actuellement : ${format.format(maintenant)}.`;
  const date = document.getElementById("session-date").value;
  const heure = document.getElementById("session-start").value;
  const texte =
    date && /^([01]\d|2[0-3]):[0-5]\d$/.test(heure)
      ? `${date}T${heure}` > instantCentre
        ? "Ce créneau est à venir : la séance sera proposée à l’inscription après son enregistrement. La formation validée reste visible dans le catalogue."
        : "Ce créneau a déjà commencé ou est passé : la séance sera enregistrée sans être réservable. La formation validée reste visible dans le catalogue."
      : "La formation validée reste visible. Pour ouvrir une séance à l’inscription, choisissez un créneau futur selon l'heure du centre.";
  const zone = document.getElementById("publication-seance");
  if (zone.textContent !== texte) zone.textContent = texte;
}
function actualiserDureeProgrammee() {
  actualiserPublicationSeance();
  const duree = calculerDureeSeance(
    document.getElementById("session-start").value.trim(),
    document.getElementById("session-end").value.trim(),
  );
  document.getElementById("session-duration").value = duree
    ? formaterDuree(duree)
    : "";
  const pedagogie = calculerDureePedagogique();
  document.getElementById("message-durees").textContent =
    duree && pedagogie > duree
      ? `Le contenu est estimé à ${formaterDuree(pedagogie)} pour ${formaterDuree(duree)} programmées. Ajustez le créneau ou le contenu si nécessaire.`
      : "";
}
let champHoraireActif = null;
function fermerChoixHoraire() {
  const panneau = document.getElementById("horaire-panneau");
  if (panneau) panneau.hidden = true;
  champHoraireActif?.setAttribute("aria-expanded", "false");
}
function ouvrirChoixHoraire(champ) {
  if (champ.disabled) return;
  const panneau = document.getElementById("horaire-panneau");
  if (!panneau.hidden && champHoraireActif === champ) {
    fermerChoixHoraire();
    return;
  }
  fermerChoixHoraire();
  champHoraireActif = champ;
  const heure = champ.value || "09:00";
  document.getElementById("horaire-heures").value = heure.slice(0, 2);
  document.getElementById("horaire-minutes").value = heure.slice(3, 5);
  document.getElementById("horaire-titre").textContent =
    champ.id === "session-start" ? "Heure de début" : "Heure de fin";
  champ.closest(".champ").append(panneau);
  panneau.hidden = false;
  champ.setAttribute("aria-expanded", "true");
}
function appliquerChoixHoraire() {
  if (!champHoraireActif) return;
  champHoraireActif.value = `${document.getElementById("horaire-heures").value}:${document.getElementById("horaire-minutes").value}`;
  actualiserDureeProgrammee();
}
// Fermer le petit panneau sans bloquer le reste de la page.
document.addEventListener("click", (evenement) => {
  const panneau = document.getElementById("horaire-panneau");
  if (
    panneau &&
    !panneau.hidden &&
    evenement.target !== champHoraireActif &&
    !panneau.contains(evenement.target)
  )
    fermerChoixHoraire();
});
document.addEventListener("keydown", (evenement) => {
  if (evenement.key === "Escape") fermerChoixHoraire();
});
function preparerChoixHoraires() {
  for (const [id, nombre] of [
    ["horaire-heures", 24],
    ["horaire-minutes", 60],
  ]) {
    const champ = document.getElementById(id);
    for (let i = 0; i < nombre; i++) {
      const valeur = String(i).padStart(2, "0");
      champ.add(new Option(valeur, valeur));
    }
  }
  for (const id of ["session-start", "session-end"]) {
    const champ = document.getElementById(id);
    champ.addEventListener("click", () => ouvrirChoixHoraire(champ));
    champ.addEventListener("keydown", (evenement) => {
      if (["Enter", " "].includes(evenement.key)) {
        evenement.preventDefault();
        ouvrirChoixHoraire(champ);
      }
    });
  }
  for (const id of ["horaire-heures", "horaire-minutes"])
    document
      .getElementById(id)
      .addEventListener("change", appliquerChoixHoraire);
  document.getElementById("horaire-valider").addEventListener("click", () => {
    appliquerChoixHoraire();
    fermerChoixHoraire();
    champHoraireActif.focus();
  });
}
function recupererHorairesSeance() {
  const heureDebut = document.getElementById("session-start").value.trim();
  const heureFin = document.getElementById("session-end").value.trim();
  const format = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (!format.test(heureDebut) || !format.test(heureFin)) {
    afficherMessage(
      "Saisissez les horaires sur 24 heures au format HH:mm (exemple : 13:00 et 13:30).",
      true,
    );
    return null;
  }
  // Comparer les minutes depuis minuit, sans Date ni conversion AM/PM.
  if (!calculerDureeSeance(heureDebut, heureFin)) {
    afficherMessage(
      `L'heure de fin doit suivre l'heure de début le même jour (début : ${heureDebut}, fin : ${heureFin}).`,
      true,
    );
    return null;
  }
  return { heureDebut, heureFin };
}
function choisirModule() {
  const identifiant = document.getElementById("session-module").value;
  afficherChapitres(
    modulesSeance.find((module) => module._id === identifiant) || null,
  );
  document.getElementById("schedule-session").disabled = !moduleSeance;
}
async function chargerModules() {
  const numero = ++numeroChargementModule;
  const domaine = document.getElementById("session-domain").value,
    sousDomaine = document.getElementById("session-subdomain").value;
  const parametres = new URLSearchParams({
    statut: "valide",
    domaine,
    sousDomaine,
  });
  document.getElementById("schedule-session").disabled = true;
  try {
    const modules = await appelerApi(`/modules?${parametres}`);
    if (numero !== numeroChargementModule) return;
    modulesSeance = modules;
    const champ = document.getElementById("session-module");
    champ.replaceChildren(new Option("Sélectionner un module", ""));
    for (const module of modules)
      champ.add(new Option(module.titre, module._id));
    choisirModule();
    if (!modules.length)
      afficherMessage(
        "Vous ne possédez aucun module validé correspondant à cette sélection.",
        true,
      );
  } catch (erreur) {
    if (numero === numeroChargementModule)
      afficherMessage(erreur.message, true);
  }
}
function sousDomainesSeance() {
  remplirSousDomaines(
    document.getElementById("session-subdomain"),
    document.getElementById("session-domain").value,
    "Tous les sous-domaines",
  );
}
async function programmerSeance(evenement) {
  evenement.preventDefault();
  if (sauvegardeSeanceEnCours) return;
  const horaires = recupererHorairesSeance();
  if (!horaires || !formulaireSeance.reportValidity()) return;
  const chapitres = recupererElementsSelectionnes();
  if (!chapitres.length) {
    afficherMessage("Choisissez au moins un élément pédagogique.", true);
    return;
  }
  const donnees = {
    module: document.getElementById("session-module").value,
    chapitres,
    date: document.getElementById("session-date").value,
    ...horaires,
    tarif: Number(document.getElementById("session-price").value),
    mode: formulaireSeance.querySelector('[name="mode"]:checked').value,
    nombrePlaces: Number(document.getElementById("session-capacity").value),
  };
  sauvegardeSeanceEnCours = true;
  const champs = [
      ...formulaireSeance.querySelectorAll("input, select, button"),
    ],
    etats = champs.map((champ) => champ.disabled);
  champs.forEach((champ) => (champ.disabled = true));
  try {
    const resultat = await appelerApi(
      seanceEnEdition ? `/seances/${seanceEnEdition._id}` : "/seances",
      {
        method: seanceEnEdition ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(donnees),
      },
    );
    if (apresEnregistrementSeance) await apresEnregistrementSeance(resultat);
    else {
      formulaireSeance.reset();
      choisirModule();
      actualiserDureeProgrammee();
      afficherMessage(resultat.message);
    }
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  } finally {
    champs.forEach((champ, index) => (champ.disabled = etats[index]));
    sauvegardeSeanceEnCours = false;
  }
}
function renseignerSeance(seance) {
  const champ = document.getElementById("session-module");
  champ.value = seance.module?._id || "";
  choisirModule();
  if (!moduleSeance)
    afficherMessage(
      "Le module de cette séance n'est plus validé. Choisissez un module validé ou attendez sa nouvelle validation.",
      true,
    );
  for (const selection of seance.chapitres)
    for (const identifiant of selection.elements) {
      const choix = document.getElementById(`element-${identifiant}`);
      if (choix) choix.checked = true;
    }
  document.getElementById("session-date").value = seance.date.slice(0, 10);
  document.getElementById("session-start").value = seance.heureDebut;
  document.getElementById("session-end").value = seance.heureFin;
  document.getElementById("session-price").value = seance.tarif;
  document.getElementById("session-capacity").value = seance.nombrePlaces;
  formulaireSeance.querySelector(
    `[name="mode"][value="${seance.mode}"]`,
  ).checked = true;
  synchroniserChapitres();
  calculerDureePedagogique();
  actualiserDureeProgrammee();
  document.getElementById("schedule-session").textContent =
    "Enregistrer les modifications";
  if (seance.nombreInscrits > 0) {
    for (const id of [
      "session-domain",
      "session-subdomain",
      "session-module",
      "session-date",
      "session-start",
      "session-end",
      "session-price",
    ])
      document.getElementById(id).disabled = true;
    formulaireSeance
      .querySelectorAll(".session-chapter-checkbox, .session-element-checkbox")
      .forEach((champ) => (champ.disabled = true));
    afficherMessage(
      "Cette séance possède des inscrits : seuls la capacité et un mode compatible peuvent être ajustés.",
    );
  }
}
async function preparerFormulaireSeance(
  seance = null,
  apresEnregistrement = null,
  annuler = null,
) {
  document.getElementById("seance-editeur").innerHTML = formulaireSeanceHtml;
  formulaireSeance = document.getElementById("session-form");
  seanceEnEdition = seance;
  apresEnregistrementSeance = apresEnregistrement;
  preparerChoixHoraires();
  document
    .getElementById("session-date")
    .addEventListener("input", actualiserPublicationSeance);
  actualiserPublicationSeance();
  const bouton = document.getElementById("schedule-session");
  bouton.disabled = true;
  formulaireSeance.addEventListener("submit", programmerSeance);
  formulaireSeance.addEventListener("change", (evenement) => {
    const choix = evenement.target;
    if (choix.classList.contains("session-chapter-checkbox"))
      formulaireSeance
        .querySelectorAll(
          `.session-element-checkbox[data-chapitre="${choix.value}"]`,
        )
        .forEach((element) => (element.checked = choix.checked));
    if (choix.type === "checkbox") {
      synchroniserChapitres();
      actualiserDureeProgrammee();
    }
  });
  for (const identifiant of ["session-start", "session-end"])
    document
      .getElementById(identifiant)
      .addEventListener("input", actualiserDureeProgrammee);
  document.getElementById("session-domain").addEventListener("change", () => {
    sousDomainesSeance();
    afficherMessage("");
    chargerModules();
  });
  document
    .getElementById("session-subdomain")
    .addEventListener("change", () => {
      afficherMessage("");
      chargerModules();
    });
  document
    .getElementById("session-module")
    .addEventListener("change", choisirModule);
  if (annuler) {
    const retour = document.getElementById("session-cancel");
    retour.hidden = false;
    retour.addEventListener("click", annuler);
  }
  try {
    await chargerProfilFormateur();
    if (profilFormateur.statut !== "valide")
      throw new Error("Votre compte formateur doit être validé.");
    remplirDomaines(
      document.getElementById("session-domain"),
      "Tous les domaines",
    );
    sousDomainesSeance();
    await chargerModules();
    if (seance) renseignerSeance(seance);
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}

// Actualiser l'indication horaire sans changer les valeurs saisies par le formateur.
setInterval(() => {
  if (!document.hidden && document.getElementById("session-date"))
    actualiserPublicationSeance();
}, 30000);
