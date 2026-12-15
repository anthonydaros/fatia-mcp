import type { LocalPrintHistory } from "./store.js";
import { type HistoryContext, type HistoryQuery } from "./tools.js";
export declare function beforeHistoryPreparation(store: LocalPrintHistory, file: string, printer: NonNullable<HistoryQuery["printer"]>, plateIndex: number, context: HistoryContext | undefined, info: () => Promise<Record<string, unknown>>): Promise<{
    subject: {
        printer: {
            nozzle_role?: string;
            machine_id?: string;
            model: string;
            nozzle_mm?: number;
            nozzle_flow?: string;
            bed?: string;
            nozzle_type?: string;
        };
        material: {
            brand: string;
            product: string;
            family: string;
            preset?: string;
        } | undefined;
        feature: string | undefined;
        geometry: {
            bridge_span_mm?: number;
            top_area_mm2?: number;
            orientation?: string;
        } | undefined;
        studio: string | undefined;
        presets: string | undefined;
        source_sha256: string;
    };
    lookup: {
        status: string;
        untrusted_reference: boolean;
        matches: ({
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
        } & {
            id: string;
            plate_index?: number;
            geometry_rearranged?: boolean;
            feedback: {
                [x: string]: unknown;
            }[];
            revisions: {
                [x: string]: unknown;
            }[];
            settings?: {
                [x: string]: unknown;
            };
        })[];
        profiles: {
            requires_review: boolean;
            different_or_unknown_machine: boolean;
            mixed_or_failed_feedback: boolean;
        }[];
        references: ({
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
        } & {
            id: string;
            plate_index?: number;
            geometry_rearranged?: boolean;
            feedback: {
                [x: string]: unknown;
            }[];
            revisions: {
                [x: string]: unknown;
            }[];
            settings?: {
                [x: string]: unknown;
            };
        })[];
    };
}>;
type Preparation = Awaited<ReturnType<typeof beforeHistoryPreparation>>;
export declare function afterHistoryPreparation(store: LocalPrintHistory, report: Record<string, unknown>, before: Preparation, context?: HistoryContext): Promise<Record<string, unknown>>;
export {};
