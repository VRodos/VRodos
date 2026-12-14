import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as THREE from 'three';
import * as bvh from 'three-mesh-bvh';

const ctx = vm.createContext({
    THREE, console, Response, DecompressionStream, performance, setTimeout, clearTimeout, document: { getElementById: () => null },
    VRODOS_COLLISION_BVH: bvh, VRODOSGlbLighting: { normalize() {} }
});
ctx.window = ctx;
for (const name of ['vrodos_namespace', 'core/vrodos_editor_core_utils',
    'render/vrodos_editor_environment_helpers', 'render/vrodos_editor_scene_environment',
    'loaders/vrodos_loader_object_factories', 'loaders/vrodos_loader_glb_asset_cache', 'loaders/vrodos_loader_glb_assets',
    'scene/vrodos_scene_registry', 'scene/vrodos_scene_selection',
    'scene/vrodos_scene_disposal', 'scene/vrodos_scene_persistence', 'scene/vrodos_undo_engine']) {
    vm.runInContext(readFileSync(new URL('../assets/js/editor/' + name + '.js', import.meta.url), 'utf8'), ctx);
}
const { editor, loader, ui, utils, exporter, editorRender } = ctx.VRODOS;
const env = editor.envir = { celOutlineMeshes: new Set(), bindDirectorGroundGuideSceneMutationHooks() {} };
editorRender.installSceneEnvironmentMethods(env);
ctx.fetch = async url => {
    assert.ok(url.endsWith('/hdr/spot1Lux-r185.pmrem.bin'));
    return new Response(readFileSync(new URL('../assets/images/hdr/spot1Lux-r185.pmrem.bin', import.meta.url)));
};
editor.requestRender = () => {};
env.createEditorScene();
await env.environmentReady;
const { scene } = env;
assert.equal(scene.environment.mapping, THREE.CubeUVReflectionMapping);
assert.equal(scene.environment.type, THREE.HalfFloatType);
assert.equal(scene.environment.colorSpace, THREE.LinearSRGBColorSpace);
assert.equal(scene.environment.image.data.length, 768 * 1024 * 4);
assert.ok(scene.environment.image.data.some((value, i) => i % 4 !== 3 && value > 0));
const cache = loader.glbAssetCache;
const template = new THREE.Group();
const geometry = new THREE.TorusGeometry(1, 0.25, 20, 60);
const material = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide });
const glass = new THREE.MeshStandardMaterial({ transparent: true });
for (let i = 0; i < 80; i++) {
    // A real GLB can parent both batched and standalone meshes under a drawable.
    const parent = i === 0 ? new THREE.Mesh(geometry, material) : new THREE.Group();
    parent.position.x = (i - 40) * 4;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'ring' + i;
    mesh.scale.set(1, 1.1, 1);
    parent.add(mesh);
    template.add(parent);
    if (i < 8) {
        const mirrored = new THREE.Mesh(geometry, material);
        mirrored.scale.x = -1;
        mirrored.position.y = 5;
        const transparent = new THREE.Mesh(geometry, glass);
        transparent.position.y = -5;
        template.add(mirrored);
        (i === 0 ? parent : template).add(transparent);
    }
}
let textureScans = 0;
const texture = new THREE.Texture();
Object.defineProperty(material, 'map', { enumerable: true, get() { textureScans++; return texture; } });
await cache.load('rings', () => ({ scene: template }));
assert.equal(textureScans, 1, 'scan shared material textures once per template');
assert.ok(cache.isSharedTexture(texture));
const raw = cache.instantiate('rings').scene;
const model = cache.instantiate('rings', 'walkable-surface').scene;
const other = cache.instantiate('rings', 'decoration').scene;
assert.equal(model.vrodosDrawBatches.length, 2);
assert.equal(model.vrodosDrawBatches.reduce((n, batch) => n + batch.count, 0), 80);
assert.equal(model.getObjectByName('ring0').material, model.getObjectByName('ring1').material);
assert.notEqual(model.getObjectByName('ring0').material, other.getObjectByName('ring0').material);
assert.equal(template.getObjectByName('ring0').layers.mask, 1);
assert.equal(model.getObjectByName('ring0').raycast, bvh.acceleratedRaycast);
await cache.load('animated', () => ({ scene: template, animations: [{}] }));
assert.equal(cache.instantiate('animated', 'decoration').scene.vrodosDrawBatches, undefined);
for (const object of [model, raw]) {
    Object.assign(object, { name: 'site', category_name: 'Walkable Surface', category_slug: 'walkable-surface',
        asset_id: 24, isSelectableMesh: true, locked: false });
    object.rotation.set(0.3, 0.4, 0);
    object.scale.set(2, 1.4, 3);
    object.updateMatrixWorld(true);
}
const bounds = object => new THREE.Box3().setFromObject(object);
assert.ok(bounds(raw).equals(bounds(model)), 'helper geometry cannot inflate rotated bounds');
const ray = new THREE.Raycaster();
function hits(object, x) {
    const origin = object.localToWorld(new THREE.Vector3(x, 0, 4));
    ray.set(origin, object.localToWorld(new THREE.Vector3(x, 0, 0)).sub(origin).normalize());
    return ray.intersectObject(object, true).map(h => [h.object.name, h.faceIndex, h.distance, ...h.uv.toArray(),
        ...h.face.normal.clone().transformDirection(h.object.matrixWorld).toArray()]);
}
assert.equal(hits(model, 0).length, 0, 'a ray through a hole misses the ring');
assert.ok(hits(raw, 1).length >= 2);
assert.deepEqual(hits(model, 1), hits(raw, 1), 'all surface hits, normals and UVs match');
ray.firstHitOnly = true;
assert.deepEqual(hits(model, 1), hits(raw, 1), 'ground probes return the original mesh');
const serialize = () => JSON.parse(new exporter.SceneExporter().parse(scene)).objects;
editor.sceneRegistry.add(raw);
const reference = serialize();
assert.equal(Object.keys(reference).length, 1);
editor.sceneRegistry.remove(raw);
model.uuid = raw.uuid;
editor.sceneRegistry.add(model);
assert.deepEqual(serialize(), reference);
const camera = new THREE.OrthographicCamera(-12, 12, 12, -12, 0.1, 100);
camera.position.z = 20;
camera.updateMatrixWorld();
editor.getActiveCamera = () => camera;
const placement = x => ({ resource: { trs: { translation: [x, 0, 0] } } });
const centered = new THREE.Mesh(new THREE.BoxGeometry());
for (const view of [camera, new THREE.PerspectiveCamera(60, 1, 0.1, 100)]) {
    view.position.z = 20;
    editor.getActiveCamera = () => view;
    assert.equal(ctx.vrodosLoaderNearView(centered, [placement(1000)]), false);
    assert.equal(ctx.vrodosLoaderNearView(centered, [placement(1000), placement(0)]), true);
    assert.equal(ctx.vrodosLoaderNearView(centered, [placement(18)]), true, 'prepare near the view edge');
    assert.equal(ctx.vrodosLoaderNearView(centered, [{ ...placement(1000), placementRoot: {} }]), true);
}
editor.getActiveCamera = () => camera;
const compiled = [];
const parentMesh = model.getObjectByName('ring0').parent;
const standalone = parentMesh.children[1];
const buffers = [], textures = [];
env.renderer = {
    compileAsync(subject) { subject.traverse(node => { if (node.isMesh) compiled.push(node); }); },
    vrodosInitAttribute(owner, attribute) { buffers.push([owner, attribute]); },
    initTexture(map) { textures.push(map); }
};
await ctx.vrodosLoaderPreparePrograms(model, () => true);
assert.deepEqual(textures, [texture], 'upload a shared texture only once');
assert.deepEqual(buffers, [...Object.values(geometry.attributes), geometry.index].map(a => [geometry, a]));
let active = true;
let now = 0;
const interleaved = new THREE.InterleavedBuffer(new Float32Array(12), 6);
const packed = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.InterleavedBufferAttribute(interleaved, 3, 0))
    .setAttribute('normal', new THREE.InterleavedBufferAttribute(interleaved, 3, 3))
    .setIndex([0, 1, 0]);
