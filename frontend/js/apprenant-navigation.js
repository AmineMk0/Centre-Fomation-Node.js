// Navigation Apprenant extraite du dashboard : une seule source, sans fetch en file://.
(() => {
  const learnerRoot = new URL(
    "../pages/apprenant/",
    document.currentScript.src,
  );
  const components = {
    navbar: `    <header class="site-header">
      <nav
        class="navbar container dashboard-navbar"
        aria-label="Navigation principale"
      >
        <a class="brand" data-learner-link="../../index.html" aria-label="CFP — Accueil"
          ><i
            class="fa-solid fa-graduation-cap brand__icon"
            aria-hidden="true"
          ></i
          ><span class="brand__text"
            ><span class="brand__name">CFP</span
            ><span class="brand__description"
              >Centre de Formation<br />Professionnelle</span
            ></span
          ></a
        >
        <ul class="navbar__links">
          <li><a data-learner-link="../../index.html">Accueil</a></li>
          <li><a data-learner-link="../public/formations.html">Formations</a></li>
          <li><a data-learner-link="../../index.html#formateurs">Formateurs</a></li>
          <li><a data-learner-link="../../index.html#a-propos">À propos</a></li>
          <li><a data-learner-link="../../index.html#contact">Contact</a></li>
        </ul>
        <details class="mobile-menu dashboard-public-menu">
          <summary aria-label="Navigation du site">
            <i class="fa-solid fa-bars" aria-hidden="true"></i
            ><span class="dashboard-menu-label">Menu</span>
          </summary>
          <div class="mobile-menu__panel">
            <a data-learner-link="../../index.html">Accueil</a
            ><a data-learner-link="../public/formations.html">Formations</a
            ><a data-learner-link="../../index.html#formateurs">Formateurs</a
            ><a data-learner-link="../../index.html#a-propos">À propos</a
            ><a data-learner-link="../../index.html#contact">Contact</a>
          </div>
        </details>
        <details class="dashboard-account" id="account-menu">
          <summary>
            <span class="dashboard-account__avatar"
              ><i class="fa-regular fa-user" aria-hidden="true"></i></span
            ><span class="dashboard-account__name" id="learner-full-name"
              >Amine Moutaki</span
            ><i
              class="fa-solid fa-chevron-down dashboard-account__arrow"
              aria-hidden="true"
            ></i
            ><span class="sr-only">Menu du compte apprenant</span>
          </summary>
          <div class="dashboard-account__menu"><a
              data-learner-link="../public/login.html"
              title="Retour à la connexion — démonstration sans session authentifiée"
              ><i
                class="fa-solid fa-arrow-right-from-bracket"
                aria-hidden="true"
              ></i
              >Déconnexion</a
            >
          </div>
        </details>
      </nav>
    </header>

`,
    toolbar: `<div class="dashboard-mobile-toolbar"><button class="dashboard-sidebar-toggle" id="sidebar-toggle" type="button" aria-controls="dashboard-sidebar" aria-expanded="true" hidden><i class="fa-solid fa-bars" aria-hidden="true"></i>Menu de l’espace apprenant<i class="fa-solid fa-chevron-down" aria-hidden="true"></i></button></div>`,
    sidebar: `<aside class="dashboard-sidebar" id="dashboard-sidebar"><p class="dashboard-sidebar__heading"><i class="fa-solid fa-graduation-cap" aria-hidden="true"></i>Espace Apprenant</p><nav class="dashboard-sidebar__nav" aria-label="Espace apprenant"><ul class="dashboard-sidebar__links"><li><a class="dashboard-sidebar__link" data-learner-page="dashboard.html"><i class="fa-solid fa-house" aria-hidden="true"></i>Tableau de bord</a></li><li><a class="dashboard-sidebar__link" data-learner-page="inscriptions.html"><i class="fa-regular fa-calendar-check" aria-hidden="true"></i>Mes inscriptions</a></li><li><a class="dashboard-sidebar__link" data-learner-page="prochaines-seances.html"><i class="fa-regular fa-calendar" aria-hidden="true"></i>Mes prochaines séances</a></li><li><a class="dashboard-sidebar__link" data-learner-page="resultats-qcm.html"><i class="fa-solid fa-chart-column" aria-hidden="true"></i>Mes résultats aux QCM</a></li><li><a class="dashboard-sidebar__link" data-learner-page="evaluations.html"><i class="fa-regular fa-star" aria-hidden="true"></i>Mes évaluations</a></li><li><a class="dashboard-sidebar__link" data-learner-page="historique-seances.html"><i class="fa-solid fa-clock-rotate-left" aria-hidden="true"></i>Historique des séances</a></li></ul><div class="dashboard-sidebar__logout"><a class="dashboard-sidebar__link" data-learner-link="../public/login.html" title="Retour à la connexion — démonstration sans session authentifiée"><i class="fa-solid fa-arrow-right-from-bracket" aria-hidden="true"></i>Déconnexion</a></div></nav></aside>`,
  };
  Object.entries(components).forEach(([name, html]) => {
    const slot = document.querySelector(`[data-learner-navigation="${name}"]`);
    if (!slot) return;
    const template = document.createElement("template");
    template.innerHTML = html; // HTML constant sans donnée utilisateur interpolée.
    slot.replaceWith(template.content.cloneNode(true));
  });
  document
    .querySelectorAll("[data-learner-link]")
    .forEach(
      (link) =>
        (link.href = new URL(link.dataset.learnerLink, learnerRoot).href),
    );
  document.querySelectorAll("[data-learner-page]").forEach((link) => {
    link.href = new URL(link.dataset.learnerPage, learnerRoot).href;
    if (new URL(link.href).pathname === location.pathname)
      link.setAttribute("aria-current", "page");
  });
  // Une page de passage reste rattachée à sa rubrique, sans créer de lien de sidebar.
  const section = document.body.dataset.learnerSection;
  if (section)
    document
      .querySelectorAll(
        ".dashboard-sidebar [data-future-href], .dashboard-sidebar [data-learner-page]",
      )
      .forEach((link) => {
        if ((link.dataset.futureHref || link.dataset.learnerPage) === section)
          link.setAttribute("aria-current", "true");
      });
})();
