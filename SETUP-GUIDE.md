# KAZI IT AND INSTITUTE — Setup Guide (সেটআপ নির্দেশনা)

This guide is the single source of truth after the 2026-11-29 consolidation.
The site is plain HTML/CSS/JS on GitHub Pages + Supabase. It is **not** a
React/Vite project, and there is no build step: `home.html` is the entry page,
`index.html` redirects to it.

## 1. Database setup — run these two files, in this order, once

In **Supabase Dashboard → SQL Editor → New query**:

1. Paste and run all of `supabase/00-complete-migration.sql`
2. Paste and run all of `supabase/01-seed-courses.sql`

That is all. Do **not** run the old separate SQL files afterwards
(`supabase-setup.sql`, `supabase-upgrade.sql`, `student-photo-setup.sql`, …).
They contain older, conflicting definitions — running `student-photo-setup.sql`
again, for example, replaces `student_portal_lookup` with a version missing
columns the portal needs. This was the root cause of:

- `relation public.profiles does not exist` — `profiles` is created by the migration; the admin profile row must also exist (see §2).
- `Bucket not found` — buckets are created only by SQL. The migration creates `site-assets`, `site-banners`, `site-album`, `student-photos`, all with a 5 MB limit.
- `Invalid login credentials` / admin login failing — see §2 and §3.
- Student login/redirect problems — there is now exactly **one** definition each of `submit_kazi_application`, `student_portal_lookup`, `student_portal_save_photo`, and the new `student_my_classes`.

What the migration adds beyond the old files:

- `enrollments` table — auto-created when a student registers for a course that exists in `courses`.
- `classes` table — per-course online classes. Zoom URLs are **never** publicly readable; they are returned only by `student_my_classes(Student ID, phone)` after an enrollment check.
- Blocked students (`status='blocked'`) can no longer log in to the portal.
- A one-line cleanup that fixes the live course whose slug was `Microsoft Excel ` (spaces/capitals) to `microsoft-excel`.

## 2. First admin setup

1. **Supabase Dashboard → Authentication → Users → Add user** — create one user with an email and a strong password. This email is *only* an internal auth account; it is never shown on the website. The admin login page asks for **Username + Code**, as requested.
2. Copy that user's **UUID** and run in SQL Editor (replace the UUID):
   ```sql
   insert into public.profiles (id, role) values ('PASTE_UUID_HERE', 'admin')
   on conflict (id) do update set role = 'admin';
   ```
   Skipping this step is what causes "Admin permission নেই" after login.
3. Deploy the Edge Functions and set secrets (§3).

## 3. Edge Functions (admin login + push notifications)

The repo contains `supabase/functions/kazi-admin-login` and
`supabase/functions/send-notification`. Deploy them with the Supabase CLI
(from a computer where you are logged in to your Supabase account):

```bash
supabase functions deploy kazi-admin-login
supabase functions deploy send-notification
```

Set these **secrets** (Dashboard → Edge Functions → Secrets, or
`supabase secrets set NAME=value`). Never put these values in GitHub code:

| Secret | Used by | Meaning |
|---|---|---|
| `KAZI_ADMIN_USERNAME` | kazi-admin-login | The username typed on admin.html |
| `KAZI_ADMIN_CODE` | kazi-admin-login | The code typed on admin.html (choose a new one) |
| `KAZI_ADMIN_AUTH_EMAIL` | kazi-admin-login | The email of the auth user created in §2 |
| `VAPID_PUBLIC_KEY` | send-notification | Web Push public key; also paste it into `config.js` as `VAPID_PUBLIC_KEY` |
| `VAPID_PRIVATE_KEY` | send-notification | Web Push private key (secret) |
| `VAPID_SUBJECT` | send-notification | e.g. `mailto:your-email@example.com` |

`SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are
provided to Edge Functions automatically by Supabase — the service-role key
must stay server-side only, never in `config.js` or any web page.

If `kazi-admin-login` is not deployed or its secrets are missing, admin login
fails with a server-configuration error — that is expected behaviour, not a
website bug.

## 4. Deployment (GitHub Pages)

1. Push this repo to GitHub (branch `main`).
2. **GitHub → Settings → Pages → Deploy from a branch → `main` / `(root)` → Save.**
3. Site URL: https://pview927-del.github.io/kazi-it-institute/home.html
4. After pushing, hard-refresh (Ctrl+F5) — the service worker cache is now `kazi-it-pwa-v2`.

`config.js` already contains the correct Supabase project URL and the public
publishable key, and the official WhatsApp number `8801701090350`.

## 5. How things work now

- **Courses:** Admin Dashboard → Course Management adds/edits/deletes courses (name EN/BN, fee, duration, description, **curriculum**, image up to 5 MB, publish/unpublish). Changes appear on Home and Courses automatically. The six established courses are built into the site as a fallback catalogue and are **merged by slug** with database courses, so nothing is ever duplicated and the homepage is never empty. The old separate course pages (`microsoft-office.html`, etc.) now redirect to the single dynamic details page — old links keep working.
- **Student registration:** `apply.html` → database creates a Student ID like `KII-2026-000123`, shown on screen with a **Copy** button and a reminder to save it. No email/password is needed, and no manual approval is needed to use the ID. Registration also creates an enrollment for the chosen course.
- **Student Portal:** Login with **Student ID + mobile number** only. Students see their profile, photo upload (JPG/PNG/WebP, max 5 MB), notices meant for them, and **only their enrolled courses' classes/Zoom links**.
- **Admin Dashboard:** Overview totals (students, enrolled, courses, recent registrations), student search table with block/unblock, course management, notices, homepage banners (circular-style banner cards on mobile are kept from the existing design), photo album with pin (max 2), homepage text, **Our Approach — section title, description, image, button text/link and all 4 items**, logo, About Us, and **Class Management** (per-course Zoom link, schedule, passcode).
- **Contact:** New `contact.html` page (in every main menu) with the official WhatsApp button `https://wa.me/8801701090350` and a message form that opens WhatsApp. A floating WhatsApp button is on the homepage. No address or fee was invented anywhere.
- **PWA:** One main manifest plus student/admin manifests, all with proper 192/512 PNG icons, apple-touch icon, service worker v2 with offline fallback to the homepage.

## 6. Known live-data items only you can fix (in Supabase)

These are data in your live database, not code — I have no admin access to
your Supabase project, so I did not change them:

1. `site_content` About values currently contain test text (`about_title = "hh"`, `about_intro = "ghghb"`, …). Because the About page displays `site_content` values, the live About page will show that test text. Fix it in **Admin Dashboard → About Us** by typing the real text, or delete those rows in SQL Editor so the page's built-in real text is used.
2. The live database currently has only **1 course** (Microsoft Excel Mastery). Running §1 step 2 (seed) adds the other six; the website fallback already displays all six in the meantime.
3. All four Approach links in the live database currently point to the same YouTube Shorts URL. Change them in **Admin Dashboard → Our Approach** if they should go elsewhere.

## 7. Tested (2026-11-29, local + live read-only checks)

- `app.js` and `service-worker.js` pass Node syntax checks.
- All pages serve HTTP 200 from a local static server; every local `.html` link on every page points to a file that exists; all `wa.me` links use `8801701090350`; all manifests are valid JSON and every icon file exists.
- Course merge logic unit-tested: 6 built-in + live Excel course + a DB Microsoft Office course merge to **7 unique courses, no duplicates**, DB values win, and `Microsoft Excel ` normalises to slug `microsoft-excel`.
- Live Supabase (read-only, public key): `courses`, `site_content`, `notices` queries return 200; `student_portal_lookup` exists and returns correctly.
- **Not yet testable until you run §1:** `student_my_classes` currently returns 404 on the live project (function does not exist there yet) — after the migration it will exist. Full student registration, admin login, image upload and Zoom-access flows must be re-tested on the live site after the migration + Edge Function deployment, because they need your Supabase admin credentials, which I do not have.
