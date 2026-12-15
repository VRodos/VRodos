import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as THREE from 'three';

let now = 100;
let next;
let frames = 0;
let orbitTime = 0;
let labels = 0;
const document = Object.assign(new EventTarget(), { getElementById: () => null });
const ctx = vm.createContext({
    THREE, document, console, performance: { now: () => now },
    requestAnimationFrame(fn) { assert.equal(next, undefined); next = fn; return 1; },
    cancelAnimationFrame() { next = undefined; },
    addEventListener() {}
});
ctx.window = ctx;
for (const name of ['render/vrodos_editor_environment_helpers', 'ui/vrodos_keyboard_controls',
    'scene/vrodos_scene_transforms', 'scene/vrodos_scene_raycasting', 'render/vrodos_editor_render_loop']) {
    vm.runInContext(readFileSync(new URL('../assets/js/editor/' + name + '.js', import.meta.url), 'utf8'), ctx);
}
const editor = ctx.VRODOS.editor;
const loop = editor.renderLoop = { targetFps: 45 };
const env = editor.envir = {
    scene: new THREE.Scene(), cameraOrbit: new THREE.PerspectiveCamera(), cameraAvatar: new THREE.PerspectiveCamera(),
    orbitControls: { enableDamping: true, update(dt) { orbitTime += dt; } },
    flagPlayAnimation: true, animationMixers: [], clock: { getDelta: () => 1 },
    syncDirectorVisualOrientation() {}, updateDirectorMarkerOpacity() {}, updateTeleportGroundGuides() {},
    renderEditorFrame() { frames++; }, labelRenderer: { render() { labels++; } }
};
function advance(ms) {
    now += ms;
    const fn = next;
    next = undefined;
    fn?.(now);
}
const animated = new THREE.Group();
env.scene.add(animated);
env.animationMixers.push({ getRoot: () => animated, update() {}, timeScale: 1 });
for (const hz of [60, 90, 120, 144]) {
    for (const fps of [30, 45]) {
        loop.targetFps = fps;
        frames = orbitTime = 0;
        editor.requestRender();
        advance(0);
        for (let i = 0; i < hz * 2; i++) advance(1000 / hz);
        assert.equal(frames, 1 + fps * 2, hz + ' Hz, target ' + fps);
        assert.ok(Math.abs(orbitTime - 2) < 0.001, 'damped orbit updates receive elapsed seconds');
        editor.stopRenderLoop();
    }
}
env.animationMixers.pop();
env.scene.remove(animated);
assert.equal(labels, 0, 'skip empty CSS2D passes');
env.is2d = true;
assert.equal(editor.shouldRenderContinuously(), false);
env.is2d = false;
assert.equal(editor.shouldRenderContinuously(), false, 'idle 3D view sleeps');
editor.avatarControlsEnabled = true;
document.dispatchEvent(new Event('add_movement'));
const key = (type, keyCode) => document.dispatchEvent(Object.assign(new Event(type), { keyCode }));
advance(5000);
key('keydown', 87);
advance(10);
assert.ok(Math.abs(env.cameraAvatar.position.z + 0.02) < 0.001, 'idle time must not become movement');
assert.equal(editor.shouldRenderContinuously(), true);
key('keyup', 87);
advance(20);
assert.equal(next, undefined, 'stationary first person sleeps');
editor.avatarControlsEnabled = false;

const root = new THREE.Group();
const child = new THREE.Mesh(new THREE.BoxGeometry());
root.add(child);
env.scene.add(root);
root.visible = false;
let seconds = 0;
env.animationMixers.push({ getRoot: () => child, update(dt) { seconds += dt; }, timeScale: 1 });
assert.equal(editor.shouldRenderContinuously(), false);
const ui = ctx.VRODOS.ui;
ui.getActiveMeshes = () => [root];
ui.raycasterSetter = () => ({ intersectObjects(objects) {
    assert.equal(objects.length, 0, 'skip hidden roots before raycasting');
    return [{ object: child }];
} });
assert.equal(ui.findIntersectedRaw({}).length, 0, 'reject hidden descendants');
root.visible = true;
assert.equal(editor.shouldRenderContinuously(), true);
let refreshes = 0;
editor.transforms.syncGui = () => refreshes++;
editor.transforms.guiPending = true;
editor.requestRender();
advance(20);
advance(50);
assert.equal(seconds, 0.2, 'clamp mixer time after a pause');
assert.equal(refreshes, 1, 'flush a pending transform refresh once');
root.visible = false;
advance(50);
assert.equal(next, undefined);
editor.beginCameraInteraction();
editor.markCameraInteraction();
advance(10);
advance(200);
assert.equal(loop.cameraInteractionNeedsFinalFrame, false);
assert.equal(next, undefined);
editor.markCameraInteraction();
assert.ok(next, 'motion wakes a held orbit after it settles');
editor.endCameraInteraction();
advance(200);
assert.equal(next, undefined);
console.log('Editor frame pacing, movement, idle, picking and transform refresh tests passed.');
