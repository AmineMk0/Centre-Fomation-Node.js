// Une seule navigation pour les trois espaces. Il s'agit de liens, pas d'une authentification.
const racineSite = new URL("../", document.currentScript.src);
const espace = document.body.dataset.espace;
// Pour chaque lien : fichier HTML, libellé visible et icône.
const menus = {
  admin: {
    titre: "Espace Administrateur",
    nom: "",
    icone: "fa-shield-halved",
    liens: [
      ["dashboard.html", "Tableau de bord", "fa-house"],
      ["formateurs.html", "Gestion des formateurs", "fa-users"],
      ["validation-modules.html", "Validation des modules", "fa-book-open"],
      ["domaines.html", "Gestion des domaines", "fa-layer-group"],
      ["apprenants.html", "Gestion des apprenants", "fa-graduation-cap"],
    ],
  },
  formateur: {
    titre: "Espace Formateur",
    nom: "",
    icone: "fa-graduation-cap",
    liens: [
      ["dashboard.html", "Tableau de bord", "fa-house"],
      ["modules.html", "Mes modules", "fa-layer-group"],
      ["ajouter-module.html", "Ajouter un module", "fa-circle-plus"],
      ["seances.html", "Mes séances", "fa-calendar"],
      ["programmer-seance.html", "Programmer une séance", "fa-calendar-plus"],
      ["inscrits.html", "Liste des inscrits", "fa-users"],
      ["creation-qcm.html", "Création des QCM", "fa-clipboard"],
      ["resultats-qcm.html", "Résultats des QCM", "fa-chart-column"],
    ],
  },
  apprenant: {
    titre: "Espace Apprenant",
    nom: "",
    icone: "fa-graduation-cap",
    liens: [
      ["dashboard.html", "Tableau de bord", "fa-house"],
      ["inscriptions.html", "Mes inscriptions", "fa-calendar-check"],
      ["prochaines-seances.html", "Mes prochaines séances", "fa-calendar"],
      ["resultats-qcm.html", "Mes résultats aux QCM", "fa-chart-column"],
      ["evaluations.html", "Mes évaluations", "fa-star"],
      [
        "historique-seances.html",
        "Historique des séances",
        "fa-clock-rotate-left",
      ],
    ],
  },
};

// Ce HTML est constant : aucune donnée provenant d'un formulaire n'est insérée ici.
const navbar = `
<header class="entete-site">
  <nav class="navbar conteneur navbar-espace" aria-label="Navigation principale">
    <a class="logo" data-lien="index.html" aria-label="CFP — Accueil">
      <i class="fa-solid fa-graduation-cap icone-logo" aria-hidden="true"></i>
      <span class="texte-logo"><span class="nom-logo">CFP</span><span class="description-logo">Centre de Formation<br>Professionnelle</span></span>
    </a>
    <ul class="liens-navbar">
      <li><a data-lien="index.html">Accueil</a></li>
      <li><a data-lien="pages/public/formations.html">Formations</a></li>
      <li><a data-lien="index.html#formateurs">Formateurs</a></li>
      <li><a data-lien="index.html#a-propos">À propos</a></li>
      <li><a data-lien="index.html#contact">Contact</a></li>
    </ul>
    <details class="menu-mobile menu-public">
      <summary aria-label="Navigation du site"><i class="fa-solid fa-bars" aria-hidden="true"></i><span class="libelle-menu">Menu</span></summary>
      <div class="panneau-menu">
        <a data-lien="index.html">Accueil</a><a data-lien="pages/public/formations.html">Formations</a>
        <a data-lien="index.html#formateurs">Formateurs</a><a data-lien="index.html#a-propos">À propos</a><a data-lien="index.html#contact">Contact</a>
      </div>
    </details>
    <div class="actions-compte">
      <button class="notifications" id="notifications" type="bouton" disabled aria-label="Notifications" hidden><i class="fa-regular fa-bell" aria-hidden="true"></i></button>
      <details class="compte">
        <summary><span class="avatar-compte"><i class="fa-regular fa-user" aria-hidden="true"></i></span><span class="nom-compte" id="nom-utilisateur"></span><i class="fa-solid fa-chevron-down fleche-compte" aria-hidden="true"></i><span class="sr-only">Menu du compte</span></summary>
        <div class="menu-compte"><a data-deconnexion data-lien="pages/public/login.html"><i class="fa-solid fa-arrow-right-from-bracket" aria-hidden="true"></i>Déconnexion</a></div>
      </details>
    </div>
  </nav>
</header>`;
const sidebar = `
<aside class="sidebar" id="sidebar">
  <p class="titre-sidebar" id="titre-espace"></p>
  <nav class="navigation-sidebar" aria-label="Navigation de l'espace">
    <ul class="liens-sidebar" id="liens-espace"></ul>
    <div class="deconnexion"><a class="lien-sidebar" data-deconnexion data-lien="pages/public/login.html"><i class="fa-solid fa-arrow-right-from-bracket" aria-hidden="true"></i>Déconnexion</a></div>
  </nav>
</aside>`;
const toolbar = `<div class="barre-mobile"><button class="bouton-menu" id="sidebar-toggle" type="bouton" aria-controls="sidebar" aria-expanded="true"><i class="fa-solid fa-bars" aria-hidden="true"></i>Menu de l’espace<i class="fa-solid fa-chevron-down" aria-hidden="true"></i></button></div>`;

