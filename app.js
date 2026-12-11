/* KAZI IT — Design 2 "Ink & Gold" logic (2026). Reorganised from the proven
   kazi-it-new-2026 logic; same Supabase contract, no new backend.
   Tables: courses, applications, enrollments, notices, banners, photo_album,
   site_content, classes, profiles.
   RPCs: submit_kazi_application, student_portal_lookup, student_portal_save_photo,
   student_my_classes. Edge fn: kazi-admin-login. No service_role key here.
   Default theme: DARK. No emoji anywhere. */
(() => {
'use strict';

/* ============ 0. Config, helpers, Supabase client ============ */
const C = window.KAZI_CONFIG || {};
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const WA = C.WHATSAPP_NUMBER || '8801701090350';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slugify = s => String(s || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const db = (C.SUPABASE_URL && C.SUPABASE_ANON_KEY && window.supabase)
  ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null;
function status(el, msg, err) { if (!el) return; el.textContent = msg; el.classList.remove('hidden'); el.classList.toggle('error', !!err); }
function toast(msg) { const t = $('#toast'); if (!t) return; t.textContent = msg; t.classList.remove('hidden'); setTimeout(() => t.classList.add('hidden'), 3200); }
function toCsv(rows, name) {
  const blob = new Blob(['\ufeff' + rows.map(r => r.map(v => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); URL.revokeObjectURL(a.href);
}

/* ============ 1. Theme (default DARK), nav, scroll chrome ============ */
const themeBtn = $('#theme-toggle');
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  localStorage.setItem('kazi-theme2', t);
  if (themeBtn) themeBtn.textContent = t === 'dark' ? 'Light mode' : 'Dark mode';
}
applyTheme(localStorage.getItem('kazi-theme2') || 'dark');
themeBtn?.addEventListener('click', () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
$('#menu')?.addEventListener('click', () => $('#links')?.classList.toggle('open'));
$$('#links a').forEach(a => a.addEventListener('click', () => $('#links')?.classList.remove('open')));
if ($('#year')) $('#year').textContent = new Date().getFullYear();
window.addEventListener('scroll', () => {
  const h = document.documentElement;
  const p = h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight) * 100;
  const bar = $('#progress'); if (bar) bar.style.width = p + '%';
  const top = $('#to-top'); if (top) top.style.display = h.scrollTop > 500 ? 'block' : 'none';
}, { passive: true });
$('#to-top')?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 });
$$('.reveal').forEach(el => io.observe(el));
$$('[data-whatsapp]').forEach(a => { if (!a.dataset.waText) a.href = 'https://wa.me/' + WA; });

/* ============ 2. PWA: service worker + install prompt ============ */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('service-worker.js').catch(() => {});
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; $('#install-bar')?.classList.remove('hidden'); });
$('#install-now')?.addEventListener('click', async () => { if (deferredPrompt) { deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; } $('#install-bar')?.classList.add('hidden'); });
$('#install-later')?.addEventListener('click', () => $('#install-bar')?.classList.add('hidden'));

/* ============ 3. Admin-editable site content ============ */
async function loadSiteContent() {
  if (!db) return;
  try {
    const { data, error } = await db.from('site_content').select('key,value');
    if (error) return;
    (data || []).forEach(x => {
      $$('[data-site-key="' + x.key + '"]').forEach(el => el.textContent = x.value);
      if (x.key === 'site_logo') $$('.brand img').forEach(img => img.src = x.value);
    });
  } catch (_) {}
}
loadSiteContent();

/* ============ 4. Notices: live ticker + public list ============ */
async function loadNotices() {
  const ticker = $('#ticker-text'), host = $('#public-notices');
  let rows = [];
  if (db) { const { data } = await db.from('notices').select('title,body,created_at').is('student_id', null).eq('active', true).order('created_at', { ascending: false }).limit(20); rows = data || []; }
  if (ticker) ticker.textContent = rows.length ? rows.map(n => n.title).join('   •   ') : 'KAZI IT AND INSTITUTE — ভর্তি চলছে। বিস্তারিত জানতে WhatsApp করুন: 01701-090350';
  if (host) host.innerHTML = rows.length
    ? rows.map(n => '<article class="notice-item reveal in"><small>' + new Date(n.created_at).toLocaleDateString('bn-BD') + '</small><h3>' + esc(n.title) + '</h3><p>' + esc(n.body) + '</p></article>').join('')
    : '<p class="muted">এখনো কোনো নোটিশ প্রকাশ করা হয়নি।</p>';
}
loadNotices();

/* ============ 5. Banners + public photo album ============ */
async function loadBanners() {
  const host = $('#public-banners'); if (!host || !db) return;
  const { data: pins } = await db.from('photo_album').select('*').eq('active', true).eq('pinned', true).order('created_at', { ascending: false }).limit(2);
  if (pins?.length) { host.innerHTML = pins.map(b => '<a href="' + esc(b.target_url || 'gallery.html') + '"><img src="' + esc(b.image_url) + '" alt="' + esc(b.title || 'ছবি') + '"><span>' + esc(b.title || '') + '</span></a>').join(''); return; }
  const { data } = await db.from('banners').select('*').eq('active', true).order('created_at', { ascending: false }).limit(6);
  if (data?.length) host.innerHTML = data.map(b => '<a href="' + esc(b.target_url || '#') + '" target="_blank" rel="noopener"><img src="' + esc(b.image_url) + '" alt="' + esc(b.title || 'ব্যানার') + '"><span>' + esc(b.title || '') + '</span></a>').join('');
}
loadBanners();
async function loadPublicAlbum() {
  const host = $('#public-album'); if (!host || !db) return;
  const { data, error } = await db.from('photo_album').select('title,image_url').eq('active', true).order('created_at', { ascending: false });
  if (error) { host.innerHTML = '<p class="muted">অ্যালবাম এখন লোড করা যাচ্ছে না।</p>'; return; }
  host.innerHTML = (data || []).map(a => '<figure><img loading="lazy" src="' + esc(a.image_url) + '" alt="' + esc(a.title) + '"><figcaption>' + esc(a.title) + '</figcaption></figure>').join('') || '<p class="muted">শিগগিরই ছবি যোগ করা হবে।</p>';
}
loadPublicAlbum();

/* ============ 6. Courses: fallback catalogue, DB merge, filters, compare ============ */
const FALLBACK_COURSES = [
  { slug: 'computer-fundamentals', title: 'Computer Fundamentals', title_bn: 'কম্পিউটার ফান্ডামেন্টাল', description: 'কম্পিউটার পরিচিতি ও টাইপিং, ফাইল ও ফোল্ডার ব্যবস্থাপনা, ইন্টারনেট, ইমেইল ও অনলাইন নিরাপত্তা এবং দৈনন্দিন ডিজিটাল কাজের অনুশীলন।', curriculum: 'কম্পিউটার পরিচিতি ও টাইপিং\nফাইল ও ফোল্ডার ব্যবস্থাপনা\nইন্টারনেট, ইমেইল ও অনলাইন নিরাপত্তা\nদৈনন্দিন ডিজিটাল কাজের অনুশীলন', fee: 'অফিস থেকে নিশ্চিত করুন', duration: 'ব্যাচ অনুযায়ী নিশ্চিত করুন', conditions: 'ভর্তির আগে অফিস থেকে নিশ্চিত করুন', image_url: '', active: true },
  { slug: 'microsoft-office', title: 'Microsoft Office', title_bn: 'মাইক্রোসফট অফিস', description: 'Word, Excel ও PowerPoint ব্যবহার করে ডকুমেন্ট, হিসাব এবং প্রেজেন্টেশন তৈরির অনুশীলন।', curriculum: 'MS Word ডকুমেন্ট তৈরি\nExcel শিট ও ফর্মুলা\nPowerPoint প্রেজেন্টেশন\nবাস্তব কাজের ফাইল অনুশীলন', fee: 'অফিস থেকে নিশ্চিত করুন', duration: 'ব্যাচ অনুযায়ী নিশ্চিত করুন', conditions: 'ভর্তির আগে অফিস থেকে নিশ্চিত করুন', image_url: '', active: true },
  { slug: 'graphic-design', title: 'Graphic Design', title_bn: 'গ্রাফিক ডিজাইন', description: 'ডিজাইনের মৌলিক নিয়ম, রং ও টাইপোগ্রাফি, সোশ্যাল মিডিয়া পোস্ট ডিজাইন ও প্র্যাকটিস প্রজেক্ট।', curriculum: 'ডিজাইনের মৌলিক নিয়ম\nরং ও টাইপোগ্রাফি\nসোশ্যাল মিডিয়া পোস্ট ডিজাইন\nপ্র্যাকটিস প্রজেক্ট তৈরি', fee: 'অফিস থেকে নিশ্চিত করুন', duration: 'ব্যাচ অনুযায়ী নিশ্চিত করুন', conditions: 'ভর্তির আগে অফিস থেকে নিশ্চিত করুন', image_url: '', active: true },
  { slug: 'digital-marketing', title: 'Digital Marketing', title_bn: 'ডিজিটাল মার্কেটিং', description: 'কনটেন্ট পরিকল্পনা, সামাজিক মাধ্যম ও অনলাইন প্রচারের ভিত্তি, ধাপে ধাপে অনুশীলনসহ।', curriculum: 'ডিজিটাল মার্কেটিংয়ের মৌলিক ধারণা\nকনটেন্ট পরিকল্পনা ও সামাজিক মাধ্যম\nঅনলাইন প্রচারের ভিত্তি\nবাস্তব কাজের সঙ্গে পরিচিতি', fee: 'অফিস থেকে নিশ্চিত করুন', duration: 'ব্যাচ অনুযায়ী নিশ্চিত করুন', conditions: 'ভর্তির আগে অফিস থেকে নিশ্চিত করুন', image_url: '', active: true },
  { slug: 'web-design', title: 'Web Design', title_bn: 'ওয়েব ডিজাইন', description: 'HTML, CSS এবং মোবাইল-ফ্রেন্ডলি ওয়েবসাইট তৈরির ভিত্তি, ধাপে ধাপে অনুশীলনসহ।', curriculum: 'HTML-এর ভিত্তি\nCSS দিয়ে ডিজাইন\nমোবাইল-ফ্রেন্ডলি (responsive) ওয়েবসাইট\nবাস্তব প্রজেক্ট অনুশীলন', fee: 'অফিস থেকে নিশ্চিত করুন', duration: 'ব্যাচ অনুযায়ী নিশ্চিত করুন', conditions: 'ভর্তির আগে অফিস থেকে নিশ্চিত করুন', image_url: '', active: true },
  { slug: 'custom-learning', title: 'Custom Learning Path', title_bn: 'নিজের লক্ষ্য অনুযায়ী শেখা', description: 'আপনার আগ্রহ, বর্তমান দক্ষতা ও লক্ষ্যের ভিত্তিতে সাজানো শেখার পথ ও পরামর্শ।', curriculum: 'লক্ষ্য অনুযায়ী শেখার পরিকল্পনা\nমৌলিক ধারণা ও ধাপে ধাপে অনুশীলন\nবাস্তব কাজের সঙ্গে পরিচিতি\nপরবর্তী দক্ষতা উন্নয়নের প্রস্তুতি', fee: 'অফিস থেকে নিশ্চিত করুন', duration: 'ব্যাচ অনুযায়ী নিশ্চিত করুন', conditions: 'ভর্তির আগে অফিস থেকে নিশ্চিত করুন', image_url: '', active: true }
];
function mergeCourses(rows) {
  const m = new Map(); FALLBACK_COURSES.forEach(c => m.set(c.slug, { ...c }));
  (rows || []).forEach(c => { const s = slugify(c.slug) || slugify(c.title); if (!s) return; m.set(s, { ...(m.get(s) || {}), ...c, slug: s }); });
  return [...m.values()].filter(c => c.active !== false);
}
let ALL_COURSES = [...FALLBACK_COURSES];
async function fetchCourses() {
  if (!db) return ALL_COURSES;
  const { data, error } = await db.from('courses').select('*').order('created_at', { ascending: true });
  if (error) { console.warn('courses load failed', error.message); return ALL_COURSES; }
  ALL_COURSES = mergeCourses(data || []); return ALL_COURSES;
}
function courseCard(c) {
  return '<article class="card course-card reveal in">' + (c.image_url ? '<img src="' + esc(c.image_url) + '" alt="' + esc(c.title_bn || c.title) + '">' : '<div class="ph">KAZI IT</div>') +
    '<div class="body"><h3>' + esc(c.title_bn || c.title) + '</h3><p class="muted">' + esc(c.title || '') + '</p><p>' + esc(String(c.description || '').slice(0, 140)) + '</p>' +
    '<div class="tags"><span class="tag">' + esc(c.fee || 'ফি জানতে যোগাযোগ করুন') + '</span><span class="tag green">' + esc(c.duration || 'সময়কাল জানতে যোগাযোগ করুন') + '</span></div>' +
    '<div class="actions"><a class="btn" href="course-details.html?slug=' + encodeURIComponent(c.slug) + '">বিস্তারিত</a>' +
    '<a class="btn outline" href="apply.html?course=' + encodeURIComponent(c.slug) + '">ভর্তি আবেদন</a>' +
    '<button class="btn ghost" type="button" data-compare="' + esc(c.slug) + '">তুলনা করুন</button></div></div></article>';
}
const compareSet = new Set(JSON.parse(localStorage.getItem('kazi-compare2') || '[]'));
function saveCompare() { localStorage.setItem('kazi-compare2', JSON.stringify([...compareSet])); renderCompareTray(); }
function renderCompareTray() {
  const tray = $('#compare-tray'); if (!tray) return;
  if (!compareSet.size) { tray.classList.add('hidden'); return; }
  tray.classList.remove('hidden');
  tray.innerHTML = '<span><b>' + compareSet.size + '</b>টি কোর্স তুলনায়</span><button class="btn" id="compare-open" type="button">তুলনা দেখুন</button><button class="btn ghost" id="compare-clear" type="button">মুছুন</button>';
  $('#compare-clear').onclick = () => { compareSet.clear(); saveCompare(); };
  $('#compare-open').onclick = () => {
    const rows = [...compareSet].map(s => ALL_COURSES.find(c => c.slug === s)).filter(Boolean);
    const modal = document.createElement('div'); modal.className = 'modal';
    modal.innerHTML = '<div class="box"><h2>কোর্স তুলনা</h2><div style="overflow:auto"><table class="admin-table"><thead><tr><th>বিষয়</th>' + rows.map(c => '<th>' + esc(c.title_bn || c.title) + '</th>').join('') + '</tr></thead><tbody>' +
      ['title|ইংরেজি নাম', 'fee|কোর্স ফি', 'duration|সময়কাল', 'description|বিবরণ'].map(([k, l]) => '<tr><td><b>' + l + '</b></td>' + rows.map(c => '<td>' + esc(c[k] || '—') + '</td>').join('') + '</tr>').join('') +
      '</tbody></table></div><div class="actions"><button class="btn" id="compare-close" type="button">বন্ধ করুন</button></div></div>';
    document.body.appendChild(modal); modal.querySelector('#compare-close').onclick = () => modal.remove(); modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
  };
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-compare]'); if (!b) return;
  const s = b.dataset.compare;
  if (compareSet.has(s)) { compareSet.delete(s); b.textContent = 'তুলনা করুন'; } else { if (compareSet.size >= 3) { toast('একসঙ্গে সর্বোচ্চ ৩টি কোর্স তুলনা করা যায়।'); return; } compareSet.add(s); b.textContent = 'তুলনায় যোগ হয়েছে'; }
  saveCompare();
});
async function loadCourseLists() {
  const hosts = [$('#public-courses'), $('#homepage-courses')].filter(Boolean);
  if (!hosts.length && !$('#course-search')) return;
  const rows = await fetchCourses();
  const select = $('#course');
  if (select) {
    const q = new URLSearchParams(location.search).get('course');
    rows.forEach(c => { if (![...select.options].some(o => o.value === c.title)) { const op = document.createElement('option'); op.value = c.title; op.textContent = c.title_bn || c.title; select.appendChild(op); } });
    const chosen = rows.find(c => c.slug === slugify(q || '')); if (chosen) select.value = chosen.title;
  }
  const render = list => hosts.forEach(h => h.innerHTML = list.length ? list.map(courseCard).join('') : '<p class="muted">এই খোঁজে কোনো কোর্স পাওয়া যায়নি।</p>');
  render(rows);
  const applyFilters = () => {
    const q = ($('#course-search')?.value || '').toLowerCase();
    const feeF = $('#filter-fee')?.value || 'all', durF = $('#filter-duration')?.value || 'all', sort = $('#sort-courses')?.value || 'default';
    let list = rows.filter(c => !q || (c.title_bn + ' ' + c.title + ' ' + (c.description || '')).toLowerCase().includes(q));
    if (feeF !== 'all') list = list.filter(c => (c.fee || '').includes(feeF));
    if (durF !== 'all') list = list.filter(c => (c.duration || '').includes(durF));
    if (sort === 'name') list = [...list].sort((a, b) => (a.title_bn || '').localeCompare(b.title_bn || '', 'bn'));
    if (sort === 'fee') { const num = s => { const m = String(s || '').replace(/[^0-9]/g, ''); return m ? Number(m) : Infinity; }; list = [...list].sort((a, b) => num(a.fee) - num(b.fee)); }
    render(list);
    const n = $('#course-count'); if (n) n.textContent = list.length + 'টি কোর্স পাওয়া গেছে';
  };
  ['course-search', 'filter-fee', 'filter-duration', 'sort-courses'].forEach(id => $('#' + id)?.addEventListener('input', applyFilters));
  renderCompareTray();
}
loadCourseLists();

