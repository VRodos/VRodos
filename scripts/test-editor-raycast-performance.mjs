import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as THREE from 'three';
import * as bvh from 'three-mesh-bvh';

const VRODOS = { editor: {}, loader: {} };
const context = vm.createContext({
    window: { VRODOS, VRODOS_COLLISION_BVH: bvh, VRODOSGlbLighting: { normalize() {} } },
    VRODOS, THREE, console
});
vm.runInContext(readFileSync(new URL('../assets/js/editor/loaders/vrodos_loader_glb_asset_cache.js', import.meta.url), 'utf8'), context);
const cache = VRODOS.loader.glbAssetCache;
const scene = new THREE.Group();
const geometry = new THREE.TorusGeometry(2, 0.45, 32, 96);
// Force the packed node storage to grow and compare every word with upstream.
const replies = [];
const worker = { postMessage(data, transfer) { replies.push({ data, transfer }); } };
vm.runInNewContext(readFileSync(new URL('../assets/vendor/three-mesh-bvh/generateMeshBVH.worker.js', import.meta.url), 'utf8'),
    { self: worker, console, performance });
const options = { indirect: true, _strictLeafSize: 1 };
const reference = bvh.MeshBVH.serialize(new bvh.MeshBVH(geometry, options));
worker.onmessage({ data: { position: geometry.attributes.position.array, index: geometry.index.array, options } });
const { data, transfer } = replies.at(-1);
assert.ok(!data.error, data.error?.message);
assert.equal(data.position, undefined);
assert.equal(data.serialized.index, null);
assert.equal(transfer.length, reference.roots.length + 1);
assert.deepEqual(new Uint32Array(data.serialized.roots[0]), new Uint32Array(reference.roots[0]));
assert.deepEqual(Array.from(data.serialized.indirectBuffer), Array.from(reference.indirectBuffer));
const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
const mesh = new THREE.Mesh(geometry, material);
mesh.name = 'static';
mesh.position.set(3, 1, -2);
mesh.rotation.set(0.2, 0.4, 0.1);
mesh.scale.set(1, 1.5, 0.8);
scene.add(mesh);
const skinned = new THREE.SkinnedMesh(geometry.clone(), material);
skinned.name = 'skin';
const morphed = new THREE.Mesh(geometry.clone(), material);
morphed.name = 'morph';
morphed.geometry.morphAttributes.position = [morphed.geometry.attributes.position.clone()];
const instanced = new THREE.InstancedMesh(geometry.clone(), material, 1);
instanced.name = 'instances';
const small = new THREE.Mesh(new THREE.BoxGeometry(), material);
small.name = 'small';
scene.add(skinned, morphed, instanced, small);
await cache.load('test.glb', () => ({ scene }));
const originalIndices = geometry.index.array.slice();
const sample = (target, localX, firstHitOnly = false) => {
    target.updateWorldMatrix(true, false);
    const origin = target.localToWorld(new THREE.Vector3(localX, 0, 5));
    const end = target.localToWorld(new THREE.Vector3(localX, 0, 0));
    const ray = new THREE.Raycaster(origin, end.sub(origin).normalize());
    ray.firstHitOnly = firstHitOnly;
    return ray.intersectObject(target);
};
const before = sample(mesh, 2);
assert.ok(before.length > 1, 'Fixture must cross multiple surfaces');
const first = cache.instantiate('test.glb').scene;
const accelerated = first.getObjectByName('static');
assert.equal(accelerated.raycast, bvh.acceleratedRaycast);
assert.ok(geometry.boundsTree);
assert.deepEqual(geometry.index.array, originalIndices, 'BVH must preserve authored face and material order');
const after = sample(accelerated, 2);
assert.equal(after.length, before.length, 'Picking retains every hit for selection cycling');
after.forEach((hit, index) => {
    assert.equal(hit.faceIndex, before[index].faceIndex);
    assert.ok(Math.abs(hit.distance - before[index].distance) < 1e-8);
    assert.ok(hit.uv.distanceTo(before[index].uv) < 1e-8);
});
assert.equal(sample(accelerated, 0).length, 0, 'Holes remain unselectable');
const nearest = sample(accelerated, 2, true);
assert.equal(nearest.length, 1, 'Ground probes request only the nearest hit per mesh');
assert.ok(Math.abs(nearest[0].distance - before[0].distance) < 1e-8);
const tree = geometry.boundsTree;
const second = cache.instantiate('test.glb').scene.getObjectByName('static');
assert.equal(second.geometry.boundsTree, tree, 'Placements reuse one tree');
assert.equal(second.raycast, bvh.acceleratedRaycast, 'Cloned meshes receive accelerated raycasts');
for (const name of ['skin', 'morph', 'instances', 'small']) {
    assert.ok(!first.getObjectByName(name).geometry.boundsTree, `${name} must not receive a static tree`);
}
const externalGeometry = geometry.clone();
bvh.computeBoundsTree.call(externalGeometry, { indirect: true });
const externalTree = externalGeometry.boundsTree;
await cache.load('external.glb', () => ({ scene: new THREE.Mesh(externalGeometry, material) }));
cache.instantiate('external.glb');
cache.clear();
assert.equal(geometry.boundsTree, null, 'Cache disposal releases owned trees');
assert.equal(externalGeometry.boundsTree, externalTree, 'Cache must not release a tree owned elsewhere');
assert.equal(cache.snapshot().entries, 0);

