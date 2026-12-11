import { Capacitor } from '@capacitor/core';

import { config } from '@/shared/config/env';

type MatomoCommand = [string, ...unknown[]];

declare global {
  interface Window {
    _paq?: MatomoCommand[];
  }
}

const PAGE_TITLES: Record<string, string> = {
  '/welcome': 'Accueil – Étape 1',
  '/login': 'Connexion',
  '/auth/callback': 'Finalisation connexion',
  '/map': 'Carte',
  '/map/search': 'Recherche',
  '/map/search/rgp': 'Recherche Stations RGP',
  '/reports': 'Mes signalements',
  '/reports/history': 'Anciens signalements',
};

/** Index des dimensions personnalisées, tels que créés dans l’administration Matomo. */
const DIMENSION = {
  /** Portée visite. */
  appVersion: 1,
  /** Portée action, renvoyée avant chaque page vue. */
  platform: 2,
  /** Portée action, passée uniquement avec les événements d’envoi de signalement. */
  reportEntryPoint: 3,
  /** Portée visite : production, qualification ou développement. */
  environment: 4,
} as const;

/** Données d’action propres à un seul événement (ex. `{ dimension3: 'Carte' }`). */
type EventCustomData = Partial<Record<`dimension${number}`, string>>;

let initStarted = false;

function getPaq(): MatomoCommand[] {
  return (window._paq = window._paq ?? []);
}

function resolvePageTitle(pathname: string): string {
  if (PAGE_TITLES[pathname]) {
    return PAGE_TITLES[pathname];
  }
  if (pathname.startsWith('/reports/history/')) {
    return 'Détail ancien signalement';
  }
  if (pathname.startsWith('/reports/')) {
    return 'Détail du signalement';
  }
  return pathname;
}

export function initMatomo(): void {
  if (!config.matomo.enabled || initStarted) {
    return;
  }

  initStarted = true;

  const paq = getPaq();
  const trackerUrl = `${config.matomo.url}/matomo.php`;

  paq.push(['setTrackerUrl', trackerUrl]);
  paq.push(['setSiteId', config.matomo.siteId]);
  paq.push(['setCustomDimension', DIMENSION.appVersion, __APP_VERSION__]);
  paq.push(['setCustomDimension', DIMENSION.environment, config.matomo.environment]);

  const script = document.createElement('script');
  script.async = true;
  script.src = `${config.matomo.url}/matomo.js`;
  document.head.appendChild(script);
}

/** Dernière page vue envoyée (route réelle ou page virtuelle). */
let lastPageViewPath: string | null = null;

function sendPageView(path: string, title: string, url: string): void {
  if (!config.matomo.enabled) {
    return;
  }

  initMatomo();

  const paq = getPaq();
  paq.push(['setCustomDimension', DIMENSION.platform, Capacitor.getPlatform()]);
  paq.push(['setCustomUrl', url]);
  paq.push(['setDocumentTitle', title]);
  paq.push(['trackPageView']);
  lastPageViewPath = path;
}

/**
 * Page vue d’une route réelle. Ignorée si c’est déjà la dernière page vue : permet de
 * « revenir » sur la route après une page virtuelle sans doubler la page vue initiale.
 */
export function trackPageView(pathname: string): void {
  if (pathname === lastPageViewPath) {
    return;
  }
  sendPageView(pathname, resolvePageTitle(pathname), window.location.href);
}

/**
 * Page vue d’un écran sans URL (fiche point, étape du signalement) : reconstitue le fil de
 * navigation dans Matomo (journal des visites, transitions, entonnoirs). `path` est une URL
 * inventée sous la base de l’app, jamais une route du router.
 */
function trackVirtualPageView(path: string, title: string): void {
  const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
  sendPageView(path, title, `${window.location.origin}${basePath}${path}`);
}

function trackEvent(
  category: string,
  action: string,
  name?: string,
  value?: number,
  customData?: EventCustomData,
): void {
  if (!config.matomo.enabled) {
    return;
  }

  initMatomo();

  const paq = getPaq();
  paq.push(['trackEvent', category, action, name, value, customData]);
}

function reportEntryPointData(source: ReportSubmissionSource): EventCustomData {
  return { [`dimension${DIMENSION.reportEntryPoint}`]: source };
}

/** Délai max d’attente de Matomo avant une navigation pleine page (bloqueur, réseau lent…). */
const TRACK_BEFORE_UNLOAD_TIMEOUT_MS = 300;

