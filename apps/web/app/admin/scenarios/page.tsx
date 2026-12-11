import type { ScenarioLogEntry } from "@qfx/shared";
import { ScenariosEditor } from "@/components/admin/scenarios-editor";
import { PageHeader } from "@/components/admin/ui";
import { canEdit, getAdminContext } from "@/lib/admin/session";
import { loadAdminSettings, loadState } from "@/lib/admin/settings";

export const metadata = { title: "السيناريوهات" };

export default async function ScenariosPage() {
  const ctx = (await getAdminContext())!;
  const [s, log] = await Promise.all([loadAdminSettings(ctx), loadState<ScenarioLogEntry[]>(ctx, "scenario_log", [])]);
  return (
    <>
      <PageHeader
        title="السيناريوهات"
        description="أتمتة بدون برمجة: عندما يصل خبر أو تنبيه أو توصية ← إذا تحققت الشروط ← انشر في قناة محددة، اطلب موافقتك، نبّهك، أو أرسله لـ n8n/Make. تعمل بالترتيب من الأعلى للأسفل، قبل سياسة النشر العادية."
      />
      <ScenariosEditor
        initial={s.scenarios}
        dests={s.destinations.map((d) => ({ id: d.id, label: d.label || d.chat_id }))}
        log={log}
        canEdit={canEdit(ctx.role)}
      />
    </>
  );
}
