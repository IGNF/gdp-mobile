import type { BuildGeodesyPointDisplayOptions, GeodesyPointReportContext } from '@ign/gdp-tools';
import { useGeodesyMapClick } from '@ign/gdp-tools/react';
import type { UseGeodesyMapClickOptions } from '@ign/gdp-tools/react';
import type { Coordinate } from 'ol/coordinate';
import type Map from 'ol/Map';
import { useCallback, useEffect, useMemo, useRef } from 'react';

import { resolvePointFicheVariant } from '@/features/map/components/MapBottomSheet/pointFiche/resolvePointFicheVariant';
import type { GeodesyPointDisplay } from '@/features/map/utils/geodesyReportContext';
import { GDP_GEODESY_POINT_DISPLAY_OPTIONS } from '@/features/map/utils/geodesyReportContext';
import { trackPointFicheOpen } from '@/infra/analytics/matomo';

/**
 * Zone cliquable autour des points géodésiques (WFS / annexes) : défaut gdp-tools (5 px) + 10 %.
 * Constante de module : `query` fait partie des dépendances de l'effet de `useGeodesyMapClick`.
 */
const GEODESY_CLICK_HIT_TOLERANCE_PX = 5.5;

const GEODESY_CLICK_QUERY_OPTIONS: UseGeodesyMapClickOptions['query'] = {
  wfs: { hitTolerance: GEODESY_CLICK_HIT_TOLERANCE_PX },
  annex: { hitTolerance: GEODESY_CLICK_HIT_TOLERANCE_PX },
};

export type MapGeodesyClickAction = {
  kind: 'geodesy';
  point: GeodesyPointDisplay;
  reportContext: GeodesyPointReportContext;
};

export interface UseMapGeodesyClickOptions extends BuildGeodesyPointDisplayOptions {
  enabled?: boolean;
  isMapReady?: boolean;
}

export function useMapGeodesyClick(map: Map | null, options: UseMapGeodesyClickOptions) {
  const { enabled = true, isMapReady = false, attributeCatalog, pictoUrlMaps } = options;

  const { pendingClick, clearPendingClick, openAtCoordinate } = useGeodesyMapClick(map, {
    enabled,
    isMapReady,
    attributeCatalog,
    externalUrlSource: GDP_GEODESY_POINT_DISPLAY_OPTIONS.externalUrlSource,
    pictoUrlMaps,
    query: GEODESY_CLICK_QUERY_OPTIONS,
  });

  const pendingAction = useMemo<MapGeodesyClickAction | null>(() => {
    if (!pendingClick || pendingClick.kind !== 'geodesy') {
      return null;
    }

    return {
      kind: 'geodesy',
      point: pendingClick.display,
      reportContext: pendingClick.reportContext,
    };
  }, [pendingClick]);

  // Mémorise le point actuellement affiché pour permettre un clic-bascule : recliquer sur le
  // même repère referme la fiche au lieu de la rouvrir à l'identique (le clic carte "ne fait
  // rien" sinon, faute de zone vide à cliquer sur une carte dense en points géodésiques).
  const openPointKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!pendingAction) {
      openPointKeyRef.current = null;
      return;
    }

    const pointKey = [
      pendingAction.reportContext.layerId ?? '',
      pendingAction.reportContext.geodesyId ?? '',
      pendingAction.point.title,
      pendingAction.point.longitude,
      pendingAction.point.latitude,
    ].join(':');

    if (pointKey === openPointKeyRef.current) {
      openPointKeyRef.current = null;
      clearPendingClick();
      return;
    }

    openPointKeyRef.current = pointKey;

    trackPointFicheOpen(resolvePointFicheVariant(pendingAction));
  }, [pendingAction, clearPendingClick]);

  const closeActionSheet = useCallback(() => {
    openPointKeyRef.current = null;
    clearPendingClick();
  }, [clearPendingClick]);

  /** Ouvre la fiche géodésique à une coordonnée connue, sans clic réel (ex. depuis un signalement). */
  const openPointAtCoordinate = useCallback(
    (coordinate: Coordinate) => {
      openPointKeyRef.current = null;
      return openAtCoordinate(coordinate);
    },
    [openAtCoordinate],
  );

  return {
    pendingAction,
    closeActionSheet,
    openPointAtCoordinate,
  };
}
