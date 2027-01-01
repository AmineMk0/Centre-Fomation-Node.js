# Centre de Formation Professionnelle — Frontend

Interfaces HTML5, CSS3 et JavaScript natif du projet CFP, avec un backend Express/MongoDB. La gestion des domaines, l’inscription et la validation des formateurs, la gestion/validation des modules, la programmation des séances, le catalogue public et les inscriptions des apprenants sont connectés. Voir [l’étape 2](backend/ETAPE-2.md), [l’étape 3](backend/ETAPE-3.md), [l’étape 4](backend/ETAPE-4.md), [l’étape 5](backend/ETAPE-5.md), [l’étape 6](backend/ETAPE-6.md), [l’étape 7](backend/ETAPE-7.md) et [l’étape 8](backend/ETAPE-8.md) et [l’étape 9](backend/ETAPE-9.md) et [l’étape 10](backend/ETAPE-10.md) et [l’étape 11](backend/ETAPE-11.md) et [l’étape 12](backend/ETAPE-12.md) et [l’étape 13](backend/ETAPE-13.md) pour les routes, les tests et les requêtes Postman.

## Ouvrir le projet

Démarrer le backend avec `cd backend`, puis `npm start`, et ouvrir **http://localhost:3001/index.html**. Express sert les fichiers frontend et protège aussi les fichiers HTML des espaces privés. Ne plus ouvrir les pages en `file://`, car les cookies d'authentification nécessitent une origine HTTP.

Live Server sur `http://localhost:5500` ou `http://127.0.0.1:5500` peut également être utilisé : le helper Fetch conserve le même hôte et contacte le backend sur 3001. Les autres origines doivent être explicitement configurées dans `FRONTEND_ORIGINES`.

## Organisation

```text
frontend/
  index.html          Accueil public
  pages/
    public/           Catalogue, détail d’une formation, connexion, inscription
    admin/            Interfaces Administrateur
    formateur/        Interfaces Formateur
    apprenant/        Interfaces Apprenant
  css/
    variables.css     Couleurs, police et espacements
    base.css          Règles générales et accessibilité
    components.css    Navbar publique, boutons, cartes, footer
    dashboard.css     Structure commune des trois espaces et tableaux
    ...               Adaptations propres aux pages, conservées dans ce dossier
  js/
    navigation.js     Navbar et sidebar communes, lien actif, menu mobile
    interfaces.js     Modales, affichage, mots de passe, onglets, étoiles
    formulaires.js    Ajout/retrait visuel de champs et numérotation de leurs noms
    domaines.js       Gestion réelle des domaines avec Fetch
    api.js            Requêtes partagées des interfaces Formateur
    inscription-formateur.js  Inscription Formateur et spécialités
    admin-formateurs.js       Consultation, filtres et validation administrative
  assets/             Images, icônes et polices locales
```

## Ce qui fonctionne dans cette version

- Navigation entre les pages existantes et menu mobile.
- Ouverture et fermeture des détails statiques dans les modales ; fermeture par X, bouton, Échap ou clic extérieur.
- Programmation, consultation, modification et suppression réelles des séances du formateur ; demandes ponctuelles de confirmation de présence à distance pendant les séances en cours.
- Affichage/masquage du mot de passe et des champs Formateur de l’inscription.
- Ajout/retrait de chapitres, éléments, questions, réponses et champs multiples de formulaire.
- QCM réels : création par le formateur, passage par l’apprenant inscrit, correction pondérée côté serveur et consultation privée des résultats.
- Évaluations privées réelles : étoiles, commentaire facultatif, participation présentielle confirmée par le formateur et moyenne MongoDB.
- Inscription réelle des formateurs, réception d’une photo et attente de validation.
- Recherche et validation/refus des formateurs depuis l’espace Administrateur.
- Création, consultation, modification et suppression des modules du formateur, avec chapitres et éléments imbriqués.
- Durées calculées automatiquement à partir des éléments, sans enregistrer les totaux en base.
- Validation ou refus motivé des modules par l’administrateur ; consultation du motif par le formateur et nouvelle validation après correction.

Les domaines, formateurs, modules, séances, formations publiques, comptes apprenants et inscriptions utilisent les données MongoDB et les routes réelles du serveur. Les QCM sont connectés à l’étape 10 et les évaluations privées par étoiles à l’étape 11. La participation présentielle est confirmée explicitement par le formateur. Les demandes ponctuelles à distance sont réalisées à l’étape 12 ; les trois tableaux de bord sont connectés aux données réelles à l’étape 13.

