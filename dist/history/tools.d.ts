import type { Tool } from "@modelcontextprotocol/sdk/types.js";
import { LocalPrintHistory } from "./store.js";
export declare const HISTORY_CONTEXT_SCHEMA: {
    type: "object";
    properties: Record<string, object>;
    required: string[];
    additionalProperties: boolean;
};
export declare const HISTORY_TOOLS: Tool[];
type Fields = Record<string, unknown>;
type Subject = {
    printer?: {
        model: string;
        nozzle_mm?: number;
        nozzle_flow?: string;
        bed?: string;
        nozzle_type?: string;
        nozzle_role?: string;
        machine_id?: string;
    };
    material?: {
        brand: string;
        product: string;
        family: string;
        preset?: string;
    };
    feature?: string;
    studio?: string;
    presets?: string;
    source_sha256?: string;
    geometry?: {
        bridge_span_mm?: number;
        top_area_mm2?: number;
        orientation?: string;
    };
};
export type HistoryQuery = Subject & {
    attempt_id?: string;
    model?: string;
    plate_index?: number;
    limit?: number;
};
export type HistoryContext = Pick<Subject, "material" | "feature" | "geometry"> & {
    machine_id?: string;
    nozzle_role?: string;
    objectives?: string[];
    time_limit_seconds?: number;
    time_limit_scope?: "plate" | "project";
};
type StoredAttempt = Subject & {
    id: string;
    plate_index?: number;
    geometry_rearranged?: boolean;
    feedback: Fields[];
    revisions: Fields[];
    settings?: Fields;
};
export declare function historySettingsSnapshot(config: Fields): Fields;
export declare function findPrintHistory(store: LocalPrintHistory, query: HistoryQuery): {
    status: string;
    untrusted_reference: boolean;
    matches: StoredAttempt[];
    profiles: {
        requires_review: boolean;
        different_or_unknown_machine: boolean;
        mixed_or_failed_feedback: boolean;
    }[];
    references: StoredAttempt[];
};
export declare function runHistoryTool(store: LocalPrintHistory, name: string, args: Fields): import("./store.js").Receipt | {
    status: string;
    untrusted_reference: boolean;
    matches: StoredAttempt[];
    profiles: {
        requires_review: boolean;
        different_or_unknown_machine: boolean;
        mixed_or_failed_feedback: boolean;
    }[];
    references: StoredAttempt[];
};
export {};
