import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Outlet, useLocation, useMatch, useNavigate } from 'react-router-dom';
import {
  isGeodesyLayerReportingEnabled,
  isGeodesyPointReportAllowed,
} from '@ign/gdp-tools';
import { useGeodesyOnMap, useGeodesyWfsLoading } from '@ign/gdp-tools/react';
import type { Coordinate } from 'ol/coordinate';
import { fromLonLat } from 'ol/proj';

import { BottomTabbar } from '@/app/components/BottomTabbar';
import { LeftMenu, isLeftMenuOverlayRoute, type LeftMenuOverlayRoute } from '@/app/components/LeftMenu';
import { AboutPage } from '@/features/about/pages/AboutPage';
import { LogoutPage } from '@/features/auth/pages/Logout';
import { MyAccountPage } from '@/features/auth/pages/MyAccount';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { CommunityPage } from '@/features/community/pages/CommunityPage';
import { HelpPage } from '@/features/help/pages/HelpPage';
import { SettingsPage } from '@/features/settings/pages/SettingsPage';
import { MapBottomSheet } from '@/features/map/components/MapBottomSheet';
import { GeodesyPointReportWizard } from '@/features/map/components/GeodesyPointReportWizard';
import { MapLayersPanelFlow } from '@/features/map/components/MapLayersPanelFlow';
import { MapLegendPanel } from '@/features/map/components/MapLegendPanel';
import { GdpNewsBanners } from '@/features/news/components/GdpNewsBanners/GdpNewsBanners';
import { useGdpNews } from '@/features/news/hooks/useGdpNews';
import { countActiveMapGeodesyFilters } from '@/features/map/components/MapGeodesyFiltersPanel';
import type { MapPanelId } from '@/features/map/types/mapPanels';
import type { GeodesyPointReportMapContext } from '@/domain/report/geodesyPointMapContext';
import type { GroupReport } from '@/domain/report/groupReportModels';
import { isLocalReportDraftSent, type LocalReportDraft } from '@/domain/report/localReportDraft';
import { useLocalReportDrafts } from '@/features/report/hooks/useLocalReportDrafts';
import { useMap } from '@/features/map/hooks/useMap';
import {
  useMapGeodesyClick,
  type MapGeodesyClickAction,
} from '@/features/map/hooks/useMapGeodesyClick';
import { useMapPageMatomoTracking } from '@/features/map/hooks/useMapPageMatomoTracking';
import { useMapClickSelectionMarker } from '@/features/map/hooks/useMapClickSelectionMarker';
import { usePersistedMapLayers } from '@/features/map/hooks/usePersistedMapLayers';
import { useReportMapLayers } from '@/features/map/hooks/useReportMapLayers';
import { useUserLocationMarker } from '@/features/map/hooks/useUserLocationMarker';
import { useSearchResultMarker } from '@/features/search/hooks/useSearchResultMarker';
import { WebPdfCartPanel } from '@/features/map/web/pdfCart/WebPdfCartPanel';
import { useWebPdfCart } from '@/features/map/web/pdfCart/useWebPdfCart';
import { WebPdfCartProvider } from '@/features/map/web/pdfCart/WebPdfCartProvider';
import { useWebPdfCartMarkers } from '@/features/map/web/pdfCart/useWebPdfCartMarkers';
import { useWebPdfCartAreaSelect } from '@/features/map/web/pdfCart/useWebPdfCartAreaSelect';
import { GDP_GEODESY_POINT_DISPLAY_OPTIONS } from '@/features/map/utils/geodesyReportContext';
import type { WebPdfCartEntry } from '@/features/map/web/pdfCart/pdfCartTypes';
import {
  trackGeolocationMode,
  trackPdfCartAreaAdd,
  trackPdfCartAreaSelectError,
} from '@/infra/analytics/matomo';
import { Gdp_Geolocation } from '@/platform/device/geolocation';
import { IS_WEB_PLATFORM } from '@/platform/web/isWebPlatform';
import { Loading } from '@/shared/ui/Loading';
import {
  GEOPORTAIL_LAYERS,
  GROUP_REPORT_MAP_FOCUS_ZOOM,
} from '@/shared/constants/map';
import {
  createGdpGeodesyCatalog,
  DEFAULT_GDP_WFS_CLUSTER_PREFERENCES,
  GDP_GEODESY_DEFAULT_MODE,
  GDP_GEODESY_SHOW_WFS_LOADING_INDICATOR,
  GDP_GEODESY_WFS_LOADING_INDICATOR_DELAY_MS,
  getGdpGeodesyDefaultActive,
  getGdpGeodesyDefaultWfsAttributeFilterValues,
  type GdpGeodesyMode,
  type GdpWfsClusterPreferences,
} from '@/shared/constants/geodesy';
import {
  DEFAULT_REPORT_MAP_LAYER_VISIBILITY,
  type ReportMapLayerVisibility,
} from '@/shared/constants/reportMapLayers';
import {
  getGeoportailLayerGroup,
  setActiveGeoportailLayer,
} from '@/infra/map/openlayers/geoportailLayers';

