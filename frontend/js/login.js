// Visibilité des mots de passe, partagée par la connexion et l’inscription.
document
  .querySelectorAll(".password-toggle[aria-controls]")
  .forEach((passwordToggle) => {
    const passwordInput = document.getElementById(
      passwordToggle.getAttribute("aria-controls"),
    );
    if (!passwordInput) return;
    const fieldName =
      passwordInput.name === "confirmPassword"
        ? "le mot de passe de confirmation"
        : "le mot de passe";
    passwordToggle.hidden = false;

    passwordToggle.addEventListener("click", () => {
      const showPassword = passwordInput.type === "password";

      passwordInput.type = showPassword ? "text" : "password";
      passwordToggle.setAttribute("aria-pressed", String(showPassword));
      passwordToggle.setAttribute(
        "aria-label",
        `${showPassword ? "Masquer" : "Afficher"} ${fieldName}`,
      );
      passwordToggle.querySelector("i").className = showPassword
        ? "fa-regular fa-eye-slash"
        : "fa-regular fa-eye";
    });
  });
