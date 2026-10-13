# Matchday Club — Online + Android

Start with **START-HERE.md** for the complete beginner setup.

1. Create Supabase project + private club-media bucket.
2. Upload this source to GitHub (no keys/passwords).
3. Deploy render.yaml as one Render Free Blueprint service.
4. Test the HTTPS website and admin account.
5. Open android-app in Android Studio, set your website URL, build/sign the APK.
6. Share only your signed APK and website link with friends.

No laptop Docker service, Swagger, or Postman is required. Render runs the cloud container; Supabase stores the database and media persistently. This ZIP does not include your credentials or an already-deployed website.

The Android project is a Java WebView client, Android 8+. It can accept the club HTTPS address on first launch, so no URL or privileged key needs to be hardcoded into a generic test build.

Existing sports features: football/cricket/custom sports, member registration/approval, teams/rosters, fixtures/results, attendance, announcements, photo/video gallery, profiles, admin controls, night mode and 15-second website updates.

See docs/VALIDATION.md for tests and limits. The original local Docker database/media are not migrated automatically.

A compiled, debug-signed test APK is included at apk/Matchday-Club-TEST.apk. Deploy the website first, then enter its HTTPS address in the app. Build your own signed release for long-term distribution.
