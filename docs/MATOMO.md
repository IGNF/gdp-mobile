# Statistiques Matomo

L’application envoie des statistiques anonymes à [Matomo IGN](https://matomo.ign.fr/) pour comprendre comment Géodésie de poche est utilisée — sur le web, dans l’application Android et, à terme, sur iOS — et orienter les évolutions.

Aucune donnée personnelle n’est collectée : ni e-mail, ni identifiant de signalement, ni coordonnées géographiques.

## Description des métriques

Résumé à destination des non-développeurs (pilotage, administrateurs Matomo). Le détail technique figure dans les sections suivantes.

### 1. Fréquentation des écrans (pages vues)

Une page vue est comptée à chaque ouverture d’un écran, avec un titre lisible : Accueil, Connexion, Carte, Recherche, Recherche Stations RGP, Mes signalements, Anciens signalements, Détail du signalement…

Questions auxquelles ces chiffres répondent :

- combien de visites et de visiteurs uniques reçoit l’application ;
- quels écrans sont les plus consultés ;
- quel est le parcours type (ex. Accueil → Carte → Recherche) ;
- quelle part des utilisateurs passe par la connexion.



### 2. Usage de la carte et des signalements (événements)

Les panneaux ouverts par-dessus la carte et les actions ponctuelles ne changent pas d’URL : ils sont comptés comme **événements** (*Comportement → Événements*).


| Catégorie           | Ce qui est mesuré                                                                                          | Question                                                                                                                          |
| ------------------- | ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| **Accueil**         | Onboarding ignoré, avec l’étape à laquelle l’utilisateur passe                                             | À quelle étape les nouveaux utilisateurs passent-ils l’accueil ?                                                                  |
| **Menu**            | Ouverture des rubriques Mon compte, Paramètres, Communauté, Aide, À propos                                 | Quelles rubriques du menu sont réellement utilisées ?                                                                             |
| **Carte**           | Ouverture des panneaux Légende et Couches                                                                  | La légende et le choix des couches sont-ils trouvés ?                                                                             |
| **Fiche point**     | Ouverture d’une fiche (géodésie, nivellement, station RGP), « S’y rendre », fiche PDF, fiche station RGP    | Combien de fiches sont consultées, de quel type ? Les utilisateurs se rendent-ils sur les points ?                                |
| **Couche**          | Affichage / masquage d’une couche, rechargement des stations RGP, fond de la mini-carte de signalement     | Quelles couches et quels fonds intéressent les utilisateurs ?                                                                     |
| **Filtre géodésie** | Application des filtres (nombre de filtres actifs), chaque critère retenu, réinitialisation               | Le mode expert est-il utilisé ? Quels critères reviennent le plus ?                                                               |
| **Géolocalisation** | Passage entre suivi activé, verrouillé et désactivé                                                        | La géolocalisation sert-elle sur le terrain ?                                                                                     |
| **Signalement**     | Brouillon enregistré, envoi réussi, envoi sans photos, envoi échoué ; conformité, nombre de photos        | Combien de signalements sont produits et envoyés ? Quelle part échoue, et pourquoi ? Quelle proportion de repères non conformes ? |
| **Panier PDF**      | Ouverture du panier (web), ajout par zone, vider / retirer, téléchargement groupé                          | Usage du panier d’export PDF ; volume de repères ajoutés ; succès du téléchargement                                               |
| **Auth**            | Entonnoir connexion (démarrage, réussite, échec avec motif), déconnexion, adhésion auto communauté géodésie | Taux de conversion login ; abandons sur Keycloak ou navigateur in-app ; déconnexions                                              |
| **Lien sortant**    | Clics sur les liens externes (menu, À propos, Espace collaboratif, actualités…)                            | Quelles ressources externes sont consultées ?                                                                                     |


Seules les actions de l’utilisateur sont comptées : la restauration automatique des préférences au démarrage ne génère pas d’événement.

Les clics vers des liens externes sont comptés comme événements de catégorie `Lien sortant` (et non dans le rapport Matomo « Liens sortants », qui reste vide).

**Lecture des rapports.** Chaque action est unique dans toute l’application : le rapport **Actions de l’événement** se lit seul. Pour ventiler une action, cliquer dessus : le détail affiche ses noms. Exemple : action `Ouvrir fiche` → `Géodésie`, `Nivellement`, `Station RGP`. Pour voir catégorie, action et nom sur une même ligne, utiliser l’icône **Rendre plat** (*Flatten*) sous le tableau. Voir [Convention de nommage](#convention-de-nommage-et-nouveaux-événements).

### 3. Contexte technique (dimensions personnalisées)


| Dimension       | Valeurs                 | Utilité                                                                                                                                         |
| --------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| **Version app** | ex. `4.0.16`            | Suivre l’adoption des nouvelles versions et relier une variation des stats à une livraison                                                      |
| **Plateforme**  | `web`, `android`, `ios` | Comparer l’usage navigateur / application mobile. `ios` est déjà prévu : il remontera sans modification dès qu’une application iOS sera publiée |
| **Point d’entrée signalement** | `Carte`, `Brouillon` | Savoir d’où partent les envois de signalement (wizard sur la carte ou brouillon repris dans « Mes signalements ») |
| **Environnement** | `production`, `qualification`, `développement` | Isoler les stats de production : qualif et dev local remontent sur le même site Matomo |




### 4. Indicateurs clés suggérés

- Visites par mois, ventilées par plateforme (web / Android / iOS), sur le segment `Environnement = production`.
- Taux d’utilisation de la carte : visites contenant l’écran Carte / visites totales.
- Taux de consultation de la recherche et des stations RGP.
- Fiches ouvertes par mois : action `Ouvrir fiche`, ventilée par nom (`Géodésie`, `Nivellement`, `Station RGP`).
- Usage de « S’y rendre » : action `S'y rendre`, ventilée par nom (`Google Maps`, `Plans`).
- Part des visites avec au moins un filtre appliqué (action `Appliquer filtres`, nom `Avec filtres`).
- Couches les plus affichées (action `Afficher couche`).
- Signalements envoyés par mois (`Signalement envoyé` + `Signalement envoyé sans photos`), part conforme / non conforme.
- Taux d’échec d’envoi (`Envoi signalement échoué` + `Signalement envoyé sans photos`) / tentatives, ventilé par motif.
- Taux de conversion brouillon → envoi (`Signalement envoyé` / `Enregistrer brouillon`), ventilé par point d’entrée (dimension 3).
- Nombre moyen de photos par signalement (valeur moyenne de l’événement).
- Entonnoir connexion : `Démarrer connexion` → `Connexion réussie` ; échecs par motif (`Connexion échouée`).
- Panier PDF (web) : ouvertures, ajouts par zone (valeur = repères ajoutés), téléchargements réussis / échoués.
- Liens externes les plus cliqués (action `Ouvrir lien externe`).
- Répartition des versions d’application en circulation.



## Configuration

Variables d’environnement :


| Variable              | Rôle                                               |
| --------------------- | -------------------------------------------------- |
| `VITE_MATOMO_URL`     | URL de base du serveur Matomo (sans `/matomo.php`) |
| `VITE_MATOMO_SITE_ID` | Identifiant du site dans Matomo                    |


Exemple (production) :

```bash
VITE_MATOMO_URL=https://matomo.ign.fr
VITE_MATOMO_SITE_ID=19
```

- Déclarées dans `gdp-mobile/.env` (dev) ou `gdp-mobile/.env.qualif` (qualification).
- Si les variables sont **absentes**, les valeurs ci-dessus sont utilisées par défaut (`matomo.ign.fr`, site `19`).
- Si l’une des deux est **vide**, Matomo est **désactivé** (aucun script chargé, aucune requête).

Pour couper le tracking en local après des tests :

```bash
VITE_MATOMO_URL=
VITE_MATOMO_SITE_ID=
```

Production, qualification et développement local remontent sur le **même site Matomo** (19) : il n’y a pas de site dédié. Ils se distinguent par la dimension **Environnement** (4) ; pour les rapports de production, appliquer un segment `Environnement = production`.

La config est centralisée dans `src/shared/config/env.ts` (`config.matomo`). Ne pas lire `import.meta.env` ailleurs.

## Fonctionnement

L’app est une SPA React Router : Matomo ne peut pas compter les changements d’écran via le script HTML seul.


| Fichier                                              | Rôle                                                                                              |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `src/infra/analytics/matomo.ts`                      | Initialisation du script, titres d’écrans, `trackPageView`, `trackEvent` et helpers par catégorie |
| `src/infra/analytics/MatomoPageTracker.tsx`          | Envoie une page vue à chaque changement de route                                                  |
| `src/infra/analytics/TrackedExternalLink.tsx`        | Lien externe avec événement « Lien sortant » au clic                                              |
| `src/app/router/AppLayout.tsx`                       | Monte `MatomoPageTracker` sur toutes les routes                                                   |
| `src/features/map/hooks/useMapPageMatomoTracking.ts` | Événements Matomo pour les overlays carte (menu, légende, couches)                                |


Au premier affichage, le script `matomo.js` est injecté dynamiquement. À chaque navigation, une requête `matomo.php` part avec l’URL courante et un titre lisible.

## Écrans suivis


| Route                      | Titre Matomo              |
| -------------------------- | ------------------------- |
| `/welcome`                 | Accueil – Étape 1         |
| `/login`                   | Connexion                 |
| `/auth/callback`           | Finalisation connexion    |
| `/map`                     | Carte                     |
| `/map/search`              | Recherche                 |
| `/map/search/rgp`          | Recherche Stations RGP    |
| `/reports`                 | Mes signalements          |
| `/reports/history`         | Anciens signalements      |
| `/reports/history/:id`     | Détail ancien signalement |
| `/reports/:id`             | Détail du signalement     |


Les panneaux carte (Couches, Légende, Filtres, Panier) ne changent pas l’URL et sont comptés uniquement via des **événements** (`trackMapPanelOpen`, `trackPdfCartPanelOpen`) : ce sont des outils ouverts quelques secondes sans quitter la carte. L’onboarding, les rubriques du menu, la fiche point et le signalement envoient des [pages vues virtuelles](#pages-vues-virtuelles).

## Pages vues virtuelles

Matomo reconstitue le parcours (journal des visites, **Transitions**, pages d’entrée / de sortie, entonnoirs) uniquement à partir des pages vues. Les écrans clés affichés par-dessus la carte envoient donc une page vue avec une URL inventée sous la base de l’app (jamais une route du router) :

| Écran | URL virtuelle | Titre Matomo | Déclencheur |
| --- | --- | --- | --- |
| Accueil – étapes 2 et suivantes | `/welcome/etape-2`, `/welcome/etape-3` | `Accueil – Étape 2`, … | Bouton « Suivant » (`trackOnboardingStep`) ; l’étape 1 est la page vue de la route `/welcome` |
| Rubrique du menu | `/menu/mon-compte`, `/menu/parametres`, `/menu/communaute`, `/menu/aide`, `/menu/a-propos`, `/menu/deconnexion` | `Mon compte`, `Paramètres`, … | Overlay ouvert depuis le menu latéral (`trackMenuPageView`, avec l’événement `Ouvrir rubrique`) |
| Fiche point | `/map/fiche/geodesie`, `/map/fiche/nivellement`, `/map/fiche/station-rgp` | `Fiche point – Géodésie`, … | Fiche réellement affichée (`trackPointFicheOpen`, avec l’événement `Ouvrir fiche`) |
| Signalement – étape 1 | `/map/signalement/conformite` | `Signalement – Conformité` | Étape affichée du wizard (`trackReportWizardStep`) |
| Signalement – motif (non conforme) | `/map/signalement/motif` | `Signalement – Motif de non-conformité` | idem |
| Signalement – photos | `/map/signalement/photos` | `Signalement – Photos et commentaire` | idem |
| Signalement – récapitulatif | `/map/signalement/recapitulatif` | `Signalement – Récapitulatif` | idem |
| Signalement – confirmation | `/map/signalement/confirmation` | `Signalement – Confirmation` | Brouillon enregistré |

**Retour à la carte.** À la fermeture de la fiche, du wizard ou d’une rubrique du menu, la page vue de la route réelle (`Carte`, ou `Recherche` si la fiche était ouverte depuis la recherche) est renvoyée (`useMapPageMatomoTracking`, option `isVirtualScreenOpen`). Sans ce retour, Matomo attribuerait à la fiche tout le temps passé ensuite sur la carte. `trackPageView` ignore une route qui est déjà la dernière page vue : pas de doublon au montage initial ni quand la fermeture s’accompagne d’une navigation (ex. « Voir mes signalements »).

**Lecture.** Exemple de parcours : `Carte` → `Fiche point – Nivellement` → `Signalement – Conformité` → `Signalement – Photos et commentaire` → `Signalement – Récapitulatif` → `Signalement – Confirmation` → `Mes signalements`. Un entonnoir Matomo sur les URL `/map/signalement/…` montre à quelle étape les utilisateurs abandonnent ; de même `/welcome` → `/welcome/etape-2` → `/welcome/etape-3` pour l’onboarding (complété par l’événement `Ignorer accueil`).

**À savoir.** Ces pages vues gonflent le total des pages vues (une page vue ≠ un écran routé) et réduisent mécaniquement le temps passé sur `Carte`. Les événements `Ouvrir fiche` et `Ouvrir rubrique` restent la référence pour compter les ouvertures.

## Entonnoir connexion

La restauration de session au démarrage de l’app **ne** génère **pas** d’événement « Connexion réussie » : seul un flux OAuth abouti (échange de code + jetons stockés) est compté.

En web, `Démarrer connexion` précède une navigation pleine page vers Keycloak : la redirection attend que Matomo ait émis la requête (callback de `trackEvent`), au plus 300 ms, pour que l’événement ne soit pas perdu.


| Catégorie | Action                | Nom                                                                                  | Déclencheur                                                           |
| --------- | --------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| `Auth`    | `Démarrer connexion`  | `Web`, `Application`                                                                 | Redirection Keycloak (web) ou ouverture du navigateur in-app (mobile) |
| `Auth`    | `Connexion réussie`   | `Web`, `Application`                                                                 | Jetons OAuth enregistrés après retour SSO                             |
| `Auth`    | `Connexion échouée`   | `Refusée ou annulée`, `Navigateur fermé`, `Code absent`, `Échange jetons`, `Autre`   | Annulation Keycloak, fermeture du navigateur in-app, échec d’échange… |
| `Auth`    | `Déconnexion`         | —                                                                                    | Menu latéral → Déconnexion                                            |
| `Auth`    | `Adhésion communauté` | `Demandée`, `Échouée`                                                                | Connexion / restauration de session : `member.add` communauté 96      |

Le motif d’échec est passé explicitement par chaque appelant de `authService.ts` (pas déduit du message d’erreur).

**Lecture suggérée dans Matomo**

1. Page vue **Connexion** (`/login`) : intérêt pour se connecter.
2. Événement `Démarrer connexion` : clic « Se connecter ».
3. Événement `Connexion réussie` : conversion.
4. Ratio `Connexion réussie` / `Démarrer connexion` ; échecs ventilés par nom.
5. Visites avec page Connexion sans `Démarrer connexion` : abandon avant le clic (ou simple consultation).

Objectif possible : action `Connexion réussie` ; entonnoir en trois étapes (page Connexion → `Démarrer connexion` → `Connexion réussie`).

Helpers : `trackLoginSsoStarted`, `trackLoginSuccess`, `trackLoginFailed`, `trackLogout`, `trackCommunityAutoJoinRequested`, `trackCommunityAutoJoinFailed`.

## Accueil (onboarding)

| Catégorie | Action            | Nom                           | Déclencheur                                       |
| --------- | ----------------- | ----------------------------- | ------------------------------------------------- |
| `Accueil` | `Ignorer accueil` | `Étape 1`, `Étape 2`, …       | Bouton « Ignorer » du carrousel (`WelcomePage`)   |

Les étapes elles-mêmes sont des pages vues (voir [Pages vues virtuelles](#pages-vues-virtuelles)). Un parcours complet se termine par la page vue de la route suivante (`Carte` ou `Connexion`) après le bouton « Commencer ».

Helpers : `trackOnboardingStep`, `trackOnboardingSkipped`.

## Menu et panneaux carte

Sur `/map`, le menu latéral et les panneaux n’ont pas de route React Router. Le hook `useMapPageMatomoTracking` (dans `MapPage`) envoie un événement à chaque ouverture :


| Catégorie    | Action            | Nom                                                      | Déclencheur                                              |
| ------------ | ----------------- | -------------------------------------------------------- | -------------------------------------------------------- |
| `Menu`       | `Ouvrir rubrique` | `Mon compte`, `Paramètres`, `Communauté`, `Aide`, `À propos` | Menu latéral → overlay                               |
| `Carte`      | `Ouvrir panneau`  | `Légende`, `Couches`                                     | Boutons flottants Légende et Couches / filtres           |
| `Panier PDF` | `Ouvrir panier`   | —                                                        | Bouton flottant panier, ou ouverture auto après un ajout par zone |


Chaque rubrique envoie aussi une page vue virtuelle `/menu/<slug>` (voir [Pages vues virtuelles](#pages-vues-virtuelles)).

Helpers : `trackMenuItemOpen`, `trackMenuPageView`, `trackMapPanelOpen`, `trackPdfCartPanelOpen`.

Les liens externes du menu (ex. « Je donne mon avis ») sont décrits dans [Liens sortants](#liens-sortants).

## Fiche point

L’ouverture d’une fiche ne change pas l’URL : un événement est envoyé à chaque affichage effectif (clic sur un repère ou ouverture programmée depuis un signalement / l’historique). Un reclic sur le même repère qui referme la fiche **ne** compte **pas** une nouvelle ouverture.


| Catégorie     | Action                  | Nom                                      | Déclencheur                                                      |
| ------------- | ----------------------- | ---------------------------------------- | ---------------------------------------------------------------- |
| `Fiche point` | `Ouvrir fiche`          | `Géodésie`, `Nivellement`, `Station RGP` | `useMapGeodesyClick` (fiche réellement affichée)                 |
| `Fiche point` | `S'y rendre`            | `Google Maps` (web, Android), `Plans` (iOS) | Bouton « S’y rendre » (`MapBottomSheet`)                      |
| `Fiche point` | `Ouvrir PDF`            | `Fiche`, `Panier`                        | Lien fiche PDF (`MapPointPdfSection`) ou icône PDF d’une ligne du panier |
| `Fiche point` | `Voir fiche station RGP` | —                                       | Bouton « Voir la fiche » d’une station RGP (`MapPointRgpSheetFooter`) |


Helpers : `trackPointFicheOpen`, `trackNavigateToPoint`, `trackPointPdfOpen`, `trackRgpStationFicheOpen`.

## Couches (panneau Couches, mini-carte signalement)

Événements déclenchés uniquement par une **action utilisateur** (pas la restauration des préférences au chargement).


| Catégorie | Action                     | Nom (exemples)                                                            | Déclencheur                                                                        |
| --------- | -------------------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `Couche`  | `Afficher couche` / `Masquer couche` | `Géodésie`, `Réseau GNSS permanent`, `Mes signalements`, `Plan IGN`, … | Panneau **Couches** sur `/map` (`MapLayersPanelFlow`)                    |
| `Couche`  | `Afficher couche` / `Masquer couche` | `Géodésie (mini-carte)`                                        | Case à cocher Géodésie sur la mini-carte de signalement                            |
| `Couche`  | `Recharger couche`         | `Réseau GNSS permanent`                                                   | Bouton recharger de la liste des stations RGP (`useNearestRgpStations`, après succès) |
| `Couche`  | `Changer fond mini-carte`  | `Plan IGN`, …                                                             | Sélecteur de fond sur la mini-carte (`ReportPositionMap`)                          |


Helpers : `trackLayerVisibilityChange`, `trackLayerReload`, `trackMiniMapBasemapChange`.

## Filtres géodésie (mode expert)

Le panneau **Filtres** (`MapGeodesyFiltersPanel`) n’envoie des événements qu’au clic **Appliquer** ou **Réinitialiser**, pas à la restauration des préférences au chargement.


| Catégorie         | Action                 | Nom                                                                   | Valeur                   |
| ----------------- | ---------------------- | --------------------------------------------------------------------- | ------------------------ |
| `Filtre géodésie` | `Appliquer filtres`    | `Avec filtres`, `Sans filtre`                                         | Nombre de filtres actifs |
| `Filtre géodésie` | `Choisir critère`      | `Type de point : RBF`, `Origine : IGN`, `Vu en place : 2015–2020`, … | —                        |
| `Filtre géodésie` | `Réinitialiser filtres` | —                                                                    | —                        |


Un clic sur **Appliquer** envoie `Appliquer filtres`, puis un `Choisir critère` **par valeur retenue** : RBF et RDF cochés produisent `Type de point : RBF` et `Type de point : RDF`. Chaque valeur a ainsi sa propre ligne, au lieu d’une ligne par combinaison de filtres.

Helpers : `trackGeodesyFiltersApplied`, `trackGeodesyFiltersResetDraft` ; critères : `listGeodesyFiltersMatomoCriteria` dans `mapGeodesyFiltersUtils.ts`.

## Géolocalisation (FAB carte)

Le bouton géolocalisation sur `/map` enchaîne trois modes au clic : **suivi activé** → **suivi verrouillé** (recentrage) → **désactivé**. Un événement est envoyé **à chaque clic** sur le FAB (`handleGeolocationButtonClick`), pas quand le suivi s’arrête via déplacement carte, recherche, etc.


| Catégorie         | Action         | Nom                                                  |
| ----------------- | -------------- | ---------------------------------------------------- |
| `Géolocalisation` | `Changer mode` | `Suivi activé`, `Suivi verrouillé`, `Suivi désactivé` |


Helper : `trackGeolocationMode`.

## Signalements

Deux points d’entrée envoient un signalement, tous deux via `useSubmitGeodesyPointReport` (option `tracking`). Le point d’entrée est transmis dans la **dimension 3** :

- `Carte` : wizard `GeodesyPointReportWizard` ouvert depuis la fiche point, bouton « Envoyer maintenant » à l’étape de confirmation ;
- `Brouillon` : bouton « Envoyer » sur `/reports/:id` (`ReportDetailPage`).


| Catégorie     | Action                           | Nom                                      | Valeur                     | Dimension 3          | Déclencheur                                                |
| ------------- | -------------------------------- | ---------------------------------------- | -------------------------- | -------------------- | ---------------------------------------------------------- |
| `Signalement` | `Enregistrer brouillon`          | `Conforme`, `Non conforme`               | Nombre de photos           | —                    | Fin du wizard (récapitulatif validé, brouillon local créé) |
| `Signalement` | `Signalement envoyé`             | `Conforme`, `Non conforme`               | Nombre de photos           | `Carte`, `Brouillon` | Signalement créé et photos jointes                         |
| `Signalement` | `Signalement envoyé sans photos` | `Conforme`, `Non conforme`               | Nombre de photos à joindre | `Carte`, `Brouillon` | Signalement créé, mais l’envoi des photos a échoué         |
| `Signalement` | `Envoi signalement échoué`       | `Connexion requise`, `Création impossible` | —                        | `Carte`, `Brouillon` | Pas de session, ou erreur API à la création                |


Lecture :

- signalements créés côté serveur = `Signalement envoyé` + `Signalement envoyé sans photos` ;
- tentatives d’envoi = ces deux actions + `Envoi signalement échoué` ;
- un brouillon envoyé plus tard depuis « Mes signalements » compte un `Enregistrer brouillon`, puis un envoi avec dimension 3 = `Brouillon`.

Helpers : `trackReportDraftSaved`, `trackReportSubmitted`, `trackReportSubmittedWithoutPhotos`, `trackReportSubmitFailed`.

Bons candidats pour des **objectifs** Matomo : action `Signalement envoyé`.

## Panier PDF (web)

Fonctionnalité **navigateur uniquement** : pas d’événement sur mobile natif (le panier n’y est pas proposé).


| Catégorie    | Action            | Nom                                                                         | Valeur               | Déclencheur                                   |
| ------------ | ----------------- | --------------------------------------------------------------------------- | -------------------- | --------------------------------------------- |
| `Panier PDF` | `Ouvrir panier`   | —                                                                           | —                    | Voir [Menu et panneaux carte](#menu-et-panneaux-carte) |
| `Panier PDF` | `Ajouter zone`    | `Repères ajoutés`, `Limite atteinte`, `Déjà dans le panier`, `Aucun repère`, `Échec` | Repères ajoutés | Rectangle Maj + fin de sélection (`MapPage`) ; `Échec` = erreur WMS/WFS sur la zone |
| `Panier PDF` | `Vider panier`    | —                                                                           | —                    | Bouton « Vider le panier »                    |
| `Panier PDF` | `Retirer repère`  | —                                                                           | —                    | Retirer une ligne                             |
| `Panier PDF` | `Télécharger PDF` | `Réussi`, `Échec`                                                           | Fiches avec URL PDF (si réussi) | Bouton « Télécharger les PDF »    |

L’icône PDF d’une ligne du panier envoie `Fiche point` / `Ouvrir PDF` / `Panier`.

Helpers : `trackPdfCartPanelOpen`, `trackPdfCartAreaAdd`, `trackPdfCartAreaSelectError`, `trackPdfCartClear`, `trackPdfCartRemoveEntry`, `trackPdfCartDownloadSuccess`, `trackPdfCartDownloadFailed`.

## Liens sortants

Le suivi automatique de Matomo (`enableLinkTracking`) n’est **pas** utilisé : appelé une seule fois au chargement, il ne voit pas les liens rendus ensuite par React (menu, overlays, fiche point), ni les ouvertures via `Browser.open` (Capacitor). Les liens sortants sont donc des **événements explicites**. Le rapport Matomo « Liens sortants » reste vide.

| Catégorie      | Action                | Nom (exemples)                                                                                                                   | Déclencheur                     |
| -------------- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| `Lien sortant` | `Ouvrir lien externe` | `Espace collaboratif`, `Accessibilité`, `Créer un compte`, `Mot de passe oublié`, `Je donne mon avis`, `<titre d’actualité>`, … | Tout lien `TrackedExternalLink` |

Le nom est la **destination**, pas l’écran d’origine : tous les liens vers l’Espace collaboratif (Communauté, Aide, Mon compte, À propos) se cumulent sur une seule ligne.

Pour un lien externe, utiliser `TrackedExternalLink` (`src/infra/analytics/TrackedExternalLink.tsx`) plutôt que `ExternalLink` (`shared/ui`, qui ne peut pas dépendre d’`infra/`). La prop `tracking` (la destination) est obligatoire :

```tsx
<TrackedExternalLink href={url} tracking="Accessibilité">
  Accessibilité
</TrackedExternalLink>
```

Pour une ouverture sans balise `<a>` (ex. `Browser.open`), appeler un helper au clic, comme `trackNavigateToPoint`.

Helper : `trackOutlinkOpen`.

## Dimensions personnalisées


| Index | Nom         | Portée | Valeur                                                                     | Envoi                                                                   |
| ----- | ----------- | ------ | -------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| **1** | Version app | visite | version de `gdp-mobile/package.json` (ex. `4.0.16`, via `__APP_VERSION__`) | une fois dans `initMatomo()`, reprise par toutes les requêtes suivantes |
| **2** | Plateforme  | action | `web`, `android` ou `ios` (`Capacitor.getPlatform()`)                      | avant chaque page vue, reprise par les événements suivants              |
| **3** | Point d’entrée signalement | action | `Carte` ou `Brouillon`                                       | uniquement avec `Signalement envoyé`, `Signalement envoyé sans photos`, `Envoi signalement échoué` (paramètre `customData` de `trackEvent`) |
| **4** | Environnement | visite | `production`, `qualification` ou `développement` (`config.matomo.environment`) | une fois dans `initMatomo()` |


Ces dimensions doivent être créées dans l’administration Matomo du site concerné, avec les mêmes index, pour apparaître dans les rapports. Si Matomo attribue un autre identifiant à la création, aligner la constante `DIMENSION` de `src/infra/analytics/matomo.ts`.

`développement` correspond à `npm run dev`. Un APK construit en local (`npm run run-apk`, `generate-apk`) lit `.env` et remonte en `production` : pour ne pas polluer les stats, vider `VITE_MATOMO_URL` / `VITE_MATOMO_SITE_ID` dans `.env` avant de le générer.

La version permet surtout de suivre l’adoption des APK et de relier une variation de stats à une release. Penser à incrémenter `version` dans `gdp-mobile/package.json` à chaque livraison (sinon la valeur par défaut `4.0.0` de `vite.config.ts` est envoyée si le champ est absent).

**iOS** : aucune application iOS n’est publiée pour l’instant, mais la valeur `ios` est déjà renvoyée par Capacitor sur cette plateforme. Prévoir dès maintenant le segment Matomo correspondant (`Plateforme == ios`) pour que les rapports soient prêts le jour de la publication.

## Convention de nommage et nouveaux événements

Matomo présente les catégories, les actions et les noms dans des rapports séparés, avec un seul niveau de détail au clic (catégorie → actions, action → noms). Chaque champ a donc un rôle unique :

| Champ         | Rôle                         | Règle                                                                                                     |
| ------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------- |
| **Catégorie** | La fonctionnalité            | Liste courte et stable : `Accueil`, `Menu`, `Carte`, `Fiche point`, `Couche`, `Filtre géodésie`, `Géolocalisation`, `Signalement`, `Panier PDF`, `Auth`, `Lien sortant` |
| **Action**    | Le geste précis              | **Unique dans toute l’application**, verbe + objet (`Ouvrir fiche`, `Afficher couche`). Ne jamais réutiliser une action générique (`Ouverture`) dans plusieurs catégories. |
| **Nom**       | La variante, et rien d’autre | Pas de préfixe de contexte, pas de nombre (`Nivellement`, `Plan IGN`, `Google Maps`). Peut être absent. |
| **Valeur**    | Les quantités                | Nombre de repères, de photos, de filtres actifs. Jamais de nombre dans le nom (une ligne par valeur).    |

Autres règles :

- **Une seule information variable par nom** : si un événement porte deux informations, préférer plusieurs événements (comme les critères de filtre) ou une dimension personnalisée de portée action (comme le point d’entrée des signalements).
- **Pas de données personnelles** (e-mail, identifiant de signalement, coordonnées).

`trackEvent` n’est pas exporté : pour un nouvel événement, ajouter un helper dédié dans `src/infra/analytics/matomo.ts`, dans la section de sa catégorie, par exemple :

```ts
export function trackFavoriteAdded(variant: PointFicheTrackingVariant): void {
  trackEvent('Fiche point', 'Ajouter favori', POINT_FICHE_VARIANT_LABELS[variant]);
}
```

Puis le documenter dans la section correspondante de ce fichier.

## Vérification

1. Redémarrer le serveur dev après modification du `.env` (`npm run dev`).
2. Naviguer entre `/map`, `/reports`, etc.
3. Onglet **Réseau** du navigateur : filtrer `matomo.php` — une requête par écran ou événement.
4. Matomo → **Visiteurs en temps réel** : vérifier le titre, l’URL et les événements.

En dev local, les visites remontent sur le site prod `19` avec la dimension Environnement = `développement` : elles sont exclues du segment `Environnement = production`.

## Web, Android et iOS

Le même code s’exécute dans le navigateur et dans la WebView Capacitor (`fr.ign.canex`), sur Android aujourd’hui et sur iOS si l’application y est publiée. La dimension plateforme permet de les distinguer dans Matomo, la dimension version de comparer les versions installées.

Pour tester l’APK avec le serveur Vite : `npm run dev` + `adb reverse tcp:5173 tcp:5173`, puis ouvrir `http://localhost:5173` sur le téléphone.