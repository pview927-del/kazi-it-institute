-- KAZI IT AND INSTITUTE — seed the six established courses.
-- Run AFTER 00-complete-migration.sql, in Supabase SQL Editor.
-- ON CONFLICT DO NOTHING: courses the admin already edited are never overwritten.
-- Fees/durations below are the existing "confirm from the office" placeholders
-- from the old course pages — no fees were invented. Admins can set the real
-- fee, duration, image and curriculum from Admin Dashboard -> Course Management,
-- and the website updates automatically.
insert into public.courses (slug, title, title_bn, description, curriculum, fee, duration, conditions, active, sort_order) values
('computer-fundamentals','Computer Fundamentals','কম্পিউটার ফান্ডামেন্টাল','কম্পিউটার পরিচিতি ও টাইপিং, ফাইল ও ফোল্ডার ব্যবস্থাপনা, ইন্টারনেট, ইমেইল ও অনলাইন নিরাপত্তা এবং দৈনন্দিন ডিজিটাল কাজের অনুশীলন।','কম্পিউটার পরিচিতি ও টাইপিং
ফাইল ও ফোল্ডার ব্যবস্থাপনা
ইন্টারনেট, ইমেইল ও অনলাইন নিরাপত্তা
দৈনন্দিন ডিজিটাল কাজের অনুশীলন','অফিস থেকে নিশ্চিত করুন','ব্যাচ অনুযায়ী নিশ্চিত করুন','ভর্তির আগে অফিস থেকে নিশ্চিত করুন',true,1),
('microsoft-office','Microsoft Office','মাইক্রোসফট অফিস','Word, Excel ও PowerPoint ব্যবহার করে ডকুমেন্ট, হিসাব এবং প্রেজেন্টেশন তৈরির অনুশীলন।','MS Word ডকুমেন্ট তৈরি
Excel শিট ও ফর্মুলা
PowerPoint প্রেজেন্টেশন
বাস্তব কাজের ফাইল অনুশীলন','অফিস থেকে নিশ্চিত করুন','ব্যাচ অনুযায়ী নিশ্চিত করুন','ভর্তির আগে অফিস থেকে নিশ্চিত করুন',true,2),
('graphic-design','Graphic Design','গ্রাফিক ডিজাইন','ডিজাইনের মৌলিক নিয়ম, রং ও টাইপোগ্রাফি, সোশ্যাল মিডিয়া পোস্ট ডিজাইন ও প্র্যাকটিস প্রজেক্ট।','ডিজাইনের মৌলিক নিয়ম
রং ও টাইপোগ্রাফি
সোশ্যাল মিডিয়া পোস্ট ডিজাইন
প্র্যাকটিস প্রজেক্ট তৈরি','অফিস থেকে নিশ্চিত করুন','ব্যাচ অনুযায়ী নিশ্চিত করুন','ভর্তির আগে অফিস থেকে নিশ্চিত করুন',true,3),
('digital-marketing','Digital Marketing','ডিজিটাল মার্কেটিং','কনটেন্ট পরিকল্পনা, সামাজিক মাধ্যম ও অনলাইন প্রচারের ভিত্তি, ধাপে ধাপে অনুশীলনসহ।','ডিজিটাল মার্কেটিংয়ের মৌলিক ধারণা
কনটেন্ট পরিকল্পনা ও সামাজিক মাধ্যম
অনলাইন প্রচারের ভিত্তি
বাস্তব কাজের সঙ্গে পরিচিতি','অফিস থেকে নিশ্চিত করুন','ব্যাচ অনুযায়ী নিশ্চিত করুন','ভর্তির আগে অফিস থেকে নিশ্চিত করুন',true,4),
('web-design','Web Design','ওয়েব ডিজাইন','HTML, CSS এবং মোবাইল-ফ্রেন্ডলি ওয়েবসাইট তৈরির ভিত্তি, ধাপে ধাপে অনুশীলনসহ।','HTML-এর ভিত্তি
CSS দিয়ে ডিজাইন
মোবাইল-ফ্রেন্ডলি (responsive) ওয়েবসাইট
বাস্তব প্রজেক্ট অনুশীলন','অফিস থেকে নিশ্চিত করুন','ব্যাচ অনুযায়ী নিশ্চিত করুন','ভর্তির আগে অফিস থেকে নিশ্চিত করুন',true,5),
('custom-learning','Custom Learning Path','নিজের লক্ষ্য অনুযায়ী শেখা','আপনার আগ্রহ, বর্তমান দক্ষতা ও লক্ষ্যের ভিত্তিতে সাজানো শেখার পথ ও পরামর্শ।','লক্ষ্য অনুযায়ী শেখার পরিকল্পনা
মৌলিক ধারণা ও ধাপে ধাপে অনুশীলন
বাস্তব কাজের সঙ্গে পরিচিতি
পরবর্তী দক্ষতা উন্নয়নের প্রস্তুতি','অফিস থেকে নিশ্চিত করুন','ব্যাচ অনুযায়ী নিশ্চিত করুন','ভর্তির আগে অফিস থেকে নিশ্চিত করুন',true,6)
on conflict (slug) do nothing;
