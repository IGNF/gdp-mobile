import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

import type { LeftMenuOverlayRoute } from '@/app/components/LeftMenu';
import {
  trackLogout,
  trackMapPanelOpen,
  trackMenuItemOpen,
  trackPageView,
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
  /** Fiche point ou wizard de signalement affiché (écrans suivis en pages vues virtuelles). */
  isVirtualScreenOpen: boolean;
}

export function useMapPageMatomoTracking({
  activeOverlay,
  isLegendOpen,
  isLayersPanelOpen,
  isPdfCartOpen,
  isVirtualScreenOpen,
}: UseMapPageMatomoTrackingOptions): void {
  const { pathname } = useLocation();

  // Fermeture de la fiche / du wizard : renvoyer la page vue de la route réelle, sinon Matomo
  // attribue à la fiche tout le temps passé ensuite sur la carte. Sans effet si la route est
  // déjà la dernière page vue (montage initial).
  useEffect(() => {
    if (!isVirtualScreenOpen) {
      trackPageView(pathname);
    }
  }, [isVirtualScreenOpen, pathname]);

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
