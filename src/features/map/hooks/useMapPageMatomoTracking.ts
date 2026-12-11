import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

import type { LeftMenuOverlayRoute } from '@/app/components/LeftMenu';
import {
  trackLogout,
  trackMapPanelOpen,
  trackMenuItemOpen,
  trackMenuPageView,
  trackPageView,
  trackPdfCartPanelOpen,
} from '@/infra/analytics/matomo';

/** Libellé Matomo et slug de page vue virtuelle (`/menu/<slug>`) de chaque rubrique. */
const MENU_OVERLAYS: Record<LeftMenuOverlayRoute, { label: string; slug: string }> = {
  '/my-account': { label: 'Mon compte', slug: 'mon-compte' },
  '/settings': { label: 'Paramètres', slug: 'parametres' },
  '/community': { label: 'Communauté', slug: 'communaute' },
  '/help': { label: 'Aide', slug: 'aide' },
  '/about': { label: 'À propos', slug: 'a-propos' },
  '/logout': { label: 'Déconnexion', slug: 'deconnexion' },
};

interface UseMapPageMatomoTrackingOptions {
  activeOverlay: LeftMenuOverlayRoute | null;
  isLegendOpen: boolean;
  isLayersPanelOpen: boolean;
  isPdfCartOpen: boolean;
  /** Fiche point, wizard de signalement ou rubrique du menu affichés (pages vues virtuelles). */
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

  // Fermeture de la fiche / du wizard / d’une rubrique du menu : renvoyer la page vue de la route réelle, sinon Matomo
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

    const { label, slug } = MENU_OVERLAYS[activeOverlay];
    trackMenuPageView(slug, label);

    if (activeOverlay === '/logout') {
      trackLogout();
      return;
    }

    trackMenuItemOpen(label);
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
