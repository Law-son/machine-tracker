import Link from "next/link";
import { getMachineRows } from "@/lib/queries";
import { getLookupNames } from "@/lib/services";
import { CYCLES, DISCHARGE } from "@/lib/constants";
import { canWrite, requireUser } from "@/lib/session";
import { Badge, btn, Card, Empty, PageHeader, Table, td, th } from "@/components/ui";
import { DueBadge, StateBadge } from "@/components/cycle";

export default async function MachinesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; site?: string; status?: string; retired?: string }>;
}) {
  const sp = await searchParams;
  const user = await requireUser();
  const filter: Record<string, unknown> = {};
  if (sp.retired !== "1") filter.retired = false;
  if (sp.category) filter.category = sp.category;
  if (sp.site) filter.site = sp.site;
  if (sp.q) {
    const rx = new RegExp(sp.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ assetTag: rx }, { name: rx }, { serialNumber: rx }, { model: rx }];
  }
  let rows = await getMachineRows(filter);
  if (sp.status === "overdue" || sp.status === "due_soon") rows = rows.filter((r) => r.worstState === sp.status);
  if (sp.status === "discharged") rows = rows.filter((r) => r.discharge.open);
  const [categories, sites] = await Promise.all([getLookupNames("category"), getLookupNames("site")]);

  return (
    <>
      <PageHeader
        title="Machines"
        subtitle={`${rows.length} machine${rows.length === 1 ? "" : "s"}`}
        actions={canWrite(user.role) && <Link href="/machines/new" className={btn.primary}>Add machine</Link>}
      />
      <form className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
        <input name="q" placeholder="Search tag, name, serial…" defaultValue={sp.q} className="col-span-2" />
        <select name="category" defaultValue={sp.category ?? ""}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select name="site" defaultValue={sp.site ?? ""}>
          <option value="">All sites</option>
          {sites.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select name="status" defaultValue={sp.status ?? ""} className="col-span-2 sm:col-span-1">
          <option value="">Any status</option>
          <option value="overdue">Has overdue cycle</option>
          <option value="due_soon">Has cycle due soon</option>
          <option value="discharged">Tagged Discharged</option>
        </select>
        <button className={btn.secondary + " col-span-2 sm:col-span-5 sm:w-fit"}>Apply filters</button>
      </form>
      <Card className="!p-0">
        {rows.length === 0 ? <Empty>No machines match.</Empty> : (
          <>
          {/* Phones: one compact card per machine */}
          <ul className="divide-y divide-border md:hidden">
            {rows.map((m) => (
              <li key={m.id}>
                <Link href={`/machines/${m.id}`} className="block px-4 py-3 active:bg-background">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-medium text-brand">{m.assetTag}</div>
                      <div className="truncate text-sm">{m.name}</div>
                      <div className="truncate text-xs text-muted">{[m.category, m.site].filter(Boolean).join(" · ") || "—"}</div>
                    </div>
                    <div className="flex shrink-0 flex-wrap justify-end gap-1">
                      {m.retired ? <Badge>Retired</Badge> : <StateBadge state={m.worstState} />}
                      {m.discharge.open && <Badge tone="bad">{DISCHARGE.tag}</Badge>}
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
                    {CYCLES.map((c) => (
                      <span key={c.key} className="inline-flex items-center gap-1.5">{c.label} <DueBadge info={m.cycles[c.key]} /></span>
                    ))}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          {/* Tablets and up: full table */}
          <div className="hidden md:block">
          <Table>
            <thead>
              <tr>
                <th className={th}>Machine</th>
                <th className={th}>Category</th>
                <th className={th}>Site</th>
                {CYCLES.map((c) => <th key={c.key} className={th}>{c.label}</th>)}
                <th className={th}>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.id} className="hover:bg-background/60">
                  <td className={td}>
                    <Link href={`/machines/${m.id}`} className="font-medium text-brand hover:underline">{m.assetTag}</Link>
                    <div className="text-xs text-muted">{m.name}</div>
                  </td>
                  <td className={td}>{m.category || "—"}</td>
                  <td className={td}>{m.site || "—"}</td>
                  {CYCLES.map((c) => <td key={c.key} className={td}><DueBadge info={m.cycles[c.key]} /></td>)}
                  <td className={td}>
                    <div className="flex flex-wrap gap-1">
                      {m.retired ? <Badge>Retired</Badge> : <StateBadge state={m.worstState} />}
                      {m.discharge.open && <Badge tone="bad">{DISCHARGE.tag}</Badge>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          </div>
          </>
        )}
      </Card>
    </>
  );
}
