import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as THREE from 'three';

const envir = { isSceneLoading: true };
const context = vm.createContext({
    THREE,
    VRODOS: {
        data: {},
        editor: { envir, sceneRegistry: {} },
        api: {
            showSceneLoadingProgress() {}, hideSceneLoadingProgress() {},
            configureSceneLoadingManager(manager, options) { manager.onLoad = options.onLoad; }
        },
        loader: {},
        ui: {},
        utils: {}
    }
});
context.window = context;
const source = readFileSync(new URL('../assets/js/editor/loaders/vrodos_loader_glb_assets.js', import.meta.url), 'utf8');
vm.runInContext(source, context);

function placement(width, height, depth, scale) {
    const root = new THREE.Group();
    root.add(new THREE.Mesh(new THREE.BoxGeometry(width, height, depth)));
    root.scale.setScalar(scale);
    return root;
}

for (const path of ['core/vrodos_editor_core_utils.js', 'scene/vrodos_scene_object_actions.js']) {
    vm.runInContext(readFileSync(new URL('../assets/js/editor/' + path, import.meta.url), 'utf8'), context);
}
const { api, ui, editor, loader, utils } = context.VRODOS;
loader.LoaderMulti = class { async load(manager) { manager.onLoad(); } };
loader.prepareLoadedGlbRootMaterial = () => {};
for (const [width, scale] of [[1, 1], [500, 1], [592843, -0.016], [500000, 0.001]]) {
    const root = placement(width, 1, 1, 1);
    const record = { trs: { scale: [scale, scale, scale] } };
    editor.sceneRegistry.get = () => root;
    utils.sceneGetObjectRecord = () => record;
    ui.finalizeSceneObjectAdd = object => {
        assert.deepEqual(object.scale.toArray(), [scale, scale, scale]);
        assert.deepEqual(record.trs.scale, object.scale.toArray());
    };
    await api.createGlbAsset('terrain');
    assert.ok(root.userData.vrodosEditorAddFinalized);
    const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
    assert.ok(Math.abs(size.x - width * Math.abs(scale)) < 1e-6);
}

// Reopening a saved, deliberately enlarged terrain must never fit it again.
const authored = placement(123.2, 16.3, 86.34, 4.058442);
authored.position.set(-30, 70.35950369675757, 0);
authored.rotation.set(0.1, 0.2, 0.3);
const savedRecord = {
    asset_id: 6279,
    trs: {
        translation: authored.position.toArray(),
        rotation: [authored.rotation.x, authored.rotation.y, authored.rotation.z],
        scale: authored.scale.toArray()
    }
};
context.VRODOS.editor.sceneRegistry.get = () => null;
context.VRODOS.editor.objectFactory = { addSceneObject() {} };
context.VRODOS.loader.setObjectProperties = (object, _name, resources) => {
    const trs = resources.terrain.trs;
    object.position.fromArray(trs.translation);
    object.rotation.set(...trs.rotation);
    object.scale.fromArray(trs.scale);
    return object;
};
context.VRODOS.loader.applyTextureAnisotropy = () => {};
context.VRODOS.loader.getEditorTextureAnisotropy = () => 1;
const restored = context.vrodosLoaderAddGlbSceneObject(
    { scene: placement(123.2, 16.3, 86.34, 1) }, 'terrain', { terrain: savedRecord },
    { canonicalUrl: '/terrain.glb', loadUrl: '/terrain.glb' }
);
assert.deepEqual(restored.scale.toArray(), authored.scale.toArray(), 'reopening preserves an authored terrain larger than 250 units');
assert.deepEqual(restored.position.toArray(), authored.position.toArray(), 'reopening preserves the authored terrain position');
assert.deepEqual([restored.rotation.x, restored.rotation.y, restored.rotation.z], savedRecord.trs.rotation);
assert.deepEqual(savedRecord.trs.scale, authored.scale.toArray(), 'loading never rewrites the saved scale');
console.log('Editor oversized GLB tests passed.');