function afficherNavigation() {
  const menu = menus[espace];
  if (!menu) return;
  document.querySelector('[data-navigation="navbar"]').outerHTML = navbar;
  document.querySelector('[data-navigation="toolbar"]').outerHTML = toolbar;
  document.querySelector('[data-navigation="sidebar"]').outerHTML = sidebar;
  document.getElementById("nom-utilisateur").textContent = menu.nom;
  document.getElementById("notifications").hidden = espace !== "admin";
  document.getElementById("titre-espace").innerHTML =
    `<i class="fa-solid ${menu.icone}" aria-hidden="true"></i>${menu.titre}`;
  menu.liens.forEach(([page, titre, icone]) => {
    const item = document.createElement("li");
    const lien = document.createElement("a");
    lien.className = "lien-sidebar";
    lien.href = new URL(`pages/${espace}/${page}`, racineSite).href;
    lien.innerHTML = `<i class="fa-solid ${icone}" aria-hidden="true"></i>${titre}`;
    const pageActive = location.pathname.endsWith("/" + page);
    const rubriqueQcm =
      location.pathname.endsWith("/passer-qcm.html") &&
      page === "resultats-qcm.html";
    if (pageActive || rubriqueQcm)
      lien.setAttribute("aria-current", pageActive ? "page" : "true");
    item.append(lien);
    document.getElementById("liens-espace").append(item);
  });
  document.querySelectorAll("[data-lien]").forEach((lien) => {
    lien.href = new URL(lien.dataset.lien, racineSite).href;
  });
}

function preparerMenuMobile() {
  const bouton = document.getElementById("sidebar-toggle");
  const panneau = document.getElementById("sidebar");
  const mobile = window.matchMedia("(max-width: 900px)");
  function fermerMenu() {
    panneau.hidden = mobile.matches;
    bouton.setAttribute("aria-expanded", String(!panneau.hidden));
  }
  bouton.addEventListener("click", () => {
    panneau.hidden = !panneau.hidden;
    bouton.setAttribute("aria-expanded", String(!panneau.hidden));
  });
  mobile.addEventListener("change", fermerMenu);
  document.addEventListener("keydown", (evenement) => {
    if (evenement.key === "Escape" && mobile.matches) {
      fermerMenu();
      bouton.focus();
    }
  });
  fermerMenu();
}
if (menus[espace]) {
  afficherNavigation();
  preparerMenuMobile();
}
