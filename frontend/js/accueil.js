let numeroChargementAccueil = 0;
function afficherCompteur(nom, valeur) {
  document
    .querySelectorAll(`[data-compteur="${nom}"]`)
    .forEach((zone) => (zone.textContent = valeur));
}
async function chargerFormations(domaine = "") {
  const numero = ++numeroChargementAccueil;
  try {
    const formations = await appelerApi(
      `/formations?${new URLSearchParams({ domaine })}`,
    );
    if (numero !== numeroChargementAccueil) return;
    afficherFormations(
      document.getElementById("accueil-formations"),
      formations.slice(0, 4),
    );
    afficherMessage(
      formations.length ? "" : "Aucune formation disponible pour le moment.",
    );
    if (!domaine) {
      afficherCompteur("formations", formations.length);
      afficherCompteur(
        "seances",
        formations.reduce(
          (total, formation) => total + formation.seances.length,
          0,
        ),
      );
    }
  } catch (erreur) {
    if (numero === numeroChargementAccueil)
      afficherMessage(erreur.message, true);
  }
}
async function chargerDomaines() {
  try {
    const domaines = await appelerApi("/domaines");
    afficherCompteur("domaines", domaines.length);
    const zone = document.getElementById("accueil-domaines");
    for (const domaine of [{ _id: "", nom: "Toutes" }, ...domaines]) {
      const bouton = document.createElement("button");
      bouton.type = "button";
      bouton.className = "filter";
      bouton.textContent = domaine.nom;
      bouton.setAttribute("aria-pressed", String(!domaine._id));
      bouton.addEventListener("click", () => {
        zone
          .querySelectorAll("button")
          .forEach((choix) =>
            choix.setAttribute("aria-pressed", String(choix === bouton)),
          );
        chargerFormations(domaine._id);
      });
      zone.append(bouton);
    }
  } catch (erreur) {
    afficherMessage(erreur.message, true);
  }
}
async function chargerFormateurs() {
  try {
    const formateurs = await appelerApi("/formateurs/valides");
    afficherCompteur("formateurs", formateurs.length);
    const zone = document.getElementById("accueil-formateurs");
    if (!formateurs.length) {
      zone.textContent = "Aucun profil disponible pour le moment.";
      return;
    }
    formateurs.forEach((formateur) => {
      const nom = document.createElement("li");
      nom.textContent = `${formateur.prenom} ${formateur.nom}`;
      zone.append(nom);
    });
  } catch (erreur) {
    document.getElementById("accueil-formateurs").textContent = erreur.message;
  }
}
chargerFormations();
chargerDomaines();
chargerFormateurs();
