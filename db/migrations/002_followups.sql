-- متابعة الاشتراكات المميزة، إشعار المقالات، وفهارس الإرسال

-- آخر تذكير بقرب انتهاء الاشتراك (يُصفَّر عند التجديد)
alter table leads add column if not exists paid_reminded_at timestamptz;
create index if not exists leads_paid_until_idx on leads (paid_until) where plan = 'paid';

-- فهرس الاهتمامات: يسرّع اختيار العملاء المهتمين بموضوع الإشعار (topics @> '{x}')
create index if not exists leads_topics_gin on leads using gin (topics);

-- متى أُرسل إشعار المقال للعملاء (مرة واحدة لكل مقال، حتى المجدول لاحقاً)
alter table articles add column if not exists notified_at timestamptz;
update articles set notified_at = now() where status = 'published' and notified_at is null;
create index if not exists articles_notify_idx on articles (published_at) where status = 'published' and notified_at is null;