/* ============ 7. Course details page ============ */
async function loadCourseDetails() {
  const host = $('#course-detail-content'); if (!host) return;
  const slug = slugify(new URLSearchParams(location.search).get('slug') || '');
  if (!slug) { host.innerHTML = '<p class="muted">কোনো কোর্স নির্বাচন করা হয়নি। <a href="courses.html">সব কোর্স দেখুন</a></p>'; return; }
  const rows = await fetchCourses();
  const c = rows.find(x => x.slug === slug);
  if (!c) { host.innerHTML = '<div class="card"><h2>কোর্সটি পাওয়া যায়নি</h2><p>কোর্সটি মুছে ফেলা হয়েছে অথবা এখন প্রকাশিত নেই।</p><a class="btn" href="courses.html">সব কোর্স দেখুন</a></div>'; return; }
  document.title = (c.title_bn || c.title) + ' | KAZI IT AND INSTITUTE';
  host.innerHTML = '<div class="card gold-edge">' + (c.image_url ? '<img src="' + esc(c.image_url) + '" alt="' + esc(c.title_bn || c.title) + '" style="border-radius:10px;margin-bottom:16px">' : '') +
    '<div class="kicker">Course Details</div><h1>' + esc(c.title_bn || c.title) + '</h1><p class="muted">' + esc(c.title || '') + '</p>' +
    '<div class="grid2"><div class="notice-item"><small>কোর্স ফি</small><div><b>' + esc(c.fee || 'অফিসে যোগাযোগ করুন') + '</b></div></div><div class="notice-item"><small>সময়কাল</small><div><b>' + esc(c.duration || 'অফিসে যোগাযোগ করুন') + '</b></div></div></div>' +
    '<h2>কোর্স সম্পর্কে বিস্তারিত</h2><p>' + esc(c.description || '').replace(/\n/g, '<br>') + '</p>' +
    (c.curriculum ? '<h3>কোর্স কারিকুলাম</h3><p>' + esc(c.curriculum).replace(/\n/g, '<br>') + '</p>' : '') +
    '<h3>ক্লাস ও ভর্তির তথ্য</h3><p>' + esc(c.conditions || 'ভর্তি, ক্লাসের সময় ও অন্যান্য শর্ত জানতে প্রতিষ্ঠানে সরাসরি যোগাযোগ করুন।').replace(/\n/g, '<br>') + '</p>' +
    '<p class="muted">ভর্তির পর Student ID দিয়ে Student Portal-এ লগইন করলে আপনার কোর্সের অনলাইন ক্লাসের তথ্য ও (প্রযোজ্য হলে) Zoom লিংক সেখানেই দেখতে পাবেন। Zoom লিংক প্রকাশ্যে দেওয়া হয় না।</p>' +
    '<div class="actions"><a class="btn" href="apply.html?course=' + encodeURIComponent(c.slug) + '">এই কোর্সে ভর্তি আবেদন</a>' +
    '<a class="btn outline" data-whatsapp href="https://wa.me/' + WA + '?text=' + encodeURIComponent('KAZI IT AND INSTITUTE - ' + (c.title_bn || c.title) + ' কোর্স সম্পর্কে জানতে চাই।') + '">WhatsApp-এ জানুন</a></div></div>';
}
loadCourseDetails();

