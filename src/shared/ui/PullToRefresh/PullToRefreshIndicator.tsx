import IconReset from '@/shared/assets/icons/icon-reset.svg?react';
import { joinCSSClassNames } from '@/shared/utils/join';

import { PULL_TO_REFRESH_THRESHOLD_PX, type PullToRefreshState } from './usePullToRefresh';
import styles from './PullToRefreshIndicator.module.css';

export interface PullToRefreshIndicatorProps {
  state: PullToRefreshState;
}

/**
 * Pastille qui descend du haut du conteneur pendant le geste « tirer pour actualiser ».
 * À placer comme enfant du conteneur passé à `usePullToRefresh`, qui doit porter
 * `pullToRefreshContainerClassName` (positionnement + blocage du rebond natif).
 */
export function PullToRefreshIndicator({ state }: PullToRefreshIndicatorProps) {
  const { pullDistance, isPulling, isRefreshing } = state;
  const progress = Math.min(1, pullDistance / PULL_TO_REFRESH_THRESHOLD_PX);
  const isArmed = progress >= 1;

  return (
    <div
      className={joinCSSClassNames(styles.indicator, !isPulling && styles.settling)}
      style={{ transform: `translate(-50%, calc(${pullDistance}px - 100%))`, opacity: progress }}
      role="status"
      aria-live="polite"
    >
      <IconReset
        className={joinCSSClassNames(
          styles.icon,
          isArmed && styles.armed,
          isRefreshing && styles.spinning,
        )}
        style={isRefreshing ? undefined : { transform: `rotate(${progress * 270}deg)` }}
        aria-hidden
      />
      <span className={styles.srOnly}>{isRefreshing ? 'Actualisation…' : ''}</span>
    </div>
  );
}
