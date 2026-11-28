export const APP_NAME = "Machine Tracker";

// The two recurring maintenance programmes every machine goes through.
// Discharge is NOT a cycle: it is an incident record (see DISCHARGE below).
// Rename the labels here to rename them everywhere in the UI.
export const CYCLES = [
  { key: "service", label: "Service", plural: "Servicing", verb: "serviced" },
  { key: "check", label: "Check", plural: "Checks", verb: "checked" },
] as const;

export type CycleKey = (typeof CYCLES)[number]["key"];
export const CYCLE_KEYS = CYCLES.map((c) => c.key) as CycleKey[];

export function cycleMeta(key: string) {
  return CYCLES.find((c) => c.key === key) ?? CYCLES[0];
}

// A discharge = a fire extinguisher was released on a machine (e.g. after a fire).
// It tags the machine as "Discharged" until an admin clears it after inspection.
export const DISCHARGE = { label: "Discharge", plural: "Discharges", tag: "Discharged" } as const;

export const ROLES = ["viewer", "admin", "superadmin"] as const;
export type Role = (typeof ROLES)[number];

export const ACTIVITY_KINDS = ["minor", "major"] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

export const ACTIVITY_STATUSES = ["scheduled", "in_progress", "completed", "cancelled"] as const;
export type ActivityStatus = (typeof ACTIVITY_STATUSES)[number];

export const CRITICALITY = ["low", "medium", "high"] as const;

export const LOOKUP_KINDS = [
  { key: "category", label: "Machine categories" },
  { key: "make", label: "Makes / manufacturers" },
  { key: "site", label: "Sites / locations" },
  { key: "department", label: "Departments" },
  { key: "teamType", label: "Team types" },
  { key: "extinguisherType", label: "Extinguisher types" },
] as const;
export type LookupKind = (typeof LOOKUP_KINDS)[number]["key"];

export const DEFAULT_LOOKUPS: Record<LookupKind, string[]> = {
  category: [
    "Excavator", "Haul truck", "Drill rig", "Dozer", "Grader", "Wheel loader",
    "Backhoe loader", "Water bowser", "Light vehicle", "Crusher", "Conveyor",
    "Generator", "Compressor", "Pump", "Crane", "Forklift", "Lighting tower",
  ],
  make: ["Caterpillar", "Komatsu", "Volvo", "Hitachi", "Liebherr", "Sandvik", "Epiroc", "Atlas Copco", "Sany", "Hyundai"],
  site: ["Main pit", "Processing plant", "Workshop", "Stockpile area", "Camp"],
  department: ["Mining", "Processing", "Maintenance", "Logistics", "Safety"],
  teamType: ["Mechanical", "Electrical", "Inspection", "Contractor", "Operator crew"],
  extinguisherType: ["Dry chemical powder (ABC)", "CO2", "Foam", "Wet chemical", "Water mist", "Automatic fire suppression system"],
};

export const DEFAULT_SETTINGS = {
  defaultIntervals: { service: 90, check: 90 },
  reportThresholdDays: 14,
  guardWindowDays: 14,
  dueSoonDays: 14,
};
