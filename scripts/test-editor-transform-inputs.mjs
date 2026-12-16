import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { parse } from 'espree';
import * as THREE from 'three';
const { Object3D } = THREE;

// Execute actual input functions with controller/DOM boundaries replaced by small fakes.
const source = readFileSync(new URL('../assets/js/editor/ui/vrodos_property_controls.js', import.meta.url), 'utf8');
const names = new Set(['controllerDatGuiOnChange', '_addDragScrub', 'commitUndoTransformFromInput',
    'syncLiveGuiTransformChange', 'applyGuiTransformValue', '_addTransformShortcuts',
    'refreshTransformShortcuts', 'commitTransformShortcut', 'setEventListenerKeyPressControllerConstrained',
    'syncTransformGuiFromObject', 'vrodosFiniteNumber',
    'updatePositionsPhpAndJavsFromControlsAxes', 'syncLightArtifactsForTransform']);
const functions = parse(source, { ecmaVersion: 'latest' }).body
    .filter(node => node.type === 'FunctionDeclaration' && names.has(node.id.name));
assert.equal(functions.length, names.size);
let target = new Object3D();
let saves = 0;
let liveSyncs = 0;
let invalidations = 0;
let lightSyncs = 0;
const commands = [];
const document = { activeElement: null, createElement: () => new Element() };
class Element {
    constructor() {
        this.style = {};
        this.dataset = {};
        this.children = [];
        this.listeners = [];
        this.attributes = {};
        this.classList = { add() {} };
    }
    appendChild(child) { this.children.push(child); }
    setAttribute(name, value) { this.attributes[name] = value; }
    addEventListener(type, fn, capture = false) { this.listeners.push({ type, fn, capture }); }
    dispatch(type, event = {}) {
        for (const capture of [true, false]) {
            this.listeners.filter(listener => listener.type === type && listener.capture === capture)
                .forEach(({ fn }) => fn(event));
        }
    }
    focus() { document.activeElement = this; this.dispatch('focus'); }
    blur() { document.activeElement = null; this.dispatch('blur'); }
}
const controllers = Array.from({ length: 9 }, (_, index) => ({
    property: `dg_${['t', 'r', 's'][Math.floor(index / 3)]}${index % 3 + 1}`,
    $input: new Element(), $widget: new Element(), domElement: new Element(),
    onChange(callback) { this.change = callback; }, onFinishChange(callback) { this.finish = callback; },
    updateDisplay() { this.$input.value = context.gui_controls_funs[this.property]; }
}));
const context = vm.createContext({
    THREE, document,
    _isDragScrubbing: false, dg_controller: controllers, gui_controls_funs: {},
    getSelectedTransformObject: () => target,
    syncAttachedProxyToObject() {},
    ensureTransformControlsVisible() {},
    VRODOS: { editor: { envir: { scene: { keepScaleAspectRatio: false } }, animate() {},
        requestRender() { liveSyncs++; },
        sceneRegistry: { invalidateBounds() { invalidations++; } },
        undoManager: { isExecuting: false, add(command) { commands.push(command); } },
        TransformCommand: class { constructor(object, before, after) { Object.assign(this, { object, before, after }); } }
    }, utils: { syncEditorLightArtifacts() { lightSyncs++; } }, api: { triggerAutoSave() { saves++; } } }
});
context.window = context;
vm.runInContext(readFileSync(new URL('../assets/js/editor/scene/vrodos_scene_transforms.js', import.meta.url), 'utf8'), context);
for (const node of functions) vm.runInContext(source.slice(node.start, node.end), context);
context.controllerDatGuiOnChange();
controllers[0].change(9);
assert.equal(target.position.x, 0, 'Keyboard changes wait for commit.');
controllers[0].finish('2.5');
assert.equal(target.position.x, 2.5);
controllers[4].finish(180);
assert.equal(target.rotation.y, Math.PI);
controllers[8].finish(3);
assert.deepEqual(target.scale.toArray(), [1, 1, 3]);
context.VRODOS.editor.envir.scene.keepScaleAspectRatio = true;
controllers[6].finish(2);
assert.deepEqual(target.scale.toArray(), [2, 2, 2]);
context._isDragScrubbing = true;
controllers[2].change(7);
assert.equal(target.position.z, 7);
assert.equal(liveSyncs, 5);
assert.equal(invalidations, 5, 'Every edit must invalidate cached bounds, even without an attached proxy.');
assert.equal(lightSyncs, 5, 'Every edit must synchronize light artifacts once.');
assert.equal(saves, 4, 'Scrubbing must not save on each intermediate value.');
target = null;
controllers[0].finish(3);
controllers[8].change(3);
assert.equal(saves, 4, 'Absent selections must not schedule a save.');

