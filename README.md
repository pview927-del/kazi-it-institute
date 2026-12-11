# KAZI IT AND INSTITUTE — Design 2 "Ink & Gold" (2026)

সম্পূর্ণ আলাদা ডিজাইন ভ্যারিয়েন্ট — লাইভ সাইটের (kazi-it-new-2026) হালকা নীল গ্লাস ডিজাইনের বদলে **ডার্ক প্রিমিয়াম** ডিজাইন। এই ফোল্ডারটি শুধু লোকাল — GitHub-এ push করা হয়নি।

## ডিজাইনের পার্থক্য (নীল গ্লাস সংস্করণের সঙ্গে)

- **রং:** গভীর চারকোল/কালো ব্যাকগ্রাউন্ড (#0e100f), উষ্ণ সোনালি (#d4a437) + এমারাল্ড (#2fbf8f) অ্যাকসেন্ট; ডিফল্ট থিম **ডার্ক** (টগলে হালকা উষ্ণ কাগজ-রঙের থিমও আছে)।
- **টাইপোগ্রাফি:** শিরোনামে Fraunces সেরিফ ডিসপ্লে ফন্ট + বাংলা লেখায় Hind Siliguri।
- **নেভিগেশন:** দুই সারির হেডার — উপরে তথ্য-স্ট্রিপ (WhatsApp নম্বরসহ), নিচে সেরিফ ওয়ার্ডমার্ক + আন্ডারলাইন-স্টাইল লিংক + সোনালি “ভর্তি হোন” বোতাম।
- **হিরো:** পূর্ণ-প্রস্থ, বড় সেরিফ টাইপোগ্রাফি, সোনালি রুল, পরিসংখ্যান সারি এবং অনুভূমিক স্ক্রল **কোর্স শোকেস রেল** — কার্ড-গ্রিড হিরো নয়।
- **সেকশন:** নম্বরযুক্ত সেকশন লেবেল (যেমন “Course Showcase”), সোনালি টপ-বর্ডার কার্ড, ছোট রেডিয়াস (8px), বেশি স্পেসিং, অল্টারনেটিং ডার্ক প্যানেল।
- **লোগো/আইকন:** কালো-সোনালি-সবুজ নতুন logo.svg / app-icon.svg।

## পেজ (১৪টি)

`index.html` (home-এ redirect), `home.html`, `about.html`, `courses.html`, `course-details.html`, `apply.html`, `student-login.html`, `student-profile.html`, `notices.html`, `gallery.html`, `contact.html`, `admin.html`, `admin-app.html`, `install-app.html` — সঙ্গে `style.css`, `app.js`, `config.js`, `service-worker.js` (cache `kazi-it-design2-v1`), `manifest.json`, `admin-manifest.json`, `student-manifest.json`, `logo.svg`, `app-icon.svg`, PNG আইকন।

## ব্যাকএন্ড

kazi-it-new-2026-এর **একই** Supabase ব্যাকএন্ড: একই প্রজেক্ট (`mppbzyijfvgfmmlslphv.supabase.co`) ও publishable key, একই টেবিল/RPC/Edge Function চুক্তি, একই `supabase/` SQL ও functions ফোল্ডার। নতুন ব্যাকএন্ড বানানো হয়নি। কোনো ফ্রন্টএন্ড ফাইলে service_role key নেই।

## নিয়ম

- Student লগইন: শুধু Student ID + মোবাইল নম্বর।
- Admin লগইন: Username + Code (পাসওয়ার্ডযুক্ত), কখনো ক্লিক-টু-এন্টার নয়।
- `student-login.html` ও `student-profile.html`-এ কোনো Admin লিংক নেই।
- WhatsApp: 01701-090350 (wa.me/8801701090350)।
- কোনো ফাইলে emoji নেই; শুধু SVG আইকন।

সেটআপের ধাপের জন্য `SETUP-GUIDE.md` দেখুন।
