# Matchday Club: Sports Club Website + Android App

A full-stack web app for running a local sports club: members, teams, fixtures, results, attendance, announcements, a photo and video gallery, and chat. It runs online (Render + Supabase), and an Android app opens the same club on a phone.

Personal project.

<p>
  <img src="docs/online-mobile-preview.png" width="260" alt="Matchday Club gallery on a phone">
</p>

## Features

- **Accounts**: member sign-up with admin approval, login, profile with avatar, password change
- **Admin controls**: approve or block members, reset passwords, club settings
- **Sports**: football, cricket or custom sports, each with teams and rosters
- **Matches**: fixtures, results and attendance
- **Announcements** and **team chat**
- **Gallery**: photo (JPG, PNG, WebP up to 10 MB) and video (MP4 up to 25 MB) uploads
- **Night mode** and automatic updates every 15 seconds
- **Android app** (Java WebView) that asks for the club's HTTPS address on first launch

## Tech stack

| Part | Used |
|---|---|
| Backend API | NestJS 11, TypeScript, class-validator |
| Database | PostgreSQL on Supabase (10 tables, private schema) |
| Auth | JWT (HS256, 1-hour tokens), scrypt password hashing, admin and member roles |
| File storage | Private Supabase Storage bucket, short-lived signed URLs, image processing with sharp |
| Frontend | SvelteKit 2, Svelte 5, server-side API proxy, service worker |
| Android | Java, WebView, Android 8+ |
| Deployment | Docker, Render Blueprint (`render.yaml`) |

## How it works

- One Render service runs two Node processes. Only the SvelteKit website is public; the NestJS API listens on localhost and is reached through the website's server-side proxy.
- The API has 33 routes across auth, members, sports, teams, matches, media, chat and avatars.
- Changing a password ends all of that user's existing sessions.
- No keys or passwords are in the code: all secrets come from environment variables set in Render.

## Project structure

```
backend/        NestJS API (src/), database schema (database/), admin scripts
frontend/       SvelteKit website (routes, components, service worker)
android-app/    Java Android app (WebView client)
apk/            Debug-signed test APK + SHA-256 checksum
docs/           Validation notes and screenshot
render.yaml     Render deployment blueprint
Dockerfile      Container that runs the API and website together
```

## Testing

56 API and security checks (`scripts/legacy-api-checks.mjs`) run against a throwaway database. The checks, build steps and known limits are in [docs/VALIDATION.md](docs/VALIDATION.md).

## Run it yourself

Full beginner setup (Supabase, Render and the Android build) is in **[START-HERE.md](START-HERE.md)**. In short:

1. Create a Supabase project and a private `club-media` storage bucket.
2. Deploy `render.yaml` as a Render Blueprint and fill in the environment variables (database, Supabase key, admin email and password).
3. Open the HTTPS website and sign in as the admin.
4. Install `apk/Matchday-Club-TEST.apk` or build your own signed APK from `android-app/`, then enter the website address.

## What I learned

- Building and securing a REST API with NestJS: validation, JWT auth, roles, password hashing
- Designing a PostgreSQL schema and keeping uploaded media private with signed URLs
- Deploying a full-stack app with Docker on a free cloud plan
- Wrapping a website in an Android app safely (HTTPS-only, no native bridge)