target = new Object3D();
const events = {};
const input = { style: {}, dataset: {}, addEventListener(type, fn) { events[type] = fn; } };
context._addDragScrub({ $input: input, property: 'dg_t1' });
events.focus(); // Keyboard Tab focus has no pointerdown.
target.position.x = 5;
events.blur();
assert.equal(commands.length, 1, 'Keyboard-only focus must capture undo.');
assert.equal(commands[0].before.pos.x, 0);
assert.equal(commands[0].after.pos.x, 5);
assert.equal(input._oldTRS, undefined);
assert.equal(context.vrodosGuiKeyboardEditing, 0);
// A click/focus followed by a drag must work for all transform groups.
for (const [index, property, amount] of [[0, 'dg_t1', 0.4], [3, 'dg_r1', 0.4], [6, 'dg_s1', 0.2]]) {
    target = new Object3D();
    context.VRODOS.editor.envir.scene.keepScaleAspectRatio = false;
    context._isDragScrubbing = false;
    const handlers = {};
    let value = index === 6 ? 1 : 0;
    const field = { style: {}, dataset: {},
        addEventListener(type, callback) { handlers[type] = callback; },
        focus() { handlers.focus(); }, select() {},
        blur() { handlers.blur(); }, setPointerCapture() {}, releasePointerCapture() {}
    };
    context._addDragScrub({ $input: field, property, getValue: () => value,
        setValue(next) { value = next; controllers[index].change(next); }
    });
    field.focus();
    const beforeCommands = commands.length;
    const beforeSaves = saves;
    handlers.pointerdown({ button: 0, clientX: 100, pointerId: 1, preventDefault() {} });
    handlers.pointermove({ clientX: 140 });
    assert.equal(saves, beforeSaves, 'A scrub must not save intermediate values.');
    handlers.pointerup({ pointerId: 1 });
    const actual = index === 0 ? target.position.x : index === 3 ? target.rotation.x * 180 / Math.PI : target.scale.x - 1;
    assert(Math.abs(actual - amount) < 1e-9, `${property}: focused input must scrub the object.`);
    assert.equal(commands.length, beforeCommands + 1, 'A scrub must capture one undo command.');
    assert.equal(saves, beforeSaves + 1, 'A scrub must save once on release.');
    assert.equal(context.vrodosGuiKeyboardEditing, 0);
    assert.equal(context._isDragScrubbing, false);
}

// Use the actual command implementation for shortcut undo/redo coverage.
const undoSource = readFileSync(new URL('../assets/js/editor/scene/vrodos_undo_engine.js', import.meta.url), 'utf8');
const commandNode = parse(undoSource, { ecmaVersion: 'latest' }).body.find(node =>
    node.type === 'ExpressionStatement' && node.expression.type === 'AssignmentExpression' &&
    node.expression.left.property?.name === 'TransformCommand');
