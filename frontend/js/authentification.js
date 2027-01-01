// L'identité vient du serveur ; le cookie HttpOnly reste inaccessible à JavaScript.
const racineAuthentification = new URL("../", document.currentScript.src);
let utilisateurConnecte = null;
const nomsRoles = {
  admin: "Administrateur",
  formateur: "Formateur",
  apprenant: "Apprenant",
};
function redirigerUtilisateur(utilisateur, seance = "") {
  const destination =
    utilisateur.role === "apprenant" && /^[a-f0-9]{24}$/i.test(seance)
      ? `pages/public/detail-formation.html?seance=${encodeURIComponent(seance)}`
      : `pages/${utilisateur.role}/dashboard.html`;
  location.replace(new URL(destination, racineAuthentification));
}
async function recupererUtilisateurConnecte() {
  const reponse = await fetch(adresseServeur + "/auth/moi", {
    credentials: "include",
    cache: "no-store",
  });
  if (reponse.status === 401) return null;
  if (!reponse.ok) throw new Error("Impossible de vérifier votre connexion.");
  return (await reponse.json()).utilisateur;
}
function afficherUtilisateur() {
  if (!utilisateurConnecte) return;
  const nom = `${utilisateurConnecte.prenom} ${utilisateurConnecte.nom}`;
  const zone = document.getElementById("nom-utilisateur");
  if (zone) {
    zone.textContent = `${nom} · ${nomsRoles[utilisateurConnecte.role]}`;
    zone.title = zone.textContent;
  }
  const accueil = document.getElementById("learner-first-name");
  if (accueil) accueil.textContent = utilisateurConnecte.prenom;
  const formateur = document.getElementById("trainer-greeting-name");
  if (formateur) formateur.textContent = nom;
  if (utilisateurConnecte.photo) {
    const avatar = document.querySelector(".avatar-compte");
    if (avatar) {
      const image = document.createElement("img");
      image.src = adresseServeur + utilisateurConnecte.photo;
      image.alt = "Photo de profil";
      avatar.replaceChildren(image);
    }
  }
}
function actualiserNavigation() {
  if (!utilisateurConnecte || document.body.dataset.espace) return;
  document.querySelectorAll("nav a[href]").forEach((lien) => {
    const chemin = new URL(lien.href).pathname;
    if (chemin.endsWith("/login.html")) {
      lien.textContent = `${utilisateurConnecte.prenom} ${utilisateurConnecte.nom} · ${nomsRoles[utilisateurConnecte.role]}`;
      lien.href = new URL(
        `pages/${utilisateurConnecte.role}/dashboard.html`,
        racineAuthentification,
      );
      lien.classList.add("lien-compte-connecte");
    }
    if (chemin.endsWith("/register.html")) {
      lien.textContent = "Déconnexion";
      lien.href = "#";
      lien.dataset.deconnexion = "";
    }
  });
}
async function verifierConnexion() {
  try {
    utilisateurConnecte = await recupererUtilisateurConnecte();
    const espace = document.body.dataset.espace;
    if (espace && !utilisateurConnecte) {
      location.replace(
        new URL("pages/public/login.html", racineAuthentification),
      );
      return null;
    }
    if (espace && utilisateurConnecte.role !== espace) {
      redirigerUtilisateur(utilisateurConnecte);
      return null;
    }
    afficherUtilisateur();
    actualiserNavigation();
    document.documentElement.removeAttribute("data-prive");
    return utilisateurConnecte;
  } catch (erreur) {
    const message = document.createElement("p");
    message.className = "message-auth";
    message.textContent =
      erreur.message + " Vérifiez le serveur puis rechargez la page.";
    message.setAttribute("role", "alert");
    document.body.append(message);
    return null;
  }
}
async function deconnecterUtilisateur() {
  try {
    await appelerApi("/auth/deconnexion", { method: "POST" });
    utilisateurConnecte = null;
    document.documentElement.setAttribute("data-prive", "");
    location.replace(
      new URL("pages/public/login.html", racineAuthentification),
    );
  } catch (erreur) {
    alert(erreur.message);
  }
}
document.addEventListener("click", (evenement) => {
  const bouton = evenement.target.closest("[data-deconnexion]");
  if (bouton) {
    evenement.preventDefault();
    deconnecterUtilisateur();
  }
});
window.addEventListener("pageshow", (evenement) => {
  if (evenement.persisted) {
    if (document.body.dataset.espace)
      document.documentElement.setAttribute("data-prive", "");
    verifierConnexion();
  }
});
const connexionPrete = verifierConnexion();
