"""Edit STL meshes with the Manifold kernel shipped in FORMA Desktop."""

import json
import sys

import manifold3d as manifold
import numpy as np
import trimesh


MAX_FACES = 250_000


def require_solid(solid):
    if solid.is_empty() or solid.status() != manifold.Error.NoError or solid.volume() <= 0:
        raise ValueError(f"FORMA did not produce a closed solid ({solid.status()})")
    if solid.num_tri() > MAX_FACES:
        raise ValueError(f"FORMA mesh exceeds {MAX_FACES:,} triangles")
    return solid


def load_solid(filename):
    mesh = trimesh.load(filename, force="mesh")
    if len(mesh.faces) > MAX_FACES or not mesh.is_watertight:
        raise ValueError(f"Expected a closed STL with at most {MAX_FACES:,} triangles")
    trimesh.repair.fix_normals(mesh, multibody=True)
    solid = require_solid(manifold.Manifold(manifold.Mesh(
        mesh.vertices.astype(np.float32), mesh.faces.astype(np.uint32))))
    return solid, mesh.euler_number


def edit(options):
    solid, euler = load_solid(options["sources"][0])
    for filename in options["sources"][1:]:
        other, _ = load_solid(filename)
        solid = require_solid(solid + other)

    before = np.array(solid.bounding_box()).reshape(2, 3)
    topology = sorted(part.genus() for part in solid.decompose())
    tolerance = options.get("simplify_tolerance_mm")
    if tolerance is not None:
        solid = require_solid(solid.simplify(tolerance))

    target = options.get("target_edge_mm")
    if target is not None:
        raw = solid.to_mesh()
        edges = raw.vert_properties[raw.tri_verts][:, :, :3]
        lengths = np.linalg.norm(edges - np.roll(edges, 1, axis=1), axis=2)
        estimate = np.square(np.maximum(1, np.ceil(lengths.max(axis=1) / target))).sum()
        if estimate > MAX_FACES:
            raise ValueError("Requested edge length could produce too many triangles")
        solid = require_solid(solid.refine_to_length(target))

    if sorted(part.genus() for part in solid.decompose()) != topology:
        raise ValueError("FORMA changed the mesh topology")
    raw = solid.to_mesh()
    mesh = trimesh.Trimesh(vertices=raw.vert_properties[:, :3], faces=raw.tri_verts)
    if not mesh.is_watertight or not mesh.is_winding_consistent or mesh.volume <= 0:
        raise ValueError("FORMA exported an open or inconsistently wound mesh")
    if len(options["sources"]) == 1 and mesh.euler_number != euler:
        raise ValueError("FORMA changed the STL's topology")
    if not np.allclose(mesh.bounds, before, rtol=0, atol=max(tolerance or 0, 0.0001)):
        raise ValueError("FORMA changed the STL bounds beyond tolerance")
    mesh.export(options["output"], file_type="stl")
    # Tell FORMA Desktop that the STL uses the slicer's Z-up coordinates.
    with open(options["output"], "r+b") as exported:
        exported.write(b"SketchForge-3D FORMA STL v2 Y-up-as-Z-up")
    return {"bbox_min": mesh.bounds[0].tolist(), "bbox_max": mesh.bounds[1].tolist(),
            "size": mesh.extents.tolist(), "volume": float(mesh.volume), "units": "mm"}


if __name__ == "__main__":
    try:
        print(json.dumps(edit(json.loads(sys.argv[1]))))
    except Exception as error:
        sys.exit(str(error))