/* ============ 8. Next-class countdown (home) ============ */
async function loadCountdown() {
  const host = $('#class-countdown'); if (!host || !db) return;
  const { data } = await db.from('classes').select('title,starts_at').eq('active', true).gt('starts_at', new Date().toISOString()).order('starts_at', { ascending: true }).limit(1);
  const next = (data || [])[0];
  if (!next?.starts_at) { host.innerHTML = '<p class="muted">পরবর্তী অনলাইন ক্লাসের সময়সূচি শিগগিরই জানানো হবে। ভর্তি শিক্ষার্থীরা Student Portal-এ নিজের কোর্সের ক্লাস দেখতে পাবেন।</p>'; return; }
  const target = new Date(next.starts_at).getTime();
  host.innerHTML = '<p><b>পরবর্তী ক্লাস:</b> ' + esc(next.title) + ' — ' + new Date(next.starts_at).toLocaleString('bn-BD') + '</p><div class="countdown"><div><b id="cd-d">0</b>দিন</div><div><b id="cd-h">0</b>ঘণ্টা</div><div><b id="cd-m">0</b>মিনিট</div><div><b id="cd-s">0</b>সেকেন্ড</div></div>';
  const tick = () => {
    let d = Math.max(0, target - Date.now());
    const dd = Math.floor(d / 864e5); d %= 864e5; const hh = Math.floor(d / 36e5); d %= 36e5; const mm = Math.floor(d / 6e4); const ss = Math.floor(d % 6e4 / 1e3);
    const set = (id, v) => { const el = $(id); if (el) el.textContent = v; };
    set('#cd-d', dd); set('#cd-h', hh); set('#cd-m', mm); set('#cd-s', ss);
  };
  tick(); setInterval(tick, 1000);
}
loadCountdown();

/* ============ 9. Admission form -> submit_kazi_application ============ */
const af = $('#application-form');
if (af) af.addEventListener('submit', async e => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(af)), st = $('#form-status'), btn = af.querySelector('[type=submit]');
  if (!db) { status(st, 'আবেদন জমা দিতে Supabase সংযোগ প্রয়োজন। WhatsApp-এ যোগাযোগ করুন।', true); return; }
  btn.disabled = true; btn.textContent = 'জমা হচ্ছে…';
  try {
    const { data, error } = await db.rpc('submit_kazi_application', { p_full_name: d.full_name, p_phone: d.phone, p_father_name: d.father_name, p_mother_name: d.mother_name, p_email: '', p_occupation: d.occupation, p_age: Number(d.age) || null, p_gender: d.gender, p_address: d.address, p_course: d.course, p_branch: d.branch });
    if (error) throw error;
    const sid = data?.[0]?.student_id;
    if (!sid) throw new Error('Student ID তৈরি হয়নি। Supabase SQL function ও database setup যাচাই করুন।');
    status(st, 'আবেদন সফলভাবে জমা হয়েছে! আপনার Student ID: ' + sid + '। Student ID কপি করে রাখুন।');
    let out = $('#generated-student-id');
    if (!out) { out = document.createElement('div'); out.id = 'generated-student-id'; out.className = 'card'; st.after(out); }
    out.innerHTML = '<h3>আপনার Student ID</h3><p style="font-size:28px;font-weight:800;color:var(--gold);font-family:var(--serif)">' + esc(sid) + '</p><div class="actions"><button class="btn" type="button" id="copy-student-id">Student ID কপি করুন</button><a class="btn outline" href="student-login.html">Student Portal খুলুন</a></div>';
    $('#copy-student-id').onclick = () => { navigator.clipboard.writeText(sid); toast('Student ID কপি হয়েছে।'); };
    af.reset();
  } catch (err) { status(st, 'আবেদন সম্পন্ন হয়নি: ' + (err.message || 'আবার চেষ্টা করুন'), true); }
  finally { btn.disabled = false; btn.textContent = 'আবেদন জমা দিন ও Student ID তৈরি করুন'; }
});

