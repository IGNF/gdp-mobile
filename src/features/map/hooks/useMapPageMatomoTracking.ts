import { useEffect } from 'react';

import type { LeftMenuOverlayRoute } from '@/app/components/LeftMenu';
import {
  trackLogout,
  trackMapPanelOpen,
  trackMenuItemOpen,
  trackPdfCartPanelOpen,
} from '@/infra/analytics/matomo';

const MENU_OVERLAY_LABELS: Record<Exclude<LeftMenuOverlayRoute, '/logout'>, string> = {
  '/my-account': 'Mon compte',
  '/settings': 'Paramètres',
  '/community': 'Communauté',
  '/help': 'Aide',
  '/about': 'À propos',
};

interface UseMapPageMatomoTrackingOptions {
  activeOverlay: LeftMenuOverlayRoute | null;
  isLegendOpen: boolean;
  isLayersPanelOpen: boolean;
  isPdfCartOpen: boolean;
}

export function useMapPageMatomoTracking({
  activeOverlay,
  isLegendOpen,
  isLayersPanelOpen,
  isPdfCartOpen,
}: UseMapPageMatomoTrackingOptions): void {
  useEffect(() => {
    if (!activeOverlay) {
      return;
    }

    if (activeOverlay === '/logout') {
      trackLogout();
      return;
    }

    trackMenuItemOpen(MENU_OVERLAY_LABELS[activeOverlay]);
  }, [activeOverlay]);

  useEffect(() => {
    if (isLegendOpen) {
      trackMapPanelOpen('Légende');
    }
  }, [isLegendOpen]);

  useEffect(() => {
    if (isLayersPanelOpen) {
      trackMapPanelOpen('Couches');
    }
  }, [isLayersPanelOpen]);

  useEffect(() => {
    if (isPdfCartOpen) {
      trackPdfCartPanelOpen();
    }
  }, [isPdfCartOpen]);
}
