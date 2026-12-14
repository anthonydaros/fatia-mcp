import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import type { Tool } from "@modelcontextprotocol/sdk/types.js";
import { readStlMesh } from "./tuning/mesh-read.js";
import { analyzeMeshHealth } from "./workflows/mesh-health.js";

const app = "/Applications/FORMA.app";
const exec = promisify(execFile);
const formaPython = path.join(app, "Contents/Resources/app-runtime/python/bin/python3");
const meshScript = fileURLToPath(new URL("../src/forma-mesh.py", import.meta.url));
const service = "http://127.0.0.1:4193/forma";
const shapes = ["box", "cylinder", "sphere", "cone", "prism", "tube", "torus", "wedge", "pyramid", "rounded_box", "slot"];
const maxImportBytes = 30 * 2 ** 20; // base64 has to fit the desktop service's 40 MiB request limit
type Bounds = [number[], number[]];
type Feature = { type: string; params: Record<string, unknown>; mode?: string; transform?: Record<string, unknown> };
type StlSource = { path: string; triangle_budget?: number };
type MeshEdit = { target_edge_mm?: number; simplify_tolerance_mm?: number };
type Options = { output_path: string; features?: Feature[]; stl_sources?: StlSource[]; mesh_edit?: MeshEdit };
type Reply = {
  ok: boolean;
  error?: string;
  service?: string;
  version?: string;
  contractVersion?: string;
  output?: string;
  measured?: { bbox_min: number[]; bbox_max: number[]; volume?: number };
  import?: { watertight?: boolean };
  degraded?: unknown;
};

export const FORMA_TOOLS: Tool[] = [{
  name: "forma_model",
  description: "Create a parametric part or edit closed STLs through the local FORMA Desktop on macOS. Opens the app if needed, creates an isolated FORMA project, and exports a validated STL to a new file. Multiple STLs, dense STLs and explicit mesh edits use the Manifold kernel bundled with FORMA, preserving full-resolution input. The mesh route exports STL for viewing or slicing without importing it into the CAD feature tree.",
  inputSchema: {
    type: "object",
    properties: {
      output_path: { type: "string", description: "New absolute .stl path in an existing directory." },
      features: { type: "array", description: "Ordered parametric features. Pass this or stl_sources.", minItems: 1, maxItems: 32, items: {
        type: "object",
        required: ["type", "params"],
        additionalProperties: false,
        properties: {
          type: { enum: shapes },
          params: { type: "object", description: "FORMA primitive parameters in mm." },
          mode: { enum: ["add", "cut", "intersect"] },
          transform: { type: "object", description: "FORMA transform, e.g. {pos: [x,y,z]}." },
        },
      } },
      mesh_edit: {
        type: "object", description: "Use the FORMA mesh kernel to refine or simplify STL geometry in millimeters.",
        additionalProperties: false, minProperties: 1,
        properties: {
          target_edge_mm: { type: "number", minimum: 0.1, maximum: 100, description: "Split long edges without smoothing the surface." },
          simplify_tolerance_mm: { type: "number", minimum: 0.0001, maximum: 0.1, description: "Simplify within this geometric tolerance. Reject topology changes." },
        },
      },
      stl_sources: { type: "array", description: "STLs to import and union in order. Pass this or features.", minItems: 1, maxItems: 8, items: {
        type: "object",
        required: ["path"],
        additionalProperties: false,
        properties: {
          path: { type: "string" },
          triangle_budget: { type: "integer", minimum: 4, maximum: 600, description: "Explicit triangle budget for simplification during import. Omit to preserve the source mesh." },
        },
      } },
    },
    required: ["output_path"],
    additionalProperties: false,
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
}];

async function request(endpoint: string, signal: AbortSignal, body?: object): Promise<Reply> {
  const response = await fetch(service + endpoint, {
    redirect: "error",
    signal,
    ...(body && {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Forma-Client": "forma-studio" },
      body: JSON.stringify(body),
    }),
  });
  const data = await response.json() as Reply;
  if (!response.ok || data.ok !== true) throw new Error(data.error || `FORMA returned HTTP ${response.status}`);
  return data;
}

async function desktop(signal: AbortSignal): Promise<Reply> {
  if (process.platform !== "darwin") throw new Error("FORMA Desktop automation is available on macOS.");
  await fs.access(app).catch(() => { throw new Error(`Install FORMA Desktop at ${app} first.`); });
  const health = () => request("/health", AbortSignal.any([signal, AbortSignal.timeout(1500)])).catch(() => undefined);
  let result = await health();
  if (!result) {
    await exec("/usr/bin/open", ["-a", app], { signal });
    const deadline = Date.now() + 60_000;
    while (!result && Date.now() < deadline) {
      await delay(250, undefined, { signal });
      result = await health();
    }
  }
  if (result?.service !== "forma-cad" || result.contractVersion !== "0.9.0") {
    throw new Error("FORMA Desktop did not provide the expected local CAD service (contract 0.9.0).");
  }
  return result;
}

function meshBounds(positions: Float64Array): Bounds {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let index = 0; index < positions.length; index++) {
    const axis = index % 3;
    min[axis] = Math.min(min[axis], positions[index]);
    max[axis] = Math.max(max[axis], positions[index]);
  }
  return [min, max];
}