/* ============ 10. Student portal: ID + mobile only ============ */
const lf = $('#student-login-form');
async function studentPortalLogin(studentId, phone, automatic) {
  const st = $('#login-status'), btn = lf?.querySelector('[type=submit]');
  if (!db) { status(st, 'Supabase সংযোগ তৈরি হয়নি। config.js ও Supabase CDN যাচাই করুন।', true); return; }
  if (!studentId || !phone) { status(st, 'Student ID ও মোবাইল নম্বর লিখুন।', true); return; }
  if (btn) { btn.disabled = true; btn.textContent = automatic ? 'আগের লগইন যাচাই হচ্ছে…' : 'যাচাই হচ্ছে…'; }
  try {
    const { data, error } = await db.rpc('student_portal_lookup', { p_student_id: studentId, p_phone: phone });
    if (error) throw error;
    const student = Array.isArray(data) ? data[0] : data;
    if (!student) { localStorage.removeItem('kazi_student_login2'); lf?.classList.remove('hidden'); status(st, 'Student ID ও মোবাইল নম্বর মেলেনি, অথবা আবেদন অনুমোদিত হয়নি।', true); return; }
    localStorage.setItem('kazi_student_login2', JSON.stringify({ studentId, phone }));
    lf?.classList.add('hidden');
    renderStudentPortal(student, studentId, phone);
    status(st, automatic ? 'আগের লগইন থেকে প্রবেশ করা হয়েছে।' : 'লগইন সফল হয়েছে।');
  } catch (err) { lf?.classList.remove('hidden'); status(st, 'Student Login করা যায়নি: ' + (err?.message || 'Supabase SQL setup যাচাই করুন।'), true); }
  finally { if (btn) { btn.disabled = false; btn.textContent = 'আমার অ্যাকাউন্টে প্রবেশ করুন'; } }
}
if (lf) {
  lf.addEventListener('submit', e => { e.preventDefault(); studentPortalLogin($('#student-id')?.value?.trim(), $('#student-phone')?.value?.trim(), false); });
  try { const saved = JSON.parse(localStorage.getItem('kazi_student_login2') || 'null'); if (saved?.studentId && saved?.phone) studentPortalLogin(saved.studentId, saved.phone, true); } catch (_) { localStorage.removeItem('kazi_student_login2'); }
}
function renderStudentPortal(student, studentId, phone) {
  const box = $('#student-dashboard'); if (!box) return;
  box.classList.remove('hidden');
  const photo = typeof student.profile_photo_data === 'string' && student.profile_photo_data.startsWith('data:image/') ? student.profile_photo_data : '';
  box.innerHTML = '<div class="card gold-edge"><div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">' +
    '<img id="student-own-photo" class="avatar" src="' + esc(photo) + '" alt="প্রোফাইল ছবি" style="' + (photo ? '' : 'display:none') + '">' +
    '<div><h2>' + esc(student.full_name || 'শিক্ষার্থী') + '</h2><p>Student ID: <b>' + esc(student.student_id || '—') + '</b></p><p class="muted">কোর্স: ' + esc(student.course || '—') + ' · শাখা: ' + esc(student.branch || '—') + '</p></div></div>' +
    '<h3>আমার শেখার অগ্রগতি</h3><div id="student-progress"><p class="muted">অগ্রগতি লোড হচ্ছে…</p></div>' +
    '<h3>নিজের প্রোফাইল ছবি</h3><p class="muted">JPG, PNG বা WebP; সর্বোচ্চ ৫ MB।</p>' +
    '<form id="student-photo-form"><input id="student-photo-file" type="file" accept="image/jpeg,image/png,image/webp" required><button class="btn" type="submit" style="margin-top:10px">ছবি আপলোড / পরিবর্তন করুন</button></form><div id="student-photo-status" class="status hidden" role="status"></div>' +
    '<h3>অনলাইন ক্লাস</h3><div id="student-online-class"><p class="muted">লিংক লোড হচ্ছে…</p></div>' +
    '<h3>সর্বশেষ নোটিশ</h3><div id="student-notices"><p class="muted">নোটিশ লোড হচ্ছে…</p></div>' +
    '<button class="btn outline" id="student-logout" type="button" style="margin-top:16px">লগআউট</button></div>';
  $('#student-photo-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const file = $('#student-photo-file')?.files?.[0], ps = $('#student-photo-status'), ub = e.target.querySelector('[type=submit]');
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { status(ps, 'শুধু JPG, PNG বা WebP ছবি দিন।', true); return; }
    if (file.size > 5 * 1024 * 1024) { status(ps, 'ছবির সাইজ সর্বোচ্চ ৫ MB হতে পারবে।', true); return; }
    ub.disabled = true; ub.textContent = 'আপলোড হচ্ছে…';
    try {
      const dataUrl = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error('ছবি পড়া যায়নি।')); r.readAsDataURL(file); });
      const { data, error } = await db.rpc('student_portal_save_photo', { p_student_id: studentId, p_phone: phone, p_photo_data: dataUrl });
      if (error) throw error; if (data !== true) throw new Error('Student ID/মোবাইল যাচাই হয়নি অথবা আবেদন অনুমোদিত নয়।');
      const img = $('#student-own-photo'); if (img) { img.src = dataUrl; img.style.display = 'block'; }
      status(ps, 'প্রোফাইল ছবি সফলভাবে আপলোড হয়েছে।');
    } catch (err) { status(ps, 'ছবি আপলোড হয়নি: ' + (err.message || 'Supabase SQL setup যাচাই করুন।'), true); }
    finally { ub.disabled = false; ub.textContent = 'ছবি আপলোড / পরিবর্তন করুন'; }
  });
  $('#student-logout').onclick = () => { localStorage.removeItem('kazi_student_login2'); box.classList.add('hidden'); box.innerHTML = ''; lf?.classList.remove('hidden'); lf?.reset(); status($('#login-status'), 'আপনি লগআউট করেছেন।'); };
  (async () => {
    const online = $('#student-online-class');
    let classes = [];
    try {
      const { data, error } = await db.rpc('student_my_classes', { p_student_id: studentId, p_phone: phone });
      if (error) throw error; classes = Array.isArray(data) ? data : [];
      online.innerHTML = classes.length ? classes.map(cl => '<article class="notice-item"><h3>' + esc(cl.class_title || 'অনলাইন ক্লাস') + '</h3><p>কোর্স: ' + esc(cl.course_title || student.course || '—') + '</p>' + (cl.schedule_text ? '<p>সময়সূচি: ' + esc(cl.schedule_text) + '</p>' : '') + (cl.starts_at ? '<p>শুরু: ' + esc(new Date(cl.starts_at).toLocaleString('bn-BD')) + '</p>' : '') + (cl.zoom_url ? '<p><a class="btn" href="' + esc(cl.zoom_url) + '" target="_blank" rel="noopener">Zoom ক্লাসে যোগ দিন</a></p>' : '<p>Zoom লিংক এখনো যোগ করা হয়নি।</p>') + (cl.zoom_passcode ? '<p>Passcode: <b>' + esc(cl.zoom_passcode) + '</b></p>' : '') + '<p class="muted">Zoom সরাসরি ওয়েবসাইটে Embed করা যায় না — লিংকটি Zoom-এর Web Client/অ্যাপে খুলবে।</p></article>').join('') : '<p>আপনার কোর্সের জন্য এখনো কোনো অনলাইন ক্লাস যোগ করা হয়নি।</p><p class="muted">শুধু ভর্তি (enrolled) শিক্ষার্থীরাই তাদের কোর্সের Zoom লিংক দেখতে পারে।</p>';
    } catch (err) { online.innerHTML = '<p>অনলাইন ক্লাসের তথ্য এখন লোড করা যাচ্ছে না। WhatsApp-এ যোগাযোগ করুন।</p><a class="btn outline" data-whatsapp href="https://wa.me/' + WA + '">WhatsApp সহায়তা</a>'; }
    const prog = $('#student-progress');
    if (prog) {
      const total = ALL_COURSES.length || 1;
      const enrolled = student.course ? 1 : 0;
      const pct = Math.round(enrolled / total * 100);
      const upcoming = classes.filter(c => c.starts_at && new Date(c.starts_at) > new Date()).length;
      prog.innerHTML = '<p>ভর্তি কোর্স: <b>' + esc(student.course || '—') + '</b> (' + enrolled + '/' + total + 'টি কোর্সের মধ্যে)</p><div class="progress-track"><i style="width:' + pct + '%"></i></div><p class="muted">আসন্ন ক্লাস: ' + upcoming + 'টি · আবেদনের অবস্থা: <b>' + esc(student.status || '—') + '</b></p>';
    }
    const { data: ns } = await db.from('notices').select('title,body,created_at').eq('active', true).order('created_at', { ascending: false }).limit(20);
    const nh = $('#student-notices');
    if (nh) nh.innerHTML = (ns || []).filter(n => !n.student_id || n.student_id === studentId).map(n => '<article class="notice-item"><small>' + new Date(n.created_at).toLocaleDateString('bn-BD') + '</small><h3>' + esc(n.title) + '</h3><p>' + esc(n.body) + '</p></article>').join('') || '<p>এখনো কোনো নোটিশ নেই।</p>';
  })();
}
/* Admin-only student profile view (from admin panel) */
const profileParams = new URLSearchParams(location.search);
if ($('#profile-page-id') && profileParams.get('admin') === '1') {
  const form = $('#student-login-form'), host = $('#student-dashboard'), id = profileParams.get('id')?.trim();
  if (form) form.classList.add('hidden');
  const h1 = document.querySelector('.page-head h1'); if (h1) h1.textContent = 'শিক্ষার্থীর অ্যাকাউন্ট';
  if (host) { host.classList.remove('hidden'); host.innerHTML = '<p class="muted">Admin session যাচাই হচ্ছে…</p>'; }
  (async () => {
    try {
      if (!db || !id) throw new Error('Student ID পাওয়া যায়নি। Admin Panel থেকে আবার খুলুন।');
      const { data: s, error: se } = await db.auth.getSession();
      if (se || !s?.session) throw new Error('Admin হিসেবে লগইন করুন, তারপর Admin Panel থেকে Student Profile খুলুন।');
      const { data: prof, error: pe } = await db.from('profiles').select('role').eq('id', s.session.user.id).single();
      if (pe || prof?.role !== 'admin') throw new Error('এই পেজটি শুধু অনুমোদিত Admin দেখতে পারবেন।');
      const { data: student, error } = await db.from('applications').select('*').eq('student_id', id).maybeSingle();
      if (error) throw error; if (!student) throw new Error('এই Student ID-তে কোনো শিক্ষার্থী পাওয়া যায়নি।');
      const { data: profile } = await db.from('profiles').select('profile_photo_url').eq('student_id', id).maybeSingle();
      const photo = (typeof student.profile_photo_data === 'string' && student.profile_photo_data.startsWith('data:image/') ? student.profile_photo_data : '') || profile?.profile_photo_url || '';
      const row = (l, v) => '<div class="notice-item"><small class="muted">' + l + '</small><div><b>' + esc(v || '—') + '</b></div></div>';
      host.innerHTML = '<div class="card gold-edge"><div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">' + (photo ? '<img class="avatar" src="' + esc(photo) + '" alt="Student photo">' : '') + '<div><h2>' + esc(student.full_name || 'শিক্ষার্থী') + '</h2><p>Student ID: <b>' + esc(student.student_id || id) + '</b></p><span class="tag">Admin View</span></div></div><div class="grid2" style="margin-top:18px">' + row('পূর্ণ নাম', student.full_name) + row('মোবাইল নম্বর', student.phone) + row('পিতার নাম', student.father_name) + row('মাতার নাম', student.mother_name) + row('কোর্স', student.course) + row('শাখা', student.branch) + row('আবেদনের অবস্থা', student.status) + row('আবেদনের তারিখ', student.created_at ? new Date(student.created_at).toLocaleDateString('bn-BD') : '') + '</div><p class="muted">এই তথ্য অনুমোদিত Admin session দিয়ে দেখা হচ্ছে।</p><a class="btn" href="admin.html?section=students">Admin Panel-এ ফিরুন</a></div>';
    } catch (err) { if (host) host.innerHTML = '<div class="status error">' + esc(err.message || 'Student profile খোলা যায়নি।') + '</div><a class="btn outline" href="admin.html?section=students">Admin Panel-এ ফিরুন</a>'; }
  })();
}

