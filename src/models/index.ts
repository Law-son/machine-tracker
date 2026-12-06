import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import { ACTIVITY_KINDS, ACTIVITY_STATUSES, CRITICALITY, CYCLE_KEYS, DEFAULT_SETTINGS } from "@/lib/constants";

// Reuses the compiled model across hot reloads; types come from the schema definition.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function model<S extends Schema<any, any, any, any, any, any, any, any>>(name: string, schema: S) {
  return (mongoose.models[name] || mongoose.model(name, schema)) as unknown as Model<InferSchemaType<S>>;
}

/* ---------- Lookup lists (categories, sites, departments, ...) ---------- */
const lookupSchema = new Schema(
  {
    kind: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);
lookupSchema.index({ kind: 1, name: 1 }, { unique: true });
export const Lookup = model("Lookup", lookupSchema);

/* ---------- Settings (single document) ---------- */
const settingSchema = new Schema({
  key: { type: String, default: "global", unique: true },
  defaultIntervals: {
    service: { type: Number, default: DEFAULT_SETTINGS.defaultIntervals.service },
    check: { type: Number, default: DEFAULT_SETTINGS.defaultIntervals.check },
  },
  reportThresholdDays: { type: Number, default: DEFAULT_SETTINGS.reportThresholdDays },
  guardWindowDays: { type: Number, default: DEFAULT_SETTINGS.guardWindowDays },
  dueSoonDays: { type: Number, default: DEFAULT_SETTINGS.dueSoonDays },
});
export const Setting = model("Setting", settingSchema);

/* ---------- Machine ---------- */
const cycleState = {
  intervalDays: { type: Number, default: null }, // null => use global default
  lastDoneAt: { type: Date, default: null },
  lastTeam: { type: Schema.Types.ObjectId, ref: "Team", default: null },
  nextDueAt: { type: Date, index: true },
};
const machineSchema = new Schema(
  {
    assetTag: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, default: "" },
    make: { type: String, default: "" },
    model: { type: String, default: "" },
    serialNumber: { type: String, default: "" },
    year: { type: Number },
    site: { type: String, default: "" },
    department: { type: String, default: "" },
    criticality: { type: String, enum: CRITICALITY, default: "medium" },
    commissionedAt: { type: Date },
    meterReading: { type: Number },
    notes: { type: String, default: "" },
    retired: { type: Boolean, default: false },
    cycles: {
      service: cycleState,
      check: cycleState,
    },
  },
  { timestamps: true },
);
machineSchema.index({ name: "text", assetTag: "text", serialNumber: "text" });
export const Machine = model("Machine", machineSchema);

/* ---------- Team ---------- */
const teamSchema = new Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    type: { type: String, default: "" },
    lead: { type: String, default: "" },
    members: [{ type: String }],
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);
export const Team = model("Team", teamSchema);

/* ---------- Activity ---------- */
const activitySchema = new Schema(
  {
    machine: { type: Schema.Types.ObjectId, ref: "Machine", required: true, index: true },
    cycle: { type: String, enum: CYCLE_KEYS, required: true },
    kind: { type: String, enum: ACTIVITY_KINDS, default: "minor" },
    team: { type: Schema.Types.ObjectId, ref: "Team", required: true },
    status: { type: String, enum: ACTIVITY_STATUSES, default: "in_progress", index: true },
    scheduledFor: { type: Date },
    startedAt: { type: Date },
    completedAt: { type: Date },
    notes: { type: String, default: "" },
    reportRequired: { type: Boolean, default: false },
    reportStatus: { type: String, enum: ["none", "pending", "submitted"], default: "none" },
    overrideReason: { type: String, default: "" },
    createdBy: { type: String, required: true },
  },
  { timestamps: true },
);
activitySchema.index({ machine: 1, cycle: 1, status: 1, completedAt: -1 });
export const Activity = model("Activity", activitySchema);

/* ---------- Report ---------- */
const reportSchema = new Schema(
  {
    activity: { type: Schema.Types.ObjectId, ref: "Activity", required: true, unique: true },
    machine: { type: Schema.Types.ObjectId, ref: "Machine", required: true, index: true },
    cycle: { type: String, enum: CYCLE_KEYS, required: true },
    author: { type: String, required: true },
    authorName: { type: String, default: "" },
    summary: { type: String, required: true },
    findings: { type: String, default: "" },
    partsUsed: { type: String, default: "" },
    recommendations: { type: String, default: "" },
  },
  { timestamps: true },
);
export const Report = model("Report", reportSchema);

/* ---------- Discharge (incident: fire suppression system discharged on a machine) ---------- */
const dischargeSchema = new Schema(
  {
    machine: { type: Schema.Types.ObjectId, ref: "Machine", required: true, index: true },
    occurredAt: { type: Date, required: true },
    systemType: { type: String, default: "" },
    unitsUsed: { type: Number, default: 1, min: 1 },
    location: { type: String, default: "" }, // where on the machine / site
    cause: { type: String, default: "" },
    notes: { type: String, default: "" },
    recordedBy: { type: String, required: true },
    recordedByName: { type: String, default: "" },
    // The machine stays tagged "Discharged" until cleared (e.g. after a post-incident inspection)
    clearedAt: { type: Date, default: null, index: true },
    clearedByName: { type: String, default: "" },
    clearNote: { type: String, default: "" },
  },
  { timestamps: true },
);
export const Discharge = model("Discharge", dischargeSchema);

/* ---------- Notifications (in-app) ---------- */
const notificationSchema = new Schema(
  {
    type: { type: String, required: true }, // overdue | due_soon | report_missing | guard_override
    dedupeKey: { type: String, index: true },
    title: { type: String, required: true },
    body: { type: String, default: "" },
    link: { type: String, default: "" },
    readBy: [{ type: String }],
  },
  { timestamps: true },
);
export const Notification = model("Notification", notificationSchema);

/* ---------- Audit log ---------- */
const auditSchema = new Schema(
  {
    actor: { type: String, required: true },
    actorName: { type: String, default: "" },
    action: { type: String, required: true },
    entity: { type: String, required: true },
    entityId: { type: String },
    detail: { type: String, default: "" },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
export const AuditLog = model("AuditLog", auditSchema);

export type MachineDoc = InferSchemaType<typeof machineSchema>;
