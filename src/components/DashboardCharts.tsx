"use client";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type StatusRow = { cycle: string; "On track": number; "Due soon": number; Overdue: number; "In progress": number };
type MonthRow = { month: string; Service: number; Check: number };
type TeamRow = { team: string; completed: number };

const axis = { fontSize: 12, fill: "var(--muted)" };
const tip = { background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 };

export function StatusChart({ data }: { data: StatusRow[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} layout="vertical" margin={{ left: 8 }}>
        <CartesianGrid stroke="var(--border)" horizontal={false} />
        <XAxis type="number" tick={axis} allowDecimals={false} />
        <YAxis type="category" dataKey="cycle" tick={axis} width={70} />
        <Tooltip contentStyle={tip} cursor={{ fill: "var(--border)", opacity: 0.4 }} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="Overdue" stackId="a" fill="var(--bad)" />
        <Bar dataKey="Due soon" stackId="a" fill="var(--warn)" />
        <Bar dataKey="In progress" stackId="a" fill="var(--info)" />
        <Bar dataKey="On track" stackId="a" fill="var(--ok)" />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function MonthlyChart({ data }: { data: MonthRow[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data}>
        <CartesianGrid stroke="var(--border)" vertical={false} />
        <XAxis dataKey="month" tick={axis} />
        <YAxis tick={axis} allowDecimals={false} />
        <Tooltip contentStyle={tip} cursor={{ fill: "var(--border)", opacity: 0.4 }} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="Service" fill="var(--brand)" />
        <Bar dataKey="Check" fill="var(--info)" />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function TeamChart({ data }: { data: TeamRow[] }) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(160, data.length * 44)}>
      <BarChart data={data} layout="vertical" margin={{ left: 8 }}>
        <CartesianGrid stroke="var(--border)" horizontal={false} />
        <XAxis type="number" tick={axis} allowDecimals={false} />
        <YAxis type="category" dataKey="team" tick={axis} width={120} />
        <Tooltip contentStyle={tip} cursor={{ fill: "var(--border)", opacity: 0.4 }} />
        <Bar dataKey="completed" name="Completed (90d)" fill="var(--brand)" radius={[0, 4, 4, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
