import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { parse } from 'espree';
import * as THREE from 'three';

// Run the editor's geometry helpers without the WordPress page or SVG drawing surface.
const snap = { value: '0' };
const context = vm.createContext({ THREE, snap });
for (const [file, names] of [
    ['vrodos_excavation_grid', ['measure', 'snapCoordinate', 'vertexPoint']],
    ['vrodos_measurements', ['gridStep']]
]) {
    const source = readFileSync(new URL('../assets/js/editor/ui/' + file + '.js', import.meta.url), 'utf8');
    const ast = parse(source, { ecmaVersion: 'latest' });
    const factory = ast.body.find(node => node.expression?.type === 'AssignmentExpression').expression.right;
    for (const name of names) {
        const node = (factory.callee ?? factory).body.body.find(item => item.id?.name === name);
        vm.runInContext(source.slice(node.start, node.end), context);
    }
}

const rectangle = [[0, 0], [5, 0], [5, 4], [0, 4]];
const { area, perimeter, lengths } = context.measure(rectangle);
assert.equal(area, 20);
assert.equal(perimeter, 18);
assert.deepEqual([...lengths], [5, 4, 5, 4]);
const trench = [[0, 0], [5, 0], [5, 2], [3, 2], [3, 4], [0, 4]];
for (const points of [trench, trench.toReversed().map(([x, z]) => [x + 500000, z - 200000])]) {
    assert.equal(context.measure(points).area, 16);
    assert.equal(context.measure(points).perimeter, 18);
}
for (const [step, expected] of [[0, 1.2345], [0.01, 1.23], [0.05, 1.25], [0.1, 1.2], [0.5, 1], [1, 1]]) {
    snap.value = String(step);
    assert.equal(context.snapCoordinate(-1.2345), -expected);
}
context.draft = { id: 'B' };
context.projectedAreas = [{
    area: { id: 'A', vertices: [[1.2345, -3.2468]] },
    bounds: new THREE.Box2(new THREE.Vector2(10, 10), new THREE.Vector2(30, 30)),
    points: [[20, 20]]
}];
const corner = context.vertexPoint({ clientX: 22, clientY: 19 }, { left: 0, top: 0 });
assert.deepEqual([...corner], [1.2345, -3.2468], 'shared corners override metre snapping');
for (const ppm of [0.2, 1, 48, 100, 200, 1250, 5000]) {
    const pixels = ppm * context.gridStep(ppm);
    assert.ok(pixels >= 60 && pixels <= 150);
}
console.log('Editor metric grid tests passed.');
