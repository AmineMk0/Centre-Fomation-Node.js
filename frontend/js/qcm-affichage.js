function formaterPourcentage(pourcentage) {
  return (
    new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(
      pourcentage,
    ) + " %"
  );
}
function formaterPassage(date) {
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Africa/Casablanca",
  }).format(new Date(date));
}
function afficherResultat(resultat, zone) {
  zone.replaceChildren();
  const titre = document.createElement("h3");
  titre.textContent = resultat.qcm.titre;
  const resume = document.createElement("dl");
  resume.className = "resume-modal";
  afficherInformationsInscription(resume, [
    ["Module", resultat.module?.titre || "Indisponible"],
    ["Score", `${resultat.score} / ${resultat.totalPoints}`],
    ["Pourcentage", formaterPourcentage(resultat.pourcentage)],
    ["Bonnes réponses", resultat.bonnesReponses],
    ["Réponses incorrectes", resultat.incorrectes],
    ["Sans réponse", resultat.sansReponse],
  ]);
  const defilement = document.createElement("div");
  defilement.className = "tableau-defilement";
  defilement.tabIndex = 0;
  const tableau = document.createElement("table");
  tableau.className = "tableau qcm-correction-table";
  const entete = tableau.createTHead().insertRow();
  for (const nom of [
    "#",
    "Question",
    document.body.dataset.espace === "formateur"
      ? "Réponse de l’apprenant"
      : "Votre réponse",
    "Bonne réponse",
    "Points",
  ]) {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = nom;
    entete.append(th);
  }
  const corps = tableau.createTBody();
  resultat.correction.forEach((reponse, index) => {
    const ligne = corps.insertRow();
    ajouterCellulesInscription(ligne, [
      index + 1,
      reponse.enonce,
      reponse.reponseChoisie || "Sans réponse",
      reponse.bonneReponse,
      `${reponse.pointsObtenus} / ${reponse.points}`,
    ]);
    ligne.cells[2].className = reponse.correcte
      ? "qcm-correcte"
      : "qcm-incorrecte";
  });
  defilement.append(tableau);
  zone.append(titre, resume, defilement);
}
// Chaque zone est indépendante : la liste et une modale peuvent rester ouvertes ensemble.
const zonesQcm = new Map();
async function chargerQcmSeance(id, zone) {
  const suivi = zonesQcm.get(zone) || { numero: 0 };
  suivi.id = id;
  const numero = ++suivi.numero;
  zonesQcm.set(zone, suivi);
  try {
    const questionnaires = await appelerApi(`/qcm/seance/${id}`, {
      cache: "no-store",
    });
    if (numero !== suivi.numero || !zone.isConnected) return;
    const signature = JSON.stringify(questionnaires);
    if (suivi.signature === signature) return;
    suivi.signature = signature;
    zone.replaceChildren();
    if (!questionnaires.length) {
      zone.textContent = "Aucun QCM disponible";
      return;
    }
    for (const qcm of questionnaires) {
      const ligne = document.createElement("p");
      const texte = document.createElement("span");
      texte.textContent = `${qcm.titre} · ${qcm.nombreQuestions} questions · ${qcm.totalPoints} points `;
      ligne.append(texte);
      if (qcm.resultat || qcm.accessible) {
        const lien = document.createElement("a");
        lien.className = "bouton bouton-contour";
        lien.href = qcm.resultat
          ? `resultats-qcm.html?resultat=${qcm.resultat}`
          : `passer-qcm.html?qcm=${qcm._id}`;
        lien.textContent = qcm.resultat ? "Voir mon résultat" : "Passer le QCM";
        ligne.append(lien);
      } else
        ligne.append(
          document.createTextNode(
            qcm.raison || "Disponible au début de la séance",
          ),
        );
      zone.append(ligne);
    }
  } catch (erreur) {
    if (numero === suivi.numero) {
      zone.textContent = erreur.message;
      suivi.signature = null;
    }
  }
}
setInterval(() => {
  if (document.hidden) return;
  for (const [zone, suivi] of zonesQcm) {
    if (!zone.isConnected) {
      zonesQcm.delete(zone);
      continue;
    }
    if (
      zone.closest("[hidden]") ||
      (zone.closest("dialog") && !zone.closest("dialog").open)
    )
      continue;
    chargerQcmSeance(suivi.id, zone);
  }
}, 3000);
