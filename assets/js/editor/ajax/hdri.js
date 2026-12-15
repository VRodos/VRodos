'use strict';

(() => {
    let decoder;
    let panel;
    let controls;
    let canvas;
    let message;
    let upload;
    let remove;
    let current;
    let sky;
    let lighting;
    let originalEnvironment;
    let busy = false;
    let loadingLight = false;
    const scene = () => VRODOS.editor.envir.scene;

    function loadDecoder() {
        if (!decoder) {
            decoder = new Promise((resolve, reject) => {
                const script = document.createElement('script');
                script.src = VRODOS.data.hdriScript;
                script.onload = () => resolve(window.VRODOS_HDRI);
                script.onerror = () => {
                    decoder = null;
                    reject(new Error('Could not load the HDRI decoder. Reload the editor.'));
                };
                document.head.appendChild(script);
            });
        }
        return decoder;
    }

    function show(text, error = false) {
        message.textContent = text;
        message.dataset.error = String(error);
    }

    function thumbnail(texture) {
        const { data, width, height } = texture.image;
        const ctx = canvas.getContext('2d');
        const image = ctx.createImageData(canvas.width, canvas.height);
        for (let y = 0; y < canvas.height; ++y) {
            const row = height - 1 - Math.floor(y * height / canvas.height);
            for (let x = 0; x < canvas.width; ++x) {
                const i = (row * width + Math.floor(x * width / canvas.width)) * 4;
                const j = (y * canvas.width + x) * 4;
                for (let c = 0; c < 3; c++) {
                    const value = Math.max(0, THREE.DataUtils.fromHalfFloat(data[i+c]));
                    image.data[j+c] = 255 * Math.pow(value / (1 + value), 1 / 2.2);
                }
                image.data[j+3] = 255;
            }
        }
        ctx.putImageData(image, 0, 0);
        canvas.hidden = false;
    }

    function releaseLighting() {
        if (!lighting) return;
        const target = current.scene;
        target.environment = originalEnvironment;
        target.environmentIntensity = 1;
        target.environmentRotation.y = 0;
        lighting.dispose();
        lighting = null;
    }

    function clear() {
        releaseLighting();
        sky?.dispose();
        sky = current = null;
        loadingLight = false;
        canvas.hidden = true;
        VRODOS.editor.requestRender('hdri-cleared');
    }

    VRODOS.ui.usesHdriLighting = target => target?.backgroundStyleOption === 3 && target.hdriLighting;
    const lightEnabled = target => VRODOS.ui.usesHdriLighting(target) && target.aframeReflectionsEnabled !== false;

    async function updateLighting(owner) {
        const target = owner.scene;
        if (!lightEnabled(target)) {
            releaseLighting();
        } else if (!lighting && !loadingLight) {
            loadingLight = true;
            const envir = VRODOS.editor.envir;
            try {
                await envir.environmentReady;
                if (current !== owner || !lightEnabled(target)) return;
                const texture = await new window.VRODOS_HDRI.EXRLoader().loadAsync(owner.asset.lighting);
                try {
                    if (current !== owner || !lightEnabled(target)) return;
                    const generator = new THREE.PMREMGenerator(envir.renderer);
                    try {
                        lighting = generator.fromEquirectangular(texture);
                    } finally {
                        generator.dispose();
                    }
                    originalEnvironment = target.environment;
                    target.environment = lighting.texture;
                } finally {
                    texture.dispose();
                }
            } catch (error) {
                if (current === owner) show('Could not prepare HDRI lighting. ' + error.message, true);
            } finally {
                if (current === owner) loadingLight = false;
            }
        }
        if (current === owner && lighting) {
            target.environmentRotation.y = sky.mesh.rotation.y;
            target.environmentIntensity = target.hdriIntensity;
        }
        VRODOS.editor.requestRender('hdri-lighting');
    }

    async function preview(owner) {
        try {
            const api = await loadDecoder();
            if (owner !== current) return;
            const texture = await new api.EXRLoader().loadAsync(owner.asset.sky);
            if (owner !== current) {
                texture.dispose();
                return;
            }
            sky = api.createSky(texture);
            owner.scene.add(sky.mesh);
            thumbnail(texture);
            sync();
        } catch (error) {
            if (owner === current) show('Could not preview the HDRI. ' + error.message, true);
        }
    }

    function sync() {
        if (!panel || !VRODOS.editor.envir?.scene) return;
        const target = scene();
        const { asset, error } = VRODOS.data.hdri;
        if (current && (target !== current.scene || target.backgroundStyleOption !== 3 || asset?.sky !== current.asset.sky)) clear();
        if (target.backgroundStyleOption !== 3) return;
        for (const control of controls) {
            const key = control.dataset.setting;
            const value = target[key];
            if (control.type === 'checkbox') control.checked = value;
            else control.value = value;
            if (control.type === 'range') {
                const label = control.parentElement;
                if (key === 'hdriIntensity') label.hidden = !target.hdriLighting;
                label.querySelector('output').value = key === 'hdriRotation' ? value + '°'
                    : Number(value).toFixed(1) + (key === 'hdriExposure' ? ' EV' : '');
            }
        }
        document.getElementById('hdri-name').textContent = asset ? asset.name + ' · ' + asset.width + ' × ' + asset.height : '';
        upload.textContent = asset ? 'Replace HDRI' : 'Upload HDRI';
        remove.hidden = !asset;
        if (!busy) show(error || (asset ? '' : 'Upload a 2:1 EXR, HDR or ambientCG ZIP up to 16K, or select another background style.'), Boolean(error));
        if (asset && !current) {
            current = { asset, scene: target };
            preview(current);
        }
        if (sky) {
            sky.update(target);
            updateLighting(current);
            VRODOS.editor.requestRender('hdri-sky');
        }
    }

    async function request(operation, file) {
        const body = new FormData();
        body.set('action', 'vrodos_scene_hdri');
        body.set('operation', operation);
        body.set('nonce', VRODOS.data.scene_mutation_nonce);
        body.set('project_id', VRODOS.config.projectId);
        body.set('scene_id', VRODOS.config.sceneId);
        if (file) body.set('panorama', file);
        const response = await fetch(VRODOS.utils.getAjaxUrl(), { method: 'POST', body });
        const result = await response.json().catch(() => null);
        if (!result?.success) throw new Error(result?.data || 'HDRI request failed. Check upload limits and reload the editor.');
        return result.data;
    }

    async function change(operation, file) {
        if (busy) return;
        busy = upload.disabled = remove.disabled = true;
        show(operation === 'upload' ? 'Uploading HDRI…' : 'Checking HDRI…');
        try {
            let status = await request(operation, file);
            while (status.busy) {
                show(status.state === 'queued' ? 'Waiting for HDRI processing…' : 'Preparing sky and lighting maps…');
                await new Promise(resolve => setTimeout(resolve, 2000));
                status = await request('status');
            }
            VRODOS.data.hdri = status;
            busy = false;
            sync();
            if (!status.error && operation !== 'status') await VRODOS.api.saveChanges();
        } catch (error) {
            show(error.message, true);
        } finally {
            busy = upload.disabled = remove.disabled = false;
        }
    }

    VRODOS.ui.syncHdri = sync;
    VRODOS.ui.bindHdriControls = () => {
        panel = document.getElementById('hdri-settings');
        if (!panel) return;
        controls = panel.querySelectorAll('[data-setting]');
        canvas = panel.querySelector('canvas');
        message = document.getElementById('hdri-status');
        upload = document.getElementById('hdri-upload');
        remove = document.getElementById('hdri-remove');
        window.addEventListener('pagehide', event => {
            if (!event.persisted && current) clear();
        });
        const input = document.getElementById('hdri-file');
        upload.addEventListener('click', () => input.click());
        remove.addEventListener('click', () => {
            if (window.confirm('Remove this HDRI and its prepared maps from this scene?')) change('remove');
        });
        input.addEventListener('change', () => {
            if (input.files[0]) change('upload', input.files[0]);
            input.value = '';
        });
        for (const control of controls) {
            control.addEventListener('input', () => {
                scene()[control.dataset.setting] = control.type === 'checkbox' ? control.checked
                    : control.type === 'range' ? Number(control.value) : control.value;
                sync();
            });
            control.addEventListener('change', () => VRODOS.api.saveChanges());
        }
        sync();
        if (VRODOS.data.hdri.busy) change('status');
    };
})();
