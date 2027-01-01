const parametresModule = new URLSearchParams(location.search);
let profilFormateur;
function lienModule(page, identifiant) {
  const lien = new URL(page, location.href);
  lien.searchParams.delete("formateur");
  if (identifiant) lien.searchParams.set("module", identifiant);
  return lien.href;
}
async function chargerProfilFormateur() {
  await connexionPrete;
  profilFormateur = await appelerApi("/formateurs/moi");
  return profilFormateur;
}
function remplirDomaines(champ, libelle) {
  champ.replaceChildren(new Option(libelle, ""));
  const domaines = new Map();
  for (const specialite of profilFormateur.domaines) {
    if (specialite.domaine)
      domaines.set(specialite.domaine._id, specialite.domaine.nom);
  }
  for (const [identifiant, nom] of domaines)
    champ.add(new Option(nom, identifiant));
}
function remplirSousDomaines(champ, domaine, libelle) {
  champ.replaceChildren(new Option(libelle, ""));
  const noms = new Set(
    profilFormateur.domaines
      .filter(
        (specialite) =>
          specialite.domaine &&
          (!domaine || specialite.domaine._id === domaine),
      )
      .map((specialite) => specialite.sousDomaine),
  );
  for (const nom of noms) champ.add(new Option(nom, nom));
}
