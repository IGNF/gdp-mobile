# Géodésie de poche

Application React web-first pour la consultation de points géodésiques et les signalements (`@ign/gdp-tools`).

Gestion du projet (intranet) : [Loop](https://loop.cloud.microsoft/p/eyJ3Ijp7InUiOiJodHRwczovL2lnbmYuc2hhcmVwb2ludC5jb20vP25hdj1jejBsTWtZbVpEMWlJV2gwZUhkWlpHNTZiakJYVlVRMlpsZDNSRlJtVEZCQldVVnVSSE5sVms1RmN5MWxkRUpGVURselRWZDNRWGMxUTJvelZtNVJXbmh2WDJreE9EZFZZMEVtWmowd01VSlFTa1pMTnpKUlExSkNTRWREUzBkSVdrSkxSazB6VEVSVlYwWlhVMHhXSm1NOUptWnNkV2xrUFRFJTNEIiwiciI6ZmFsc2V9LCJwIjp7InUiOiJodHRwczovL2lnbmYuc2hhcmVwb2ludC5jb20vOmZsOi9yL2NvbnRlbnRzdG9yYWdlL0NTUF82MTcwZGM4Ni1mM2Q5LTQ1OWYtOTQwZi1hN2Q2YzAzNGRmMmMvQmlibGlvdGglQzMlQThxdWUlMjBkZSUyMGRvY3VtZW50cy9Mb29wQXBwRGF0YS9TYW5zJTIwdGl0cmUubG9vcD9kPXc4NzQzZjU1OGRhNTA0ZTg3OWIxOTNhY2Y5MjczNzNiYSZjc2Y9MSZ3ZWI9MSZuYXY9Y3owbE1rWmpiMjUwWlc1MGMzUnZjbUZuWlNVeVJrTlRVRjgyTVRjd1pHTTROaTFtTTJRNUxUUTFPV1l0T1RRd1ppMWhOMlEyWXpBek5HUm1NbU1tWkQxaUlXaDBlSGRaWkc1NmJqQlhWVVEyWmxkM1JGUm1URkJCV1VWdVJITmxWazVGY3kxbGRFSkZVRGx6VFZkM1FYYzFRMm96Vm01UlduaHZYMmt4T0RkVlkwRW1aajB3TVVKUVNrWkxOekpaTmxaQ1dVOVZSekpSTlVoS1YwZEtNbG8yU2toSE5EVXlKbU05SlRKR0ptWnNkV2xrUFRFbVlUMU1iMjl3UVhCd0puQTlKVFF3Wm14MWFXUjRKVEpHYkc5dmNDMXdZV2RsTFdOdmJuUmhhVzVsY2laNFBTVTNRaVV5TW5jbE1qSWxNMEVsTWpKVU1GSlVWVWg0Y0ZveU5XMU1iazV2V1ZoS2JHTkhPWEJpYmxGMVdUSTVkR1pIU1doaFNGSTBaREZzYTJKdWNIVk5SbVJXVWtSYWJWWXpaRVZXUjFwTlZVVkdXbEpYTlVWak1sWlhWR3RXZWt4WFZqQlJhMVpSVDFoT1RsWXpaRUprZWxaRVlXcE9WMkpzUm1GbFJ6bG1ZVlJGTkU0eFZtcFJXSGQzVFZWS1VWTnJXa3hPZWtwU1VURktRMU5GWkVSVE1HUkpWMnRLVEZKck1IcFVSVkpXVmpCYVdGVXdlRmNsTWpJbE1rTWxNakpwSlRJeUpUTkJKVEl5Wm1VeU9UTXdPR1l0TWpoaVppMDBOV1U0TFRoallUY3RNelZpTkdSbU5HSTVNVGMzSlRJeUpUZEUiLCJyIjpmYWxzZX0sImkiOnsiaSI6ImZlMjkzMDhmLTI4YmYtNDVlOC04Y2E3LTM1YjRkZjRiOTE3NyJ9fQ).

En cas de blocage : [Dépannage](./docs/DEPANNAGE.md).

## Installation initiale

Prérequis : Node.js ≥ 22.13 (26 recommandé, voir .nvmrc), accès SSH GitHub IGNF (`gdp-tools`, `mobile-core`, `mobile-device`, `collaboratif-client-api`).

Depuis `gdp-mobile/` (dépôt GitHub) :

```bash
cp .env.dist .env   # puis renseigner les variables (gdp-mobile/.env)
npm install --ignore-scripts
```

`@ign/gdp-tools` est une dépendance Git (`package.json`), consommée via le `dist/` **versionné** dans le repo (comme `@ign/mobile-core`).

## Run en dev (local)

```bash
npm run dev
```

Ouvre l’app sur [http://localhost:5173](http://localhost:5173).

## Déploiement en qualif

Sur `main`, en local :
La première fois, pensez à créer le fichier `.env.qualif` depuis `.env.qualif.dist`

```bash
git checkout main
git pull
npm run build:qualif
```

Déposer le contenu de `gdp-mobile/dist-qualif/` via SFTP :

`sftp://cadillac2.ign.fr/var/www/intranet/qlf-gdp/`
ou rsync :
`rsync -avh --progress --delete dist/ user@cadillac2:/var/www/intranet/qlf-gdp`

Consultation : [http://sgm.ign.fr/qlf-gdp/map](http://sgm.ign.fr/qlf-gdp/map)

Aperçu local du même build : `npm run preview:qualif` → [http://localhost:4173/qlf-gdp/](http://localhost:4173/qlf-gdp/). `preview:qualif` n’inclut pas le reverse proxy `/__sso` : la connexion SSO se teste sur sgm ou en `npm run dev`.

### Apache sur le serveur de qualif

Le vhost (fichier type `qlf-gdp.conf`) sert les fichiers de `/var/www/intranet/qlf-gdp` sous `http://sgm.ign.fr/qlf-gdp/` et relaie :

| Chemin | Rôle | Équivalent dev |
|--------|------|----------------|
| `/qlf-gdp/__sso/` | OAuth token/revoke → Keycloak | Vite `/__sso` |
| `/qlf-gdp/__gdp-pdf` | Téléchargement PDF panier (param `url=`) | Vite `/__gdp-pdf` |

Le login (`/auth`) reste une redirection navigateur vers `sso.geopf.fr`. Seuls `/token` et `/revoke` passent par le proxy SSO.

Il faut retirer `Origin` et `Referer` avant d’appeler Keycloak (sinon `403 Invalid origin`). Sur Apache 2.4, le faire avec `SetEnvIf` + `RequestHeader unset` au niveau du VirtualHost, **pas** `unset … early` dans un `<Location>`.

Référence VirtualHost (SPA + `__sso` + `__gdp-pdf`) : [scripts/apache-qlf-gdp.conf.example](./scripts/apache-qlf-gdp.conf.example) et script PDF [scripts/apache-qlf-gdp-pdf-rewrite-map.sh](./scripts/apache-qlf-gdp-pdf-rewrite-map.sh) → `/etc/apache2/gdp/`.

Après modification : `sudo apachectl configtest && sudo systemctl reload apache2`.

Keycloak (client PKCE) : Valid Redirect URI `http://sgm.ign.fr/qlf-gdp/auth/callback`. Le `ProxyPass` ne remplace pas cette URI.

Le `.htaccess` copié dans `dist-qualif/` ne gère que le fallback SPA ; les proxies `__sso` et `__gdp-pdf` n’existent qu’en VirtualHost.

Sans relais `__gdp-pdf` en qualif, le bouton **Télécharger les PDF** du panier web échoue (CORS / HTML SPA). Voir [docs/DEPANNAGE.md](./docs/DEPANNAGE.md).

| Variable (`.env.qualif`)         | Rôle                                 |
| -------------------------------- | ------------------------------------ |
| `VITE_BASE_PATH`                 | Sous-chemin, ex. `/qlf-gdp/`         |
| `VITE_USE_QUALIF`                | `true`                               |
| `VITE_OAUTH_WEB_REDIRECT_URI`    | `http://sgm.ign.fr/qlf-gdp/auth/callback` |
| `VITE_GDP_REPORT_COMMUNITY_ID`   | ID de la communauté géodésie         |
| `VITE_GDP_REPORT_DISPLAY_THEMES` | Thèmes à afficher                    |
| `VITE_GDP_REPORT_SUBMISSION_THEME` | Thème pour les signalements        |
| `VITE_GDP_NEWS_URL`              | JSON news / alertes ([docs/NEWS.md](./docs/NEWS.md)) |
| `VITE_MATOMO_URL`                | Serveur Matomo ([docs/MATOMO.md](./docs/MATOMO.md)) |
| `VITE_MATOMO_SITE_ID`            | Site Matomo (prod : `19`) |

## Déploiement avec tag

!! A terme, cette commande lancera aussi le déploiement sur les stores. !!
Un numéro semver dans `package.json`, recopié dans Android / iOS. Pas de suffixe. Le `versionCode` Android et le `CURRENT_PROJECT_VERSION` iOS valent `major × 10000 + minor × 100 + patch` (`4.0.1` → `40001`). L’écran **À propos** affiche la version semver.

Semver = semantic versioning : un numéro en trois parties, majeur.mineur.patch.

Depuis la branche en cours, faire les tests de compilation, de linting

```bash
npm update
npm run lint
npm run lint:css-modules
npm run knip
npm run build
npm run deps:prod
git status
# puis, si besoin :
git add .; git commit -m "prepa prod-dependencies.md"; git push
# puis, si déploiement IGN-MUT
git tag -f deploy-docker-dev && git push origin   deploy-docker-dev  --force
```

Merger la branche sur github, puis :

Depuis `main` :

```bash
git checkout main
git pull
npm run bump:version -- 4.0.X
git push && git push origin v4.0.X
```

Commit `4.0.X` + tag `v4.0.X`. Le push du tag déclenche la CI store.

## Test sur mobile avec Chrome

Hot-reload via le serveur Vite, sans APK. Brancher le téléphone en USB (débogage USB activé).

```bash
npm run dev
adb reverse tcp:5173 tcp:5173    # à refaire après chaque reconnexion USB
```

Sur le téléphone : Chrome → `http://localhost:5173`. Inspecter depuis le poste : `chrome://inspect`. Redirect OAuth : `http://localhost:5173/auth/callback`.

## Création d’un APK de test

Prérequis : JDK 17 ou 21, [Android SDK](https://developer.android.com/studio) (`ANDROID_HOME`). Première fois :

```bash
npm run setup-android
```

Téléphone branché en USB (débogage USB activé) — build, installe et lance l’app (sans Android Studio) :

```bash
npm run run-apk
```

Pour seulement produire le fichier (clé USB, mail, etc.) :

```bash
npm run generate-apk
```

APK : `gdp-mobile/android/app/build/outputs/apk/debug/app-debug.apk`. Identifiant `fr.ign.canex` : cohabite avec l’ancienne app `fr.ign.canex`.

Inspecter la WebView (bundle `dist`, pas Vite) : `chrome://inspect/#devices` → **WebView in fr.ign.canex`.

## iOS (build local & CI)

Première fois sur macOS (Xcode installé) :

```bash
npm run setup-ios
```

Build web + sync, puis Xcode : `open ios/App/App.xcodeproj`.

**CI store** : tag `vX.Y.Z` → workflows Android et iOS. Secrets et renouvellement certificats : [docs/MAJ_IOS.md](./docs/MAJ_IOS.md). Upload TestFlight si la variable de dépôt `IOS_DEPLOY_TO_TESTFLIGHT` vaut `true`.

## Scripts (`gdp-mobile`)

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Serveur Vite (local) |
| `npm run build` | Build web dans `dist/`, servi à la racine de l’URL (`/`, sauf si `VITE_BASE_PATH` est défini dans `.env`) |
| `npm run build:qualif` | Build qualification dans `dist-qualif/`, servi sous `/qlf-gdp/` (`VITE_BASE_PATH` de `.env.qualif`) |
| `npm run build:mobile` | Alias de `build` — appelé par `generate-apk` / `run-apk` |
| `npm run preview:qualif` | Aperçu local du build qualif |
| `npm run setup-android` | Première config Android |
| `npm run setup-ios` | Première config iOS (macOS) |
| `npm run sync-ios-icon` | Recopie `resources/apple_app_store_icon_1024.png` vers l’asset AppIcon iOS |
| `npm run generate-apk` | Produit le fichier APK debug |
| `npm run run-apk` | Build, installe et lance l’APK sur le téléphone USB |
| `npm run bump:version -- 4.0.1` | Version + commit + tag `v4.0.1` |
| `npm run lint` | ESLint |
| `npm run lint:css-modules` | Contrôle des CSS modules |
| `npm run knip` | Fichiers, dépendances et exports inutilisés |

## Documentation

- [Dépannage](./docs/DEPANNAGE.md)
- [Architecture](./docs/ARCHITECTURE.md)
- [Fiche point (carte)](./docs/FICHE_POINT.md)
- [Mode d'emploi](./docs/MODE_EMPLOI.md)
- [Configuration des thèmes de signalement](./docs/CONFIGURATION_THEMES.md)
- [Contrat d’échange des signalements](./docs/CONTRAT_SIGNALEMENTS.md)
- [News et alertes](./docs/NEWS.md)
- [Statistiques Matomo](./docs/MATOMO.md)
- [Politique de confidentialité (store)](./docs/POLITIQUE_CONFIDENTIALITE.md)
