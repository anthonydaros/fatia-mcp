import assert from "node:assert/strict";
import test from "node:test";
import { validateFormaImport } from "../dist/forma-desktop.js";

const originalBounds = [[0, 0, 0], [86.61, 66.38, 120]];

test("Forma import rejects a mesh whose simplification drops most of the source", () => {
  assert.throws(() => validateFormaImport(originalBounds, {
    import: { watertight: true },
    measured: { bbox_min: [39.33, 38.85, 108.15], bbox_max: [46.23, 47.58, 115.93] },
  }), /changed the STL bounds/);
});

test("Forma import rejects an open shell and accepts a watertight import with matching bounds", () => {
  const measured = { bbox_min: originalBounds[0], bbox_max: originalBounds[1] };
  assert.throws(() => validateFormaImport(originalBounds, { import: { watertight: false }, measured }), /closed solid/);
  assert.doesNotThrow(() => validateFormaImport(originalBounds, { import: { watertight: true }, measured }));
});

test("dense STLs use the mesh kernel without automatic decimation", async () => {
  const { useFormaMeshKernel } = await import("../dist/forma-desktop.js");
  assert.equal(useFormaMeshKernel([{ triangles: 77886 }]), true);
  assert.equal(useFormaMeshKernel([{ triangles: 600 }]), false);
  assert.equal(useFormaMeshKernel([{ triangles: 12 }, { triangles: 12 }]), true);
  assert.throws(() => useFormaMeshKernel([{ triangles: 12, triangle_budget: 12 }, { triangles: 12 }]), /CAD triangle budget/);
  assert.equal(useFormaMeshKernel([{ triangles: 12 }], { target_edge_mm: 2 }), true);
  assert.throws(() => useFormaMeshKernel([{ triangles: 77886, triangle_budget: 550 }]), /CAD triangle budget/);
});
