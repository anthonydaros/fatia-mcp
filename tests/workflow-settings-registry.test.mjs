import test from 'node:test';import assert from 'node:assert/strict';
import {parseProcessSettings,PROCESS_SETTING_PROPERTIES} from '../dist/workflows/settings-registry.js';
test('safe registry accepts speed support infill families preserving process scope',()=>{const rows=parseProcessSettings({outer_wall_speed:150,outer_wall_acceleration:3000,support_object_xy_distance:.5,support_style:'tree_slim',wall_sequence:'inner-outer-inner wall',skeleton_infill_density:'8%'});assert.equal(rows.length,6);assert.ok(rows.every(r=>r.scope==='process'));assert.equal(rows.at(-1).value,'8%');assert.ok(PROCESS_SETTING_PROPERTIES.inner_wall_speed);});
test('registry rejects execution keys and malformed numeric or enum values',()=>{for(const value of [{post_process:'a'},{machine_start_gcode:'a'},{outer_wall_speed:NaN},{outer_wall_speed:-1},{wall_sequence:'oops'},{support_interface_top_layers:1.5}])assert.throws(()=>parseProcessSettings(value));});

test('rounded top options are writable as process settings', () => {
  const settings = { top_surface_pattern: 'concentric', sub_top_surface_pattern: 'concentric', top_one_wall_type: 'not apply' };
  assert.deepEqual(parseProcessSettings(settings), Object.entries(settings).map(([key, value]) => ({ key, value, scope: 'process' })));
  for (const [key, value] of Object.entries(settings)) {
    assert.ok(PROCESS_SETTING_PROPERTIES[key].enum.includes(value));
    assert.throws(() => parseProcessSettings({ [key]: 'invalid' }));
  }
});

test('X2D PLA first-layer scenario uses absolute process values', () => {
  const settings = {
    initial_layer_print_height: 0.2,
    initial_layer_line_width: 0.5,
    initial_layer_infill_line_width: 0.5,
    initial_layer_speed: 12,
    initial_layer_infill_speed: 16,
    initial_layer_acceleration: 200,
    initial_layer_flow_ratio: 1.02,
  };
  assert.deepEqual(parseProcessSettings(settings), Object.entries(settings).map(([key, value]) => ({ key, value: String(value), scope: 'process' })));
  for (const key of Object.keys(settings)) {
    assert.ok(PROCESS_SETTING_PROPERTIES[key]);
    for (const bad of [0, '1%', Infinity, 100001]) assert.throws(() => parseProcessSettings({ [key]: bad }));
  }
  for (const key of ['first_x_layer_fan_speed', 'textured_plate_temp_initial_layer', 'filament_flow_ratio']) {
    assert.throws(() => parseProcessSettings({ [key]: 1 }));
  }
});
