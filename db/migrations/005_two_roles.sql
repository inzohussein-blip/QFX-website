-- دوران للفريق فقط: مدير ومحرر.
-- حسابات «مشاهد» الموجودة تُوقف (لا تُرقّى لمحرر تلقائياً حتى لا تكسب صلاحية تعديل لم تُمنح لها)،
-- والمدير يعيد تفعيل من يريد كمحرر من صفحة «الفريق». قيمة 'viewer' تبقى في النوع للتوافق مع البيانات القديمة.
update profiles set disabled = true where role = 'viewer';
alter table profiles alter column role set default 'editor';
