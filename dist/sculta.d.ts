import { type Tool } from "@modelcontextprotocol/sdk/types.js";
export declare const SCULTA_TOOL: Tool;
type Options = {
    code: string;
    output_path: string;
    part?: string;
    stl_sources?: string[];
};
export declare function scultaModel(options: Options, cancellation: AbortSignal): Promise<{
    engine: string;
    sculta_version: string;
    output_path: string;
    dimensions_mm: any;
    triangles: any;
    components: any;
}>;
export {};