/**
 * Événement envoyé juste avant de quitter la page (`window.location.href = …`) : sans attente,
 * la requête peut être annulée par la navigation, ou ne jamais partir si `matomo.js` n’est pas
 * encore chargé. Résout dès que Matomo a émis la requête, au plus tard après le délai max.
 */
function trackEventBeforeUnload(category: string, action: string, name?: string): Promise<void> {
  if (!config.matomo.enabled) {
    return Promise.resolve();
  }

  initMatomo();

  return new Promise((resolve) => {
    const timer = window.setTimeout(resolve, TRACK_BEFORE_UNLOAD_TIMEOUT_MS);
    const done = () => {
      window.clearTimeout(timer);
      resolve();
    };
    // Signature Matomo : trackEvent(category, action, name, value, customData, callback).
    getPaq().push(['trackEvent', category, action, name, undefined, undefined, done]);
  });
}

/*
 * Convention (voir docs/MATOMO.md) :
 * - catégorie = fonctionnalité (liste courte et stable) ;
 * - action = geste précis, unique dans toute l'app (« Ouvrir fiche », « Afficher couche ») ;
 * - nom = la variante seule, sans préfixe ni nombre (« Nivellement », « Plan IGN ») ;
 * - valeur = les quantités (repères, photos, filtres actifs).
 */

function platformLabel(): string {
  return Capacitor.isNativePlatform() ? 'Application' : 'Web';
}

// ── Accueil (onboarding) ──────────────────────────────────────────────────────

/**
 * Étapes 2 et suivantes du carrousel d’accueil (l’étape 1 est la page vue de la route
 * `/welcome`). `stepNumber` commence à 1.
 */
export function trackOnboardingStep(stepNumber: number): void {
  trackVirtualPageView(`/welcome/etape-${stepNumber}`, `Accueil – Étape ${stepNumber}`);
}

/** Bouton « Ignorer » de l’accueil ; nom = étape à laquelle l’utilisateur passe. */
export function trackOnboardingSkipped(stepNumber: number): void {
  trackEvent('Accueil', 'Ignorer accueil', `Étape ${stepNumber}`);
}

// ── Menu et panneaux carte ────────────────────────────────────────────────────

/** Rubrique du menu latéral affichée (overlay plein écran) : page vue virtuelle `/menu/<slug>`. */
export function trackMenuPageView(slug: string, title: string): void {
  trackVirtualPageView(`/menu/${slug}`, title);
}

/** Rubrique du menu latéral (overlay). */
export function trackMenuItemOpen(item: string): void {
  trackEvent('Menu', 'Ouvrir rubrique', item);
}

/** Panneau flottant de `/map` (Légende, Couches). */
export function trackMapPanelOpen(panel: 'Légende' | 'Couches'): void {
  trackEvent('Carte', 'Ouvrir panneau', panel);
}

// ── Auth ──────────────────────────────────────────────────────────────────────

/** Motif d'échec pour l'entonnoir connexion (sans donnée personnelle). */
export type LoginTrackingFailure =
  | 'nativeAbandoned'
  | 'denied'
  | 'missingCode'
  | 'exchangeFailed'
  | 'unknown';

const LOGIN_FAILURE_LABELS: Record<LoginTrackingFailure, string> = {
  nativeAbandoned: 'Navigateur fermé',
  denied: 'Refusée ou annulée',
  missingCode: 'Code absent',
  exchangeFailed: 'Échange jetons',
  unknown: 'Autre',
};

/**
 * Clic « Se connecter » : redirection SSO web ou navigateur in-app (mobile).
 * En web, attendre la promesse avant de rediriger vers Keycloak.
 */
export function trackLoginSsoStarted(): Promise<void> {
  return trackEventBeforeUnload('Auth', 'Démarrer connexion', platformLabel());
}

/** OAuth terminé avec jetons stockés (hors simple restauration de session au démarrage). */
export function trackLoginSuccess(): void {
  trackEvent('Auth', 'Connexion réussie', platformLabel());
}

export function trackLoginFailed(failure: LoginTrackingFailure): void {
  trackEvent('Auth', 'Connexion échouée', LOGIN_FAILURE_LABELS[failure]);
}

export function trackLogout(): void {
  trackEvent('Auth', 'Déconnexion');
}

/** Adhésion auto à la communauté géodésie (96) après connexion. */
export function trackCommunityAutoJoinRequested(): void {
  trackEvent('Auth', 'Adhésion communauté', 'Demandée');
}

export function trackCommunityAutoJoinFailed(): void {
  trackEvent('Auth', 'Adhésion communauté', 'Échouée');
}

// ── Fiche point ───────────────────────────────────────────────────────────────

