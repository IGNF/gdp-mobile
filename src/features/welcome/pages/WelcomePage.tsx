import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { ONBOARDING_STEPS } from '@/features/welcome/constants/onboardingSteps';
import { useFirstRun } from '@/features/welcome/hooks/useFirstRun';
import { trackOnboardingSkipped, trackOnboardingStep } from '@/infra/analytics/matomo';
import { Button } from '@/shared/ui/Button';
import { config } from '@/shared/config/env';

import styles from './WelcomePage.module.css';

export function WelcomePage() {
  const navigate = useNavigate();
  const { isFirstRun, markAsSeen } = useFirstRun();
  const [stepIndex, setStepIndex] = useState(0);
  const nextRoute = config.authRequired ? '/login' : '/map';

  useEffect(() => {
    if (isFirstRun === false) {
      navigate(nextRoute, { replace: true });
    }
  }, [isFirstRun, navigate, nextRoute]);

  // Étape 1 = page vue de la route `/welcome` ; les suivantes en pages vues virtuelles (entonnoir).
  useEffect(() => {
    if (isFirstRun && stepIndex > 0) {
      trackOnboardingStep(stepIndex + 1);
    }
  }, [isFirstRun, stepIndex]);

  if (isFirstRun === false) {
    return null;
  }

  const step = ONBOARDING_STEPS[stepIndex];
  const isLastStep = stepIndex === ONBOARDING_STEPS.length - 1;

  const finish = () => {
    markAsSeen();
    navigate(nextRoute);
  };

  const skip = () => {
    trackOnboardingSkipped(stepIndex + 1);
    finish();
  };

  const handleNext = () => {
    if (isLastStep) {
      finish();
      return;
    }
    setStepIndex((prev) => prev + 1);
  };

  return (
    <div className={styles.container}>
      <div className={styles.content}>
        <div className={styles.main} aria-live="polite">
          <img
            src={step.illustration}
            alt=""
            width={230}
            height={230}
            className={styles.illustration}
          />
          <h1 className={styles.title}>{step.title}</h1>
          <p className={styles.description}>{step.description}</p>

          <div className={styles.dots} role="tablist" aria-label="Progression">
            {ONBOARDING_STEPS.map((_, index) => (
              <span
                key={index}
                className={`${styles.dot} ${index === stepIndex ? styles.dotActive : ''}`}
                aria-current={index === stepIndex ? 'step' : undefined}
              />
            ))}
          </div>
        </div>

        <div className={styles.footer}>
          {isLastStep ? (
            <Button fullWidth className={styles.startButton} onClick={finish}>
              Commencer
            </Button>
          ) : (
            <>
              <Button
                className={`${styles.footerButton} ${styles.footerOutline}`}
                variant="outline"
                onClick={skip}
              >
                Ignorer
              </Button>
              <Button className={styles.footerButton} onClick={handleNext}>
                Suivant
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