vm.runInContext(undoSource.slice(commandNode.start, commandNode.end), context);
const objects = new Map();
context.vrodosUndoGetObjectByUuid = uuid => objects.get(uuid);
context.vrodosUndoReconcileLockState = () => false;
context.VRODOS.editor.selection = { select(object) { target = object; context.syncTransformGuiFromObject(object); } };
context.VRODOS.editor.transforms.syncGui = context.syncTransformGuiFromObject;
for (const controller of controllers) context._addTransformShortcuts(controller);
assert.equal(controllers.slice(0, 3).filter(controller => controller._transformShortcuts).length, 0);
assert.equal(controllers.slice(3).flatMap(controller => controller._transformShortcuts).length, 12);
for (const controller of controllers.slice(3)) {
    for (const { button } of controller._transformShortcuts) {
        assert.equal(button.type, 'button');
        assert(button.attributes['aria-label']);
        assert(button.title);
    }
}
const select = object => {
    target = object;
    if (object) objects.set(object.uuid, object);
    context.syncTransformGuiFromObject(object);
};
const click = (index, buttonIndex) => controllers[index]._transformShortcuts[buttonIndex].button.dispatch('click');
context.VRODOS.editor.envir.scene.keepScaleAspectRatio = false;
context._isDragScrubbing = false;
for (let axisIndex = 0; axisIndex < 3; axisIndex++) {
    const axis = ['x', 'y', 'z'][axisIndex];
    select(new Object3D());
    const beforeCommands = commands.length;
    const beforeSaves = saves;
    click(3 + axisIndex, 0);
    assert(Math.abs(target.rotation[axis] - Math.PI / 12) < 1e-12);
    assert.equal(commands.length, beforeCommands + 1);
    assert.equal(saves, beforeSaves + 1);
    assert(Math.abs(context.gui_controls_funs[`dg_r${axisIndex + 1}`] - 15) < 1e-12);
    commands.at(-1).undo();
    assert.equal(target.rotation[axis], 0);
    commands.at(-1).redo();
    assert(Math.abs(target.rotation[axis] - Math.PI / 12) < 1e-12);
    click(3 + axisIndex, 1);
    assert(Math.abs(target.rotation[axis]) < 1e-12, 'Opposite rotation buttons cancel.');
    target.scale.set(1.25, 2.25, 3.25);
    context.syncTransformGuiFromObject(target);
    const beforeScale = target.scale.clone();
    click(6 + axisIndex, 1);
    assert.equal(target.scale[axis], beforeScale[axis] + 0.5);
    for (const otherAxis of ['x', 'y', 'z'].filter(value => value !== axis)) {
        assert.equal(target.scale[otherAxis], beforeScale[otherAxis]);
    }
    commands.at(-1).undo();
    assert.deepEqual(target.scale.toArray(), beforeScale.toArray());
    commands.at(-1).redo();
    assert.equal(target.scale[axis], beforeScale[axis] + 0.5);
}
select(new Object3D());
target.position.set(4, 5, 6);
target.rotation.set(0.1, 0.2, 0.3);
target.scale.set(1, 2, 3);
context.VRODOS.editor.envir.scene.keepScaleAspectRatio = true;
const beforeUniform = { pos: target.position.clone(), rot: target.rotation.clone(), scale: target.scale.clone() };
click(7, 1);
assert.deepEqual(target.scale.toArray(), [2.5, 2.5, 2.5]);
commands.at(-1).undo();
assert.deepEqual(target.position.toArray(), beforeUniform.pos.toArray());
assert.deepEqual(target.rotation.toArray(), beforeUniform.rot.toArray());
assert.deepEqual(target.scale.toArray(), beforeUniform.scale.toArray());
commands.at(-1).redo();
assert.deepEqual(target.scale.toArray(), [2.5, 2.5, 2.5]);
context.VRODOS.editor.envir.scene.keepScaleAspectRatio = false;
for (const scale of [0.5, 0.1, 0.000001]) {
    target.scale.setScalar(scale);
    context.syncTransformGuiFromObject(target);
    const beforeCommands = commands.length;
    const beforeSaves = saves;
    assert(controllers[6]._transformShortcuts[0].button.disabled);
    assert(!controllers[6]._transformShortcuts[1].button.disabled);
    click(6, 0);
    assert.equal(target.scale.x, scale);
    assert.equal(commands.length, beforeCommands);
    assert.equal(saves, beforeSaves);
}
target.scale.setScalar(0.6);
context.syncTransformGuiFromObject(target);
assert(!controllers[6]._transformShortcuts[0].button.disabled);
click(6, 0);
assert(Math.abs(target.scale.x - 0.1) < 1e-12);
assert(controllers[6]._transformShortcuts[0].button.disabled);
for (const object of [null, Object.assign(new Object3D(), { locked: true })]) {
    select(object);
    const beforeCommands = commands.length;
    const beforeSaves = saves;
    assert(controllers.slice(3).every(controller => controller._transformShortcuts.every(({ button }) => button.disabled)));
    click(3, 0);
    click(8, 1);
    assert.equal(commands.length, beforeCommands);
    assert.equal(saves, beforeSaves);
}

// A typed value must commit before the shortcut snapshot, with a separate undo.
select(new Object3D());
const typedController = controllers[4];
context._addDragScrub(typedController);
typedController.$input.focus();
typedController.$input.value = '30';
const beforeTypedCommands = commands.length;
const beforeTypedSaves = saves;
click(4, 0);
assert(Math.abs(target.rotation.y - Math.PI / 4) < 1e-12);
assert.equal(commands.length, beforeTypedCommands + 2);
assert.equal(saves, beforeTypedSaves + 2);
commands.at(-1).undo();
assert(Math.abs(target.rotation.y - Math.PI / 6) < 1e-12);
commands.at(-2).undo();
assert.equal(target.rotation.y, 0);
assert.equal(context.vrodosGuiKeyboardEditing, 0);