import IconGeolocation from '@/shared/assets/icons/icon-geolocation.svg?react';
import IconCompass from '@/shared/assets/icons/boussole.svg?react';
import IconFilter from '@/shared/assets/icons/icon-filter.svg?react';
import IconBurger from '@/shared/assets/icons/icon-burger.svg?react';
import IconLayers from '@/shared/assets/icons/icon-layers.svg?react';
import IconLegend from '@/shared/assets/icons/icon-legend.svg?react';
import IconDownload from '@/shared/assets/icons/icon-download.svg?react';

import type { MapOutletContext } from './mapOutletContext';
import styles from './MapPage.module.css';

interface MapFocusReportState {
  focusReport?: {
    longitude: number;
    latitude: number;
  };
}

function isMapFocusReportState(value: unknown): value is MapFocusReportState {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as MapFocusReportState;
  const focus = candidate.focusReport;
  if (!focus) {
    return false;
  }

  return typeof focus.longitude === 'number' && typeof focus.latitude === 'number';
}

interface OpenReportPointState {
  openReportPoint?: {
    longitude: number;
    latitude: number;
  };
}

function isOpenReportPointState(value: unknown): value is OpenReportPointState {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as OpenReportPointState;
  const point = candidate.openReportPoint;
  if (!point) {
    return false;
  }

  return typeof point.longitude === 'number' && typeof point.latitude === 'number';
}

const ROTATION_NORTH_EPSILON_RAD = 1e-3;

/** Vrai si la rotation (radians, éventuellement multiple de 2π) s'écarte du Nord. */
function isRotationOffNorth(rotation: number): boolean {
  const TWO_PI = 2 * Math.PI;
  const normalized = ((rotation % TWO_PI) + TWO_PI) % TWO_PI;
  return Math.min(normalized, TWO_PI - normalized) > ROTATION_NORTH_EPSILON_RAD;
}

export function MapPage() {
  return (
    <WebPdfCartProvider>
      <MapPageView />
    </WebPdfCartProvider>
  );
}