/** Type de fiche ouverte (sans identifiant ni coordonnées). */
export type PointFicheTrackingVariant = 'geodesy' | 'nivellement' | 'rgp';

const POINT_FICHE_VARIANT_LABELS: Record<PointFicheTrackingVariant, string> = {
  geodesy: 'Géodésie',
  nivellement: 'Nivellement',
  rgp: 'Station RGP',
};

const POINT_FICHE_VARIANT_SLUGS: Record<PointFicheTrackingVariant, string> = {
  geodesy: 'geodesie',
  nivellement: 'nivellement',
  rgp: 'station-rgp',
};

/** Ouverture d’une fiche repère sur la carte (clic ou coordonnée programmatique). */
export function trackPointFicheOpen(variant: PointFicheTrackingVariant): void {
  const label = POINT_FICHE_VARIANT_LABELS[variant];
  trackVirtualPageView(`/map/fiche/${POINT_FICHE_VARIANT_SLUGS[variant]}`, `Fiche point – ${label}`);
  trackEvent('Fiche point', 'Ouvrir fiche', label);
}

/** « S’y rendre » : `navigationAppLabel` = Google Maps ou Plans. */
export function trackNavigateToPoint(navigationAppLabel: string): void {
  trackEvent('Fiche point', "S'y rendre", navigationAppLabel);
}

/** Fiche PDF d’un repère, ouverte depuis la fiche point ou une ligne du panier PDF. */
export function trackPointPdfOpen(origin: 'Fiche' | 'Panier'): void {
  trackEvent('Fiche point', 'Ouvrir PDF', origin);
}

/** Bouton « Voir la fiche » d’une station RGP (site externe). */
export function trackRgpStationFicheOpen(): void {
  trackEvent('Fiche point', 'Voir fiche station RGP');
}

// ── Panier PDF (web) ──────────────────────────────────────────────────────────

/** Résultat d’un ajout multiple au panier PDF (web). */
export interface PdfCartAreaAddStats {
  added: number;
  alreadyInCart: number;
  limitReached: boolean;
}

function pdfCartAreaAddOutcome(stats: PdfCartAreaAddStats): string {
  if (stats.added === 0) {
    return stats.alreadyInCart > 0 ? 'Déjà dans le panier' : 'Aucun repère';
  }
  return stats.limitReached ? 'Limite atteinte' : 'Repères ajoutés';
}

/** Ouverture du panneau panier PDF (bouton flottant ou ouverture auto après un ajout par zone). */
export function trackPdfCartPanelOpen(): void {
  trackEvent('Panier PDF', 'Ouvrir panier');
}

/** Rectangle Maj + zone ; valeur = repères ajoutés. */
export function trackPdfCartAreaAdd(stats: PdfCartAreaAddStats): void {
  trackEvent('Panier PDF', 'Ajouter zone', pdfCartAreaAddOutcome(stats), stats.added);
}

export function trackPdfCartAreaSelectError(): void {
  trackEvent('Panier PDF', 'Ajouter zone', 'Échec');
}

export function trackPdfCartClear(): void {
  trackEvent('Panier PDF', 'Vider panier');
}

export function trackPdfCartRemoveEntry(): void {
  trackEvent('Panier PDF', 'Retirer repère');
}

/** Téléchargement groupé des fiches PDF ; valeur = fiches avec URL PDF. */
export function trackPdfCartDownloadSuccess(pdfCount: number): void {
  trackEvent('Panier PDF', 'Télécharger PDF', 'Réussi', pdfCount);
}

export function trackPdfCartDownloadFailed(): void {
  trackEvent('Panier PDF', 'Télécharger PDF', 'Échec');
}

// ── Couches ───────────────────────────────────────────────────────────────────

/** Panneau Couches de `/map` ou mini-carte du signalement. */
export type LayerTrackingOrigin = 'Couches' | 'Mini-carte';

export function trackLayerVisibilityChange(
  origin: LayerTrackingOrigin,
  layerLabel: string,
  visible: boolean,
): void {
  const name = origin === 'Mini-carte' ? `${layerLabel} (mini-carte)` : layerLabel;
  trackEvent('Couche', visible ? 'Afficher couche' : 'Masquer couche', name);
}

export function trackLayerReload(layerLabel: string): void {
  trackEvent('Couche', 'Recharger couche', layerLabel);
}

export function trackMiniMapBasemapChange(basemapLabel: string): void {
  trackEvent('Couche', 'Changer fond mini-carte', basemapLabel);
}

// ── Filtres géodésie ──────────────────────────────────────────────────────────

/** Une valeur retenue pour un filtre (un choix multiple produit un critère par valeur cochée). */
export interface GeodesyFilterCriterion {
  title: string;
  value: string;
}

