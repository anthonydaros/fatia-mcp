import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { scultaModel } from "../dist/sculta.js";

test("Sculta requires absolute STL paths for the output and all inputs", async () => {
  const signal = new AbortController().signal;
  await assert.rejects(scultaModel({ code: "part = box(1, 2, 3)", output_path: "relative.stl" }, signal), /absolute .stl output/);
  await assert.rejects(scultaModel({
    code: 'part = load("input-1.stl")',
    output_path: path.join(os.tmpdir(), "absolute.stl"),
    stl_sources: ["relative.stl"],
  }, signal), /absolute .stl input/);
});

test("native Sculta exports in millimeters, edits a staged STL, blocks other inputs and keeps existing files", {
  skip: !process.env.SCULTA_MCP_PATH && "Set SCULTA_MCP_PATH to test the installed native Sculta server.",
}, async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "fatia-sculta-test-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const original = path.join(dir, "block.stl");
  const edited = path.join(dir, "edited.stl");
  const denied = path.join(dir, "denied.stl");
  const signal = new AbortController().signal;
  const plan = { code: "part = box(30, 20, 5)", part: "part", output_path: original };
  const first = await scultaModel(plan, signal);
  assert.deepEqual(first.dimensions_mm, [30, 20, 5]);
  assert.equal(first.triangles, 12);
  assert.equal(first.components, 1);
  const firstBytes = await readFile(original);
  const copy = await scultaModel({
    code: 'part = load("input-1.stl")',
    output_path: edited,
    stl_sources: [original],
  }, signal);
  assert.deepEqual(copy.dimensions_mm, first.dimensions_mm);
  await assert.rejects(scultaModel({
    code: `part = load(${JSON.stringify(original)})`,
    output_path: denied,
  }, signal), /outside the allowed --root/);
  await assert.rejects(scultaModel({
    code: 'units("in")\npart = box(1, 2, 3)',
    output_path: denied,
  }, signal), /millimeters/);
  await assert.rejects(scultaModel({
    code: "first = box(1, 2, 3)\nsecond = box(4, 5, 6)",
    output_path: denied,
  }, signal), /multiple solids/);
  const instances = 'box_part = box(1, 2, 3)\ninst(box_part, at=[(20,0,0),(40,0,0)], name="peg")';
  await assert.rejects(scultaModel({ code: instances, output_path: denied }, signal), /or instances/);
  await assert.rejects(stat(denied), { code: "ENOENT" });
  const selected = await scultaModel({
    code: instances,
    part: "box_part",
    output_path: path.join(dir, "selected.stl"),
  }, signal);
  assert.deepEqual(selected.dimensions_mm, [1, 2, 3]);
  await assert.rejects(scultaModel({ ...plan, code: "part = box(1, 2, 3)" }, signal), { code: "EEXIST" });
  assert.deepEqual(await readFile(original), firstBytes);
  assert.deepEqual((await readdir(dir)).sort(), ["block.stl", "edited.stl", "selected.stl"]);
});
