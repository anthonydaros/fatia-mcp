import type { Tool } from "@modelcontextprotocol/sdk/types.js";
type Bounds = [number[], number[]];
type Feature = {
    type: string;
    params: Record<string, unknown>;
    mode?: string;
    transform?: Record<string, unknown>;
};
type StlSource = {
    path: string;
    triangle_budget?: number;
};
type MeshEdit = {
    target_edge_mm?: number;
    simplify_tolerance_mm?: number;
};
type Options = {
    output_path: string;
    features?: Feature[];
    stl_sources?: StlSource[];
    mesh_edit?: MeshEdit;
};
type Reply = {
    ok: boolean;
    error?: string;
    service?: string;
    version?: string;
    contractVersion?: string;
    output?: string;
    measured?: {
        bbox_min: number[];
        bbox_max: number[];
        volume?: number;
    };
    import?: {
        watertight?: boolean;
    };
    degraded?: unknown;
};
export declare const FORMA_TOOLS: Tool[];
export declare function validateFormaImport(bounds: Bounds, reply: Reply): void;
export declare function useFormaMeshKernel(sources: (Omit<StlSource, "path"> & {
    triangles: number;
})[], edit?: MeshEdit): boolean;
export declare function formaModel(options: Options, cancellation: AbortSignal): Promise<{
    engine: string;
    forma_version: string | undefined;
    output_path: string;
    measured: {
        bbox_min: number[];
        bbox_max: number[];
        volume?: number;
    };
    triangles: number;
    project?: undefined;
} | {
    project: string;
    forma_version: string | undefined;
    output_path: string;
    measured: {
        bbox_min: number[];
        bbox_max: number[];
        volume?: number;
    };
    triangles: number;
    engine?: undefined;
}>;
export {};
