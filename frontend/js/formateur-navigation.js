// Source HTML unique de la navigation Formateur. Pas de fetch : fonctionne aussi en file://.
(() => {
  const trainerRoot = new URL(
    "../pages/formateur/",
    document.currentScript.src,
  );
  const components = {
    navbar: `
      <header class="site-header">
        <nav class="navbar container dashboard-navbar" aria-label="Navigation principale">
          <a class="brand" data-trainer-link="../../index.html" aria-label="CFP — Accueil">
            <i class="fa-solid fa-graduation-cap brand__icon" aria-hidden="true"></i>
            <span class="brand__text"><span class="brand__name">CFP</span><span class="brand__description">Centre de Formation<br>Professionnelle</span></span>
          </a>
          <ul class="navbar__links">
            <li><a data-trainer-link="../../index.html">Accueil</a></li>
            <li><a data-trainer-link="../public/formations.html">Formations</a></li>
            <li><a data-trainer-link="../../index.html#formateurs">Formateurs</a></li>
            <li><a data-trainer-link="../../index.html#a-propos">À propos</a></li>
            <li><a data-trainer-link="../../index.html#contact">Contact</a></li>
          </ul>
          <details class="mobile-menu dashboard-public-menu">
            <summary aria-label="Navigation du site"><i class="fa-solid fa-bars" aria-hidden="true"></i><span class="dashboard-menu-label">Menu</span></summary>
            <div class="mobile-menu__panel">
              <a data-trainer-link="../../index.html">Accueil</a>
              <a data-trainer-link="../public/formations.html">Formations</a>
              <a data-trainer-link="../../index.html#formateurs">Formateurs</a>
              <a data-trainer-link="../../index.html#a-propos">À propos</a>
              <a data-trainer-link="../../index.html#contact">Contact</a>
            </div>
          </details>
          <details class="dashboard-account" id="account-menu">
            <summary><span class="dashboard-account__avatar"><i class="fa-regular fa-user" aria-hidden="true"></i></span><span class="dashboard-account__name" id="trainer-full-name">Jawad Moutaki</span><i class="fa-solid fa-chevron-down dashboard-account__arrow" aria-hidden="true"></i><span class="sr-only">Menu du compte formateur</span></summary>
            <div class="dashboard-account__menu">
              <a role="link" aria-disabled="true" data-future-href="profil.html" title="La page de profil sera réalisée prochainement"><i class="fa-regular fa-user" aria-hidden="true"></i>Mon profil</a>
              <a data-trainer-link="../public/login.html" title="Retour à la connexion — démonstration sans session authentifiée"><i class="fa-solid fa-arrow-right-from-bracket" aria-hidden="true"></i>Déconnexion</a>
            </div>
          </details>
        </nav>
      </header>`,
    toolbar: `
      <div class="dashboard-mobile-toolbar"><button class="dashboard-sidebar-toggle" id="sidebar-toggle" type="button" aria-controls="dashboard-sidebar" aria-expanded="true" hidden><i class="fa-solid fa-bars" aria-hidden="true"></i>Menu de l’espace formateur<i class="fa-solid fa-chevron-down" aria-hidden="true"></i></button></div>`,
    sidebar: `
      <aside class="dashboard-sidebar" id="dashboard-sidebar">
        <p class="dashboard-sidebar__heading"><i class="fa-solid fa-graduation-cap" aria-hidden="true"></i>Espace Formateur</p>
        <nav class="dashboard-sidebar__nav" aria-label="Espace formateur">
          <ul class="dashboard-sidebar__links">
            <li><a class="dashboard-sidebar__link" data-trainer-link="dashboard.html"><i class="fa-solid fa-house" aria-hidden="true"></i>Tableau de bord</a></li>
            <li><a class="dashboard-sidebar__link" data-trainer-link="modules.html"><i class="fa-solid fa-layer-group" aria-hidden="true"></i>Mes modules</a></li>
            <li><a class="dashboard-sidebar__link" data-trainer-link="ajouter-module.html"><i class="fa-solid fa-circle-plus" aria-hidden="true"></i>Ajouter un module</a></li>
            <li><a class="dashboard-sidebar__link" data-trainer-link="seances.html"><i class="fa-regular fa-calendar" aria-hidden="true"></i>Mes séances</a></li>
            <li><a class="dashboard-sidebar__link" data-trainer-link="programmer-seance.html"><i class="fa-regular fa-calendar-plus" aria-hidden="true"></i>Programmer une séance</a></li>
            <li><a class="dashboard-sidebar__link" data-trainer-link="inscrits.html"><i class="fa-solid fa-users" aria-hidden="true"></i>Liste des inscrits</a></li>
            <li><a class="dashboard-sidebar__link" data-trainer-link="creation-qcm.html"><i class="fa-regular fa-clipboard" aria-hidden="true"></i>Création des QCM</a></li>
            <li><a class="dashboard-sidebar__link" data-trainer-link="resultats-qcm.html"><i class="fa-solid fa-chart-column" aria-hidden="true"></i>Résultats des QCM</a></li>
            <li><a class="dashboard-sidebar__link" role="link" aria-disabled="true" data-future-href="profil.html" title="La page de profil sera réalisée prochainement"><i class="fa-regular fa-user" aria-hidden="true"></i>Mon profil</a></li>
          </ul>
          <div class="dashboard-sidebar__logout"><a class="dashboard-sidebar__link" data-trainer-link="../public/login.html" title="Retour à la connexion — démonstration sans session authentifiée"><i class="fa-solid fa-arrow-right-from-bracket" aria-hidden="true"></i>Déconnexion</a></div>
        </nav>
      </aside>`,
  };

  Object.entries(components).forEach(([name, html]) => {
    const slot = document.querySelector(`[data-trainer-navigation="${name}"]`);
    if (!slot) return;
    const template = document.createElement("template");
    template.innerHTML = html; // HTML constant du composant ; aucune donnée utilisateur interpolée.
    slot.replaceWith(template.content.cloneNode(true));
  });

  document.querySelectorAll("[data-trainer-link]").forEach((link) => {
    link.href = new URL(link.dataset.trainerLink, trainerRoot).href;
  });
  document
    .querySelectorAll(".dashboard-sidebar [data-trainer-link]")
    .forEach((link) => {
      if (new URL(link.href).pathname === window.location.pathname)
        link.setAttribute("aria-current", "page");
    });
})();
