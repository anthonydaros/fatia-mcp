import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { buildLayoutProject } from "./fixtures/layout-project.mjs";

const printer = { model: "x2d", nozzle_mm: 0.4, nozzle_flow: "standard", nozzle_role: "principal", nozzle_type: "hardened_steel", bed: "textured_plate" };
const pla = { brand: "Bambu Lab", product: "PLA Lite", family: "PLA" };
const volt = { brand: "Volt 3D", product: "PLA Test", family: "PLA" };
const subject = { printer, material: pla, feature: "bridges", studio: "02.09.02.62", presets: "02.09.00.89" };

async function historyFixture(t, prefix) {
  const directory = await mkdtemp(join(tmpdir(), prefix));
  const clients = [];
  t.after(async () => {
    await Promise.all(clients.map(client => client.close()));
    await rm(directory, { recursive: true, force: true });
  });

  return {
    directory,
    async connect() {
      const client = new Client({ name: "history-test", version: "1" });
      const transport = new StdioClientTransport({
        command: process.execPath, args: [fileURLToPath(new URL("../dist/index.js", import.meta.url))],
        cwd: directory, stderr: "pipe", env: {
          PATH: process.env.PATH || "", FATIA_HISTORY_DB: join(directory, "history.sqlite"),
          BAMBU_MODEL: "", TEMP_DIR: directory, MCP_TRANSPORT: "stdio"
        }
      });
      clients.push(client);
      await client.connect(transport);
      return {
        client,
        async call(name, args) {
          const result = await client.callTool({ name, arguments: args });
          if (result.isError) throw new Error(result.content[0].text);
          return result.structuredContent ?? JSON.parse(result.content[0].text);
        }
      };
    }
  };
}

test("history survives reconnect, deduplicates writes and only recommends approved exact matches", async (t) => {
  const { connect } = await historyFixture(t, "fatia-history-test-");
  const a = await connect();
  const b = await connect();
  const tools = (await a.client.listTools()).tools.map(tool => tool.name);
  assert.ok(tools.includes("find_print_history"));
  const attempt = {
    ...subject, id: randomUUID(), title: "Benchy bridges",
    source_sha256: "a".repeat(64), plate_index: 0, estimated_seconds: 2865, weight_g: 13.66,
    objectives: ["bridges", "hull"], time_limit_seconds: 3000,
    settings: { outer_wall_speed: 65, bridge_speed: 25 }
  };
  const stored = await a.call("record_print_attempt", attempt);
  assert.equal(stored.id, attempt.id);
  assert.deepEqual(await b.call("record_print_attempt", { title: attempt.title, ...attempt }), stored);
  await assert.rejects(b.call("record_print_attempt", { ...attempt, weight_g: 12 }), /conflict/i);
  const before = await b.call("find_print_history", subject);
  assert.equal(before.matches[0].id, attempt.id);
  assert.deepEqual(before.profiles, []);
  const feedback = { attempt_id: attempt.id, id: randomUUID(), outcome: "pass", note: "Pontes firmes.", actual_seconds: 2970 };
  const other = { attempt_id: attempt.id, id: randomUUID(), outcome: "mixed", note: "Uma linha no casco." };
  await Promise.all([a.call("record_print_feedback", feedback), b.call("record_print_feedback", other)]);
  const profile = {
    id: randomUUID(), profile_id: randomUUID(), expected_revision: 0,
    attempt_id: attempt.id, feedback_id: feedback.id, scope: "same_geometry",
    settings: { bridge_speed: 25 }, approved: true
  };
  await assert.rejects(a.call("approve_print_profile", profile), /must be verified/i);
  const verified = { ...feedback, id: randomUUID(), verified_settings: { bridge_speed: 25 } };
  await a.call("record_print_feedback", verified);
  profile.feedback_id = verified.id;
  await a.call("approve_print_profile", profile);
  await assert.rejects(b.call("approve_print_profile", { ...profile, id: randomUUID() }), /revision conflict/i);
  await assert.rejects(b.call("approve_print_profile", { ...profile, id: randomUUID(), profile_id: randomUUID(), settings: { arbitrary_gcode: "M0" } }), /setting/i);
  const exact = await b.call("find_print_history", { ...subject, source_sha256: attempt.source_sha256, plate_index: 0 });
  assert.equal(exact.matches[0].feedback.length, 3);
  assert.equal(exact.matches[0].estimated_seconds, 2865);
  assert.equal(exact.matches[0].feedback.find(item => item.id === feedback.id).actual_seconds, 2970);
  assert.equal(exact.profiles[0].profile_id, profile.profile_id);
  const { nozzle_role, ...unknownNozzle } = printer;
  const { nozzle_type, ...unknownNozzleType } = printer;
  for (const lookupPrinter of [unknownNozzle, unknownNozzleType, { ...printer, nozzle_role: "auxiliary" }]) {
    const lookup = await b.call("find_print_history", { ...subject, printer: lookupPrinter, source_sha256: attempt.source_sha256, plate_index: 0 });
    assert.equal(lookup.matches[0].id, attempt.id);
    assert.deepEqual(lookup.profiles, []);
  }
  assert.deepEqual((await b.call("find_print_history", { ...subject, source_sha256: attempt.source_sha256, plate_index: 1 })).profiles, []);
  const different = await b.call("find_print_history", { ...subject, material: volt, source_sha256: attempt.source_sha256 });
  assert.deepEqual(different.matches, []);
  assert.deepEqual(different.profiles, []);
  assert.equal(different.references[0].id, attempt.id);
  const newShape = await b.call("find_print_history", { ...subject, source_sha256: "b".repeat(64) });
  assert.deepEqual(newShape.profiles, []);
});

