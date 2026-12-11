# KAZI IT AND INSTITUTE — Rebuild map

This document is the acceptance checklist for the redesign. The legacy implementation remains in the repository as the reference until each item has been rebuilt and tested.

## Public website
- [ ] Home page: editable hero, notice ticker, banners, QR, featured courses, album, Our Approach, branch details and WhatsApp contact.
- [ ] About page: editable institute information and ID/message content.
- [ ] Course directory and course detail: bilingual titles, fee, duration, description, curriculum, image, admission conditions, publish state.
- [ ] Admission: full name, active phone, occupation, age, gender, address, selected course and branch; database-generated Student ID with copy action.
- [ ] Notice board and online-class information.
- [ ] Branch map for Fulbaria and Bathandanga.
- [ ] Contact page and WhatsApp enquiry.

## Student experience
- [ ] Login with Student ID + registered phone.
- [ ] Student profile and photo upload (JPG/PNG/WebP, max 5 MB).
- [ ] Student-specific notices and enrolled course information.
- [ ] Class schedule, passcode and Zoom classroom available only to enrolled students.
- [ ] Student install/PWA guidance and notification permission controls.

## Admin experience
- [ ] Secure admin sign-in and logout; no secrets in browser code.
- [ ] Dashboard counts and application review / Student ID management.
- [ ] Student search, block/unblock and database export.
- [ ] Course create/edit/publish/unpublish and image upload.
- [ ] Notice, banner and album management (maximum two pinned album items).
- [ ] Homepage text, About, branding/logo and Our Approach editor.
- [ ] Per-course class schedule, Zoom meeting details and enrollment access.
- [ ] QR code, admin PWA and push notification controls.

## Existing backend compatibility
- Existing project is static HTML/CSS/JS + Supabase; preserve the consolidated schema and existing RPC contracts unless a reviewed migration is required.
- The canonical setup sequence is supabase/00-complete-migration.sql followed by supabase/01-seed-courses.sql, once each. Do not rerun older standalone SQL scripts over this migration.
- Keep Zoom join URLs private. Do not expose Supabase service-role credentials, Zoom SDK secret, meeting host ZAK or signing secrets in client-side files.
- Do not move the production entry point or replace the current live site until every checklist item passes.

## Zoom classroom design
The goal is an embedded classroom, not merely a link button. The planned integration is Zoom Meeting SDK for Web in its supported client-view experience, launched inside the authenticated student portal. A server-side endpoint must create short-lived Meeting SDK signatures after checking the student's enrollment. Host/teacher controls require a separate authorized host workflow; a normal student join signature does not grant host privileges. Confirm the Zoom account, Meeting SDK app credentials, host workflow, and target devices before enabling it. If a browser/device does not support the embedded experience, provide a clearly labelled fallback join method rather than a broken blank frame.

## Installable app
The website will be a PWA, not a Chrome extension. Android users can install from a supported browser. On iPhone/iPad, installation is generally through the browser's Share menu → Add to Home Screen. iOS has browser and background-notification limitations that must be tested on actual devices. A separate native App Store / Play Store app is outside the PWA scope.

## Release gates
1. Rebuild the public design and connect live course/notice data.
2. Rebuild admission and student portal without changing existing student records.
3. Rebuild admin modules and verify permissions/RLS with test accounts.
4. Implement and test Zoom SDK server signing and host controls.
5. Test install, offline shell, uploads, push notifications and responsive behavior on Android, iOS and desktop.
6. Compare every checklist item against the live site, then ask the owner to approve the release before changing the production branch.
