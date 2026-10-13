# Matchday Club: online website + Android app

This is the ONLINE version of your sports project. You manage everything from the website. Friends use the same system through the Android app. No Swagger or Postman is required. Docker is used by Render during its cloud build; you do not need Docker running or installed on your laptop for this deployment.

Read this in order: deploy the website FIRST, then connect/build the Android app.

## What's in this ZIP

- backend/: NestJS API; real accounts, approval, admin/member roles and club features.
- frontend/: SvelteKit member website and admin screens.
- android-app/: Android Studio project written in Java; app icon, website connection, file picker and video support.
- render.yaml and Dockerfile: a single Render Free service running the frontend and API.
- docs/: architecture, limitations and test results.

This is a fresh online installation. It does not automatically copy members, matches or media from your old local Docker database. Keep the old project if you need that data. Never upload the old .env file.

## Part 1 — Open in VS Code

1. Extract Matchday-Online-Android-Project.zip.
2. Open VS Code > File > Open Folder > choose matchday-online-app.
3. You should see render.yaml, Dockerfile, backend, frontend and android-app.
4. Do NOT run the old setup.cmd or docker compose commands for this project.
5. Keep all real passwords and keys in Supabase/Render dashboards, not in source files.

## Part 2 — Create the Supabase database and private storage

### A. Create your project

1. Sign in at https://supabase.com/dashboard.
2. Create a New project in your Free organization.
3. Choose a name such as matchday-club and a nearby available region.
4. Choose/save the project's database password privately. It is different from your app admin password.
5. Wait until the project finishes starting.

### B. Get database connection details

1. Open the project's Connect panel.
2. Select **Session pooler**, port **5432**. Use this IPv4-compatible connection, not the default direct IPv6 endpoint or transaction pooler on 6543.
3. View the individual parameters and privately keep:
   - Host: for example aws-0-REGION.pooler.supabase.com. Copy YOUR exact host.
   - User: normally postgres.YOUR_PROJECT_REFERENCE. Copy the complete username.
   - Password: the database password you chose when creating the project.
4. Do not paste the entire connection URI into the Host field later. No URL encoding is needed because this project accepts the password separately.

The backend creates its tables in a private schema called **matchday** on first startup. To inspect them later, select matchday in the Supabase Table Editor's schema selector. Do not add this schema to the exposed Data API schemas. The backend also enables row-level security and revokes anonymous/authenticated API roles from these tables.

### C. Get the server's storage credentials

