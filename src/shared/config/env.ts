const env = import.meta.env;

type Environment = 'production' | 'qualification';

/** Environnement remonté à Matomo (dimension 4) : `npm run dev` se distingue des builds. */
type MatomoEnvironment = Environment | 'développement';

interface OAuthConfig {
  clientId: string;
  ssoBaseUrl: string;
  baseUrl: string;
  androidRedirectUri: string;
  iosRedirectUri: string;
  webRedirectUri: string;
}

interface Config {
  environment: Environment;
  api: { baseUrl: string };
  oAuth: OAuthConfig;
  isQualification: boolean;
  authRequired: boolean;
  geodesy: {
    geoportailScanApiKey: string;
  };
  report: {
    communityId: string;
    displayThemes: string[];
    submissionTheme: string;
  };
  news: {
    feedUrl: string;
  };
  matomo: {
    url: string;
    siteId: string;
    enabled: boolean;
    environment: MatomoEnvironment;
  };
}

const useQualification = env.VITE_USE_QUALIF === 'true';

function trimEnv(value: string | undefined): string {
  return (value ?? '').trim().replace(/^["']|["']$/g, '');
}

function normalizeUrl(value: string): string {
  return trimEnv(value).replace(/\/+$/, '');
}

export const config: Config = {
  environment: useQualification ? 'qualification' : 'production',
  isQualification: useQualification,
  authRequired: env.VITE_AUTH_REQUIRED === 'true',
  api: {
    baseUrl: (() => {
      const base =
        trimEnv(env.VITE_BASE_API_URL) || 'https://espacecollaboratif.ign.fr/gcms/api/';
      const normalized = base.replace(/\/+$/, '');
      return `${normalized}/`;
    })(),
  },
  oAuth: (() => {
    const ssoBaseUrl = normalizeUrl(env.VITE_OAUTH_BASE_URL || '');
    return {
      clientId: trimEnv(env.VITE_OAUTH_CLIENT_ID),
      ssoBaseUrl,
      baseUrl: ssoBaseUrl,
      androidRedirectUri: trimEnv(env.VITE_OAUTH_ANDROID_REDIRECT_URI) || 'fr.ign.canex://auth/callback',
      iosRedirectUri: trimEnv(env.VITE_OAUTH_IOS_REDIRECT_URI) || 'fr.ign.canex://auth/callback',
      webRedirectUri: trimEnv(env.VITE_OAUTH_WEB_REDIRECT_URI) || 'http://localhost:5173/auth/callback',
    };
  })(),
  geodesy: {
    geoportailScanApiKey: trimEnv(env.VITE_GEOPORTAIL_SCAN_API_KEY) || 'ign_scan_ws',
  },
  report: {
    communityId: trimEnv(env.VITE_GDP_REPORT_COMMUNITY_ID),
    displayThemes: trimEnv(env.VITE_GDP_REPORT_DISPLAY_THEMES)
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t.length > 0) || ['gdp-tools'],
    submissionTheme: trimEnv(env.VITE_GDP_REPORT_SUBMISSION_THEME) || 'gdp-tools',
  },
  news: {
    feedUrl:
      env.VITE_GDP_NEWS_URL === undefined
        ? 'https://fiches-geodesie.ign.fr/checkinfo-gdp.json'
        : trimEnv(env.VITE_GDP_NEWS_URL),
  },
  matomo: (() => {
    const urlFromEnv = trimEnv(env.VITE_MATOMO_URL);
    const siteIdFromEnv = trimEnv(env.VITE_MATOMO_SITE_ID);
    const url = urlFromEnv || normalizeUrl('https://matomo.ign.fr');
    const siteId = siteIdFromEnv || '19';

    return {
      url,
      siteId,
      enabled: url.length > 0 && siteId.length > 0,
      environment: env.DEV ? 'développement' : useQualification ? 'qualification' : 'production',
    };
  })(),
};
