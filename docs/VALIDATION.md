# Validation — Online + Android package

## Verified in this environment

- NestJS TypeScript build passed.
- SvelteKit check passed with 0 errors and 0 warnings; production build passed.
- 56 API/security checks passed against an isolated PGlite PostgreSQL-compatible database and simulated cloud storage.
- The new private matchday schema initialization, RLS setup and query routing ran in that test database.
- Uploads were normalized, sent to the simulated cloud store, served through authenticated routes and deleted. Video byte ranges returned 206 as expected.
- Temporary upload files were removed after successful/failed upload processing.
- Actual Supabase SDK request construction was tested with mocked HTTP responses: private-bucket validation, upload, signed URL creation, deletion and authorization headers.
- Combined Render process launcher started the internal API and frontend; /health and /login returned 200.
- Browser tests passed for mobile admin login and photo upload through the website/cloud proxy. The loaded image decoded successfully; no horizontal overflow or JavaScript errors were found in that flow.
- Render Blueprint YAML and Android XML parsed correctly.
- Android Java source compiled and a debug APK was built with AGP 8.9.2, Gradle 8.11.1, Java 17 and SDK 35.
- Android lint passed: 0 errors, 1 warning. The warning is intentional JavaScript enablement required by SvelteKit; the app limits top-level navigation to its configured HTTPS origin and exposes no native JavaScript bridge.
- APK signature verified using apksigner (APK v2 signature, 1 signer).
- Android club-address checks passed: HTTPS origins accepted; HTTP, credentials in URL, paths, queries, localhost and non-443 ports rejected.
- Official Gradle wrapper and distribution checksum validated.

## Not verified here

- No deployment into your GitHub, Render or Supabase accounts was performed. Real credentials were neither requested nor embedded.
- Real Supabase database TLS/pooler connectivity, project permissions and live storage must be checked after you configure the service.
- Docker image build on Render was not executed here; the runtime processes and code builds were exercised locally with test doubles.
- The APK was not run on a physical Android phone or emulator. File picker, video fullscreen, cookies, Back navigation and different OS/WebView versions require your phone test before distribution.
- Free-tier wake-up, provider quotas, network conditions and production load were not simulated.

## Packaging and signing

apk/Matchday-Club-TEST.apk is a debug-signed test build with no preconfigured club URL or privileged credentials. It asks for your HTTPS address on first launch. The debug signing key is not included or retained as your release key. Your long-term APK must be signed with your own backed-up keystore using Android Studio. You may need to uninstall the test app before installing a differently signed release.

The ZIP does not contain .env, private keystores, node_modules, Gradle caches or generated build trees. SHA256.txt beside the test APK records its checksum.

## Service limits and design notes

One cloud Render service runs two Node processes: only SvelteKit's public port is exposed; NestJS binds to loopback. Database tables are in a private schema. Uploaded media lives in a private Supabase bucket, with short-lived signed URLs fetched server-side after app authorization. Local disk is used only during file validation/transformation.

The 800 MB app media cap is a database-side active-file total, not a substitute for checking provider usage. Uploading to the bucket outside this app uses additional space. Media deletion is permanent. The SQL and object-storage changes are not one distributed transaction; rare database/storage failures can require admin cleanup of an orphaned object or metadata row. Backups and monitoring are the owner's responsibility.

The app uses the same approved-member/admin model as the website. There is no push messaging, offline editing, native camera capture, app-store publication, automatic APK updater or automatic score feed. This is a practical small-club starter, not a claim of unlimited free production hosting.
