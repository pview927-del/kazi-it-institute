# KAZI IT AND INSTITUTE — Design 2 "Ink & Gold": Setup Guide (সেটআপ নির্দেশনা)

এটি **ডার্ক প্রিমিয়াম ডিজাইন ভ্যারিয়েন্ট** (`~/workspace/projects/kazi-it-design2`) — লাইভ সাইটের (kazi-it-new-2026) হালকা নীল গ্লাস ডিজাইনের সম্পূর্ণ আলাদা চেহারা, কিন্তু ব্যাকএন্ড একই। প্রযুক্তি: plain HTML/CSS/JS + Supabase, GitHub Pages। React/Vite নয়, কোনো build step নেই — `home.html` প্রবেশ পাতা, `index.html` সেখানে redirect করে।

## 1. Database setup — এই দুটি ফাইল, এই ক্রমে, একবার চালান

**Supabase Dashboard > SQL Editor > New query:**

1. `supabase/00-complete-migration.sql`-এর সম্পূর্ণ বিষয়বস্তু paste করে Run করুন
2. `supabase/01-seed-courses.sql`-এর সম্পূর্ণ বিষয়বস্তু paste করে Run করুন

এই migration-ই তৈরি করে: `courses`, `applications`, `enrollments`, `profiles`, `notices`, `banners`, `photo_album`, `site_content`, `classes` টেবিল; `submit_kazi_application`, `student_portal_lookup`, `student_portal_save_photo`, `student_my_classes` ফাংশন; `site-assets`, `site-banners`, `site-album`, `student-photos` বাকেট (৫ MB সীমা) ও RLS policy। লাইভ সাইটের সঙ্গে একই ডাটাবেস ব্যবহার করা হলে এই ধাপ ইতিমধ্যেই করা আছে — আবার চালানোর দরকার নেই।

## 2. প্রথম Admin সেটআপ

1. **Supabase Dashboard > Authentication > Users > Add user** — একটি email ও শক্তিশালী password দিয়ে user তৈরি করুন। এই email শুধু internal auth অ্যাকাউন্ট; ওয়েবসাইটে কখনো দেখানো হয় না। Admin লগইন পেজে **Username + Code** চাওয়া হয়।
2. সেই user-এর **UUID** কপি করে SQL Editor-এ চালান (UUID বসিয়ে):
   ```sql
   insert into public.profiles (id, role) values ('PASTE_UUID_HERE', 'admin')
   on conflict (id) do update set role = 'admin';
   ```
   এই ধাপ না করলে লগইনের পর "Admin permission নেই" দেখাবে।
3. Edge Function deploy ও secret সেট করুন (§3)।

## 3. Edge Functions (admin login + push notification)

রিপোতে আছে `supabase/functions/kazi-admin-login` ও `supabase/functions/send-notification`। Supabase CLI দিয়ে deploy করুন:

```bash
supabase functions deploy kazi-admin-login
supabase functions deploy send-notification
```

Secrets (Dashboard > Edge Functions > Secrets, বা `supabase secrets set NAME=value`) — কখনো GitHub কোডে বসাবেন না:

| Secret | ব্যবহৃত হয় | অর্থ |
|---|---|---|
| `KAZI_ADMIN_USERNAME` | kazi-admin-login | admin.html-এ টাইপ করা username |
| `KAZI_ADMIN_CODE` | kazi-admin-login | admin.html-এ টাইপ করা code |
| `KAZI_ADMIN_AUTH_EMAIL` | kazi-admin-login | §2-এ তৈরি auth user-এর email |
| `VAPID_PUBLIC_KEY` | send-notification | Web Push public key; `config.js`-এ `VAPID_PUBLIC_KEY` হিসেবেও বসান |
| `VAPID_PRIVATE_KEY` | send-notification | Web Push private key (গোপন) |
| `VAPID_SUBJECT` | send-notification | যেমন `mailto:your-email@example.com` |

`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` Edge Function-এ Supabase নিজেই দেয় — service-role key শুধু সার্ভারে থাকবে, `config.js` বা কোনো ওয়েব পেজে নয়।

`kazi-admin-login` deploy না করলে বা secret না থাকলে admin login সার্ভার-কনফিগারেশন এররে ব্যর্থ হবে — এটি প্রত্যাশিত আচরণ, ওয়েবসাইটের বাগ নয়।

## 4. Deployment (GitHub Pages) — শুধু যদি এই ভ্যারিয়েন্টটি লাইভ করতে চান

এই ফোল্ডারটি এখন **শুধু লোকাল** — কিছু push করা হয়নি। লাইভ করতে চাইলে:

