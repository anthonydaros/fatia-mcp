import { createHash, randomUUID } from "node:crypto";
import { basename } from "node:path";
import { loadSafe3mfArchive, readBoundedPrintFile } from "../safety/archive.js";
import type { LocalPrintHistory } from "./store.js";
import { findPrintHistory, historySettingsSnapshot, type HistoryContext, type HistoryQuery } from "./tools.js";

const digest = async (file: string) => createHash("sha256").update(await readBoundedPrintFile(file)).digest("hex");

export async function beforeHistoryPreparation(store: LocalPrintHistory, file: string, printer: NonNullable<HistoryQuery["printer"]>,
  plateIndex: number, context: HistoryContext | undefined, info: () => Promise<Record<string, unknown>>) {
  const { app_version, profile_version } = await info();
  const source_sha256 = await digest(file);
  const subject = {
    printer: { ...printer, ...(context?.machine_id ? { machine_id: context.machine_id } : {}),
      ...(context?.nozzle_role ? { nozzle_role: context.nozzle_role } : {}) },
    material: context?.material,
    feature: context?.feature,
    geometry: context?.geometry,
    studio: typeof app_version === "string" ? app_version : undefined,
    presets: typeof profile_version === "string" ? profile_version : undefined,
    source_sha256,
  };
  const lookup = findPrintHistory(store, { ...subject, plate_index: plateIndex, limit: 4 });
  return { subject, lookup };
}

type Preparation = Awaited<ReturnType<typeof beforeHistoryPreparation>>;

export async function afterHistoryPreparation(store: LocalPrintHistory, report: Record<string, unknown>,
  before: Preparation, context?: HistoryContext): Promise<Record<string, unknown>> {
  const result: Record<string, unknown> = { status: "local", lookup: before.lookup, attempt: null };
  if (!context?.material || !context.feature || report.verdict === "not_ready") return result;
  const delivered = report.delivered as { path?: string } | undefined;
  const source = report.source as { path?: string; unchanged?: boolean; sha256_before?: string } | undefined;
  if (!delivered?.path || !source?.path || !source.unchanged || source.sha256_before !== before.subject.source_sha256) return result;

  const metrics = (report.metrics as { rows?: Array<{ fact: string; after?: number }> } | undefined)?.rows ?? [];
  const opt = report.optimization as { selected?: string; selected_estimates?: { time_s?: number; weight_g?: number } } | undefined;
  const part = report.part as { plate_index?: number; plate_count?: number } | undefined;
  const verified = report.verification_all_plates as { checked: boolean; total_time_s?: number; plates?: Array<{ time_s?: number; weight_g?: number }> } | undefined;
  const complete = verified?.checked && part?.plate_count && verified.plates?.length === part.plate_count ? verified.plates : undefined;
  const plateTime = metrics.find(row => row.fact === "plate.time_s")?.after;
  const plateWeight = metrics.find(row => row.fact === "plate.weight_g")?.after;
  const fullTime = opt?.selected_estimates?.time_s ?? (part?.plate_count === 1 ? plateTime : complete ? verified?.total_time_s : undefined);
  const fullWeight = opt?.selected_estimates?.weight_g ?? (part?.plate_count === 1 ? plateWeight :
    complete?.every(plate => typeof plate.weight_g === "number") ? complete.reduce((sum, plate) => sum + plate.weight_g!, 0) : undefined);
  const timeLimitScope = context.time_limit_scope ?? "project";
  const useProject = fullTime != null && fullWeight != null && (timeLimitScope === "project" || plateTime == null || plateWeight == null);
  const estimateScope = useProject ? "project" : "plate";
  const estimatedSeconds = useProject ? fullTime : plateTime;
  const weight = useProject ? fullWeight : plateWeight;
  if (typeof estimatedSeconds !== "number" || !Number.isFinite(estimatedSeconds) || estimatedSeconds <= 0 ||
      typeof weight !== "number" || !Number.isFinite(weight) || weight <= 0) return result;

  const plate = part?.plate_index;
  const geometryRearranged = (report.layout as { status?: string } | undefined)?.status === "applied" || !!opt?.selected?.startsWith("orientation-");
  const warnings = Array.isArray(report.warnings) ? report.warnings.filter(value => typeof value === "string").slice(0, 12) : [];
  const deliveredBytes = await readBoundedPrintFile(delivered.path);
  const output_sha256 = createHash("sha256").update(deliveredBytes).digest("hex");
  const archive = await loadSafe3mfArchive(deliveredBytes);
  const savedConfig = await archive.file("Metadata/project_settings.config")?.async("string");
  const config = savedConfig ? JSON.parse(savedConfig.replace(/^\uFEFF/, "")) as Record<string, unknown> : {};
  const process = typeof config.print_settings_id === "string" ? config.print_settings_id : undefined;
  const estimated_seconds = Math.round(estimatedSeconds);
  const attempt = store.recordAttempt({
    ...before.subject, id: randomUUID(), title: basename(source.path).slice(0, 160),
    feature: context.feature, output_sha256, estimated_seconds, weight_g: weight,
    ...(typeof plate === "number" ? { plate_index: plate } : {}),
    evidence: "studio_cli", material_source: "declared", estimate_scope: estimateScope, geometry_rearranged: geometryRearranged,
    settings: historySettingsSnapshot(config), settings_source: "project_saved", process_profile: process,
    objectives: context.objectives, time_limit_seconds: context.time_limit_seconds, time_limit_scope: timeLimitScope, warnings,
  });
  return {
    ...result, attempt, estimate_scope: estimateScope, estimated_seconds,
    ...(context.time_limit_seconds ? {
      within_time_limit: estimateScope === timeLimitScope || part?.plate_count === 1 ? estimated_seconds <= context.time_limit_seconds : null,
    } : {}),
  };
}
