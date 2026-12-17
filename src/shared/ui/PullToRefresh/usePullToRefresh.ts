import { useEffect, useRef, useState, type RefObject } from 'react';

import { useLatestRef } from '@/shared/hooks/useLatestRef';

/** Distance (px, après résistance) à dépasser pour déclencher l'actualisation au relâché. */
export const PULL_TO_REFRESH_THRESHOLD_PX = 64;
/** Le geste ne descend pas l'indicateur plus bas que ça. */
const MAX_PULL_PX = 96;
/** Le doigt parcourt 2 px pour 1 px d'indicateur : impression de « tirer » contre un ressort. */
const PULL_RESISTANCE = 0.5;
/** Mouvement minimal avant de décider si le geste est un tirage vertical ou autre chose. */
const GESTURE_SLOP_PX = 6;

export interface UsePullToRefreshOptions {
  /** Appelé au relâché au-delà du seuil. Si une promesse est renvoyée, l'indicateur tourne jusqu'à sa fin. */
  onRefresh: () => void | Promise<unknown>;
  /** Actualisation déjà en cours (ex. lancée par le bouton) : le geste est ignoré. */
  isRefreshing?: boolean;
  disabled?: boolean;
}

export interface PullToRefreshState {
  /** Décalage courant de l'indicateur, en px (0 = caché). */
  pullDistance: number;
  /** Le doigt est encore posé et tire l'indicateur. */
  isPulling: boolean;
  /** Actualisation lancée par le geste, en cours. */
  isRefreshing: boolean;
}

/**
 * « Tirer pour actualiser » sur un conteneur qui défile : quand la liste est tout en haut,
 * glisser vers le bas fait descendre un indicateur ; le relâcher au-delà du seuil appelle
 * `onRefresh`. Écoute les événements tactiles natifs (non passifs) pour pouvoir bloquer le
 * rebond / l'effet de bord de la WebView pendant le geste, ce que React ne permet pas
 * (ses écouteurs `touchmove` sont passifs).
 */
export function usePullToRefresh<T extends HTMLElement>({
  onRefresh,
  isRefreshing = false,
  disabled = false,
}: UsePullToRefreshOptions): { containerRef: RefObject<T | null>; state: PullToRefreshState } {
  const containerRef = useRef<T | null>(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [isPulling, setIsPulling] = useState(false);
  const [isGestureRefreshing, setIsGestureRefreshing] = useState(false);

  const onRefreshRef = useLatestRef(onRefresh);
  const blockedRef = useLatestRef(disabled || isRefreshing || isGestureRefreshing);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) {
      return;
    }

    let start: { x: number; y: number } | null = null;
    let pulling = false;
    let distance = 0;

    const reset = () => {
      start = null;
      pulling = false;
      distance = 0;
    };

    const handleTouchStart = (event: TouchEvent) => {
      reset();
      if (blockedRef.current || event.touches.length !== 1 || element.scrollTop > 0) {
        return;
      }
      const touch = event.touches[0];
      start = { x: touch.clientX, y: touch.clientY };
    };

    const handleTouchMove = (event: TouchEvent) => {
      if (!start) {
        return;
      }
      const touch = event.touches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;

      if (!pulling) {
        if (Math.abs(dx) < GESTURE_SLOP_PX && Math.abs(dy) < GESTURE_SLOP_PX) {
          return;
        }
        // Geste vers le haut, horizontal, ou liste qui a défilé entre-temps : on laisse faire.
        if (dy <= 0 || Math.abs(dx) > Math.abs(dy) || element.scrollTop > 0) {
          start = null;
          return;
        }
        pulling = true;
        setIsPulling(true);
      }

      if (event.cancelable) {
        event.preventDefault();
      }
      distance = Math.min(MAX_PULL_PX, Math.max(0, dy * PULL_RESISTANCE));
      setPullDistance(distance);
    };

    const handleTouchEnd = () => {
      if (!pulling) {
        reset();
        return;
      }
      const shouldRefresh = distance >= PULL_TO_REFRESH_THRESHOLD_PX;
      reset();
      setIsPulling(false);

      if (!shouldRefresh) {
        setPullDistance(0);
        return;
      }

      setPullDistance(PULL_TO_REFRESH_THRESHOLD_PX);
      setIsGestureRefreshing(true);
      void Promise.resolve()
        .then(() => onRefreshRef.current())
        .catch(() => {
          // L'erreur est affichée par l'écran appelant ; ici on se contente de ranger l'indicateur.
        })
        .finally(() => {
          setIsGestureRefreshing(false);
          setPullDistance(0);
        });
    };

    element.addEventListener('touchstart', handleTouchStart, { passive: true });
    element.addEventListener('touchmove', handleTouchMove, { passive: false });
    element.addEventListener('touchend', handleTouchEnd);
    element.addEventListener('touchcancel', handleTouchEnd);

    return () => {
      element.removeEventListener('touchstart', handleTouchStart);
      element.removeEventListener('touchmove', handleTouchMove);
      element.removeEventListener('touchend', handleTouchEnd);
      element.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [blockedRef, onRefreshRef]);

  return {
    containerRef,
    state: { pullDistance, isPulling, isRefreshing: isGestureRefreshing },
  };
}
