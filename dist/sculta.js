import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { CallToolResultSchema } from "@modelcontextprotocol/sdk/types.js";
import { readBoundedPrintFile } from "./safety/archive.js";
import { analyzeMeshHealth } from "./workflows/mesh-health.js";
const maxSourceBytes = 30 * 1024 * 1024;
export const SCULTA_TOOL = {
    name: "sculta_model",
    description: "Model in millimeters using local Sculta-Pipe, optionally edit explicitly supplied STLs, and export a topology-checked STL to a new path. Example code: part = box(30, 20, 5). For source STLs use load(\"input-1.stl\"), named in the order supplied. Each call uses an isolated project. Install the native sculta-mcp 0.4.7 or newer.",
    inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["code", "output_path"],
        properties: {
            code: { type: "string", minLength: 1, maxLength: 32768, description: "Sculta-Pipe program. Use millimeters." },
            part: { type: "string", minLength: 1, maxLength: 80, description: "Optional name of the part to export. Specify this when the program leaves multiple solids." },
            stl_sources: { type: "array", maxItems: 4, items: { type: "string", minLength: 1 }, description: "Absolute source STL paths. Copied as input-1.stl, input-2.stl, etc." },
            output_path: { type: "string", minLength: 1, description: "New absolute .stl path in an existing folder." },
        },
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
};
function stlPath(value) {
    return path.isAbsolute(value) && path.extname(value).toLowerCase() === ".stl";
}
export async function scultaModel(options, cancellation) {
    const output = options.output_path;
    if (!stlPath(output))
        throw Error("Use a new absolute .stl output path.");
    const sources = options.stl_sources ?? [];
    if (sources.some(source => !stlPath(source)))
        throw Error("Use absolute .stl input paths.");
    const executable = process.env.SCULTA_MCP_PATH?.trim() ||
        path.join(os.homedir(), ".local", "bin", process.platform === "win32" ? "sculta-mcp.exe" : "sculta-mcp");
    if (!path.isAbsolute(executable))
        throw Error("SCULTA_MCP_PATH must be an absolute path.");
    await fs.access(executable).catch(() => { throw Error("Install sculta-mcp or set SCULTA_MCP_PATH to its executable."); });
    const signal = AbortSignal.any([cancellation, AbortSignal.timeout(60000)]);
    signal.throwIfAborted();
    const staging = await fs.mkdtemp(path.join(path.dirname(output), ".fatia-sculta-"));
    const client = new Client({ name: "fatia-sculta", version: "1" });
    const transport = new StdioClientTransport({ command: executable, args: ["--root", staging], cwd: staging, stderr: "ignore" });
    try {
        for (const [index, source] of sources.entries()) {
            const stat = await fs.stat(source);
            if (!stat.isFile() || stat.size > maxSourceBytes)
                throw Error("Sculta inputs must be regular STL files of at most 30 MiB.");
            const bytes = await readBoundedPrintFile(source);
            if (bytes.length > maxSourceBytes)
                throw Error("Sculta inputs must be at most 30 MiB.");
            signal.throwIfAborted();
            await fs.writeFile(path.join(staging, `input-${index + 1}.stl`), bytes);
        }
        await client.connect(transport, { signal, timeout: 5000 });
        const server = client.getServerVersion();
        const version = server?.version.split(".").map(Number);
        if (server?.name !== "sculta-mcp" || !version || version.length !== 3 || version.some(value => !Number.isInteger(value) || value < 0) ||
            (version[0] === 0 && (version[1] < 4 || (version[1] === 4 && version[2] < 7)))) {
            throw Error("Install the native sculta-mcp 0.4.7 or newer.");
        }
        const result = await client.callTool({
            name: "eval",
            arguments: {
                code: `units("mm")\n${options.code}`,
                strict: true,
                out: ["model.stl"],
                ...(options.part ? { part: options.part } : {}),
            },
        }, CallToolResultSchema, { signal });
        const diagnostic = Array.isArray(result.content)
            ? result.content.find(item => item?.type === "text" && typeof item.text === "string")?.text
            : undefined;
        if (result.isError)
            throw Error(diagnostic?.slice(0, 1200) ?? "Sculta could not create a valid model.");
        const summary = diagnostic?.split("\n")[0];
        const project = summary?.match(/^OK \[.*?\] parts=(\d+)(?: insts=(\d+))? unit=(\S+)$/);
        if (project?.[3] !== "mm")
            throw Error("Sculta must report millimeters for STL export. Use units(\"mm\").");
        if (!options.part && (Number(project[1]) > 1 || Number(project[2] ?? 0) > 0)) {
            throw Error("Sculta found multiple solids or instances. Specify the part to export or join the solids in the program.");
        }
        const staged = path.join(staging, "model.stl");
        const { objects: [mesh] } = await analyzeMeshHealth({ path: staged, max_triangles: 250000 }, signal);
        if (!mesh?.edge_closed || !mesh.consistently_wound || !(Number(mesh.signed_volume_mm3) > 0)) {
            throw Error("Sculta did not export a closed STL with consistent winding and positive volume.");
        }
        signal.throwIfAborted();
        await fs.link(staged, output);
        return {
            engine: "Sculta", sculta_version: server.version, output_path: output,
            dimensions_mm: mesh.bounds_mm.max.map((max, axis) => max - mesh.bounds_mm.min[axis]),
            triangles: mesh.triangle_count, components: mesh.connected_components,
        };
    }
    finally {
        try {
            await client.close();
        }
        finally {
            await fs.rm(staging, { recursive: true, force: true, maxRetries: 3 });
        }
    }
}
