import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { withGeodesyPointReportPosition } from '@ign/gdp-tools';

import type { GeodesyPointReportMapContext } from '@/domain/report/geodesyPointMapContext';
import type { LocalReportDraft } from '@/domain/report/localReportDraft';
import { useBottomSheetSnap } from '@/features/map/hooks/useBottomSheetSnap';
import {
  resolveCommuneLabel,
  resolveVoieSuivieLabel,
} from '@/features/map/components/MapBottomSheet/pointFiche/pointFicheUtils';
import { resolvePointVariantFromReportContext } from '@/features/map/components/MapBottomSheet/pointFiche/resolvePointFicheVariant';
import {
  ReportWizardStepConformity,
  ReportWizardStepNonConformReason,
  ReportWizardStepMedia,
  ReportWizardStepSummary,
  ReportWizardStepConfirmation,
  WizardStepHeader,
  type NonConformReason,
} from '@/features/report/components/GeodesyPointReportWizard';
import { useGeodesyPointReportForm } from '@/features/report/hooks/useGeodesyPointReportForm';
import { useSubmitGeodesyPointReport } from '@/features/report/hooks/useSubmitGeodesyPointReport';
import { buildLocalReportDraft } from '@/features/report/utils/localReportDraft';
import {
  buildGdpWizardComment,
  buildGdpWizardThemeFormAttributes,
} from '@/features/report/utils/gdpWizardThemeAttributes';
import { buildGeodesyPointReportThemeAttributesForSubmit } from '@/features/report/utils/geodesyReportTheme';
import {
  trackReportDraftSaved,
  trackReportWizardStep,
  type ReportWizardTrackingStep,
} from '@/infra/analytics/matomo';
import { deleteLocalReportDraft, saveLocalReportDraft } from '@/infra/storage/localReportDraftsStore';
import { Button } from '@/shared/ui/Button';
import IconClose from '@/shared/assets/icons/icon-close.svg?react';

import styles from './GeodesyPointReportWizard.module.css';

function getSafeAreaTopPx(): number {
  if (typeof window === 'undefined') {
    return 0;
  }

  const parsed = parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue('--safe-top'),
  );
  return Number.isFinite(parsed) ? parsed : 0;
}

function getWizardSnapHeights(viewportHeight: number, safeAreaTop: number): readonly number[] {
  const maxHeight = Math.max(360, viewportHeight - Math.max(12, safeAreaTop));

  return [
    Math.min(Math.round(viewportHeight * 0.62), maxHeight),
    Math.min(Math.round(viewportHeight * 0.8), maxHeight),
    maxHeight,
  ];
}

export interface GeodesyPointReportWizardProps {
  isOpen: boolean;
  context: GeodesyPointReportMapContext | null;
  onClose: () => void;
}

interface GeodesyPointReportWizardContentProps {
  isOpen: boolean;
  context: GeodesyPointReportMapContext;
  onClose: () => void;
}

