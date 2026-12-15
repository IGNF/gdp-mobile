import {
  GEODESY_POINT_REPORT_PHOTO_SLOTS,
  isGeodesyPointReportPositionEditable,
  type GeodesyPointReportContext,
} from '@ign/gdp-tools';
import { useCallback, useMemo, useState } from 'react';

import type { ReportPhoto } from '@/domain/report/models';
import { useGeodesyReportTheme } from '@/features/report/hooks/useGeodesyReportTheme';
import {
  buildInitialGeodesyThemeAttributeValues,
  getGeodesyThemeFormAttributes,
} from '@/features/report/utils/geodesyReportTheme';
import { validateThemeAttributeValue } from '@/features/report/utils/communityReportTheme';
import { compressPhotoFile } from '@/features/report/utils/compressPhoto';
import { PHOTO_LOAD_ERROR_MESSAGE, validatePhotoFormat } from '@/features/report/utils/validatePhotoFormat';
import { validatePhotoLandscape } from '@/features/report/utils/validatePhotoLandscape';
import { useLatestRef } from '@/shared/hooks/useLatestRef';

function revokePhotoPreview(photo: ReportPhoto | undefined): void {
  if (photo?.previewUrl) {
    URL.revokeObjectURL(photo.previewUrl);
  }
}

function arePositionsEqual(
  a: { longitude: number; latitude: number },
  b: { longitude: number; latitude: number },
): boolean {
  return (
    Math.abs(a.longitude - b.longitude) < 1e-6 &&
    Math.abs(a.latitude - b.latitude) < 1e-6
  );
}

export interface GeodesyPointReportFormErrors {
  comment?: string;
  photo1?: string;
  themeAttributes?: Record<string, string | undefined>;
}

export interface UseGeodesyPointReportFormOptions {
  reportContext: GeodesyPointReportContext;
  initialComment?: string;
}