/** Un événement de synthèse (valeur = filtres actifs), puis un événement par critère retenu. */
export function trackGeodesyFiltersApplied(
  criteria: readonly GeodesyFilterCriterion[],
  activeCount: number,
): void {
  trackEvent(
    'Filtre géodésie',
    'Appliquer filtres',
    activeCount === 0 ? 'Sans filtre' : 'Avec filtres',
    activeCount,
  );
  for (const criterion of criteria) {
    trackEvent('Filtre géodésie', 'Choisir critère', `${criterion.title} : ${criterion.value}`);
  }
}

export function trackGeodesyFiltersResetDraft(): void {
  trackEvent('Filtre géodésie', 'Réinitialiser filtres');
}

// ── Géolocalisation ───────────────────────────────────────────────────────────

export type GeolocationTrackingMode = 'none' | 'following' | 'locked';

const GEOLOCATION_MODE_LABELS: Record<GeolocationTrackingMode, string> = {
  none: 'Suivi désactivé',
  following: 'Suivi activé',
  locked: 'Suivi verrouillé',
};

/** Clic FAB géolocalisation (cycle none → following → locked → none). */
export function trackGeolocationMode(mode: GeolocationTrackingMode): void {
  trackEvent('Géolocalisation', 'Changer mode', GEOLOCATION_MODE_LABELS[mode]);
}

// ── Signalement ───────────────────────────────────────────────────────────────

/** Point d'entrée de l'envoi : wizard sur la carte ou brouillon dans « Mes signalements ». */
export type ReportSubmissionSource = 'Carte' | 'Brouillon';

export type ReportSubmissionFailure = 'authRequired' | 'reportCreationFailed';

const REPORT_SUBMISSION_FAILURE_LABELS: Record<ReportSubmissionFailure, string> = {
  authRequired: 'Connexion requise',
  reportCreationFailed: 'Création impossible',
};

/** Étape affichée du wizard de signalement (sans donnée saisie). */
export type ReportWizardTrackingStep = 'conformity' | 'reason' | 'media' | 'summary' | 'confirmation';

const REPORT_WIZARD_STEPS: Record<ReportWizardTrackingStep, { slug: string; title: string }> = {
  conformity: { slug: 'conformite', title: 'Conformité' },
  reason: { slug: 'motif', title: 'Motif de non-conformité' },
  media: { slug: 'photos', title: 'Photos et commentaire' },
  summary: { slug: 'recapitulatif', title: 'Récapitulatif' },
  confirmation: { slug: 'confirmation', title: 'Confirmation' },
};

export function trackReportWizardStep(step: ReportWizardTrackingStep): void {
  const { slug, title } = REPORT_WIZARD_STEPS[step];
  trackVirtualPageView(`/map/signalement/${slug}`, `Signalement – ${title}`);
}

function formatConformity(isConform: boolean): string {
  return isConform ? 'Conforme' : 'Non conforme';
}

export function trackReportDraftSaved(isConform: boolean, photoCount: number): void {
  trackEvent('Signalement', 'Enregistrer brouillon', formatConformity(isConform), photoCount);
}

export function trackReportSubmitted(
  source: ReportSubmissionSource,
  isConform: boolean,
  photoCount: number,
): void {
  trackEvent(
    'Signalement',
    'Signalement envoyé',
    formatConformity(isConform),
    photoCount,
    reportEntryPointData(source),
  );
}

/** Signalement créé côté serveur, mais photos non jointes. */
export function trackReportSubmittedWithoutPhotos(
  source: ReportSubmissionSource,
  isConform: boolean,
  photoCount: number,
): void {
  trackEvent(
    'Signalement',
    'Signalement envoyé sans photos',
    formatConformity(isConform),
    photoCount,
    reportEntryPointData(source),
  );
}

export function trackReportSubmitFailed(
  source: ReportSubmissionSource,
  failure: ReportSubmissionFailure,
): void {
  trackEvent(
    'Signalement',
    'Envoi signalement échoué',
    REPORT_SUBMISSION_FAILURE_LABELS[failure],
    undefined,
    reportEntryPointData(source),
  );
}

// ── Liens sortants ────────────────────────────────────────────────────────────

/**
 * Liens sortants suivis explicitement : `enableLinkTracking` ne voit ni les liens rendus après
 * son appel (SPA) ni les ouvertures via `Browser.open`. `label` = la destination.
 */
export function trackOutlinkOpen(label: string): void {
  trackEvent('Lien sortant', 'Ouvrir lien externe', label);
}