/* ============ 11. Admin: username + code via Edge Function ============ */
const login = $('#admin-login-form');
if (login) {
  const area = $('#admin-login-area'), panel = $('#admin-panel');
  let st = $('#admin-login-status');
  login.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = login.querySelector('[type=submit]');
    if (!db) { status(st, 'Supabase সংযোগ তৈরি হয়নি। config.js ও Supabase CDN যাচাই করুন।', true); return; }
    const username = $('#admin-username')?.value?.trim(), code = $('#admin-code')?.value?.trim();
    if (!username || !code) { status(st, 'Admin Username ও Code লিখুন।', true); return; }
    btn.disabled = true; btn.textContent = 'পরিচয় যাচাই হচ্ছে…';
    try {
      const { data: verify, error: ve } = await db.functions.invoke('kazi-admin-login', { body: { username, code } });
      if (ve) throw ve;
      if (!verify?.success || !verify?.token_hash) throw new Error(verify?.message || 'সার্ভার থেকে নিরাপদ লগইন সেশন পাওয়া যায়নি।');
      const { data, error } = await db.auth.verifyOtp({ token_hash: verify.token_hash, type: 'magiclink' });
      if (error) throw error;
      const { data: prof, error: pe } = await db.from('profiles').select('role').eq('id', data.user.id).single();
      if (pe) throw new Error('লগইন হয়েছে, কিন্তু Admin অনুমতি যাচাই করা যায়নি: ' + pe.message);
      if (prof?.role !== 'admin') { await db.auth.signOut(); throw new Error('এই অ্যাকাউন্টে Admin permission নেই।'); }
      area.classList.add('hidden'); panel.classList.remove('hidden'); st = $('#admin-panel-status');
      await loadAdmin();
    } catch (err) { status(st, 'Admin Login ব্যর্থ: ' + (err?.message || 'অজানা সমস্যা'), true); }
    finally { btn.disabled = false; btn.textContent = 'নিরাপদে লগইন করুন'; }
  });
  if (db) db.auth.getSession().then(async ({ data, error }) => {
    if (error || !data?.session) return;
    try {
      const { data: prof, error: pe } = await db.from('profiles').select('role').eq('id', data.session.user.id).single();
      if (pe || prof?.role !== 'admin') return;
      area.classList.add('hidden'); panel.classList.remove('hidden'); st = $('#admin-panel-status');
      await loadAdmin();
    } catch (err) { console.error('Admin session restore failed:', err); }
  });
  async function loadAdmin() {
    const section = new URLSearchParams(location.search).get('section') || 'overview';
    const map = { overview: 'sec-overview', students: 'sec-students', courses: 'sec-courses', notices: 'sec-notices', banners: 'sec-banners', album: 'sec-album', classes: 'sec-classes', content: 'sec-content', about: 'sec-about', approach: 'sec-approach', branding: 'sec-branding' };
    $$('#admin-panel .admin-sec').forEach(el => el.classList.toggle('hidden', el.id !== (map[section] || 'sec-overview')));
    $$('.admin-tabs a').forEach(a => a.classList.toggle('on', a.dataset.section === section));
    await Promise.all([loadOverview(), loadApplications(), loadAdminCourses(), loadAdminNotices(), loadAdminBanners(), loadAdminAlbum(), loadAdminClasses(), loadContentEditors()]);
  }
  async function loadOverview() {
    const host = $('#admin-overview'); if (!host || !db) return;
    try {
      const [a, c] = await Promise.all([db.from('applications').select('id,status,full_name,student_id'), db.from('courses').select('id,active')]);
      const apps = a.data || [], courses = c.data || [];
      host.innerHTML = '<div class="stats"><div class="stat"><b>' + apps.length + '</b><span>মোট আবেদন</span></div><div class="stat"><b>' + apps.filter(x => x.status === 'approved').length + '</b><span>ভর্তি / সক্রিয়</span></div><div class="stat"><b>' + courses.filter(x => x.active !== false).length + '</b><span>প্রকাশিত কোর্স</span></div><div class="stat"><b>' + apps.filter(x => x.status === 'pending').length + '</b><span>অপেক্ষমাণ</span></div></div>' +
        (apps.slice(0, 5).length ? '<p class="muted">সর্বশেষ: ' + apps.slice(0, 5).map(x => esc(x.full_name || '') + ' (' + esc(x.student_id || 'ID নেই') + ')').join(' · ') + '</p>' : '<p class="muted">এখনো কোনো আবেদন নেই।</p>');
    } catch (e) { host.innerHTML = '<p class="muted">ওভারভিউ লোড হয়নি: ' + esc(e.message || '') + '</p>'; }
  }
  async function loadApplications() {
    const host = $('#admin-applications'); if (!host) return;
    const { data, error } = await db.from('applications').select('*').order('created_at', { ascending: false }).limit(100);
    if (error) { host.innerHTML = '<p class="status error">' + esc(error.message) + '</p>'; return; }
    host.innerHTML = '<div class="actions" style="margin:0 0 12px"><button class="btn outline" id="export-students" type="button">Excel/CSV ডাউনলোড</button></div><div style="overflow:auto"><table class="admin-table"><thead><tr><th>Student ID</th><th>নাম</th><th>মোবাইল</th><th>কোর্স / শাখা</th><th>তারিখ</th><th>অবস্থা</th><th></th></tr></thead><tbody>' +
      data.map(a => '<tr><td><b>' + esc(a.student_id || '—') + '</b><br><a href="student-profile.html?id=' + encodeURIComponent(a.student_id || '') + '&admin=1" target="_blank">প্রোফাইল</a></td><td>' + esc(a.full_name) + '</td><td>' + esc(a.phone) + '</td><td>' + esc(a.course) + '<br>' + esc(a.branch) + '</td><td>' + new Date(a.created_at).toLocaleDateString('bn-BD') + '</td><td><select data-status="' + a.id + '"><option value="approved" ' + (a.status === 'approved' ? 'selected' : '') + '>সক্রিয়</option><option value="pending" ' + (a.status === 'pending' ? 'selected' : '') + '>অপেক্ষমাণ</option><option value="rejected" ' + (a.status === 'rejected' ? 'selected' : '') + '>প্রত্যাখ্যাত</option><option value="blocked" ' + (a.status === 'blocked' ? 'selected' : '') + '>ব্লক করা</option></select></td><td><button class="btn ghost" data-personal="' + a.id + '" type="button">নোটিশ</button></td></tr>').join('') + '</tbody></table></div>';
    $('#export-students').onclick = () => toCsv([['Student ID', 'Name', 'Phone', 'Course', 'Branch', 'Joined', 'Status'], ...data.map(a => [a.student_id, a.full_name, a.phone, a.course, a.branch, new Date(a.created_at).toLocaleDateString('en-CA'), a.status])], 'kazi-students.csv');
    host.querySelectorAll('[data-status]').forEach(s => s.onchange = async () => { const { error } = await db.from('applications').update({ status: s.value }).eq('id', s.dataset.status); status(st, error ? error.message : (s.value === 'blocked' ? 'শিক্ষার্থী ব্লক করা হয়েছে।' : 'শিক্ষার্থীর অবস্থা আপডেট হয়েছে।'), !!error); });
    host.querySelectorAll('[data-personal]').forEach(b => b.onclick = async () => { const a = data.find(x => x.id === b.dataset.personal); const title = prompt(a.full_name + '-এর নোটিশের শিরোনাম লিখুন'); if (!title) return; const body = prompt('নোটিশের বিস্তারিত লিখুন'); if (!body) return; const { error } = await db.from('notices').insert([{ title, body, active: true, student_id: a.student_id }]); status(st, error ? error.message : 'শিক্ষার্থীর ব্যক্তিগত নোটিশ পাঠানো হয়েছে।', !!error); });
  }
  async function loadAdminCourses() {
    const host = $('#admin-courses-list'); if (!host) return;
    const { data, error } = await db.from('courses').select('*').order('created_at', { ascending: false });
    if (error) { host.innerHTML = '<p class="status error">' + esc(error.message) + '</p>'; return; }
    host.innerHTML = (data || []).map(c => '<article class="notice-item"><b>' + esc(c.title_bn || c.title) + '</b> · ' + esc(c.title || '') + '<p>ফি: ' + esc(c.fee) + ' · সময়: ' + esc(c.duration) + ' · ' + (c.active === false ? 'Inactive' : 'Active') + '</p><button class="btn ghost" data-edit-course="' + c.id + '" type="button">এডিট</button> <button class="btn ghost" data-delete-course="' + c.id + '" type="button">মুছুন</button></article>').join('') || '<p>এখনো কোনো কাস্টম কোর্স যোগ করা হয়নি।</p>';
    host.querySelectorAll('[data-edit-course]').forEach(b => b.onclick = () => { const c = data.find(x => x.id === b.dataset.editCourse); ['slug', 'title', 'title_bn', 'description', 'curriculum', 'fee', 'duration', 'conditions'].forEach(k => { if ($('#course-' + k)) $('#course-' + k).value = c[k] || ''; }); const act = $('#course-active'); if (act) act.value = c.active === false ? 'false' : 'true'; $('#course-id').value = c.id; $('#course-submit').textContent = 'কোর্স আপডেট করুন'; });
    host.querySelectorAll('[data-delete-course]').forEach(b => b.onclick = async () => { if (confirm('এই কোর্স মুছবেন?')) { const { error } = await db.from('courses').delete().eq('id', b.dataset.deleteCourse); if (error) status(st, error.message, true); else loadAdminCourses(); } });
  }
  $('#course-admin-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target)); const id = d.id; delete d.id; d.active = d.active !== 'false'; delete d.image;
    const file = $('#course-image')?.files?.[0];
    try {
      if (file) { if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5242880) throw new Error('JPG/PNG/WebP ছবি দিন, সর্বোচ্চ ৫ MB।'); const ext = (file.name.split('.').pop() || 'jpg').toLowerCase(), path = 'courses/' + Date.now() + '.' + ext; const { error: upErr } = await db.storage.from('site-assets').upload(path, file, { contentType: file.type }); if (upErr) throw upErr; d.image_url = db.storage.from('site-assets').getPublicUrl(path).data.publicUrl; }
      const q = id ? await db.from('courses').update(d).eq('id', id) : await db.from('courses').insert([d]);
      if (q.error) throw q.error;
      e.target.reset(); $('#course-id').value = ''; $('#course-submit').textContent = 'কোর্স যোগ করুন'; status(st, 'কোর্স সেভ হয়েছে।'); await loadAdminCourses();
    } catch (err) { status(st, 'কোর্স সেভ হয়নি: ' + err.message, true); }
  });
  async function loadAdminNotices() {
    const host = $('#admin-notices'); if (!host) return;
    const { data, error } = await db.from('notices').select('*').order('created_at', { ascending: false }).limit(50);
    if (error) { host.innerHTML = '<p class="status error">' + esc(error.message) + '</p>'; return; }
    host.innerHTML = (data || []).map(n => '<article class="notice-item"><b>' + esc(n.title) + '</b>' + (n.student_id ? ' <small>· Student ID ' + esc(n.student_id) + '</small>' : '') + '<p>' + esc(n.body) + '</p><button class="btn ghost" data-del-notice="' + n.id + '" type="button">মুছুন</button></article>').join('') || '<p>কোনো নোটিশ নেই।</p>';
    host.querySelectorAll('[data-del-notice]').forEach(b => b.onclick = async () => { if (confirm('নোটিশ মুছবেন?')) { const { error } = await db.from('notices').delete().eq('id', b.dataset.delNotice); if (error) status(st, error.message, true); else loadAdminNotices(); } });
  }
  $('#notice-form')?.addEventListener('submit', async e => { e.preventDefault(); const title = $('#notice-title').value.trim(), body = $('#notice-body').value.trim(); const { error } = await db.from('notices').insert([{ title, body, active: true, student_id: null }]); if (error) { status(st, error.message, true); return; } e.target.reset(); status(st, 'নোটিশ প্রকাশিত হয়েছে।'); loadAdminNotices(); });
  async function loadAdminBanners() {
    const host = $('#admin-banners-list'); if (!host) return;
    const { data, error } = await db.from('banners').select('*').order('created_at', { ascending: false });
    if (error) { host.innerHTML = '<p class="status error">' + esc(error.message) + '</p>'; return; }
    host.innerHTML = (data || []).map(b => '<article class="notice-item"><b>' + esc(b.title) + '</b><p><a target="_blank" rel="noopener" href="' + esc(b.target_url) + '">ব্যানারের লিংক</a></p><img src="' + esc(b.image_url) + '" alt="" style="width:100%;max-width:300px;border-radius:10px"><br><button class="btn ghost" data-toggle-banner="' + b.id + '" data-active="' + b.active + '" type="button">' + (b.active ? 'লুকান' : 'প্রকাশ করুন') + '</button> <button class="btn ghost" data-delete-banner="' + b.id + '" type="button">মুছুন</button></article>').join('') || '<p>কোনো ব্যানার নেই।</p>';
    host.querySelectorAll('[data-toggle-banner]').forEach(b => b.onclick = async () => { const { error } = await db.from('banners').update({ active: b.dataset.active !== 'true' }).eq('id', b.dataset.toggleBanner); if (error) status(st, error.message, true); else loadAdminBanners(); });
    host.querySelectorAll('[data-delete-banner]').forEach(b => b.onclick = async () => { if (confirm('ব্যানার মুছবেন?')) { const { error } = await db.from('banners').delete().eq('id', b.dataset.deleteBanner); if (error) status(st, error.message, true); else loadAdminBanners(); } });
  }
  $('#banner-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const f = $('#banner-image').files?.[0], title = $('#banner-title').value.trim(), url = $('#banner-url').value.trim(), btn = e.target.querySelector('[type=submit]');
    if (!f || !url) { status(st, 'ব্যানারের ছবি ও ক্লিকের লিংক দিন।', true); return; }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || f.size > 5 * 1024 * 1024) { status(st, 'JPG/PNG/WebP ছবি দিন, সর্বোচ্চ ৫ MB।', true); return; }
    btn.disabled = true; btn.textContent = 'আপলোড হচ্ছে…';
    try {
      const ext = (f.name.split('.').pop() || 'jpg').toLowerCase(), path = Date.now() + '-' + Math.random().toString(36).slice(2) + '.' + ext;
      const { error: upErr } = await db.storage.from('site-banners').upload(path, f, { contentType: f.type, upsert: false });
      if (upErr) throw new Error('Storage upload: ' + upErr.message);
      const { data: pub } = db.storage.from('site-banners').getPublicUrl(path);
      const { error } = await db.from('banners').insert([{ title, image_url: pub.publicUrl, target_url: url, active: true }]);
      if (error) throw error;
      e.target.reset(); status(st, 'ব্যানার সফলভাবে প্রকাশিত হয়েছে।'); await loadAdminBanners();
    } catch (err) { status(st, 'ব্যানার আপলোড হয়নি: ' + (err.message || 'অজানা সমস্যা'), true); }
    finally { btn.disabled = false; btn.textContent = 'ব্যানার প্রকাশ করুন'; }
  });
  async function loadAdminAlbum() {
    const host = $('#admin-album-list'); if (!host) return;
    const { data, error } = await db.from('photo_album').select('*').order('created_at', { ascending: false });
    if (error) { host.innerHTML = '<p class="status error">' + esc(error.message) + '</p>'; return; }
    host.innerHTML = (data || []).map(a => '<article class="notice-item"><img src="' + esc(a.image_url) + '" alt="" style="width:100%;max-width:260px;height:150px;object-fit:cover;border-radius:12px"><p><b>' + esc(a.title) + '</b> ' + (a.pinned ? '<span class="tag">হোমপেজে Pin করা</span>' : '') + '</p><button class="btn ghost" data-pin-photo="' + a.id + '" data-pinned="' + a.pinned + '" type="button">' + (a.pinned ? 'Unpin করুন' : 'হোমপেজে Pin করুন') + '</button> <button class="btn ghost" data-del-photo="' + a.id + '" type="button">মুছুন</button></article>').join('') || '<p>অ্যালবামে এখনো ছবি নেই।</p>';
    host.querySelectorAll('[data-pin-photo]').forEach(b => b.onclick = async () => { const pin = b.dataset.pinned !== 'true'; if (pin) { const { data: pinned } = await db.from('photo_album').select('id').eq('pinned', true).eq('active', true); if ((pinned || []).length >= 2) { status(st, 'একসঙ্গে সর্বোচ্চ ২টি ছবি Pin করা যাবে। আগে একটি Unpin করুন।', true); return; } } const { error } = await db.from('photo_album').update({ pinned: pin }).eq('id', b.dataset.pinPhoto); if (error) status(st, 'Pin/Unpin হয়নি: ' + error.message, true); else { status(st, pin ? 'ছবি হোমপেজে Pin হয়েছে।' : 'ছবি Unpin হয়েছে।'); loadAdminAlbum(); } });
    host.querySelectorAll('[data-del-photo]').forEach(b => b.onclick = async () => { if (confirm('এই ছবি অ্যালবাম থেকে মুছবেন?')) { const { error } = await db.from('photo_album').delete().eq('id', b.dataset.delPhoto); if (error) status(st, 'ছবি মুছতে সমস্যা: ' + error.message, true); else loadAdminAlbum(); } });
  }
  $('#album-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const f = $('#album-image').files?.[0], title = $('#album-title').value.trim();
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) { status(st, 'ছবির সাইজ সর্বোচ্চ ৫ MB হতে পারবে।', true); return; }
    const btn = e.target.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = 'আপলোড হচ্ছে…';
    try {
      const ext = (f.name.split('.').pop() || 'jpg').toLowerCase(), path = 'album/' + Date.now() + '-' + Math.random().toString(36).slice(2) + '.' + ext;
      const { error: upErr } = await db.storage.from('site-album').upload(path, f, { contentType: f.type, upsert: false });
      if (upErr) throw upErr;
      const { data: pub } = db.storage.from('site-album').getPublicUrl(path);
      const { error } = await db.from('photo_album').insert([{ title, image_url: pub.publicUrl, active: true, pinned: false }]);
      if (error) throw error;
      e.target.reset(); status(st, 'ছবি Photo Album-এ যোগ হয়েছে।'); await loadAdminAlbum();
    } catch (err) { status(st, 'ছবি আপলোড হয়নি: ' + (err.message || 'Supabase Storage policy বা bucket সেটিং পরীক্ষা করুন।'), true); }
    finally { btn.disabled = false; btn.textContent = 'অ্যালবামে ছবি যোগ করুন'; }
  });
  async function loadAdminClasses() {
    const host = $('#admin-classes-list'); if (!host || !db) return;
    const sel = $('#class-course-slug');
    const { data: courses } = await db.from('courses').select('slug,title,title_bn').order('created_at', { ascending: true });
    const all = mergeCourses(courses || []);
    if (sel && !sel.options.length) sel.innerHTML = all.map(c => '<option value="' + esc(c.slug) + '">' + esc(c.title_bn || c.title) + '</option>').join('');
    const { data, error } = await db.from('classes').select('*').order('created_at', { ascending: false }).limit(100);
    if (error) { host.innerHTML = '<p class="status error">ক্লাস লোড হয়নি: ' + esc(error.message) + '</p>'; return; }
    host.innerHTML = (data || []).map(cl => '<article class="notice-item"><b>' + esc(cl.title) + '</b><p>কোর্স: ' + esc(cl.course_slug) + ' · ' + esc(cl.schedule_text || '') + '</p><p>' + (cl.starts_at ? esc(new Date(cl.starts_at).toLocaleString('bn-BD')) + ' · ' : '') + (cl.active === false ? 'বন্ধ' : 'চালু') + '</p><button class="btn ghost" data-del-class="' + cl.id + '" type="button">মুছুন</button></article>').join('') || '<p>এখনো কোনো ক্লাস যোগ করা হয়নি।</p>';
    host.querySelectorAll('[data-del-class]').forEach(b => b.onclick = async () => { if (confirm('এই ক্লাস মুছবেন?')) { const { error } = await db.from('classes').delete().eq('id', b.dataset.delClass); if (error) status(st, error.message, true); else loadAdminClasses(); } });
  }
  $('#class-admin-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    try {
      const payload = { course_slug: slugify($('#class-course-slug')?.value || ''), title: $('#class-title')?.value?.trim(), schedule_text: $('#class-schedule')?.value?.trim(), starts_at: $('#class-starts')?.value ? new Date($('#class-starts').value).toISOString() : null, zoom_url: $('#class-zoom-url')?.value?.trim(), zoom_passcode: $('#class-zoom-passcode')?.value?.trim(), active: $('#class-active')?.value !== 'false' };
      if (!payload.course_slug || !payload.title) throw new Error('কোর্স ও ক্লাসের শিরোনাম দিন।');
      const { error } = await db.from('classes').insert([payload]);
      if (error) throw error;
      e.target.reset(); status(st, 'ক্লাস যোগ হয়েছে। শুধু ওই কোর্সে ভর্তি শিক্ষার্থীরাই Portal-এ Zoom লিংক দেখবে।'); await loadAdminClasses();
    } catch (err) { status(st, 'ক্লাস যোগ হয়নি: ' + err.message, true); }
  });
  async function saveSiteValue(key, value) { const { error } = await db.from('site_content').upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' }); if (error) throw error; }
  async function loadContentEditors() {
    const home = $('#home-content-fields');
    if (home) {
      const fields = [['hero_title', 'হোমপেজের প্রধান শিরোনাম'], ['hero_tagline', 'শিরোনামের ছোট লাইন'], ['hero_description', 'প্রধান পরিচিতি'], ['courses_heading', 'কোর্স সেকশনের শিরোনাম'], ['courses_description', 'কোর্স সেকশনের বিবরণ'], ['why_title', 'Why Choose Us শিরোনাম'], ['why_description', 'Why Choose Us বর্ণনা'], ['approach_title', 'Our Approach শিরোনাম'], ['approach_description', 'Our Approach বর্ণনা']];
      const { data, error } = await db.from('site_content').select('key,value');
      if (error) { home.innerHTML = '<p class="status error">হোমপেজ লেখা লোড হয়নি: ' + esc(error.message) + '</p>'; }
      else { const v = Object.fromEntries((data || []).map(x => [x.key, x.value])); home.innerHTML = fields.map(([k, l]) => '<label class="field full"><span>' + esc(l) + '</span><textarea name="' + k + '">' + esc(v[k] || '') + '</textarea></label>').join(''); }
    }
    const about = $('#about-content-fields');
    if (about) {
      const keys = [['about_title', 'About Us শিরোনাম'], ['about_intro', 'About Us পরিচিতি'], ['about_details', 'About Us বিস্তারিত'], ['about_mission', 'আমাদের লক্ষ্য']];
      const { data } = await db.from('site_content').select('key,value');
      const v = Object.fromEntries((data || []).map(x => [x.key, x.value]));
      about.innerHTML = keys.map(([k, l]) => '<label class="field full"><span>' + esc(l) + '</span><textarea name="' + k + '" rows="3">' + esc(v[k] || '') + '</textarea></label>').join('');
    }
    const approach = $('#approach-content-fields');
    if (approach) {
      const { data } = await db.from('site_content').select('key,value');
      const v = Object.fromEntries((data || []).map(x => [x.key, x.value]));
      const defs = { 1: ['Clear Lessons', 'সহজ ব্যাখ্যা'], 2: ['Practical Tasks', 'বাস্তব অনুশীলন'], 3: ['Skill Development', 'দক্ষতা উন্নয়ন'], 4: ['Guided Learning', 'ধাপে ধাপে শেখা'] };
      approach.innerHTML = '<label class="field full"><span>সেকশনের শিরোনাম</span><input name="approach_title" value="' + esc(v.approach_title || 'Learn it. Practice it. Use it.') + '"></label>' +
        '<label class="field full"><span>সেকশনের বর্ণনা</span><textarea name="approach_description">' + esc(v.approach_description || '') + '</textarea></label>' +
        [1, 2, 3, 4].map(i => '<div class="field full"><b>বাটন ' + i + '</b><div class="fields"><label class="field"><span>ইংরেজি শিরোনাম</span><input name="approach_' + i + '_title" value="' + esc(v['approach_' + i + '_title'] || defs[i][0]) + '"></label><label class="field"><span>বাংলা বর্ণনা</span><input name="approach_' + i + '_desc" value="' + esc(v['approach_' + i + '_desc'] || defs[i][1]) + '"></label><label class="field full"><span>লিংক</span><input name="approach_' + i + '_url" value="' + esc(v['approach_' + i + '_url'] || '') + '"></label></div></div>').join('') +
        '<label class="field"><span>মূল বাটনের লেখা</span><input name="approach_button_text" value="' + esc(v.approach_button_text || 'আমাদের সম্পর্কে') + '"></label><label class="field"><span>মূল বাটনের লিংক</span><input name="approach_button_url" value="' + esc(v.approach_button_url || 'about.html') + '"></label>';
    }
    const logoArea = $('#logo-preview-area');
    if (logoArea) { const { data } = await db.from('site_content').select('value').eq('key', 'site_logo').maybeSingle(); logoArea.innerHTML = data?.value ? '<p>বর্তমান Logo</p><img src="' + esc(data.value) + '" alt="Logo" style="width:90px;border-radius:12px">' : '<p class="muted">কাস্টম Logo যোগ করা হয়নি।</p>'; }
  }
  $('#home-content-form')?.addEventListener('submit', async e => { e.preventDefault(); try { for (const [k, v] of new FormData(e.target)) await saveSiteValue(k, String(v).trim()); status(st, 'হোমপেজের লেখা সেভ হয়েছে।'); } catch (err) { status(st, 'সেভ হয়নি: ' + err.message, true); } });
  $('#about-content-form')?.addEventListener('submit', async e => { e.preventDefault(); try { for (const [k, v] of new FormData(e.target)) await saveSiteValue(k, String(v).trim()); status(st, 'About Us সেভ হয়েছে।'); } catch (err) { status(st, 'সেভ হয়নি: ' + err.message, true); } });
  $('#approach-content-form')?.addEventListener('submit', async e => { e.preventDefault(); try { for (const [k, v] of new FormData(e.target)) await saveSiteValue(k, String(v).trim()); status(st, 'Our Approach সেভ হয়েছে।'); } catch (err) { status(st, 'সেভ হয়নি: ' + err.message, true); } });
  $('#logo-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const f = $('#site-logo-file')?.files?.[0];
    if (!f) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || f.size > 5242880) { status(st, 'JPG/PNG/WebP ছবি দিন, সর্বোচ্চ ৫ MB।', true); return; }
    try {
      const ext = (f.name.split('.').pop() || 'png').toLowerCase(), path = 'branding/logo-' + Date.now() + '.' + ext;
      const { error } = await db.storage.from('site-assets').upload(path, f, { contentType: f.type });
      if (error) throw error;
      const url = db.storage.from('site-assets').getPublicUrl(path).data.publicUrl;
      await saveSiteValue('site_logo', url);
      $$('.brand img').forEach(img => img.src = url);
      status(st, 'Logo পরিবর্তন হয়েছে।'); loadContentEditors();
    } catch (err) { status(st, 'Logo পরিবর্তন হয়নি: ' + err.message, true); }
  });
  $('#admin-logout')?.addEventListener('click', async () => { await db.auth.signOut(); panel.classList.add('hidden'); area.classList.remove('hidden'); });
}

