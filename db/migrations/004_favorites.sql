-- المفضلة: علامة على المنشورات المهمة (أخبار، أجندة، تحليلات) لعرضها بصفحة واحدة
alter table posts add column if not exists starred boolean not null default false;
create index if not exists posts_starred_idx on posts (created_at desc) where starred;