const jobs = [];
const workers = [];
const timers = new Set();
context.window.setTimeout = callback => { timers.add(callback); return callback; };
context.window.clearTimeout = callback => timers.delete(callback);
const flush = () => new Promise(resolve => setImmediate(resolve));
VRODOS.editor.envir = { editorPerformanceProfile: { loaderConcurrency: 1 } };
context.window.VRODOS_COLLISION_BVH = {
    ...bvh,
    GenerateMeshBVHWorker: class {
        constructor() { workers.push(this); }
        generate(target, options) {
            const worker = this;
            return new Promise((resolve, reject) => {
                jobs.push({ target, options, worker, resolve, reject });
            });
        }
        dispose() { this.disposed = true; }
    }
};
const heavy = new THREE.PlaneGeometry(10, 10, 110, 110);
const other = heavy.clone();
const repeated = new THREE.Group().add(new THREE.Mesh(heavy), new THREE.Mesh(heavy));
let finishUpload;
let bufferCurrent;
const loading = cache.load('many.glb', () => ({ scene: repeated }), (template, isCurrent) => {
    assert.equal(template, repeated);
    bufferCurrent = isCurrent;
    return new Promise(resolve => { finishUpload = resolve; });
});
assert.equal(cache.load('many.glb', null, () => assert.fail('upload started twice')), loading);
const stale = cache.load('stale.glb', () => ({ scene: new THREE.Mesh(other) }));
await flush();
assert.equal(cache.snapshot().pending, 2);
assert.equal(jobs.length, 1, 'serial loader profile allows only one job');
assert.ok(bufferCurrent(), 'GPU preparation starts while the worker is busy');
assert.equal(jobs[0].options.indirect, true);
jobs[0].resolve(new bvh.MeshBVH(heavy, jobs[0].options));
await flush();
assert.equal(cache.snapshot().pending, 2, 'wait for GPU preparation before instantiation');
finishUpload();
await loading;
assert.equal(cache.instantiate('many.glb').scene.children[0].raycast, bvh.acceleratedRaycast);
assert.ok(heavy.boundsTree);
assert.equal(jobs.length, 2, 'shared geometry builds once');
assert.equal(workers.length, 1);
cache.clear();
assert.equal(bufferCurrent(), false, 'cache clearing invalidates upload ownership');
jobs[1].resolve({});
await stale;
assert.ok(!other.boundsTree, 'a late worker result cannot revive disposed geometry');
assert.equal(heavy.boundsTree, null);
assert.ok(workers[0].disposed, 'release the worker once its active job settles');

jobs.length = workers.length = 0;
const profile = VRODOS.editor.envir.editorPerformanceProfile;
profile.loaderConcurrency = 3;
const load = (url, target) => cache.load(url, () => ({ scene: new THREE.Mesh(target) }));
const huge = heavy.clone().setIndex(new THREE.BufferAttribute(new Uint16Array(750003), 1));
const sparse = heavy.clone().setAttribute('position', new THREE.BufferAttribute(new Float32Array(2100000), 3));
const main = load('huge', huge);
const queued = [load('more', huge.clone()), load('sparse', sparse)];
const shared = heavy.clone();
const parallel = [load('parallel', shared), load('duplicate', shared)];
const next = load('next', heavy.clone());
await flush();
assert.equal(workers.length, 2);
assert.deepEqual(jobs.map(job => job.target), [huge, shared], 'helper skips excessive triangle and byte counts');
assert.notEqual(jobs[0].worker, jobs[1].worker);
jobs[1].resolve({});
await Promise.all(parallel);
assert.equal(jobs.length, 3, 'two templates sharing geometry await the same build');
assert.equal(jobs[2].worker, jobs[1].worker, 'reuse the helper');
assert.equal(cache.snapshot().pending, 4);
cache.clear();
await Promise.all(queued);
assert.ok(workers.every(worker => !worker.disposed), 'do not terminate active workers');
profile.loaderConcurrency = 1;
const replacement = heavy.clone();
const reload = load('huge', replacement);
await flush();
jobs[2].resolve({});
await next;
assert.equal(jobs.length, 3, 'a stale helper must respect the new serial profile');
jobs[0].resolve({});
await main;
assert.ok(!huge.boundsTree && !jobs[2].target.boundsTree);
assert.ok(workers[0].disposed && workers[1].disposed);
assert.equal(jobs[3].target, replacement);
jobs[3].resolve({});
await reload;
assert.ok(replacement.boundsTree);

const warnings = [];
context.console = { warn(message) { warnings.push(message); } };
const failed = load('failed', heavy.clone());
const retry = load('retry', heavy.clone());
await flush();
jobs[4].reject(new Error('worker failed'));
await failed;
assert.equal(warnings.length, 1);
assert.equal(cache.instantiate('failed').scene.raycast, THREE.Mesh.prototype.raycast);
assert.ok(jobs[4].worker.disposed);
assert.notEqual(jobs[5].worker, jobs[4].worker);
jobs[5].resolve({});
await retry;
assert.equal(timers.size, 1, 'a reused worker retains only one idle timer');
for (const callback of timers) callback();
assert.ok(workers.every(worker => worker.disposed), 'retire worker heaps when idle');
assert.ok(cache.instantiate('retry').scene.geometry.boundsTree, 'worker retirement keeps picking trees');
cache.clear();
assert.ok(workers.every(worker => worker.disposed));
console.log('Editor BVH precise picking, ground probe, shared geometry, deformation and disposal tests passed.');
