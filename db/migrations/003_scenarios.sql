-- أماكن نشر محددة لمنشور واحد (السيناريوهات). null = كل الأماكن التي تقبل نوعه
alter table posts add column if not exists targets text[];