const drawable = new THREE.Mesh(packed, material);
const uploaded = [];
ctx.performance = { now: () => now };
ctx.setTimeout = resolve => { active = false; queueMicrotask(resolve); };
await ctx.vrodosLoaderUploadResources({
    vrodosInitAttribute(owner, attribute) { uploaded.push(attribute); now += 10; }
}, drawable, () => active, 0);
assert.deepEqual(uploaded, [interleaved], 'removal after a costly buffer stops index and texture uploads');
ctx.performance = performance;
ctx.setTimeout = setTimeout;

// Use a nonzero view offset and a short last chunk. Only complete buffers
// become visible to Three, even when a new frame binds a different VAO.
const chunk = 8 * 1024 * 1024;
const words = new Uint32Array(new ArrayBuffer(chunk + 20), 8);
const large = new THREE.BufferAttribute(words, 1);
const calls = [];
const buffer = {};
const gl = {
    createBuffer() { return buffer; },
    bufferData(target, size, usage) { calls.push(['allocate', target, size, usage]); },
    flush() {},
    isContextLost() { return false; },
    bufferSubData(target, offset, array, start, count) {
        assert.equal(array, words, 'upload directly from the source view');
        calls.push(['write', target, offset, start, count]);
    },
    deleteBuffer(value) { assert.equal(value, buffer); calls.push('delete'); }
};
const stage = current => ctx.vrodosLoaderStageAttribute(current, large, gl, 42,
    value => { assert.equal(value, buffer); calls.push('bind'); return true; },
    value => { assert.equal(value, buffer); calls.push('adopt'); });