1. এই ফোল্ডারের বিষয়বস্তু একটি (নতুন বা আলাদা) GitHub repo-তে push করুন (branch `main`)। **এই কাজটি আমি করিনি — আপনিই করবেন।** লাইভ সাইটের repo-তে push করলে বর্তমান নীল গ্লাস সাইটটি বদলে যাবে — সিদ্ধান্ত নিয়ে করবেন।
2. **GitHub > Settings > Pages > Deploy from a branch > `main` / `(root)` > Save।**
3. সাইট URL হবে: `https://pview927-del.github.io/<repo-name>/home.html`।
4. Push-এর পর hard-refresh (Ctrl+F5) — service worker cache এখন `kazi-it-design2-v1`।

`config.js`-এ সঠিক Supabase project URL ও public publishable key দেওয়া আছে, আর অফিসিয়াল WhatsApp নম্বর `8801701090350`।

## 5. এই ভ্যারিয়েন্টে যা যা আছে

- **Home:** ডার্ক হিরো (বড় সেরিফ টাইপ, পরিসংখ্যান, অনুভূমিক কোর্স শোকেস রেল), notice ticker, প্রচার ব্যানার, পরবর্তী ক্লাসের countdown, Our Approach, Why Choose Us, About, dark/light mode (ডিফল্ট ডার্ক), WhatsApp floating বাটন, install prompt, back-to-top, scroll progress।
- **Courses:** ২ কলাম কার্ড, সার্চ + ফি/সময়কাল ফিল্টার + সর্ট, কোর্স তুলনা (সর্বোচ্চ ৩টি), বিস্তারিত পেজ।
- **Admission:** অনলাইন ফর্ম > ডাটাবেস থেকে Student ID তৈরি (যেমন `KII-2026-000123`), Copy বাটন।
- **Student Portal:** শুধু Student ID + মোবাইল নম্বর দিয়ে লগইন; প্রোফাইল, ছবি আপলোড (সর্বোচ্চ ৫ MB), শেখার অগ্রগতি, শুধু নিজের কোর্সের Zoom ক্লাস, ব্যক্তিগত নোটিশ।
- **Admin:** Username + Code (পাসওয়ার্ডযুক্ত) লগইন; Overview, শিক্ষার্থী তালিকা + Block/Unblock + CSV, কোর্স CRUD + Active/Inactive, নোটিশ, ব্যানার, অ্যালবাম (Pin সর্বোচ্চ ২), Zoom ক্লাস, হোমপেজ/About/Our Approach/Logo সম্পাদনা।
- **PWA:** মূল manifest + student/admin আলাদা manifest, 192/512 PNG আইকন, service worker v1, offline-এ হোমপেজ।
- **নিরাপত্তা:** শিক্ষার্থী শুধু নিজের তথ্য দেখে — Zoom লিংক `student_my_classes` RPC-এর মাধ্যমে enrollment যাচাইয়ের পরই ফেরত আসে; Blocked শিক্ষার্থী লগইন করতে পারে না।

## 6. শুধু আপনিই ঠিক করতে পারবেন (Supabase-এর live data)

1. `site_content`-এর About মানগুলোতে পুরোনো test লেখা (`about_title = "hh"` ইত্যাদি) থাকতে পারে — Admin Dashboard > About Us থেকে আসল লেখা বসান, অথবা SQL Editor থেকে ওই row গুলো মুছে দিন, তাহলে পেজের built-in আসল লেখা দেখাবে।
2. Live ডাটাবেসে কোর্স কম থাকতে পারে — §1-এর seed চালালে ৬টি প্রতিষ্ঠিত কোর্স যোগ হবে; ততক্ষণ ওয়েবসাইটের fallback ক্যাটালগ ৬টি কোর্সই দেখাবে।

## 7. লোকাল টেস্ট (এই বিল্ডে যা যাচাই করা হয়েছে)

- `app.js`, `config.js` ও `service-worker.js` Node syntax check পাস।
- লোকাল HTTP সার্ভারে সব পেজ HTTP 200; প্রতিটি পেজের সব local `.html` লিংক বিদ্যমান ফাইলের দিকে যায়; সব `wa.me` লিংক `8801701090350` ব্যবহার করে; manifest গুলো valid JSON ও আইকন ফাইল বিদ্যমান।
- কোনো ফাইলে emoji অক্ষর নেই (SVG আইকন ব্যবহার করা হয়েছে)।
- `student-login.html` ও `student-profile.html`-এ কোনো Admin লিংক নেই (grep দিয়ে যাচাই করা)।
- **লাইভে পুনরায় যাচাই করতে হবে (§1–§3 শেষ হলে):** Student ID তৈরি, Student Portal লগইন, ছবি আপলোড, Admin লগইন, Zoom ক্লাস — এগুলো আপনার Supabase admin credential ছাড়া পরীক্ষা করা যায় না, তাই live সাইটে migration + Edge Function deploy-এর পর আবার পরীক্ষা করুন।