1. In the Supabase project settings, find the Project URL (looks like https://PROJECT_REF.supabase.co).
2. Open API Keys. Find the **legacy service_role key** under the legacy anon/service_role keys tab. The server can also use a supported Supabase secret key; do not use a publishable or anon key for this privileged storage connection.
3. Keep this key private. It belongs only in Render's environment variables. Never put it in strings.xml, Java code, GitHub, a screenshot or a message.

The app keeps its existing NestJS login. You do not need to create your friends as Supabase Auth users.

### D. Create a PRIVATE storage bucket

1. Open Storage > New bucket.
2. Name it exactly **club-media**.
3. Keep **Public bucket OFF**.
4. If setting restrictions, allow image/webp and video/mp4, with maximum size 25 MB.
5. Create the bucket. No public read or upload policies are required; NestJS authorizes each action and accesses storage using its server-only key.

## Part 3 — Put the source on GitHub

### Simple browser method

1. Sign in to https://github.com.
2. Create a new **private** repository named matchday-club-online.
3. Choose upload an existing file (or Add file > Upload files if the repo already has a README).
4. Drag the source contents of the extracted matchday-online-app folder into the upload area. Skip the apk folder and do not upload the ZIP itself.
5. Commit the files.
6. Check that **render.yaml and Dockerfile are at the top level**, not hidden inside an extra matchday-online-app folder.

If the web upload omits hidden folders such as .github, that only affects the optional Android workflow. You can upload that folder separately or use GitHub Desktop to publish the entire folder. Source files and the Gradle wrapper are small enough for this project; node_modules/build files and credentials are excluded from the ZIP.

## Part 4 — Deploy ONE free Render service

1. Sign in at https://dashboard.render.com.
2. Choose New > Blueprint.
3. Connect GitHub and select matchday-club-online.
4. Let Render read render.yaml.
5. Review the service: one web service, plan **Free**. Do not create an extra Render PostgreSQL database: Supabase is your database.
6. Fill in the requested environment variables:

| Name | Value to enter |
|---|---|
| DB_HOST | Supabase Session pooler host |
| DB_USER | Supabase Session pooler username, usually postgres.PROJECT_REF |
| DB_PASSWORD | Supabase DATABASE password |
| SUPABASE_URL | Your project's https://PROJECT_REF.supabase.co URL |
| SUPABASE_SERVICE_ROLE_KEY | Your private server/service_role key |
| ADMIN_EMAIL | Your chosen admin login email, e.g. nayeem@example.com |
| ADMIN_PASSWORD | Your chosen private admin password, 12–128 characters |

The Blueprint already supplies ADMIN_NAME=Nayeem, SUPABASE_BUCKET=club-media and a generated JWT_SECRET. Do not share any of these secret values. Your friends use their OWN accounts, not your admin credentials.

7. Apply/Create the Blueprint. Render builds the project in its own infrastructure.
8. Wait for deployment to become Live. Check logs if it fails.
9. Open the assigned HTTPS address, for example https://matchday-club-xxxx.onrender.com.
10. Sign in with ADMIN_EMAIL and ADMIN_PASSWORD. The first startup creates the admin account only once.

No custom domain is required. The app automatically uses Render's assigned address. If you later use a custom domain, add WEB_ORIGIN in Render with the exact HTTPS address and redeploy.

### If the database reports a certificate error

Certificate verification is intentionally enabled. In Supabase Database/SSL settings, download the project's root certificate. In Render > Environment add **DATABASE_CA_CERT** with the COMPLETE PEM contents, including BEGIN CERTIFICATE and END CERTIFICATE, then save/redeploy. A PEM certificate is not your database password. Do not disable TLS verification. Prefer using the provided root certificate from the beginning if available for your project.

### First online checks

- Open your HTTPS address in a normal browser and sign in as admin.
- Open the same address in Incognito/InPrivate, click Join the club and register a test friend.
- In the admin window go to Members > Approve.
- Sign in as that friend. Verify that no admin menu is shown.
- Create two teams of the same sport, schedule a match and RSVP as the friend.
- Upload a small photo and MP4. Refresh/redeploy the service: the files should remain available because they are stored in Supabase.
- Confirm that the club-media bucket is still private.

Your laptop may now be switched off; the online services host the system.

## Test APK included — try this after the website is Live

The ZIP includes **apk/Matchday-Club-TEST.apk**, built and debug-signed here.

1. Copy this APK to your Android phone and open it to install for testing.
2. Open Matchday Club.
3. Enter your deployed Render HTTPS website address (the app does not contain a preconfigured server).
4. Tap Connect to my club and sign in.
5. Check login, registration, admin changes, attendance, file selection and video playback on your real phone.

It is a TEST APK, not your permanent release. Build your own signed release below before distributing updates long-term. The temporary debug signing key is not supplied; you may need to uninstall this test app before installing your own release. Uninstalling removes only local app data; online club records remain on the server.

## Part 5 — Open the Android app project

1. Install/open Android Studio: https://developer.android.com/studio.
2. From the welcome screen choose Open. Select **matchday-online-app/android-app**. Do not create a blank new project.
3. Let Gradle sync and download its dependencies.
4. This project uses Java, Android Gradle Plugin 8.9.2, Gradle 8.11.1, SDK 35 and JDK 17. If Android Studio asks, install SDK Platform 35 and Build-Tools 35.0.0 from SDK Manager. Set Gradle JDK to a compatible installed JDK 17 if needed.
5. Ignore suggestions to upgrade versions for your first build. Run the supplied project first.

### Set your club URL (recommended before sharing)

Open:

`app/src/main/res/values/strings.xml`

Change this line:

```xml
<string name="default_server_url"></string>
```

to YOUR actual Render URL:

```xml
<string name="default_server_url">https://YOUR-REAL-SERVICE.onrender.com</string>
```

Do not put /login, a Supabase URL, localhost, passwords or tokens here.

If you leave it blank, the app asks for the website address on first launch. Paste your Render HTTPS address once and tap Connect to my club. The app saves it on that phone. The Link button lets you change the address and clears the app's login cookie.

### Test on your Android phone

Your 8 GB laptop may work better with a real phone than an emulator.

1. Enable Developer options and USB debugging on your phone.
2. Connect it by USB and accept the phone's USB-debugging prompt.
3. Select the phone in Android Studio's device selector.
4. Click Run (green triangle).
5. Open the app, connect to your HTTPS website, and sign in.
6. Test registration, login, attendance, a photo/video selected from Files or Photos, video playback, Back and Sign out.

This app supports Android 8.0 or later. Internet is required. It is a Java WebView app around your real hosted club website, not a fully native rewrite. Direct camera capture, push notifications and offline editing are not included. The file picker does not request broad storage access.

## Part 6 — Build the APK to share

For a quick personal test: Android Studio > Build > Build App Bundle(s) / APK(s) > Build APK(s). Menu wording can vary by Android Studio version. The debug APK is normally under app/build/outputs/apk/debug/app-debug.apk. Use it for testing, not as your long-term release.

For friends, create your own signed release:

1. Choose Build > Generate Signed App Bundle / APK.
2. Select **APK**, then Next.
3. Choose Create new keystore if this is your first release.
4. Save the .jks file in a PRIVATE folder outside this GitHub repository. Choose your own keystore password, key alias and key password.
5. Keep a safe private backup of the keystore and passwords. You need the SAME key to update the installed app later.
6. Select the release build variant and finish.
7. Use the wizard's Locate link to find the generated APK, commonly app/release/app-release.apk (the location can vary with the selected destination).
8. Install and test THIS release APK before sharing it.

A ZIP of source code is not an APK. The APK is created by Android Studio's build/signing step. Do not send your keystore, .env or private keys to friends.

### Give friends the download link

1. Upload only the signed .apk to a file-sharing location you control, such as Google Drive.
2. Set that file's sharing so your intended friends can download it.
3. Send the file link and, if you left default_server_url blank, the Render HTTPS website address.
4. Friends download the APK on Android and allow their browser/files app to install from that source when Android requests it.
5. They open Matchday Club, register, and wait for your approval.

Android may show a sideloading/Play Protect check. Keep protection enabled; do not promise that every phone will install without prompts. There is no Google Play listing in this package. An APK does not install on iPhone; iPhone users can use the website in their browser.

For later releases, increase versionCode in app/build.gradle and sign with the SAME keystore. Website content changes and most website features update without a new APK. Changes to the native shell, package settings or permissions require a new APK.

## Optional: build a test APK on GitHub instead of the laptop

The repository includes .github/workflows/android-check.yml.

1. Open the repository's Actions tab.
2. Select Build Android test APK > Run workflow.
3. When it succeeds, download the matchday-test-apk artifact and extract app-debug.apk.

This uses your GitHub Actions allowance; check your account's included minutes before running it. It is a DEBUG test build, not a release signed with your permanent key. A new cloud job can use a different debug key, so installing over an older test APK may require uninstalling the old test app first. Use Android Studio signing for the release you distribute long-term.

## Free-tier limits and expectations

- Render Free can sleep after inactivity. The first visit can take a while to wake it. The app's Reload button is available if needed.
- Supabase Free has limited database/storage/egress and can pause inactive projects. A paused project may need to be resumed in its dashboard.
- This version limits the club to 800 MB of active uploaded media, leaving some room within the 1 GB free storage allowance. Other files in the same Supabase project still count toward its allowance.
- Photos: JPG/PNG/WebP, up to 10 MB and 25 MP, normalized to WebP.
- Videos: H.264 MP4, up to 25 MB and 2 minutes. No MOV/HEVC transcoding is included.
- Deleting a photo/video permanently removes the cloud file. Database history remains, but the file cannot be restored from the app.
- Media is streamed through the server after login checks; viewing/downloading uses transfer allowances on both services.
- No promise of permanent, unlimited or always-on free hosting. Monitor provider usage before inviting many users or uploading many videos.
- Your APK contains no database or Supabase privileged credentials. Authentication remains on the backend.

## Troubleshooting

| Problem | What to check |
|---|---|
| Render cannot find Dockerfile | render.yaml and Dockerfile must be at repository root. |
| DB connection timeout / network unreachable | Use the Supabase Session pooler host and port 5432, not the direct IPv6 host. Check project is running. |
| Password authentication failed | DB_USER must include project reference; DB_PASSWORD is the Supabase database password, not ADMIN_PASSWORD. |
| Certificate verification failed | Add DATABASE_CA_CERT using the project's downloaded root PEM certificate. |
| Bucket missing / public | Create club-media in Storage and make it PRIVATE. |
| Invalid storage key | Use a server secret/service_role key in Render, never a publishable/anon key. |
| Login says waiting for approval | Admin must approve the member in Members. |
| API starts but admin password changed in Render does nothing | ADMIN_* seeds the first admin only. Later use My profile > Change password. |
| Cross-site POST / invalid origin | WEB_ORIGIN, if set, must match the exact public HTTPS address. Otherwise remove it and let RENDER_EXTERNAL_URL supply it. |
| App asks for an address | Enter the Render website HTTPS origin, not the Supabase project URL. |
| Website loads but app connection fails | Check the address, internet, certificate and Android System WebView updates. |
| App cannot upload MOV/HEVC | Export a supported H.264 MP4 first, within limits. |
| Two accounts appear to share login in browser | Use normal + Incognito/InPrivate windows; ordinary tabs share cookies. |
| You cannot see tables in Supabase | Select schema matchday, not public. |

The detailed validation report is docs/VALIDATION.md. Actual deployment into your Render/Supabase accounts and testing on your phone are still required.

Official references:
- https://render.com/docs/free
- https://render.com/docs/blueprint-spec
- https://render.com/docs/environment-variables
- https://supabase.com/docs/guides/database/connecting-to-postgres
- https://supabase.com/docs/guides/storage/buckets/fundamentals
- https://developer.android.com/build/releases/agp-8-9-0-release-notes
- https://developer.android.com/studio/publish/app-signing