/* ============ 12. Our Approach public text/links ============ */
async function loadApproach() {
  if (!db) return;
  try {
    const { data } = await db.from('site_content').select('key,value');
    const v = Object.fromEntries((data || []).map(x => [x.key, x.value]));
    $$('[data-approach-item]').forEach(el => {
      const i = el.dataset.approachItem;
      const t = el.querySelector('[data-ap-title]'), d = el.querySelector('[data-ap-desc]'), a = el.querySelector('a');
      if (v['approach_' + i + '_title'] && t) t.textContent = v['approach_' + i + '_title'];
      if (v['approach_' + i + '_desc'] && d) d.textContent = v['approach_' + i + '_desc'];
      if (v['approach_' + i + '_url'] && a) a.href = v['approach_' + i + '_url'];
    });
    const btn = document.querySelector('[data-approach-button]');
    if (btn) { if (v.approach_button_text) btn.textContent = v.approach_button_text; if (v.approach_button_url) btn.href = v.approach_button_url; }
    const img = $('#approach-image'); if (img && v.approach_image_url) { img.src = v.approach_image_url; img.classList.remove('hidden'); }
  } catch (_) {}
}
loadApproach();

/* ============ 13. Contact / enquiry form -> WhatsApp ============ */
const ef = $('#enquiry-form');
if (ef) ef.addEventListener('submit', e => { e.preventDefault(); const d = Object.fromEntries(new FormData(ef)); window.open('https://wa.me/' + WA + '?text=' + encodeURIComponent('KAZI IT AND INSTITUTE\n' + Object.entries(d).map(x => x[0] + ': ' + x[1]).join('\n')), '_blank', 'noopener'); });

/* ============ 14. Branch cards ============ */
$$('.branch-card').forEach((el, i) => {
  const b = C.BRANCHES?.[i]; if (!b) return;
  const name = el.querySelector('[data-branch-name]'), addr = el.querySelector('[data-branch-address]'), map = el.querySelector('iframe');
  if (name) name.textContent = b.name; if (addr) addr.textContent = b.address;
  if (map) map.src = 'https://maps.google.com/maps?q=' + encodeURIComponent(b.mapQuery) + '&output=embed';
});
})();