Il n’y a plus de simulation CRUD, d’authentification ou de stockage local/session ; la correction des QCM est réelle et effectuée côté serveur. Les interfaces de gestion, les QCM, les évaluations, les vérifications de présence et les trois tableaux de bord utilisent Fetch et les données réelles du serveur.

## Lire et modifier le code

Les noms des composants partagés sont courts : `navbar`, `sidebar`, `contenu`, `titre-page`, `champ`, `tableau`, `bouton`, `filtres`, `recherche`, `pagination`, `modal`, `statut`. Les adaptations d’une page gardent un préfixe pour éviter de modifier les autres pages. Les classes sont en minuscules avec des tirets.

Les pages de chaque espace utilisent `data-espace` et trois emplacements `data-navigation`. `navigation.js` y place le même HTML de navigation. Les tableaux de liens de ce fichier décrivent uniquement des destinations HTML ; ils ne simulent pas des comptes ou permissions.

Un bouton `data-modal="id-modal"` ouvre un élément `<dialog>`. Lorsque plusieurs lignes ont des détails différents, `data-contenu="id-exemple"` désigne un `<template>` contenant le détail HTML de cette ligne. `interfaces.js` copie ce contenu et ouvre la fenêtre ; il ne recherche pas d’objet dans un jeu de données.

Les boutons `data-ajouter`, `data-modele` et `data-cible` servent à cloner des champs `<template>`. `data-retirer` retire uniquement un groupe de champs du formulaire courant. Cela ne supprime jamais une donnée enregistrée. Les identifiants clonés restent uniques et les attributs `name` sont renumérotés pour préparer l’envoi futur des formulaires.

Hors des interfaces Domaines, Formateurs, Modules, Séances, Connexion, Inscription, QCM, Évaluations et Présences, les boutons d’envoi restent désactivés. Aucune authentification n’est simulée et aucun mot de passe n’est stocké dans le navigateur. Le backend hache les mots de passe des comptes avant leur enregistrement et ne les retourne jamais dans les réponses.

## À connecter au backend

La gestion des domaines, l’inscription et la validation des formateurs ainsi que la gestion des modules et contenus pédagogiques sont réalisées. L’authentification et les autorisations sont réalisées à l’étape 9. Les prochaines étapes traiteront les données des autres objectifs, la pagination et les statistiques. Les QCM sont réalisés à l’étape 10, les évaluations privées par étoiles à l’étape 11 et les vérifications ponctuelles de présence à distance à l’étape 12.

Les attributs des pages non connectées seront alignés lors des prochaines étapes. Domaine utilise `nom` et `sousDomaines`. L’inscription Formateur utilise `nom`, `prenom`, `email`, `telephone`, `motDePasse`, `photo`, `qualifications`, `experiences` et `domaines`, correspondant au modèle Formateur. Le statut initial est imposé côté serveur.

Les routes `/auth`, `/domaines`, `/formateurs`, `/modules`, `/seances`, `/formations`, `/apprenants` et `/inscriptions` sont disponibles. Depuis l’étape 9, les routes privées vérifient le cookie, le rôle et le propriétaire. Les autres objectifs seront connectés progressivement.

Le bilan complet des changements et des vérifications est dans [RAPPORT-SIMPLIFICATION.md](RAPPORT-SIMPLIFICATION.md).

## Ressources visuelles

Les photographies originales de la maquette n’étant pas fournies séparément, des images de remplacement sont enregistrées localement :

