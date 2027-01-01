const formulaireConnexion = document.getElementById("login-form");
const boutonConnexion = formulaireConnexion.querySelector('[type="submit"]');
const seanceConnexion =
  new URLSearchParams(location.search).get("seance") || "";
let connexionEnCours = false;
async function connecterUtilisateur(evenement) {
  evenement.preventDefault();
  if (connexionEnCours || !formulaireConnexion.reportValidity()) return;
  const zone = document.getElementById("message-connexion");
  zone.textContent = "";
  connexionEnCours = true;
  boutonConnexion.disabled = true;
  try {
    const donnees = {
      email: formulaireConnexion.elements.email.value,
      motDePasse: formulaireConnexion.elements.motDePasse.value,
    };
    if (seanceConnexion) donnees.seance = seanceConnexion;
    const resultat = await appelerApi("/auth/connexion", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(donnees),
    });
    utilisateurConnecte = resultat.utilisateur;
    formulaireConnexion.reset();
    zone.textContent = resultat.message;
    redirigerUtilisateur(utilisateurConnecte, resultat.seance || "");
  } catch (erreur) {
    zone.textContent = erreur.message;
  } finally {
    connexionEnCours = false;
    boutonConnexion.disabled = false;
  }
}
if (/^[a-f0-9]{24}$/i.test(seanceConnexion))
  document
    .querySelectorAll('a[href="register.html"]')
    .forEach(
      (lien) =>
        (lien.href = `register.html?seance=${encodeURIComponent(seanceConnexion)}`),
    );
boutonConnexion.disabled = false;
boutonConnexion.removeAttribute("title");
formulaireConnexion.addEventListener("submit", connecterUtilisateur);
