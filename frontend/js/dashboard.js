// Navigation responsive de la structure commune. Aucune authentification simulée.
const sidebarToggle = document.getElementById("sidebar-toggle");
const sidebar = document.getElementById("dashboard-sidebar");
const mobileLayout = window.matchMedia("(max-width: 900px)");
let sidebarOpen = false;

function updateSidebar() {
  sidebar.hidden = mobileLayout.matches && !sidebarOpen;
  sidebarToggle.setAttribute("aria-expanded", String(!sidebar.hidden));
}

if (sidebarToggle && sidebar) {
  sidebarToggle.hidden = false;
  updateSidebar();

  sidebarToggle.addEventListener("click", () => {
    sidebarOpen = !sidebarOpen;
    updateSidebar();
  });

  mobileLayout.addEventListener("change", () => {
    sidebarOpen = false;
    updateSidebar();
  });

  sidebar.addEventListener("click", (event) => {
    if (mobileLayout.matches && event.target.closest("a[href]")) {
      sidebarOpen = false;
      updateSidebar();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && mobileLayout.matches && sidebarOpen) {
      sidebarOpen = false;
      updateSidebar();
      sidebarToggle.focus();
    }
  });
}