await stage(() => true);
assert.deepEqual(calls, [
    'bind', ['allocate', 42, chunk + 12, large.usage],
    'bind', ['write', 42, 0, 0, chunk / 4],
    'bind', ['write', 42, chunk, chunk / 4, 3], 'adopt'
]);
for (const reason of ['removed', 'modified', 'context lost']) {
    calls.length = 0;
    let turns = 0;
    ctx.setTimeout = resolve => {
        if (++turns === 2 && reason === 'modified') large.needsUpdate = true;
        queueMicrotask(resolve);
    };
    gl.isContextLost = () => turns === 2 && reason === 'context lost';
    await stage(() => turns < 2 || reason !== 'removed');
    assert.equal(calls.length, 5);
    assert.equal(calls.at(-1), 'delete', reason + ' must release the unfinished buffer');
}
ctx.setTimeout = setTimeout;
assert.ok(compiled.every(mesh => !mesh.vrodosBatchSource));
assert.equal(compiled.length, 19, 'prepare two batches, the parent and 16 unbatched meshes');
assert.equal(compiled.filter(mesh => mesh.material === parentMesh.material).length, 1);
assert.equal(compiled.filter(mesh => mesh === standalone).length, 1);
assert.equal(standalone.parent, parentMesh, 'precompilation must leave authored parents intact');
assert.ok(model.vrodosDrawBatches.every(draw => draw.parent === model && compiled.includes(draw)));
ui.addCelOutline(model);
scene.updateMatrixWorld(true);
scene.onBeforeRender(null, scene, camera);
const batch = model.vrodosDrawBatches.find(draw => draw.count > 0);
assert.ok(batch.count < 40, 'partial batches omit offscreen instances');
const outline = batch.children[0];
assert.ok(outline.isInstancedMesh);
assert.equal(outline.count, batch.count);
const version = batch.instanceMatrix.version;
scene.onBeforeRender(null, scene, camera);
assert.equal(batch.instanceMatrix.version, version, 'unchanged visibility does not upload instance matrices');
const transform = new THREE.Matrix4();
batch.getMatrixAt(0, transform);
const hull = new THREE.Matrix4();
outline.getMatrixAt(0, hull);
assert.equal(hull.elements[12], transform.elements[12], 'the outline scales around each copy');
assert.ok(Math.abs(hull.elements[0] - 1.04 * transform.elements[0]) < 1e-6);
assert.deepEqual(serialize(), reference, 'outlines stay out of scene JSON');
let disposed = 0;
outline.addEventListener('dispose', () => disposed++);
ui.removeCelOutline(model);
assert.equal(disposed, 1);
editor.transforms = { syncProxyToObject() {} };
editor.selection.select = () => {};
const state = x => ({ pos: { x, y: 0, z: 0 }, rot: { x: 0.3, y: 0.4, z: 0 }, scale: { x: 2, y: 1.4, z: 3 } });
const command = new editor.TransformCommand(model, state(0), state(15));
command.execute();
editor.undoManager.add(command);
assert.equal(serialize().site.position[0], 15);
editor.undoManager.undo();
assert.deepEqual(serialize(), reference);
assert.deepEqual(hits(model, 1), hits(raw, 1));
editor.undoManager.redo();
assert.equal(serialize().site.position[0], 15);
batch.addEventListener('dispose', () => disposed++);
utils.disposeObject(model);
assert.equal(disposed, 2, 'release instance buffers on placement disposal');
assert.ok(geometry.boundsTree, 'other placements retain their shared tree');
textureScans = 0;
cache.clear();
assert.equal(textureScans, 0, 'disposal reuses the recorded template resources');

let trim;
ctx.setTimeout = cb => { trim = cb; return 1; };
const retained = new THREE.BoxGeometry();
let released = 0;
retained.addEventListener('dispose', () => released++);
for (const name of ['old', 'current']) {
    await cache.load(name, () => ({ scene: new THREE.Group().add(new THREE.Mesh(retained)) }));
}
const old = cache.instantiate('old').scene;
const live = cache.instantiate('current').scene;
scene.add(live);
utils.disposeObject(old);
trim();
assert.equal(cache.snapshot().entries, 1);
assert.equal(released, 0, 'a different template still uses the geometry');
const copy = cache.instantiate('current').scene;
utils.disposeObject(copy);
trim();
assert.equal(cache.snapshot().entries, 1, 'a live placement protects its template');
scene.remove(live);
const deleted = new editor.DeleteObjectCommand('current', {}, live);
editor.undoManager.add(deleted);
utils.disposeObject(live);
trim();
assert.equal(released, 0, 'a deletion retained by undo must keep its template');
editor.undoManager.undoStack.pop().dispose();
trim();
assert.equal(released, 1);
assert.equal(cache.snapshot().entries, 0);
console.log('Editor instancing, visibility, outlines, picking, undo and scene export passed.');