const transforms = context.VRODOS.editor.transforms;
const environment = new THREE.Group();
environment.immerse_object_type = 'vr-environment';
environment.vrodosCollisionBounds = { center: [10, 2, -4] };
environment.position.set(3, 0, 5);
environment.scale.setScalar(1.5);
const proxy = new THREE.Object3D();
const localCenter = new THREE.Vector3(10, 2, -4);
transforms.positionProxyAtObjectPivot(proxy, environment);
assert(proxy.position.distanceTo(new THREE.Vector3(18, 3, -1)) < 1e-9, 'Environment gizmo must use the source bounds center.');
assert.deepEqual(environment.position.toArray(), [3, 0, 5], 'Centering the gizmo must preserve scene placement.');

select(environment);
proxy.name = 'vrodosGizmoProxy';
proxy.realObject = environment;
proxy.scale.copy(environment.scale);
context.VRODOS.editor.envir.scene.dispatchEvent = () => {};
context.VRODOS.editor.transform_controls = { object: proxy, dragging: true, axis: 'Y', getMode: () => 'rotate' };
const beforeDrag = commands.length;
transforms.captureDragStart();
for (const degrees of [0.005, 1, 2, 1, -1, 90]) {
    proxy.rotation.y = THREE.MathUtils.degToRad(degrees);
    context.updatePositionsPhpAndJavsFromControlsAxes();
    assert.ok(environment.quaternion.angleTo(proxy.quaternion) < 1e-7, 'Rotation must follow the handle one-to-one.');
    assert.ok(Math.abs(context.gui_controls_funs.dg_r2 - degrees) < 1e-7, 'The field must show the handle angle in degrees.');
    assert(environment.localToWorld(localCenter.clone()).distanceTo(proxy.position) < 1e-9, 'Rotation must keep the environment center fixed.');
}
transforms.commitDragEnd();
assert.equal(commands.length, beforeDrag + 1, 'The whole rotation drag must be one undo step.');
commands.at(-1).undo();
assert.equal(environment.rotation.y, 0);
commands.at(-1).redo();
assert.equal(environment.rotation.y, Math.PI / 2);
delete context.VRODOS.editor.transform_controls;

environment.scale.setScalar(2);
transforms.positionObjectAtProxyPivot(environment, proxy);
environment.updateMatrixWorld(true);
assert(environment.localToWorld(localCenter.clone()).distanceTo(proxy.position) < 1e-9, 'Scaling with the gizmo must keep the environment center fixed.');

proxy.position.x += 7;
transforms.positionObjectAtProxyPivot(environment, proxy);
environment.updateMatrixWorld(true);
assert(environment.localToWorld(localCenter.clone()).distanceTo(proxy.position) < 1e-9, 'Moving the gizmo must move the environment center with it.');

const environmentWithoutSourceBounds = new THREE.Group();
environmentWithoutSourceBounds.immerse_object_type = 'vr-environment';
const visibleKitchen = new THREE.Mesh(new THREE.BoxGeometry(4, 2, 6));
visibleKitchen.position.set(9, 1, -3);
environmentWithoutSourceBounds.add(visibleKitchen);
transforms.positionProxyAtObjectPivot(proxy, environmentWithoutSourceBounds);
assert(proxy.position.distanceTo(visibleKitchen.position) < 1e-9, 'Loaded geometry must center the gizmo when source bounds are unavailable.');

const regularObject = new THREE.Group();
regularObject.position.set(4, 5, 6);
regularObject.vrodosCollisionBounds = { center: [10, 2, -4] };
transforms.positionProxyAtObjectPivot(proxy, regularObject);
assert(proxy.position.distanceTo(regularObject.position) < 1e-9, 'Other assets must retain their authored gizmo origin.');

regularObject.vrodos_environment_asset = 'true';
transforms.positionProxyAtObjectPivot(proxy, regularObject);
assert(proxy.position.distanceTo(new THREE.Vector3(14, 7, 2)) < 1e-9, 'A VR environment asset placed manually must use the same centered gizmo.');