function checkBounds(expected: Bounds, measured: Bounds): void {
  for (const axis of [0, 1, 2]) {
    const tolerance = Math.max(0.05, (expected[1][axis] - expected[0][axis]) * 0.01);
    for (const end of [0, 1]) {
      if (!Number.isFinite(measured[end]?.[axis]) || Math.abs(measured[end][axis] - expected[end][axis]) > tolerance) {
        throw new Error("FORMA changed the STL bounds beyond tolerance. No output was delivered.");
      }
    }
  }
}

export function validateFormaImport(bounds: Bounds, reply: Reply): void {
  if (reply.import?.watertight !== true) throw new Error("FORMA did not import the STL as a closed solid. No output was delivered.");
  if (!reply.measured) throw new Error("FORMA did not report import bounds.");
  checkBounds(bounds, [reply.measured.bbox_min, reply.measured.bbox_max]);
}

export function useFormaMeshKernel(sources: (Omit<StlSource, "path"> & { triangles: number })[], edit?: MeshEdit): boolean {
  const useMesh = Boolean(edit) || sources.length > 1 || sources.some(source => source.triangles > 600);
  if (useMesh && sources.some(source => source.triangle_budget !== undefined)) {
    throw new Error("The CAD triangle budget is only available for a single STL with up to 600 triangles. Use mesh_edit to refine or simplify in millimeters.");
  }
  return useMesh;
}

async function publishStl(staged: string, output: string, expected: Bounds, signal: AbortSignal) {
  const health = await analyzeMeshHealth({ path: staged, max_triangles: 250000 }, signal);
  const [mesh] = health.objects;
  if (!mesh.edge_closed || !mesh.consistently_wound || !(mesh.signed_volume_mm3 > 0)) {
    throw new Error("FORMA exported a mesh with invalid topology. No output was delivered.");
  }
  checkBounds(expected, [mesh.bounds_mm.min, mesh.bounds_mm.max]);
  signal.throwIfAborted();
  await fs.link(staged, output);
  return mesh.triangle_count as number;
}

export async function formaModel(options: Options, cancellation: AbortSignal) {
  if (Boolean(options.features) === Boolean(options.stl_sources)) throw new Error("Provide either features or stl_sources.");
  if (options.mesh_edit && !options.stl_sources) throw new Error("mesh_edit requires stl_sources.");
  const output = options.output_path;
  if (!path.isAbsolute(output) || path.extname(output).toLowerCase() !== ".stl") throw new Error("Use a new absolute .stl output path.");
  if (!(await fs.stat(path.dirname(output))).isDirectory()) throw new Error("The STL output directory must exist.");
  const exists = await fs.lstat(output).then(() => true, (error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return false;
    throw error;
  });
  if (exists) throw new Error("The STL output path already exists.");

  const sources = [];
  for (const source of options.stl_sources ?? []) {
    if (!path.isAbsolute(source.path) || path.extname(source.path).toLowerCase() !== ".stl") throw new Error("Use an absolute .stl input path.");
    const file = await fs.stat(source.path);
    if (!file.isFile() || file.size > maxImportBytes) throw new Error("FORMA expects a regular STL of at most 30 MiB.");
    const mesh = await readStlMesh(source.path);
    sources.push({ ...source, triangles: mesh.triangles, bounds: meshBounds(mesh.objects[0].soup.pos) });
  }

  const useMesh = useFormaMeshKernel(sources, options.mesh_edit);
  const signal = AbortSignal.any([cancellation, AbortSignal.timeout(180_000)]);
  const project = `fatia-${randomUUID()}`;
  const version = await desktop(signal);
  const staging = await fs.mkdtemp(path.join(path.dirname(output), ".fatia-forma-"));
  const staged = path.join(staging, "model.stl");
  const post = (endpoint: string, fields: object) => request(endpoint, signal, { project, ...fields });
  try {
    if (useMesh) {
      const args = { sources: sources.map(source => source.path), output: staged, ...options.mesh_edit };
      const { stdout } = await exec(formaPython, ["-I", meshScript, JSON.stringify(args)], { signal, maxBuffer: 65536 });
      const measured = JSON.parse(stdout) as NonNullable<Reply["measured"]>;
      const triangles = await publishStl(staged, output, [measured.bbox_min, measured.bbox_max], signal);
      return { engine: "FORMA Manifold", forma_version: version.version, output_path: output, measured, triangles };
    }
    for (const feature of options.features ?? []) await post("/scene/add", feature);
    const source = sources[0];
    if (source) {
      const imported = await post("/scene/import", {
        filename: "input.stl",
        data_b64: (await fs.readFile(source.path)).toString("base64"),
        remesh_tris: source.triangle_budget,
      });
      validateFormaImport(source.bounds, imported);
    }
    const result = await post("/export", { format: "stl" });
    const expected = path.join(os.homedir(), "Library", "Application Support", "ca.3d3d.forma", "projects", project, "STEP", `${project}.stl`);
    if (result.output !== expected || !(result.measured && (result.measured.volume ?? 0) > 0)) {
      throw new Error("FORMA did not export a solid from the requested project.");
    }
    await fs.copyFile(expected, staged);
    const triangles = await publishStl(staged, output, [result.measured.bbox_min, result.measured.bbox_max], signal);
    return { project, forma_version: version.version, output_path: output, measured: result.measured, triangles };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    const context = useMesh ? "FORMA mesh edit" : `FORMA project ${project}`;
    const interruption = !useMesh && signal.aborted ? " The last dispatched edit may still be running." : "";
    throw new Error(`${context}: ${reason}${interruption}`);
  } finally {
    await fs.rm(staging, { recursive: true, force: true });
  }
}