function GeodesyPointReportWizardContent({ isOpen, context, onClose }: GeodesyPointReportWizardContentProps) {
  const { reportContext } = context;
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [isConform, setIsConform] = useState<boolean | null>(null);
  const [nonConformReasons, setNonConformReasons] = useState<NonConformReason[]>([]);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [savedDraft, setSavedDraft] = useState<LocalReportDraft | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const { submitGeodesyPointReport, isSubmitting } = useSubmitGeodesyPointReport();
  const totalSteps = isConform === false ? 4 : 3;
  const mediaStep = isConform === false ? 2 : 1;
  const summaryStep = isConform === false ? 3 : 2;
  const confirmationStep = summaryStep + 1;
  const trackingStep: ReportWizardTrackingStep =
    step === 0
      ? 'conformity'
      : isConform === false && step === 1
        ? 'reason'
        : step === mediaStep
          ? 'media'
          : step === summaryStep
            ? 'summary'
            : 'confirmation';

  // Page vue virtuelle par étape affichée : fil de navigation et entonnoir dans Matomo.
  useEffect(() => {
    if (isOpen) {
      trackReportWizardStep(trackingStep);
    }
  }, [isOpen, trackingStep]);

  const form = useGeodesyPointReportForm({
    reportContext,
    initialComment: '',
  });

  const positionedContext = useMemo(
    () =>
      withGeodesyPointReportPosition(reportContext, {
        longitude: form.longitude,
        latitude: form.latitude,
      }),
    [form.latitude, form.longitude, reportContext],
  );

  const wizardThemeAttributes = useMemo(
    () =>
      buildGdpWizardThemeFormAttributes({
        isConform: isConform === true,
        nonConformReasons,
        extraThemeAttributes: form.normalizedThemeAttributes,
        positionModified: form.canResetPosition,
      }),
    [form.canResetPosition, form.normalizedThemeAttributes, isConform, nonConformReasons],
  );

  const handleSaveDraftAndContinue = useCallback(async () => {
    if (isSavingDraft) {
      return;
    }

    setIsSavingDraft(true);
    try {
      const comment = buildGdpWizardComment(form.comment, nonConformReasons);
      const themeAttributes = buildGeodesyPointReportThemeAttributesForSubmit(
        positionedContext,
        form.theme,
        wizardThemeAttributes,
      );
      const draft = await buildLocalReportDraft({
        reportContext: positionedContext,
        isConform: isConform === true,
        nonConformReasons,
        comment,
        longitude: form.longitude,
        latitude: form.latitude,
        originalPosition: form.initialPosition,
        positionModified: form.canResetPosition,
        photos: form.photos,
        themeAttributes,
      });
      await saveLocalReportDraft(draft);
      trackReportDraftSaved(isConform === true, form.photos.length);
      setSavedDraft(draft);
      setStep(confirmationStep);
    } finally {
      setIsSavingDraft(false);
    }
  }, [
    confirmationStep,
    form.canResetPosition,
    form.comment,
    form.initialPosition,
    form.latitude,
    form.longitude,
    form.photos,
    form.theme,
    isConform,
    isSavingDraft,
    nonConformReasons,
    positionedContext,
    wizardThemeAttributes,
  ]);

  const handleSendNow = useCallback(async () => {
    if (isSubmitting) {
      return;
    }

    setSubmitError(null);
    const comment = buildGdpWizardComment(form.comment, nonConformReasons);
    let lastError: string | null = null;
    const result = await submitGeodesyPointReport(
      positionedContext,
      comment,
      form.photos,
      wizardThemeAttributes,
      {
        tracking: { source: 'Carte', isConform: isConform === true },
        onError: (error) => {
          lastError = error.message;
        },
      },
    );

    if (result && savedDraft) {
      // Envoi complet : le brouillon disparaît ; photos non jointes : on le garde avec son `serverId`.
      if (lastError) {
        await saveLocalReportDraft({ ...savedDraft, serverId: result.serverId });
      } else {
        await deleteLocalReportDraft(savedDraft.id);
      }
    }

    if (result && !lastError) {
      onClose();
      navigate('/reports');
      return;
    }

    setSubmitError(lastError ?? 'Impossible d’envoyer le signalement pour le moment.');
  }, [
    form.comment,
    form.photos,
    isConform,
    isSubmitting,
    navigate,
    nonConformReasons,
    onClose,
    positionedContext,
    savedDraft,
    submitGeodesyPointReport,
    wizardThemeAttributes,
  ]);

  const handleCloseAndViewReports = useCallback(() => {
    onClose();
    navigate('/reports');
  }, [navigate, onClose]);

  const [viewportHeight, setViewportHeight] = useState(() => window.innerHeight);
  const [safeAreaTop, setSafeAreaTop] = useState(() => getSafeAreaTopPx());
  const [isVisible, setIsVisible] = useState(false);
  const [shouldRender, setShouldRender] = useState(isOpen);
  const sheetRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const handleResize = () => {
      setViewportHeight(window.innerHeight);
      setSafeAreaTop(getSafeAreaTopPx());
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const snapHeights = useMemo(
    () => getWizardSnapHeights(viewportHeight, safeAreaTop),
    [viewportHeight, safeAreaTop],
  );

  const { currentHeight, dragHandleProps } = useBottomSheetSnap({
    snapHeights,
    // Ouverture au 2e cran (80 % de la hauteur d'écran) ; le 1er cran (62 %) reste accessible au glisser.
    initialIndex: 1,
    enabled: isOpen,
  });

  if (isOpen && !shouldRender) {
    setShouldRender(true);
  }
  if (!isOpen && isVisible) {
    setIsVisible(false);
  }

  useEffect(() => {
    if (isOpen) {
      const timer = window.setTimeout(() => setIsVisible(true), 20);
      return () => window.clearTimeout(timer);
    }

    const timer = window.setTimeout(() => setShouldRender(false), 300);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  // Réinitialise le formulaire à l'ouverture (transition false → true), pendant le rendu
  // plutôt que dans un effet : pas de resynchronisation avec un système externe ici, juste
  // une remise à zéro déclenchée par le changement de `isOpen`. État (pas ref) pour mémoriser
  // la valeur précédente : les refs ne se lisent/modifient pas pendant le rendu.
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) {
      setStep(0);
      setIsConform(null);
      setNonConformReasons([]);
      setSavedDraft(null);
      setSubmitError(null);
    }
  }

  if (!shouldRender) {
    return null;
  }

  const content = (
    <>
      <button
        type="button"
        className={`${styles.backdrop} ${isVisible ? styles.backdropVisible : ''}`}
        onClick={onClose}
        aria-label="Fermer"
      />
      <section
        ref={sheetRef}
        className={`${styles.sheet} ${isVisible ? styles.sheetVisible : ''}`}
        style={{ height: `${currentHeight}px` }}
        role="dialog"
        aria-modal="true"
        aria-label="Signaler un point"
      >
        <div className={styles.dragZone} {...dragHandleProps}>
          <div className={styles.handleRow}>
            <div className={styles.handleSpacer} aria-hidden />
            <div className={styles.handleArea} aria-hidden>
              <span className={styles.handle} />
            </div>
            <button
              type="button"
              className={styles.closeButton}
              onClick={onClose}
              onPointerDown={(event) => event.stopPropagation()}
              aria-label="Fermer"
            >
              <IconClose className={styles.closeIcon} aria-hidden />
            </button>
          </div>
          {step === confirmationStep ? null : (
            <WizardStepHeader
              pointId={reportContext.geodesyId ?? reportContext.title}
              step={step + 1}
              totalSteps={totalSteps}
            />
          )}
        </div>

        <div className={styles.body} data-scroll-root="true">
          {step === 0 ? (
            <ReportWizardStepConformity isConform={isConform} onChange={setIsConform} />
          ) : isConform === false && step === 1 ? (
            <ReportWizardStepNonConformReason
              reasons={nonConformReasons}
              onChange={setNonConformReasons}
              allowPositionReason={resolvePointVariantFromReportContext(reportContext) === 'nivellement'}
            />
          ) : step === mediaStep ? (
            <ReportWizardStepMedia form={form} />
          ) : step === summaryStep ? (
            <ReportWizardStepSummary
              isConform={isConform === true}
              mediaStep={mediaStep}
              form={form}
              address={
                resolveVoieSuivieLabel(reportContext.properties) ?? resolveCommuneLabel(reportContext.properties)
              }
              onEditStep={(targetStep) => setStep(targetStep)}
            />
          ) : step === confirmationStep ? (
            <ReportWizardStepConfirmation
              onSendLater={handleCloseAndViewReports}
              onSendNow={() => {
                void handleSendNow();
              }}
              isSubmitting={isSubmitting}
              submitError={submitError}
            />
          ) : (
            <p className="debug-banner">DOING — Écran en cours de reconstruction</p>
          )}
        </div>

        <div className={styles.footer} hidden={step === confirmationStep}>
          {step === 0 ? (
            <Button type="button" fullWidth disabled={isConform === null} onClick={() => setStep(1)}>
              Suivant
            </Button>
          ) : isConform === false && step === 1 ? (
            <div className={styles.footerRow}>
              <Button type="button" variant="outline" fullWidth onClick={() => setStep(0)}>
                Retour
              </Button>
              <Button
                type="button"
                fullWidth
                disabled={nonConformReasons.length === 0}
                onClick={() => setStep(mediaStep)}
              >
                Suivant
              </Button>
            </div>
          ) : step === mediaStep ? (
            <div className={styles.footerRow}>
              <Button
                type="button"
                variant="outline"
                fullWidth
                onClick={() => setStep(isConform === false ? 1 : 0)}
              >
                Retour
              </Button>
              <Button
                type="button"
                fullWidth
                onClick={() => {
                  if (form.validatePhoto()) {
                    setStep(summaryStep);
                  }
                }}
              >
                Suivant
              </Button>
            </div>
          ) : step === summaryStep ? (
            <div className={styles.footerRow}>
              <Button type="button" variant="outline" fullWidth onClick={() => setStep(mediaStep)}>
                Retour
              </Button>
              <Button
                type="button"
                fullWidth
                loading={isSavingDraft}
                onClick={() => {
                  void handleSaveDraftAndContinue();
                }}
              >
                Suivant
              </Button>
            </div>
          ) : null}
        </div>
      </section>
    </>
  );

  return createPortal(content, document.body);
}

export function GeodesyPointReportWizard({ isOpen, context, onClose }: GeodesyPointReportWizardProps) {
  const [stickyContext, setStickyContext] = useState<GeodesyPointReportMapContext | null>(context);

  // Garde le dernier contexte non nul (le point reste affiché pendant la fermeture animée
  // du panneau, après que `context` soit déjà repassé à `null`) — état dérivé du rendu, pas
  // de resynchronisation avec un système externe.
  if (context && context !== stickyContext) {
    setStickyContext(context);
  }

  if (!stickyContext) {
    return null;
  }

  return (
    <GeodesyPointReportWizardContent
      key={stickyContext.reportContext.geodesyId ?? stickyContext.reportContext.title}
      isOpen={isOpen}
      context={stickyContext}
      onClose={onClose}
    />
  );
}