function MapPageView() {
  const navigate = useNavigate();
  const pdfCart = useWebPdfCart();
  const location = useLocation();
  const isSearchRoute = useMatch({ path: '/map/search', end: false }) !== null;
  const { user, isAuthenticated, logout } = useAuth();
  const {
    items: newsItems,
    currentItems: currentNews,
    isLoading: isNewsLoading,
    dismiss: dismissNews,
  } = useGdpNews();
  const {
    mapElementRef,
    map,
    centerOnUserLocation,
    focusOnCoordinate,
    isLocating,
    isMapReady,
    userFollowingMode,
    setUserFollowingMode,
    rotation,
    resetRotation,
  } = useMap();
  // Boussole affichée uniquement quand la carte n'est plus orientée au Nord.
  const isMapRotated = isRotationOffNorth(rotation);
  const [activeBasemap, setActiveBasemap] = useState<string>(GEOPORTAIL_LAYERS.PLAN_IGN);
  const [geoservicesVisible, setGeoservicesVisible] = useState(true);
  const [activeMapPanel, setActiveMapPanel] = useState<MapPanelId | null>(null);
  const [isPdfCartAreaSelectLoading, setIsPdfCartAreaSelectLoading] = useState(false);
  const isLegendOpen = activeMapPanel === 'legend';
  const isPdfCartOpen = activeMapPanel === 'pdfCart';
  const layersFlowView = activeMapPanel === 'layers' || activeMapPanel === 'filters' ? activeMapPanel : null;
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const legendFabRef = useRef<HTMLButtonElement>(null);
  const [legendMaxSheetHeight, setLegendMaxSheetHeight] = useState<number | undefined>(undefined);
  const [isTabbarHiddenByPoint, setIsTabbarHiddenByPoint] = useState(false);
  const [reportWizardContext, setReportWizardContext] = useState<GeodesyPointReportMapContext | null>(
    null,
  );
  // La tabbar reste visible avec le panneau filtres (comme couches / légende).
  const isTabbarVisible = !isTabbarHiddenByPoint && reportWizardContext === null;

  // Sur la racine (pas sur `.mapPage`) : les panneaux rendus en portail dans `body` la lisent aussi.
  useEffect(() => {
    const tabbarHeight = isTabbarVisible ? 'var(--tabbar-height)' : '0px';
    document.documentElement.style.setProperty('--map-tabbar-height', tabbarHeight);

    return () => {
      document.documentElement.style.removeProperty('--map-tabbar-height');
    };
  }, [isTabbarVisible]);
  const [activeOverlay, setActiveOverlay] = useState<LeftMenuOverlayRoute | null>(null);


  const [geodesyMode, setGeodesyMode] = useState<GdpGeodesyMode>(GDP_GEODESY_DEFAULT_MODE);
  const [wfsClusterPreferences, setWfsClusterPreferences] = useState<GdpWfsClusterPreferences>(
    DEFAULT_GDP_WFS_CLUSTER_PREFERENCES,
  );
  const [reportMapLayers, setReportMapLayers] = useState<ReportMapLayerVisibility>(
    DEFAULT_REPORT_MAP_LAYER_VISIBILITY,
  );
  const geodesyCatalog = useMemo(
    () => createGdpGeodesyCatalog(geodesyMode, wfsClusterPreferences),
    [geodesyMode, wfsClusterPreferences],
  );
  const pdfCartDisplayOptions = useMemo(
    () => ({
      ...GDP_GEODESY_POINT_DISPLAY_OPTIONS,
      attributeCatalog: geodesyCatalog.attributes,
      pictoUrlMaps: geodesyCatalog.wfsPictoUrlMaps,
      geodesyCatalog,
    }),
    [geodesyCatalog],
  );
  const geodesyDefaultActive = useMemo(() => getGdpGeodesyDefaultActive(geodesyMode), [geodesyMode]);
  const geodesy = useGeodesyOnMap(map, {
    catalog: geodesyCatalog,
    initialActive: [...geodesyDefaultActive],
    initialWfsAttributeFilterValues: getGdpGeodesyDefaultWfsAttributeFilterValues(geodesyMode),
    popup: false,
  });
  const geodesyWfsLoading = useGeodesyWfsLoading(map, {
    catalog: geodesy.catalog,
    visibility: geodesy.visibility,
    showIndicator: GDP_GEODESY_SHOW_WFS_LOADING_INDICATOR,
    showAfterMs: GDP_GEODESY_WFS_LOADING_INDICATOR_DELAY_MS,
  });
  usePersistedMapLayers({
    isMapReady,
    activeBasemap,
    geodesyMode,
    geodesyVisibility: geodesy.visibility,
    geodesyWfsAttributeFilterValues: geodesy.wfsAttributeFilterValues,
    wfsClusterPreferences,
    reportMapLayers,
    onBasemapChange: setActiveBasemap,
    onGeodesyModeChange: setGeodesyMode,
    onGeodesyVisibilityChange: geodesy.setVisibility,
    onGeodesyWfsAttributeFilterValuesChange: geodesy.setWfsAttributeFilterValues,
    onWfsClusterPreferencesChange: setWfsClusterPreferences,
    onReportMapLayersChange: setReportMapLayers,
  });
  const mapClick = useMapGeodesyClick(map, {
    isMapReady,
    enabled: true,
    attributeCatalog: geodesy.catalog.attributes,
    pictoUrlMaps: geodesy.catalog.wfsPictoUrlMaps,
  });

  useMapPageMatomoTracking({
    activeOverlay,
    isLegendOpen,
    isLayersPanelOpen: layersFlowView !== null,
    isPdfCartOpen,
    isVirtualScreenOpen:
      mapClick.pendingAction !== null || reportWizardContext !== null || activeOverlay !== null,
  });

  useUserLocationMarker({
    map,
    isMapReady,
    enabled: userFollowingMode !== 'none',
  });
  useMapClickSelectionMarker({
    map,
    isMapReady,
    pendingAction: mapClick.pendingAction,
    reportingPosition: reportWizardContext
      ? {
          longitude: reportWizardContext.reportContext.longitude,
          latitude: reportWizardContext.reportContext.latitude,
        }
      : null,
  });

  useWebPdfCartMarkers({
    map,
    isMapReady,
    enabled: pdfCart.enabled,
    entries: pdfCart.entries,
  });

  const handleReportMapSelect = useCallback(
    (report: GroupReport) => {
      navigate(`/reports/history/${report.id}`, { state: { from: 'map' } });
    },
    [navigate],
  );

  const { drafts: localReportDrafts, refetch: refetchLocalReportDrafts } = useLocalReportDrafts();
  const notSentLocalReportDrafts = useMemo(
    () => localReportDrafts.filter((draft) => !isLocalReportDraftSent(draft)),
    [localReportDrafts],
  );

  useEffect(() => {
    if (reportMapLayers.myReports) {
      void refetchLocalReportDrafts();
    }
  }, [reportMapLayers.myReports, refetchLocalReportDrafts]);

  const handleLocalDraftMapSelect = useCallback(
    (draft: LocalReportDraft) => {
      navigate(`/reports/${draft.id}`, { state: { from: 'map' } });
    },
    [navigate],
  );

  useReportMapLayers({
    map,
    isMapReady,
    isAuthenticated,
    userId: user?.id,
    visibility: reportMapLayers,
    localDrafts: notSentLocalReportDrafts,
    onReportSelect: handleReportMapSelect,
    onLocalDraftSelect: handleLocalDraftMapSelect,
  });

  // Fermer couches / filtres / légende au clic carte (comme recherche & signalements).
  useEffect(() => {
    if (!map || !isMapReady) {
      return;
    }

    const handleMapClick = () => {
      setActiveMapPanel((current) => (current === 'pdfCart' ? current : null));
    };

    map.on('singleclick', handleMapClick);
    return () => {
      map.un('singleclick', handleMapClick);
    };
  }, [isMapReady, map]);

  const handleGeolocationButtonClick = () => {
    void Gdp_Geolocation.ensurePermissions();

    // Cycle à 3 clics : none → following → locked → none
    if (userFollowingMode === 'none') {
      // Clic 1 : centrer et activer le suivi (sans recentrage automatique)
      void centerOnUserLocation();
      setUserFollowingMode('following');
      trackGeolocationMode('following');
    } else if (userFollowingMode === 'following') {
      // Clic 2 : activer le verrouillage (recentrage périodique automatique)
      setUserFollowingMode('locked');
      trackGeolocationMode('locked');
    } else {
      // Clic 3 : désactiver
      setUserFollowingMode('none');
      trackGeolocationMode('none');
    }
  };

  useEffect(() => {
    if (!isMapReady || !isMapFocusReportState(location.state)) {
      return;
    }

    const { focusReport } = location.state;
    if (!focusReport) {
      return;
    }

    void focusOnCoordinate(focusReport.longitude, focusReport.latitude, GROUP_REPORT_MAP_FOCUS_ZOOM);
    navigate('/map', { replace: true, state: null });
  }, [focusOnCoordinate, isMapReady, location.state, navigate]);

  useEffect(() => {
    if (!isMapReady || !isOpenReportPointState(location.state)) {
      return;
    }

    const { openReportPoint } = location.state;
    if (!openReportPoint) {
      return;
    }

    navigate('/map', { replace: true, state: null });

    void (async () => {
      await focusOnCoordinate(openReportPoint.longitude, openReportPoint.latitude, GROUP_REPORT_MAP_FOCUS_ZOOM);
      // Laisse le temps à la source WFS de recharger les entités de la nouvelle emprise
      // (déclenché par le "moveend" de fin d'animation) avant d'interroger le point au clic.
      await new Promise((resolve) => setTimeout(resolve, 300));
      await mapClick.openPointAtCoordinate(
        fromLonLat([openReportPoint.longitude, openReportPoint.latitude]),
      );
    })();
    // mapClick.openPointAtCoordinate est stable (mémoïsé) ; l'objet mapClick lui-même est
    // recréé à chaque rendu, donc on ne dépend que du callback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusOnCoordinate, isMapReady, location.state, mapClick.openPointAtCoordinate, navigate]);

  useEffect(() => {
    if (!map) {
      return;
    }

    const group = getGeoportailLayerGroup(map);
    if (!group) {
      return;
    }

    group.setVisible(geoservicesVisible);
    if (geoservicesVisible) {
      setActiveGeoportailLayer(group, activeBasemap);
    }
  }, [activeBasemap, geoservicesVisible, map]);

  const pendingAction = mapClick.pendingAction;
  const isLayerReportable =
    pendingAction !== null &&
    isGeodesyLayerReportingEnabled(geodesy.catalog, pendingAction.reportContext.layerId);
  const isCanevasPoint =
    pendingAction !== null && !isGeodesyPointReportAllowed(pendingAction.reportContext);
  const isGeodesyReportable = isLayerReportable && !isCanevasPoint;
  const canReportPoint = isGeodesyReportable && isAuthenticated;
  const reportDisabledReason: 'auth' | 'canevas' | null = !isLayerReportable
    ? null
    : isCanevasPoint
      ? 'canevas'
      : !isAuthenticated
        ? 'auth'
        : null;

  const handleOpenMenu = useCallback(() => {
    mapClick.closeActionSheet();
    setActiveMapPanel(null);
    setActiveOverlay(null);
    setIsMenuOpen(true);
  }, [mapClick]);

  // Un FAB ouvre son panneau (en remplaçant celui affiché) ou le referme s'il est déjà ouvert.
  const handleToggleMapPanel = (panel: MapPanelId) => {
    mapClick.closeActionSheet();
    let closesPdfCart = false;
    setActiveMapPanel((current) => {
      const next = current === panel ? null : panel;
      closesPdfCart = current === 'pdfCart' && next !== 'pdfCart';
      return next;
    });
    if (closesPdfCart) {
      setIsPdfCartAreaSelectLoading(false);
    }
  };

  // Plafonne la fiche légende dépliée pour ne pas couvrir le bouton qui l'ouvre.
  useEffect(() => {
    if (!isLegendOpen) {
      return;
    }

    const updateLegendMaxSheetHeight = () => {
      const top = legendFabRef.current?.getBoundingClientRect().top;
      if (top !== undefined) {
        setLegendMaxSheetHeight(Math.max(0, window.innerHeight - top));
      }
    };

    updateLegendMaxSheetHeight();
    window.addEventListener('resize', updateLegendMaxSheetHeight);
    return () => window.removeEventListener('resize', updateLegendMaxSheetHeight);
  }, [isLegendOpen]);

  const handleDismissMapPanel = () => {
    setIsPdfCartAreaSelectLoading(false);
    setActiveMapPanel(null);
  };

  const handlePdfCartAreaSelect = useCallback(
    (actions: readonly MapGeodesyClickAction[]) => {
      setIsPdfCartAreaSelectLoading(false);

      if (actions.length === 0) {
        return;
      }

      const addResult = pdfCart.addMany(actions);
      trackPdfCartAreaAdd(addResult);
      setActiveMapPanel('pdfCart');
    },
    [pdfCart],
  );

  useWebPdfCartAreaSelect({
    map,
    isMapReady,
    enabled: IS_WEB_PLATFORM && isMapReady,
    selectingDisabled: isPdfCartAreaSelectLoading,
    displayOptions: pdfCartDisplayOptions,
    wfsAttributeFilters: geodesy.catalog.wfsAttributeFilters,
    wfsAttributeFilterValues: geodesy.wfsAttributeFilterValues,
    onAreaSelectStart: () => setIsPdfCartAreaSelectLoading(true),
    onAreaSelect: handlePdfCartAreaSelect,
    onAreaSelectError: () => {
      setIsPdfCartAreaSelectLoading(false);
      trackPdfCartAreaSelectError();
    },
  });

  const handleMenuNavigate = (route: string) => {
    if (isLeftMenuOverlayRoute(route)) {
      setActiveOverlay(route);
      return;
    }

    navigate(route);
  };

  const { showSearchResult } = useSearchResultMarker(map);

  const handleSelectSearchResult = useCallback(
    (coordinate: Coordinate) => {
      // Sinon le suivi GPS recentrerait aussitôt la carte sur l'utilisateur.
      setUserFollowingMode('none');
      showSearchResult(coordinate);
      navigate('/map');
    },
    [navigate, setUserFollowingMode, showSearchResult],
  );

  const handleSelectRgpStation = useCallback(
    (longitude: number, latitude: number) => {
      void focusOnCoordinate(longitude, latitude);
      navigate('/map');
    },
    [focusOnCoordinate, navigate],
  );

  const handleSelectPdfCartEntry = useCallback(
    (entry: WebPdfCartEntry) => {
      setActiveMapPanel(null);
      void (async () => {
        await focusOnCoordinate(entry.longitude, entry.latitude, GROUP_REPORT_MAP_FOCUS_ZOOM);
        await new Promise((resolve) => setTimeout(resolve, 300));
        await mapClick.openPointAtCoordinate(fromLonLat([entry.longitude, entry.latitude]));
      })();
    },
    // mapClick.openPointAtCoordinate est stable (mémoïsé).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [focusOnCoordinate, mapClick.openPointAtCoordinate],
  );

  const mapOutletContext = useMemo<MapOutletContext>(
    () => ({
      map,
      isMapReady,
      onSelectSearchResult: handleSelectSearchResult,
      onSelectRgpStation: handleSelectRgpStation,
    }),
    [handleSelectRgpStation, handleSelectSearchResult, isMapReady, map],
  );

  const handleReportPoint = useCallback(() => {
    if (!canReportPoint || !pendingAction) {
      return;
    }

    setReportWizardContext({ source: 'map', reportContext: pendingAction.reportContext });
    mapClick.closeActionSheet();
  }, [canReportPoint, mapClick, pendingAction]);

  const hasActiveFilters =
    geodesyMode === 'expert' &&
    countActiveMapGeodesyFilters(
      geodesy.catalog.wfsAttributeFilters,
      geodesy.wfsAttributeFilterValues,
    ) > 0;

  const showExpertFiltersButton = geodesyMode === 'expert';

  return (
    <div className={styles.mapPage}>
      <LeftMenu
        isOpen={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        user={user}
        isAuthenticated={isAuthenticated}
        onNavigate={handleMenuNavigate}
        hasNews={currentNews.length > 0}
      />

      <div className={styles.mapContainer}>
        <div ref={mapElementRef} className={styles.mapTarget} />

        <div className={styles.mapOverlays}>
          <GdpNewsBanners items={newsItems} onDismiss={dismissNews} />

          <button
            type="button"
            className={`${styles.mapFab} ${styles.menuFab}`}
            onClick={handleOpenMenu}
            aria-label="Menu"
          >
            <IconBurger className={styles.mapFabIcon} aria-hidden />
          </button>

          <div className={styles.mapFabStack}>
            {showExpertFiltersButton ? (
              <button
                type="button"
                className={`${styles.mapFab} ${activeMapPanel === 'filters' || hasActiveFilters ? styles.mapFabActive : ''}`}
                aria-label="Filtres d'affichage des points"
                disabled={!isMapReady}
                onClick={() => handleToggleMapPanel('filters')}
              >
                <IconFilter className={styles.mapFabIcon} aria-hidden />
              </button>
            ) : null}
            <button
              type="button"
              className={`${styles.mapFab} ${activeMapPanel === 'layers' ? styles.mapFabActive : ''}`}
              aria-label="Couches"
              disabled={!isMapReady}
              onClick={() => handleToggleMapPanel('layers')}
            >
              <IconLayers className={styles.mapFabIcon} aria-hidden />
            </button>
            <button
              ref={legendFabRef}
              type="button"
              className={`${styles.mapFab} ${isLegendOpen ? styles.mapFabActive : ''}`}
              aria-label="Légende"
              onClick={() => handleToggleMapPanel('legend')}
            >
              <IconLegend className={styles.mapFabIcon} aria-hidden />
            </button>
            {IS_WEB_PLATFORM ? (
              <button
                type="button"
                className={`${styles.mapFab} ${styles.mapFabWithBadge} ${isPdfCartOpen ? styles.mapFabActive : ''}`}
                aria-label={
                  pdfCart.count > 0
                    ? `Panier PDF, ${pdfCart.count} repère${pdfCart.count > 1 ? 's' : ''}`
                    : 'Panier PDF'
                }
                onClick={() => handleToggleMapPanel('pdfCart')}
              >
                <IconDownload className={styles.mapFabIcon} aria-hidden />
                {pdfCart.count > 0 ? (
                  <span className={styles.mapFabBadge} aria-hidden>
                    {pdfCart.count > 99 ? '99+' : pdfCart.count}
                  </span>
                ) : null}
              </button>
            ) : null}
          </div>

          {!isMapReady && (
            <div className={styles.loadingOverlay}>
              <Loading label="Chargement de la carte…" />
            </div>
          )}

          {IS_WEB_PLATFORM && isPdfCartAreaSelectLoading ? (
            <div className={styles.pdfCartAreaSelectLoadingOverlay} aria-live="polite">
              <Loading size="small" label="Repères en cours de chargement…" />
            </div>
          ) : null}

          {isMapReady && GDP_GEODESY_SHOW_WFS_LOADING_INDICATOR && geodesyWfsLoading.isLoading && (
            <div className={styles.wfsLoadingBadge} aria-live="polite">
              <Loading size="small" className={styles.wfsLoadingSpinner} />
              <span>
                Chargement des points…{' '}
                {(geodesyWfsLoading.elapsedMs / 1000).toFixed(1).replace('.', ',')} s
              </span>
            </div>
          )}

          <button
            type="button"
            className={`${styles.mapFab} ${styles.compassFab} ${isMapRotated ? '' : styles.compassFabHidden}`}
            aria-label="Réorienter la carte vers le Nord"
            aria-hidden={!isMapRotated}
            tabIndex={isMapRotated ? undefined : -1}
            disabled={!isMapReady}
            onClick={() => resetRotation()}
          >
            <IconCompass
              className={styles.compassIcon}
              style={{ transform: `rotate(${rotation}rad)` }}
              aria-hidden
            />
          </button>

          <button
            type="button"
            className={[
              styles.mapFab,
              styles.geolocationFab,
              userFollowingMode === 'locked' ? styles.mapFabLocked : '',
              userFollowingMode === 'following' ? styles.mapFabActive : '',
            ]
              .filter(Boolean)
              .join(' ')}
            aria-label={
              userFollowingMode === 'locked'
                ? 'Géolocalisation verrouillée avec recentrage (clic pour désactiver)'
                : userFollowingMode === 'following'
                  ? 'Suivi de position actif (clic pour verrouiller avec recentrage)'
                  : 'Activer la géolocalisation'
            }
            disabled={!isMapReady || (isLocating && userFollowingMode === 'none')}
            onClick={handleGeolocationButtonClick}
          >
            {isLocating ? (
              <Loading size="small" className={styles.geolocationLoading} />
            ) : (
              <IconGeolocation className={styles.geolocationIcon} aria-hidden />
            )}
          </button>
        </div>

        <div className={styles.mapChrome}>
          <MapBottomSheet
            map={map}
            selectedPoint={pendingAction}
            canReportPoint={canReportPoint}
            userFollowingMode={userFollowingMode}
            reportDisabledReason={reportDisabledReason}
            onClosePoint={mapClick.closeActionSheet}
            onReportPoint={handleReportPoint}
            onTabbarVisibleChange={(visible) => setIsTabbarHiddenByPoint(!visible)}
          />

          {/* Sur `/map/search`, l'écran de recherche affiche sa propre barre d'onglets. */}
          {isTabbarVisible && !isSearchRoute ? (
            <BottomTabbar
              activeTab="carte"
              onTabClick={handleDismissMapPanel}
            />
          ) : null}
        </div>
      </div>

      <MapLayersPanelFlow
        view={layersFlowView}
        onClose={handleDismissMapPanel}
        activeBasemap={activeBasemap}
        onActiveBasemapChange={setActiveBasemap}
        geoservicesVisible={geoservicesVisible}
        onGeoservicesVisibleChange={setGeoservicesVisible}
        geodesyMode={geodesyMode}
        geodesyVisibility={geodesy.visibility}
        onGeodesyVisibilityChange={geodesy.setVisibility}
        onGeodesyToggle={geodesy.toggleLayer}
        geodesyUiLayers={[
          ...geodesy.uiLayers,
          ...geodesy.uiWfsLayers,
          ...geodesy.uiAnnexLayers,
        ]}
        geodesyCatalog={geodesy.catalog}
        geodesyDefaultActive={geodesyDefaultActive}
        geodesyWfsAttributeFilterValues={geodesy.wfsAttributeFilterValues}
        onGeodesyWfsAttributeFilterValuesChange={geodesy.setWfsAttributeFilterValues}
        onClearGeodesyWfsAttributeFilterValues={geodesy.clearWfsAttributeFilterValues}
        reportMapLayers={reportMapLayers}
        onReportMapLayersChange={setReportMapLayers}
        isAuthenticated={isAuthenticated}
      />

      <GeodesyPointReportWizard
        isOpen={reportWizardContext !== null}
        context={reportWizardContext}
        onClose={() => setReportWizardContext(null)}
      />

      <MapLegendPanel
        isOpen={isLegendOpen}
        onClose={handleDismissMapPanel}
        maxExpandedHeight={legendMaxSheetHeight}
      />

      {IS_WEB_PLATFORM ? (
        <WebPdfCartPanel
          isOpen={isPdfCartOpen}
          onClose={handleDismissMapPanel}
          onSelectEntry={handleSelectPdfCartEntry}
        />
      ) : null}

      <MyAccountPage
        isOpen={activeOverlay === '/my-account'}
        onClose={() => setActiveOverlay(null)}
      />
      <LogoutPage
        isOpen={activeOverlay === '/logout'}
        onClose={() => setActiveOverlay(null)}
        onLogout={logout}
      />
      <SettingsPage
        isOpen={activeOverlay === '/settings'}
        onClose={() => setActiveOverlay(null)}
      />
      <CommunityPage
        isOpen={activeOverlay === '/community'}
        onClose={() => setActiveOverlay(null)}
      />
      <HelpPage
        isOpen={activeOverlay === '/help'}
        onClose={() => setActiveOverlay(null)}
        newsItems={currentNews}
        isNewsLoading={isNewsLoading}
      />
      <AboutPage isOpen={activeOverlay === '/about'} onClose={() => setActiveOverlay(null)} />

      <Outlet context={mapOutletContext} />
    </div>
  );
}