- Portrait principal : [PNGimg, student 62560](https://pngimg.com/image/62560).
- Portrait secondaire : [PNGimg, student 62558](https://pngimg.com/image/62558).
- Formations : [développement web](https://unsplash.com/photos/photo-1498050108023-c5249f4df085), [intelligence artificielle](https://unsplash.com/photos/photo-1677442136019-21780ecad995), [réseaux](https://unsplash.com/photos/photo-1558494949-ef010cbdcc31), [gestion de projets](https://unsplash.com/photos/photo-1460925895917-afdab827c52f), via Unsplash.
- Catalogue : [ordinateur portable](https://images.unsplash.com/photo-1496181133206-80ce9b88a853), [marketing digital](https://images.unsplash.com/photo-1432888622747-4eb9a8efeb07), [JavaScript](https://images.unsplash.com/photo-1627398242454-45a1465c2479), via Unsplash, enregistrés dans `frontend/assets/images/`.
- Fiche de formation : réutilisation de la photo Développement Web du catalogue et ajout d’un [portrait d’illustration du formateur](https://images.unsplash.com/photo-1500648767791-00dcc994a43e), via Unsplash, enregistré localement.
- [Font Awesome Free 6.7.2](https://fontawesome.com/license/free) : icônes sous CC BY 4.0, polices sous SIL OFL 1.1, CSS sous MIT (mentions conservées dans le fichier distribué).
- [Roboto](https://fonts.google.com/specimen/Roboto), via Google Fonts.

Les portraits PNGimg sont proposés pour un usage non commercial sous CC BY-NC 4.0 ; prévoir leur remplacement par des photographies autorisées avant une exploitation commerciale.

## Étape 4 : modules et contenus pédagogiques

Le guide [backend/ETAPE-4.md](backend/ETAPE-4.md) décrit le modèle imbriqué, les virtuals de durée, les cinq routes, les fonctions, les exemples Postman et les tests réels. Aucune dépendance supplémentaire n’a été installée.

Depuis l’étape 9, se connecter avec un formateur validé puis ouvrir Mes modules ou Ajouter un module. Aucun paramètre `formateur` n’est nécessaire ni utilisé pour prouver une identité.

Les fichiers `module-commun.js`, `editeur-module.js` et `mes-modules.js` utilisent le helper Fetch `api.js`, les champs dynamiques de `formulaires.js` et les modales de `interfaces.js`. L’authentification est réalisée à l’étape 9. La validation administrative des modules est réalisée à l’étape 5.

## Étape 5 : validation des modules

La page `frontend/pages/admin/validation-modules.html` consulte tous les modules réels, filtre dans MongoDB, affiche le programme complet dans le panneau existant et permet une validation ou un refus motivé. Seuls les modules en attente peuvent être traités. Une correction du formateur efface le motif et demande une nouvelle validation.

GET `/modules/valides` exclut les modules non validés et ceux dont le formateur n’est pas validé. Les pages publiques restent inchangées jusqu’à la programmation des séances. Les routes administratives sont désormais réservées au rôle admin (étape 9).

Voir [backend/ETAPE-5.md](backend/ETAPE-5.md) pour les fonctions, les routes, les exemples Postman, les fichiers modifiés et les **47 tests d’intégration réussis**. `module-affichage.js` partage les durées et messages entre les espaces Formateur et Admin. Aucune dépendance ajoutée.

## Étape 6 : programmation des séances

La page `/pages/formateur/programmer-seance.html` programme une séance avec un module validé et une sélection de ses éléments. `/pages/formateur/seances.html` propose la consultation, les filtres, la modification et la suppression des séances futures.

Les deux pages utilisent le même formulaire dans `formulaire-seance.js`, les calculs/affichages de `seance-commun.js` et les helpers existants. Mes séances actualise ses vues et son tableau après les opérations sans recharger le document. Les deux durées (programmée et pédagogique estimée) sont distinctes ; seuls les identifiants des contenus sélectionnés sont enregistrés.

Le backend vérifie les créneaux, le fuseau Africa/Casablanca, les propriétaires, les modules/formateurs validés et les références utilisées. Voir [backend/ETAPE-6.md](backend/ETAPE-6.md) pour les modèles, fonctions, routes, exemples Postman et **59 tests d’intégration réussis**. Aucune dépendance ajoutée. La consultation publique complète et les inscriptions restent pour les étapes suivantes.

## Étape 7 : catalogue public

L’accueil, le catalogue `frontend/pages/public/formations.html` et le détail `frontend/pages/public/detail-formation.html?id=IDENTIFIANT_MODULE` utilisent les données MongoDB réelles. Le catalogue affiche les modules validés de formateurs validés, même sans séance réservable. Il vérifie les références et applique les filtres côté serveur. Les séances futures non annulées avec des places disponibles sont associées à chaque formation. Les critères tarif/date/mode doivent correspondre à une même séance.

Voir [backend/ETAPE-7.md](backend/ETAPE-7.md) pour les quatre routes publiques, fonctions, exemples Postman et les **72 tests backend réussis**, ainsi que les contrôles navigateur en 375, 768 et 1536 px. Les identifiants des séances choisies sont conservés pour la prochaine étape, sans inscription simulée. Les compteurs fictifs ont été retirés. Aucune dépendance ajoutée.

## Étape 8 : inscriptions des apprenants

Les comptes Apprenant et les inscriptions aux séances sont enregistrés dans MongoDB. Les pages Mes inscriptions, Mes prochaines séances, Historique des séances, Liste des inscrits et Gestion des apprenants utilisent les données réelles avec Fetch. Le programme consulté correspond uniquement aux éléments sélectionnés pour la séance. Les séances réservées et leurs contenus sont protégés.

Depuis la fiche formation, sélectionner une séance ouvre son récapitulatif et son programme. Le visiteur choisit « Se connecter » ou « Créer un compte » ; le paramètre `seance` permet de revenir automatiquement à la même séance après connexion. L'apprenant connecté confirme avec son compte existant, choisit son mode si les deux sont proposés, puis rejoint « Mes inscriptions ». La réservation apparaît aussi dans son tableau de bord et dans la liste des inscrits du formateur. Un message remplace le bouton si le compte est déjà inscrit.

**Configuration nécessaire :** les réservations utilisent MongoDB Atlas via `MONGODB_URI` dans `backend/.env`. Le JWT HttpOnly fournit l'identité et le rôle au serveur. L'index unique apprenant-séance empêche les doublons ; la transaction MongoDB réserve la place et crée l'inscription ensemble, y compris lors de demandes simultanées. Aucun paiement ni stockage local d'identité n'est ajouté.

Voir [backend/ETAPE-8.md](backend/ETAPE-8.md) pour la configuration locale du replica set, tous les fichiers, modèles, fonctions, routes, exemples Postman et limites. **83 tests backend réussis** sur le replica set de test, ainsi que le parcours navigateur réel et les contrôles responsive à 375, 768 et 1536 px. Le refus sur standalone a également été testé.

Les identifiants provisoires de cette étape ont été retirés à l'étape 9. La consultation utilise maintenant le compte authentifié et les routes `/inscriptions/mes-inscriptions` et `/inscriptions/mes-inscrits`.

## Étape 9 : authentification et rôles

Un seul formulaire de connexion dessert Administrateur, Formateur et Apprenant. Le rôle est déterminé par le modèle trouvé dans MongoDB. Un JWT limité à 8 heures est envoyé uniquement dans un cookie HttpOnly. Les routes privées vérifient le rôle et le propriétaire ; les identifiants envoyés par le client ne déterminent plus l'identité.

Dans `backend/.env`, une clé JWT aléatoire a été générée localement sans être affichée ni ajoutée au dépôt. Pour créer votre premier administrateur, renseigner `ADMIN_NOM`, `ADMIN_PRENOM`, `ADMIN_EMAIL` et `ADMIN_MOT_DE_PASSE` dans ce fichier privé, puis lancer :

```powershell
cd backend
npm run creer-admin
npm start
```

Le script conserve le mot de passe si cet administrateur existe déjà. Aucun administrateur par défaut n'est créé au démarrage.

**96 tests backend réussis**, sans échec ni test ignoré, sur le replica set isolé. Les parcours Chrome des trois rôles et de toutes les pages privées ont également été vérifiés.

Voir [backend/ETAPE-9.md](backend/ETAPE-9.md) pour les fichiers, fonctions, routes par rôle, cookies, CORS/CSRF, exemples Postman, tests et limites. Le parcours de séance est repris après création du compte et connexion. Les QCM sont traités à l’étape 10 ; les évaluations par étoiles, présences et tableaux de bord complets restent hors périmètre. Le MongoDB standalone original est conservé ; les réservations nécessitent toujours la configuration décrite à l'étape 8.

## Étape 10 : évaluations pédagogiques QCM

Les quatre pages QCM existantes utilisent les données MongoDB et les routes protégées. Le Formateur crée un questionnaire complet pour une de ses séances, puis consulte ses résultats. L’Apprenant accède aux QCM depuis les détails de ses inscriptions, dès le début de la séance, et consulte sa correction après soumission.

Les bonnes réponses sont absentes du JSON avant le passage. Le score utilise les points des questions et est calculé exclusivement côté backend. Une seule tentative est autorisée par apprenant et par QCM, grâce à un index unique et aux vérifications du serveur. La clé de soumission autorise uniquement la répétition identique du même envoi après une erreur réseau. Les QCM passés et les séances référencées sont protégés.

**109 tests backend réussis** sur le replica set isolé, ainsi que le parcours Chrome réel et les contrôles responsive.

Voir [backend/ETAPE-10.md](backend/ETAPE-10.md) pour les modèles imbriqués, fonctions, routes, exemples Postman, fichiers, tests et limites. Aucune dépendance ajoutée. Les évaluations par étoiles, présences et tableaux de bord complets restent hors périmètre.


## Étape 11 : évaluation des séances par les apprenants

La page **Mes évaluations** utilise les inscriptions et évaluations réelles du compte connecté. Après confirmation de la participation en présentiel par le formateur, une séance terminée peut recevoir une note entière de 1 à 5 et un commentaire facultatif. Le tableau s'actualise sans rechargement et propose ensuite une consultation en lecture seule. L'index unique empêche les doublons, y compris simultanés.

Le Formateur confirme la participation dans la modale existante de **Liste des inscrits** et consulte uniquement la moyenne de ses propres séances. Une inscription ne vaut jamais preuve de présence. Le critère de participation à distance est complété à l'étape 12. Aucun avis public, édition ou suppression d'évaluation n'est ajouté.

**120 tests backend réussis, aucun échec ni test ignoré**, sur le replica set isolé, dont **11 nouveaux tests d'évaluations**. **30 contrôles Chrome réussis**, avec vérification à 375, 768 et 1536 px ; les ressources et identifiants des **25 pages HTML** sont valides. Les **11 tests ciblés** réussissent aussi sur le MongoDB standalone original, avec préparation explicite des inscriptions de test. Les tests de préparation antérieurs à cette étape ont également réussi (103 sur le MongoDB standalone, où les scénarios transactionnels ne s'exécutent pas).

Voir [backend/ETAPE-11.md](backend/ETAPE-11.md) pour le modèle, les routes et leurs rôles, les fonctions, tous les fichiers créés/modifiés, les exemples Postman et les limites. Aucune dépendance ajoutée ; aucun fichier supprimé pendant cette étape. Le MongoDB original reste conservé et les nouvelles réservations nécessitent toujours un replica set ou Atlas.


## Étape 12 : vérification ponctuelle de présence à distance

Le Formateur validé ouvre **Mes séances**, consulte une séance en cours à distance ou mixte, puis clique sur **Vérifier la présence**. Le délai est configurable de 1 à 600 secondes (60 par défaut), sans dépasser la fin de séance. Le dernier contrôle affiche trois indicateurs (apprenants concernés, présences confirmées et sans réponse), le compte à rebours actif et un tableau Nom et prénom / Statut. Les statuts « Présent », « En attente » et « Sans réponse » se mettent à jour sans rechargement. L’historique détaillé reste enregistré dans MongoDB et utilisé pour calculer les taux, sans tableau d’historique dans cette interface. Un index unique partiel empêche les demandes actives simultanées.

Le script commun `presence-apprenant.js` est chargé dans toutes les pages de l'espace apprenant. Une interrogation Fetch toutes les 2 secondes relit ses inscriptions à distance, détecte les contrôles actifs et ouvre une unique modale avec compte à rebours et le bouton « Je suis présent ». La réponse est enregistrée atomiquement pour son compte ; les doublons et les réponses tardives sont refusés. Les réponses, les dates d'envoi et d'expiration permettent de retrouver durablement « Sans réponse », sans enregistrer de faux justificatif de présence. Les requêtes sont interrompues lorsque la page est quittée.

Au moins une confirmation à distance permet d'évaluer la séance après sa fin. Cette confirmation reste ponctuelle et ne prouve pas une présence continue. Aucune visioconférence, surveillance ou notification système hors navigateur n'est ajoutée.

**134 tests backend réussis**, aucun échec ni test ignoré, sur le replica set temporaire isolé, dont **14 nouveaux tests de présence**. **35 contrôles Chrome réussis**, incluant notification, expiration, non-répétition, historique, arrêt des requêtes, évaluations et affichage à 375, 768 et 1536 px. Les 114 tests des étapes précédentes avaient également réussi sur le MongoDB standalone avant les changements. Les 14 nouveaux tests passent aussi sur ce MongoDB original, avec des inscriptions de test préparées explicitement. Les ressources et identifiants des 25 pages HTML sont valides.

Voir [backend/ETAPE-12.md](backend/ETAPE-12.md) pour la liste des fichiers, le modèle, les cinq routes, le fonctionnement des notifications, les exemples Postman et les limites. Aucune dépendance ajoutée, aucun fichier supprimé et aucune donnée existante effacée. Le service MongoDB original reste conservé ; seules les réservations de places nécessitent toujours le replica set ou Atlas de l'étape 8.


## Étape 13 : tableaux de bord réels

Les pages Administrateur, Formateur et Apprenant chargent leurs données avec les trois routes GET `/tableau-bord/admin`, `/tableau-bord/formateur` et `/tableau-bord/apprenant`. Les rôles, propriétaires et informations utilisateur sont vérifiés côté serveur. Les compteurs sont calculés dans MongoDB, les listes sont limitées à cinq éléments et les séances sont classées chronologiquement.

Les blocs et tableaux existants sont conservés. Les statistiques complémentaires utilisent les mêmes blocs ou des résumés sans nouveaux cadres. Les exemples fictifs sont retirés ; les listes vides et les erreurs réseau affichent des messages, sans données de remplacement. Le nombre d'Apprenants distincts est séparé du nombre d'inscriptions. Les liens conduisent uniquement aux pages existantes.

Les champs optionnels `Formateur.dateInscription` et `Module.dateSoumission` enregistrent les dates des nouvelles opérations côté serveur. Les documents antérieurs ne sont pas réécrits et leurs dates inconnues restent indiquées comme non renseignées.

Voir [backend/ETAPE-13.md](backend/ETAPE-13.md) pour les fichiers, les requêtes, les trois routes, la définition des QCM disponibles, les états d'erreur et les limites. Aucun modèle TableauBord, collection, page ou dépendance n'est créé. Aucun fichier ni donnée existante n'est supprimé.


Vérification finale de l'étape 13 : **138 tests backend réussis**, aucun échec, et **91 contrôles Chrome réussis** pour les trois rôles. Les **25 pages HTML** ont été vérifiées (ressources et identifiants). La suite a été exécutée sur le MongoDB standalone habituel ; les scénarios de réservation nécessitant des transactions ne sont pas lancés dans cette configuration. Aucun succès de réservation n'est simulé. Les données de test ont été nettoyées sans toucher aux données existantes.


## Corrections des parcours séances, présences et QCM

- Les séances futures d'un formateur et d'un module validés sont directement proposées dans le catalogue ; aucune validation supplémentaire de séance n'est ajoutée. Le catalogue et le détail se rafraîchissent toutes les 15 secondes. Les inscriptions personnelles restent distinctes des séances disponibles.
- La programmation et la modification utilisent le même sélecteur d'heures et de minutes en 24 heures. Les valeurs envoyées au backend sont des chaînes HH:mm. La durée programmée est calculée en minutes ; un avertissement non bloquant signale un contenu pédagogique estimé plus long, conformément à la distinction des deux durées dans l'énoncé.
- Le contrôle de présence fonctionne dans tout l'espace apprenant et au-dessus des détails d'une séance. Une confirmation est réservée aux inscrits à distance et à une vérification non expirée. Le formateur consulte les heures, les réponses et le taux individuel depuis sa page existante.
- Les actions « Passer le QCM » et « Voir mon résultat » sont affichées dans les listes d'inscriptions et les détails. Leur disponibilité est relue toutes les 3 secondes. Le backend autorise l'accès dès le début de la séance, uniquement aux inscrits, et conserve les bonnes réponses jusqu'à la soumission.
- Les résultats existants sont conservés. L'index unique apprenant/QCM interdit les nouvelles tentatives ; les renvois identiques restent idempotents. Aucune dépendance, collection ni page n'est ajoutée.

Les tests utilisent de nouvelles bases Atlas isolées et ne suppriment pas les données de l'application. `npm test` lance les tests backend ; `npm run verifier-base` contrôle les références et les index en lecture seule. Le backend doit être redémarré après une modification de ses contrôleurs ou de ses modèles ; les changements frontend nécessitent un rechargement du navigateur.


### Fichiers concernés par ces corrections

| Partie | Fichiers modifiés |
| --- | --- |
| Publication | `frontend/js/formations.js`, `frontend/js/detail-formation.js` |
| Horaires | `frontend/js/formulaire-seance.js`, `frontend/css/programmer-seance.css` |
| Présences communes | `frontend/js/presence-apprenant.js`, `frontend/js/presence-formateur.js`, `frontend/css/authentification.css` et les sept pages de `frontend/pages/apprenant/` |
| Actions et passage QCM | `frontend/js/qcm-affichage.js`, `frontend/js/apprenant-inscriptions.js`, `frontend/js/passer-qcm.js`, `frontend/js/resultats-qcm.js` |
| Sécurité des résultats | `backend/controllers/qcmController.js`, `backend/controllers/resultatQcmController.js`, `backend/models/ResultatQcm.js` |
| Vérifications | `backend/tests/qcm.test.js`, `backend/scripts/testerProjet.js` |
| Documentation | `README.md` |

Validation exécutée : **157 tests backend réussis, zéro échec, zéro test ignoré**, et **18 contrôles navigateur réussis** avec HTTP et MongoDB Atlas réels. Les contrôles couvrent notamment la publication, l'inscription, le choix des horaires à la souris, les notifications depuis les sept pages apprenant, leur non-répétition, la confirmation, l'expiration réelle, le taux individuel, la création et le passage du QCM, la confidentialité, la correction, la persistance et le refus d'une seconde soumission. Les 25 pages ont également été vérifiées pour les identifiants uniques et les scripts présents.

Les phases « séance future » puis « séance en cours » ont été réalisées en modifiant uniquement les dates des fixtures dans les bases Atlas de test. Les délais de présence ont réellement expiré ; les appels API et les confirmations n'ont pas été simulés. Les bases de test ont été nettoyées après exécution. L'index unique apprenant/QCM a été créé dans la base de l'application après vérification de l'absence de doublons, sans supprimer de document.

Limite normale : les confirmations nécessitent une page apprenant ouverte et une connexion au serveur. Il s'agit de notifications dans le site, sans notification système ni visioconférence. Les durées pédagogique et programmée peuvent différer ; le message de compatibilité est un conseil et non une nouvelle interdiction métier.


Vérification finale de la base applicative après création de l'index : **0 index manquant, 0 référence manquante, 0 incohérence pédagogique** avec `npm run verifier-base`. Le serveur local a été redémarré manuellement et son point d'entrée répond en HTTP 200. Le redémarrage automatisé avait été refusé par la politique d'exécution de l'environnement ; aucune suppression de données applicatives n'a été utilisée pour résoudre ce blocage.


### Programmation à toute date et petit sélecteur horaire

La programmation accepte maintenant les dates passées, le jour courant et les dates futures. La limite minimale du calendrier et la condition de début obligatoire dans le futur ont été retirées. La validité de la date, le format HH:mm, la fin après le début le même jour et les conflits du formateur restent vérifiés.

Le choix d'horaire est un petit panneau ancré sous le champ, partagé par la programmation et la modification. Les heures et les minutes sont sélectionnées sur 24 heures ; la durée se recalcule au changement. Le panneau se ferme avec OK, Échap ou un clic à l'extérieur. Les séances disponibles à la réservation dans le catalogue restent distinctes des séances passées ajoutées à l'historique du formateur.


## Diagnostic de publication : créneau enregistré et créneau réservable

Le catalogue public affiche tous les modules validés de formateurs validés, indépendamment de leurs séances. Seules les séances futures non annulées et non complètes sont proposées à l’inscription dans la fiche. Autoriser l'enregistrement d'une séance passée ou déjà commencée ne la rend pas réservable. Les références et les validations pédagogiques restent obligatoires ; aucune validation administrative de séance n'est ajoutée.

Le formulaire affiche maintenant la date et l'heure du centre (`Africa/Casablanca`) ainsi qu'une indication de publication avant l'enregistrement. La réponse POST/PUT confirme explicitement si la séance est publiée ou enregistrée sans être proposée à l'inscription. Cette information est calculée, sans nouveau champ en base. Les réponses publiques et les requêtes du catalogue utilisent `no-store` pour relire les disponibilités. Le catalogue vide signale l’absence de formations validées ou de résultats correspondant aux filtres. Une fiche sans créneau réservable conserve son programme et son formateur avec le message « Aucune séance disponible pour le moment ».

Fichiers concernés : `backend/controllers/seanceController.js`, `backend/routes/formationRoutes.js`, `frontend/js/formulaire-seance.js`, `frontend/js/formations.js`, `backend/tests/seances.test.js`, `backend/tests/formations.test.js` et ce README.

Validation de cette correction : **27 tests backend réussis, zéro échec**, puis un véritable parcours navigateur avec création du formateur et du module, validations administratives via les routes protégées, programmation future, consultation anonyme, consultation avec un compte apprenant, inscription, lecture chez le formateur et vérification directe des références dans Atlas. Le compte administrateur de test a été créé par le script existant `creer-admin`. Aucune validation n'a été forcée en modifiant les documents. Les tests ont utilisé une base Atlas isolée ; les données de l'application et les horaires existants n'ont pas été déplacés pour remplir artificiellement le catalogue.


## Visibilité des formations et disponibilité des séances

La validation du module et du formateur détermine la publication de la formation. L’existence d’une séance n’est pas une condition de publication. La recherche par texte, domaine, sous-domaine et formateur conserve donc les formations sans séance. Les filtres explicites de tarif, date et mode recherchent une séance réservable correspondant à tous ces critères.

Les horaires sont comparés dans le fuseau `Africa/Casablanca`. Les séances commencées, terminées, annulées (`annulee: true`) ou complètes ne sont pas listées dans la fiche publique. Le contrôle côté serveur refuse aussi une inscription à une séance terminée ou annulée. Les inscriptions et séances historiques restent enregistrées. Aucun écran ou endpoint d’annulation n’est ajouté.

Les cartes et fiches gèrent une liste de séances vide sans prix `Infinity`, sans supprimer le programme ni les informations du formateur. Les boutons d’inscription sont alors indisponibles. Une nouvelle séance future apparaît lors du rafraîchissement automatique existant.

Vérification de cette séparation : **38 tests backend réussis, aucun échec**, sur les formations, la programmation et les inscriptions (base Atlas isolée). Le parcours Chrome réel a vérifié la visibilité sans séance, avec une séance terminée, puis avec un créneau futur, la consultation anonyme et apprenant, l’inscription, les listes apprenant/formateur et le refus des séances terminées/annulées. Les tests couvrent aussi les contenus en attente/refusés, les filtres, les historiques et les réservations simultanées. Sur l’instance locale redémarrée, le catalogue et le détail du module existant ont été consultés sans authentification et sans erreur JavaScript. L’audit en lecture seule de la base de l’application retourne zéro anomalie ; aucune donnée existante n’a été modifiée par ces vérifications.


## Confirmation de présence : horloge de référence

Les dates d’ouverture, d’expiration et de confirmation utilisent toutes l’heure du serveur Express. Le filtre atomique MongoDB compare `dateExpiration` à cette même date transmise par Express, sans utiliser `$$NOW` (heure du serveur Atlas). Le diagnostic a mesuré environ 59 minutes de décalage entre les deux serveurs : l’ancien filtre Atlas refusait ainsi une confirmation encore valide selon le compte à rebours et le serveur applicatif.

Le compte à rebours est synchronisé avec `heureServeur` et utilise le temps écoulé du navigateur (`performance.now()`), indépendamment de son fuseau horaire. Une confirmation enregistrée arrête le compteur, désactive le bouton, affiche « Présence confirmée avec succès » puis ferme la fenêtre après 1,5 seconde. Les sondages ne remplacent plus ce succès par une expiration. Une confirmation réalisée dans un autre onglet est également reconnue. À expiration, un seul message est affiché et le bouton est désactivé. Les écritures atomiques empêchent les réponses multiples.

Les réponses des routes de présence utilisent `Cache-Control: no-store` ; le suivi formateur relit les données sans cache. Le script de notification reste commun aux sept pages apprenant, sans changement de design ni de modèle MongoDB.

Vérification de cette correction : **14 tests backend réussis, aucun échec**, sur une base Atlas isolée. Le parcours Chrome a réellement attendu l’expiration d’un contrôle de 60 secondes : un apprenant confirme avant expiration, un autre ne répond pas. La première réponse est persistée une seule fois et apparaît chez le formateur ; la seconde est refusée après expiration (HTTP 410). Le compteur confirmé reste arrêté après les 60 secondes et la notification conserve un seul message d’expiration pour l’apprenant sans réponse. La confirmation dans un autre onglet est reconnue. Aucun appel API ni délai n’a été simulé ; seules les dates de la séance de test isolée ont été placées en cours pour permettre le contrôle. Les données de l’application ont uniquement été consultées.


Simplification du suivi formateur : retrait du tableau d’historique détaillé et de « Vérification consultée », trois indicateurs et tableau Nom et prénom / Statut uniquement. Le dernier contrôle est actualisé automatiquement toutes les deux secondes ; les attentes deviennent « Sans réponse » à l’expiration. Vérification réelle dans Chrome sur Atlas isolé : confirmation persistée, compteurs 2/1/1, expiration après 60 secondes, deux contrôles conservés avec des taux individuels 1/2 = 50 %, affichage mobile et notification globale apprenant. Aucun changement backend ou de données existantes.