test("preparation includes local evidence even in a dry run and records no unmeasured attempt", async (t) => {
  const { directory, connect } = await historyFixture(t, "fatia-history-prepare-");
  const { call } = await connect();
  const file = join(directory, "fixture.3mf");
  const original = await buildLayoutProject({
    objects: [{ id: 1, name: "test", at: [70, 70], size: [20, 20, 20] }], plates: [["1:0"]], images: false
  });
  await writeFile(file, original);
  const source_sha256 = createHash("sha256").update(original).digest("hex");
  const attempt = await call("record_print_attempt", { ...subject, title: "Earlier result", source_sha256 });
  const result = await call("prepare_print_project", {
    path: file, bambu_model: "x2d", layout: "off", dry_run: true, open_in_studio: false,
    history_context: { material: pla, feature: "bridges", time_limit_seconds: 3000 }
  });
  assert.equal(result.print_history.lookup.matches[0].id, attempt.id);
  assert.equal(result.print_history.attempt, null);
  assert.equal((await call("find_print_history", subject)).matches.length, 1);
});

test("only a complete estimate can resolve a project-wide time limit", async (t) => {
  const { afterHistoryPreparation } = await import("../dist/history/preparation.js");
  const { LocalPrintHistory } = await import("../dist/history/store.js");
  const directory = await mkdtemp(join(tmpdir(), "fatia-history-time-limit-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const file = join(directory, "fixture.3mf");
  const original = await buildLayoutProject({
    objects: [{ id: 1, name: "first", at: [70, 70], size: [20, 20, 20] },
      { id: 2, name: "second", at: [480, 70], size: [20, 20, 20] }],
    plates: [["1:0"], ["2:0"]], images: false
  });
  await writeFile(file, original);
  const source_sha256 = createHash("sha256").update(original).digest("hex");
  const store = new LocalPrintHistory(join(directory, "history.sqlite"));
  const report = {
    verdict: "ready_with_caveats", delivered: { path: file },
    source: { path: file, unchanged: true, sha256_before: source_sha256 },
    part: { plate_index: 0, plate_count: 2 },
    metrics: { rows: [{ fact: "plate.time_s", after: 1500 }, { fact: "plate.weight_g", after: 5 }] }
  };
  const before = { subject: { ...subject, source_sha256 }, lookup: {} };
  const context = { material: pla, feature: "bridges", time_limit_seconds: 3000 };
  const partial = await afterHistoryPreparation(store, report, before, context);
  assert.equal(partial.estimate_scope, "plate");
  assert.equal(partial.within_time_limit, null);
  const complete = await afterHistoryPreparation(store, {
    ...report, verification_all_plates: { checked: true, total_time_s: 3300,
      plates: [{ time_s: 1500, weight_g: 5 }, { time_s: 1800, weight_g: 6 }]
    }
  }, before, context);
  assert.equal(complete.estimated_seconds, 3300);
  assert.equal(complete.estimate_scope, "project");
  assert.equal(complete.within_time_limit, false);
});