environment.vrodosAssetOriginMode = 'bounds-center';
transforms.positionProxyAtObjectPivot(proxy, environment);
assert(proxy.position.distanceTo(environment.position) < 1e-9, 'Already centered environment assets must not receive a second offset.');
// Exercise the real two-point workflow and TransformCommand with a tiny, mirrored scale.
const controls = new Map();
const metric = id => document.getElementById('metric-' + id);
document.getElementById = id => {
    if (!controls.has(id)) controls.set(id, new Element());
    return controls.get(id);
};
document.addEventListener = context.addEventListener = () => {};
context.ResizeObserver = class { observe() {} };
context.cancelAnimationFrame = () => {};
const fields = [new Element(), new Element(), new Element()];
metric('size').querySelectorAll = () => fields;
// The HDRI preview precedes the renderer in the editor DOM.
const preview = new Element();
const canvas = new Element();
canvas.toggleAttribute = () => {};
context.VRODOS.editor.envir.renderer = { domElement: canvas };
document.getElementById('vr_editor_main_div').querySelector = () => preview;
document.querySelectorAll = () => [];
for (const file of ['scene/vrodos_scene_raycasting', 'ui/vrodos_scene_canvas_events_ui']) {
    vm.runInContext(readFileSync(new URL(`../assets/js/editor/${file}.js`, import.meta.url), 'utf8'), context);
}
let dragUpdates = 0;
context.VRODOS.editor.updatePositionsAndControls = () => dragUpdates++;
context.VRODOS.ui.bindSceneCanvasEventControls();
context.VRODOS.editor.transform_controls = { dragging: true };
preview.dispatch('mousemove');
assert.equal(dragUpdates, 0, 'Preview interactions must not move the selection.');
canvas.dispatch('mousemove');
assert.equal(dragUpdates, 1, 'Gizmo drags must reach the scene canvas.');
delete context.VRODOS.editor.transform_controls;
function pickPoint(point) {
    const event = { button: 0, clientX: 100, clientY: 100, point };
    canvas.dispatch('mousedown', event);
    canvas.dispatch('mouseup', event);
}
context.VRODOS.ui.findIntersectedRaw = ({ point }) => [{ point, object: { isMesh: true } }];
context.VRODOS.utils.findParentSceneObject = () => target;
vm.runInContext(readFileSync(new URL('../assets/js/editor/ui/vrodos_measurements.js', import.meta.url), 'utf8'), context);
const measurements = context.VRODOS.ui.measurements;
const scan = new Object3D();
scan.vrodosCollisionBounds = { min: [0, 0, 0], max: [10000, 20000, 30000] };
scan.position.set(1, 2, 3);
scan.rotation.y = Math.PI / 4;
scan.scale.set(-0.0001, 0.0002, 0.0003);
context.VRODOS.editor.currentSelectedRealObject = scan;
select(scan);
assert.deepEqual(fields.map(field => field.textContent), ['1 m', '4 m', '9 m']);
assert.equal(metric('summary').textContent, '1 × 4 × 9 m');
const beforeCalibration = commands.length;
const previousSaves = saves;
metric('start').dispatch('click');
pickPoint(new THREE.Vector3());
pickPoint(new THREE.Vector3());
assert.equal(metric('entry').hidden, true);
pickPoint(new THREE.Vector3(0, 3, 4));
assert.equal(metric('status').textContent, 'Measured 5 m');
assert.equal(metric('reading').textContent, '5 m');
metric('unit').value = '0.001';
for (const invalid of [NaN, -10, 0, Infinity]) {
    metric('distance').valueAsNumber = invalid;
    metric('apply').dispatch('click');
    assert.equal(commands.length, beforeCalibration);
    assert.equal(saves, previousSaves);
}
metric('distance').valueAsNumber = 2500;
metric('apply').dispatch('click');
assert.equal(measurements.calibrating, false);
assert.equal(commands.length, beforeCalibration + 1);
assert.equal(saves, previousSaves + 1);
assert.deepEqual(scan.scale.toArray(), [-0.00005, 0.0001, 0.00015]);
assert.deepEqual(scan.position.toArray(), [1, 2, 3]);
assert.equal(scan.rotation.y, Math.PI / 4);
commands.at(-1).undo();
assert.deepEqual(scan.scale.toArray(), [-0.0001, 0.0002, 0.0003]);
commands.at(-1).redo();
assert.equal(fields[0].textContent, '0.5 m');
assert.equal(metric('summary').textContent, '0.5 × 2 × 4.5 m');
metric('start').dispatch('click');
metric('panel').open = false;
metric('panel').dispatch('toggle');
assert.equal(measurements.calibrating, false, 'Closing Dimensions releases the measurement tool.');
metric('start').dispatch('click');
select(null);
assert.equal(measurements.calibrating, false, 'Changing selection cancels calibration.');
console.log('Editor transform input and calibration tests passed.');
