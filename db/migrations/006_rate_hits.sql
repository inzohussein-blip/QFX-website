-- حد المحاولات المشترك (الدخول والاسترداد): يبقى بعد إعادة النشر بدل الذاكرة فقط.
-- يُنظَّف يومياً من مهمة retention في البوت.
create table if not exists rate_hits (
  key text primary key,
  n integer not null default 1,
  reset_at timestamptz not null
);
create index if not exists rate_hits_reset_idx on rate_hits (reset_at);
