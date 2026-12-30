// Navigation Administrateur extraite du dashboard existant, avec les classes communes.
// Source statique unique pour les futures pages ; aucun fetch nécessaire en file://.
(() => {
  const adminRoot = new URL("../pages/admin/", document.currentScript.src);
  const components = {
    navbar: `
      <header class="site-header">
        <nav class="navbar container dashboard-navbar" aria-label="Navigation principale">
          <a class="brand" data-admin-link="../../index.html" aria-label="CFP — Accueil"><i class="fa-solid fa-graduation-cap brand__icon" aria-hidden="true"></i><span class="brand__text"><span class="brand__name">CFP</span><span class="brand__description">Centre de Formation<br>Professionnelle</span></span></a>
          <ul class="navbar__links"><li><a data-admin-link="../../index.html">Accueil</a></li><li><a data-admin-link="../public/formations.html">Formations</a></li><li><a data-admin-link="../../index.html#formateurs">Formateurs</a></li><li><a data-admin-link="../../index.html#a-propos">À propos</a></li><li><a data-admin-link="../../index.html#contact">Contact</a></li></ul>
          <details class="mobile-menu dashboard-public-menu"><summary aria-label="Navigation du site"><i class="fa-solid fa-bars" aria-hidden="true"></i><span class="dashboard-menu-label">Menu</span></summary><div class="mobile-menu__panel"><a data-admin-link="../../index.html">Accueil</a><a data-admin-link="../public/formations.html">Formations</a><a data-admin-link="../../index.html#formateurs">Formateurs</a><a data-admin-link="../../index.html#a-propos">À propos</a><a data-admin-link="../../index.html#contact">Contact</a></div></details>
          <div class="admin-account-actions"><button class="admin-notifications" type="button" disabled title="Les notifications seront disponibles avec le backend" aria-label="Notifications — fonctionnalité à connecter"><i class="fa-regular fa-bell" aria-hidden="true"></i></button>
          <details class="dashboard-account" id="account-menu"><summary><span class="dashboard-account__avatar"><i class="fa-regular fa-user" aria-hidden="true"></i></span><span class="dashboard-account__name" id="admin-full-name">ADMIN</span><i class="fa-solid fa-chevron-down dashboard-account__arrow" aria-hidden="true"></i><span class="sr-only">Menu du compte administrateur</span></summary><div class="dashboard-account__menu"><a role="link" aria-disabled="true" data-future-href="profil.html" title="La page de profil sera réalisée prochainement"><i class="fa-regular fa-user" aria-hidden="true"></i>Mon profil</a><a data-admin-link="../public/login.html" title="Retour à la connexion — démonstration sans session authentifiée"><i class="fa-solid fa-arrow-right-from-bracket" aria-hidden="true"></i>Déconnexion</a></div></details></div>
        </nav>
      </header>`,
    toolbar: `<div class="dashboard-mobile-toolbar"><button class="dashboard-sidebar-toggle" id="sidebar-toggle" type="button" aria-controls="dashboard-sidebar" aria-expanded="true" hidden><i class="fa-solid fa-bars" aria-hidden="true"></i>Menu de l’espace administrateur<i class="fa-solid fa-chevron-down" aria-hidden="true"></i></button></div>`,
    sidebar: `
      <aside class="dashboard-sidebar" id="dashboard-sidebar"><p class="dashboard-sidebar__heading"><i class="fa-solid fa-shield-halved" aria-hidden="true"></i>Espace Administrateur</p><nav class="dashboard-sidebar__nav" aria-label="Espace administrateur"><ul class="dashboard-sidebar__links">
        <li><a class="dashboard-sidebar__link" data-admin-page="dashboard.html"><i class="fa-solid fa-house" aria-hidden="true"></i>Tableau de bord</a></li>
        <li><a class="dashboard-sidebar__link" data-admin-page="formateurs.html" role="link" aria-disabled="true" title="La page Gestion des formateurs sera réalisée prochainement"><i class="fa-solid fa-users" aria-hidden="true"></i>Gestion des formateurs</a></li>
        <li><a class="dashboard-sidebar__link" data-admin-page="validation-modules.html" role="link" aria-disabled="true" title="La page Validation des modules sera réalisée prochainement"><i class="fa-solid fa-book-open" aria-hidden="true"></i>Validation des modules</a></li>
        <li><a class="dashboard-sidebar__link" data-admin-page="domaines.html" role="link" aria-disabled="true" title="La page Gestion des domaines sera réalisée prochainement"><i class="fa-solid fa-layer-group" aria-hidden="true"></i>Gestion des domaines</a></li>
        <li><a class="dashboard-sidebar__link" data-admin-page="apprenants.html"><i class="fa-solid fa-graduation-cap" aria-hidden="true"></i>Gestion des apprenants</a></li>
      </ul><div class="dashboard-sidebar__logout"><a class="dashboard-sidebar__link" data-admin-link="../public/login.html" title="Retour à la connexion — démonstration sans session authentifiée"><i class="fa-solid fa-arrow-right-from-bracket" aria-hidden="true"></i>Déconnexion</a></div></nav></aside>`,
  };
  Object.entries(components).forEach(([name, html]) => {
    const slot = document.querySelector(`[data-admin-navigation="${name}"]`);
    if (!slot) return;
    const template = document.createElement("template");
    template.innerHTML = html; // HTML constant, sans interpolation de données utilisateur.
    slot.replaceWith(template.content.cloneNode(true));
  });
  document.querySelectorAll("[data-admin-link]").forEach((link) => {
    link.href = new URL(link.dataset.adminLink, adminRoot).href;
  });
  // Ajouter ici les routes à mesure que leurs pages sont réellement réalisées.
  const availablePages = new Set([
    "dashboard.html",
    "formateurs.html",
    "validation-modules.html",
    "domaines.html",
    "apprenants.html",
  ]);
  document.querySelectorAll("[data-admin-page]").forEach((link) => {
    const path = link.dataset.adminPage;
    if (!availablePages.has(path)) {
      link.dataset.futureHref = path;
      return;
    }
    link.href = new URL(path, adminRoot).href;
    link.removeAttribute("aria-disabled");
    link.removeAttribute("title");
    if (
      link.closest(".dashboard-sidebar") &&
      new URL(link.href).pathname === window.location.pathname
    )
      link.setAttribute("aria-current", "page");
  });
})();