export function useGeodesyPointReportForm(options: UseGeodesyPointReportFormOptions) {
  const { reportContext, initialComment = '' } = options;
  const canEditPosition = useMemo(
    () => isGeodesyPointReportPositionEditable(reportContext),
    [reportContext],
  );
  const { theme, isThemeLoaded } = useGeodesyReportTheme();
  const themeFieldDefinitions = useMemo(
    () => getGeodesyThemeFormAttributes(theme, reportContext),
    [theme, reportContext],
  );

  const prefilledThemeAttributes = useMemo(
    () => buildInitialGeodesyThemeAttributeValues(reportContext, theme),
    [reportContext, theme],
  );

  const [comment, setComment] = useState(initialComment);
  const [longitude, setLongitude] = useState(reportContext.longitude);
  const [latitude, setLatitude] = useState(reportContext.latitude);
  const [initialPosition] = useState({
    longitude: reportContext.longitude,
    latitude: reportContext.latitude,
  });
  const [themeAttributes, setThemeAttributesState] = useState(prefilledThemeAttributes);
  const [photo1, setPhoto1] = useState<ReportPhoto | null>(null);
  const [photo2, setPhoto2] = useState<ReportPhoto | null>(null);
  const [isPhotoProcessing, setIsPhotoProcessing] = useState(false);
  const [errors, setErrors] = useState<GeodesyPointReportFormErrors>({});

  const photo1Ref = useLatestRef(photo1);
  const photo2Ref = useLatestRef(photo2);

  // Resynchronise sur le repère cliqué quand il change (préremplissage thème + position),
  // pendant le rendu plutôt que dans un effet — pas de resynchronisation externe ici.
  const [prevPrefilledThemeAttributes, setPrevPrefilledThemeAttributes] = useState(prefilledThemeAttributes);
  if (prevPrefilledThemeAttributes !== prefilledThemeAttributes) {
    setPrevPrefilledThemeAttributes(prefilledThemeAttributes);
    setThemeAttributesState(prefilledThemeAttributes);
  }

  const [prevContextPosition, setPrevContextPosition] = useState({
    longitude: reportContext.longitude,
    latitude: reportContext.latitude,
  });
  if (
    prevContextPosition.longitude !== reportContext.longitude ||
    prevContextPosition.latitude !== reportContext.latitude
  ) {
    setPrevContextPosition({ longitude: reportContext.longitude, latitude: reportContext.latitude });
    setLongitude(reportContext.longitude);
    setLatitude(reportContext.latitude);
  }

  const setPosition = useCallback((position: { longitude: number; latitude: number }) => {
    setLongitude(position.longitude);
    setLatitude(position.latitude);
  }, []);

  const canResetPosition = useMemo(() => {
    if (!canEditPosition) {
      return false;
    }

    return !arePositionsEqual(initialPosition, { longitude, latitude });
  }, [canEditPosition, initialPosition, latitude, longitude]);

  const resetPositionToInitial = useCallback(() => {
    setLongitude(initialPosition.longitude);
    setLatitude(initialPosition.latitude);
  }, [initialPosition.latitude, initialPosition.longitude]);

  const mandatoryPhotoSlot = GEODESY_POINT_REPORT_PHOTO_SLOTS.find((slot) => slot.mandatory);

  const setThemeAttribute = useCallback((name: string, value: string) => {
    setThemeAttributesState((current) => ({ ...current, [name]: value }));
  }, []);

  const setPhotoForRole = useCallback((role: 'photo1' | 'photo2', file: File | null) => {
    const setter = role === 'photo1' ? setPhoto1 : setPhoto2;
    const current = role === 'photo1' ? photo1Ref.current : photo2Ref.current;

    if (!file) {
      revokePhotoPreview(current ?? undefined);
      setter(null);
      if (role === 'photo1') {
        setErrors((currentErrors) => ({ ...currentErrors, photo1: undefined }));
      }
      return;
    }

    setIsPhotoProcessing(true);

    void (async () => {
      try {
        const formatResult = await validatePhotoFormat(file);
        if (!formatResult.valid) {
          if (role === 'photo1') {
            setErrors((currentErrors) => ({ ...currentErrors, photo1: formatResult.message }));
          }
          return;
        }

        const landscapeResult = await validatePhotoLandscape(file);
        if (!landscapeResult.valid) {
          if (role === 'photo1') {
            setErrors((currentErrors) => ({ ...currentErrors, photo1: landscapeResult.message }));
          }
          return;
        }

        const compressedFile = await compressPhotoFile(file);
        revokePhotoPreview(current ?? undefined);
        setter({
          role,
          file: compressedFile,
          previewUrl: URL.createObjectURL(compressedFile),
        });
        if (role === 'photo1') {
          setErrors((currentErrors) => ({ ...currentErrors, photo1: undefined }));
        }
      } catch (error) {
        console.error('Échec du chargement de la photo', error);
        if (role === 'photo1') {
          setErrors((currentErrors) => ({ ...currentErrors, photo1: PHOTO_LOAD_ERROR_MESSAGE }));
        }
      } finally {
        setIsPhotoProcessing(false);
      }
    })();
  }, [photo1Ref, photo2Ref]);

  const validateThemeAttributes = useCallback((): boolean => {
    const themeAttributeErrors: Record<string, string | undefined> = {};

    for (const attribute of themeFieldDefinitions) {
      const value = themeAttributes[attribute.name] ?? '';
      const attributeError = validateThemeAttributeValue(attribute, value);
      if (attributeError) {
        themeAttributeErrors[attribute.name] = attributeError;
      }
    }

    const hasError = Object.values(themeAttributeErrors).some(Boolean);
    setErrors((current) => ({
      ...current,
      themeAttributes: hasError ? themeAttributeErrors : undefined,
    }));
    return !hasError;
  }, [themeAttributes, themeFieldDefinitions]);

  const validatePhoto = useCallback((): boolean => {
    const hasError = mandatoryPhotoSlot?.role === 'photo1' && !photo1;
    setErrors((current) => ({
      ...current,
      photo1: hasError ? 'Photo obligatoire.' : undefined,
    }));
    return !hasError;
  }, [mandatoryPhotoSlot, photo1]);

  const validate = useCallback((): boolean => {
    const isThemeValid = validateThemeAttributes();
    const isPhotoValid = validatePhoto();
    return isThemeValid && isPhotoValid;
  }, [validatePhoto, validateThemeAttributes]);

  const photos = useMemo(
    () => [photo1, photo2].filter((photo): photo is ReportPhoto => photo !== null),
    [photo1, photo2],
  );

  const normalizedThemeAttributes = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(themeAttributes).map(([name, value]) => [name, value.trim()]),
      ),
    [themeAttributes],
  );

  return {
    canEditPosition,
    longitude,
    latitude,
    initialPosition,
    setPosition,
    canResetPosition,
    resetPositionToInitial,
    comment,
    setComment,
    themeAttributes,
    setThemeAttribute,
    themeFieldDefinitions,
    photo1,
    photo2,
    setPhotoForRole,
    isPhotoProcessing,
    photos,
    normalizedThemeAttributes,
    errors,
    validate,
    validateThemeAttributes,
    validatePhoto,
    isThemeConfigured: isThemeLoaded,
    theme,
  };
}

export type UseGeodesyPointReportFormReturn = ReturnType<typeof useGeodesyPointReportForm>;
