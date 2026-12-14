"use strict";

window.VRODOS = window.VRODOS || {};
VRODOS.editorRender = VRODOS.editorRender || {};
VRODOS.data = VRODOS.data || {};

(function initVrodosEditorSceneEnvironment() {
    const sceneDefaults = VRODOS.editorRender.sceneDefaults;
    const resolveBaseUrl = VRODOS.editorRender.resolveBaseUrl;

    // Three updates world matrices before this hook and uploads instance buffers after it.
    function createBatchCuller() {
        const frustum = new THREE.Frustum();
        const matrix = new THREE.Matrix4();
        const sphere = new THREE.Sphere();
        const scale = new THREE.Vector3();

        function updateInstances(target, { sources, items }) {
            if (!frustum.intersectsObject(target)) return;
            const order = target.vrodosInstanceOrder ??= new Int32Array(sources.length).fill(-1);
            const size = target.vrodosHullScale || 1;
            scale.setScalar(size);
            let changed = false;
            let count = 0;
            for (let i = 0; i < sources.length; i++) {
                const source = sources[i];
                sphere.copy(source.geometry.boundingSphere);
                sphere.center.multiplyScalar(size);
                sphere.radius *= size;
                if (!frustum.intersectsSphere(sphere.applyMatrix4(source.matrixWorld)) ||
                    !VRODOS.editorRender.isObjectVisible(source)) continue;
                if (order[count] !== i) {
                    order[count] = i;
                    target.setMatrixAt(count, size === 1 ? items[i].matrix : matrix.copy(items[i].matrix).scale(scale));
                    changed = true;
                }
                count++;
            }
            target.count = count;
            if (changed) target.instanceMatrix.needsUpdate = true;
        }

        return function cullBatches(renderer, scene, camera) {
            let ready = false;
            for (const root of scene.children) {
                if (!root.visible || !root.vrodosDrawBatches) continue;
                if (!ready) {
                    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
                    ready = true;
                }
                for (const draw of root.vrodosDrawBatches) {
                    updateInstances(draw, draw.vrodosBatch);
                    const outline = draw.children[0];
                    if (outline) updateInstances(outline, draw.vrodosBatch);
                }
            }
        };
    }

    function createEditorScene() {
        this.scene = new THREE.Scene();
        this.scene.onBeforeRender = createBatchCuller();
        this.scene.name = "vrodosScene";
        this.bindDirectorGroundGuideSceneMutationHooks();
        this.environmentReady = this.loadSceneEnvironmentTexture().catch(error => {
            console.warn('Could not load editor lighting.', error);
        });
    }

    function addEditorSceneHelpers() {
        this.gridHelper = new THREE.GridHelper(
            sceneDefaults.gridSize,
            sceneDefaults.gridDivisions
        );
        this.gridHelper.name = "myGridHelper";
        this.scene.add(this.gridHelper);
        this.gridHelper.visible = true;

        this.axesHelper = new THREE.AxesHelper(sceneDefaults.axesSize);
        this.axesHelper.name = "myAxisHelper";
        this.scene.add(this.axesHelper);
        this.axesHelper.visible = true;
    }

    async function loadSceneEnvironmentTexture() {
        const imageBaseUrl = resolveBaseUrl(VRODOS.data.pluginPath, 'imageBaseUrl', 'assets/images/');
        // Prefiltered once with the editor's Three vendor by scripts/build-editor-lighting.mjs.
        const response = await fetch(`${imageBaseUrl}hdr/spot1Lux-r185.pmrem.bin`);
        if (!response.ok) throw new Error(`Editor lighting request failed (${response.status})`);
        const stream = response.body.pipeThrough(new window.DecompressionStream('gzip'));
        const data = new Uint16Array(await new window.Response(stream).arrayBuffer());
        const width = 768;
        const height = 1024;
        if (data.length !== width * height * 4) throw new Error('Invalid editor lighting dimensions.');
        const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
        texture.mapping = THREE.CubeUVReflectionMapping;
        texture.colorSpace = THREE.LinearSRGBColorSpace;
        texture.minFilter = texture.magFilter = THREE.LinearFilter;
        texture.needsUpdate = true;
        this.scene.environment = texture;
        VRODOS.editor.requestRender('editor-lighting-ready');
    }

    VRODOS.editorRender.installSceneEnvironmentMethods = function(prototype) {
        if (!prototype) return;

        prototype.createEditorScene = createEditorScene;
        prototype.addEditorSceneHelpers = addEditorSceneHelpers;
        prototype.loadSceneEnvironmentTexture = loadSceneEnvironmentTexture;
    };
})();
