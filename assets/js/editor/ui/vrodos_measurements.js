/* global captureGuiTransformState, commitUndoTransformFromInput */
'use strict';

// Authored positions and GLB source bounds are in metres. Only scale is unitless.
VRODOS.ui.measurements = (function () {
    const { editor, ui } = VRODOS;
    const element = id => document.getElementById('metric-' + id);
    const overlay = element('overlay');
    const guide = element('guide');
    const reading = element('reading');
    const bar = element('bar');
    const panel = element('panel');
    if (!panel) return null;
    const status = element('status');
    const input = element('distance');
    let session;
    let orbit;
    let frame;

    function dimensions(target) {
        const bounds = target.vrodosCollisionBounds;
        if (!bounds?.min || !bounds.max) return null;
        return ['x', 'y', 'z'].map((axis, i) => (bounds.max[i] - bounds.min[i]) * Math.abs(target.scale[axis]));
    }

    function metres(value) {
        return value > 0 && value < 0.001 ? Number((value * 1000).toPrecision(3)) + ' mm' : Number(value.toFixed(3)) + ' m';
    }

    function sync(target) {
        if (session && (target !== session.target || !target.matrix.equals(session.matrix) ||
            editor.transforms.isLockedObject(target))) cancel();
        panel.hidden = !target || !(target.vrodosCollisionBounds || target.editor_loaded_glb_path);
        if (panel.hidden) return;
        const labels = dimensions(target)?.map(metres);
        const summary = element('summary');
        const text = labels?.every(label => label.endsWith(' m'))
            ? labels.map(label => label.slice(0, -2)).join(' × ') + ' m' : labels?.join(' × ') || '';
        if (summary.textContent !== text) summary.textContent = text;
        element('size').querySelectorAll('b').forEach((output, i) => {
            const label = labels?.[i] || '—';
            if (output.textContent !== label) output.textContent = label;
        });
        element('start').disabled = Boolean(target.userData.vrodosEditorPlaceholder || editor.transforms.isLockedObject(target));
    }

    // Aim for one readable square every 60–150 CSS pixels at the current zoom.
    function gridStep(pixelsPerMetre) {
        const minimum = 60 / pixelsPerMetre;
        const decade = 10 ** Math.floor(Math.log10(minimum));
        return [1, 2, 5, 10].find(n => n * decade >= minimum) * decade;
    }

    function alignOverlay(layer, camera) {
        const rect = editor.envir.renderer.domElement.getBoundingClientRect();
        const host = layer.parentElement.getBoundingClientRect();
        camera.updateWorldMatrix(true, false);
        Object.assign(layer.style, { left: rect.left - host.left + 'px', top: rect.top - host.top + 'px',
            width: rect.width + 'px', height: rect.height + 'px' });
        return rect;
    }

    function paint() {
        frame = 0;
        const { is2d } = editor.envir;
        overlay.hidden = !is2d && !session;
        if (overlay.hidden) return;
        const camera = orbit.object;
        const rect = alignOverlay(overlay, camera);
        overlay.toggleAttribute('data-plan', is2d);
        if (is2d && rect.width) {
            const origin = new THREE.Vector3().project(camera);
            const ppm = rect.width * camera.zoom / (camera.right - camera.left);
            const step = gridStep(ppm);
            const pixels = step * ppm;
            overlay.style.backgroundSize = pixels + 'px ' + pixels + 'px';
            overlay.style.backgroundPosition = ((1 + origin.x) * rect.width / 2 % pixels) + 'px ' +
                ((1 - origin.y) * rect.height / 2 % pixels) + 'px';
            bar.style.width = pixels + 'px';
            bar.textContent = step >= 1 ? step + ' m' : Number((step * 100).toPrecision(3)) + ' cm';
        }
        const points = session?.points || [];
        reading.hidden = points.length !== 2;
        if (!reading.hidden) {
            const middle = points[0].clone().lerp(points[1], 0.5).project(camera);
            reading.style.left = (1 + middle.x) * rect.width / 2 + 'px';
            reading.style.top = (1 - middle.y) * rect.height / 2 + 'px';
        }
        const [line, a, b] = guide.children;
        line.style.display = b.style.display = points.length === 2 ? '' : 'none';
        a.style.display = points.length ? '' : 'none';
        points.forEach((point, i) => {
            const ndc = point.clone().project(camera);
            const x = (1 + ndc.x) * rect.width / 2;
            const y = (1 - ndc.y) * rect.height / 2;
            const dot = i ? b : a;
            dot.setAttribute('cx', x);
            dot.setAttribute('cy', y);
            line.setAttribute('x' + (i + 1), x);
            line.setAttribute('y' + (i + 1), y);
        });
    }

    function schedule() {
        if (!frame && orbit) frame = requestAnimationFrame(paint);
    }

    function refresh() {
        const env = editor.envir;
        orbit?.removeEventListener('change', schedule);
        orbit = env.is2d || session ? env.orbitControls : null;
        env.renderer.domElement.toggleAttribute('data-calibrating', Boolean(session));
        if (orbit) {
            orbit.addEventListener('change', schedule);
            schedule();
        } else {
            cancelAnimationFrame(frame);
            frame = 0;
            overlay.hidden = true;
        }
    }

    function setSession(next) {
        session = next;
        element('actions').hidden = Boolean(session);
        element('calibration').hidden = !session;
        element('entry').hidden = true;
        editor.transforms.ensureVisible();
        editor.requestRender('calibration');
        refresh();
    }

    function cancel() {
        if (session) setSession(null);
    }

    function start() {
        const target = editor.transforms.getRealObject();
        if (!target || target.userData.vrodosEditorPlaceholder || editor.transforms.isLockedObject(target)) return;
        target.updateMatrix();
        setSession({ target, matrix: target.matrix.clone(), points: [] });
        input.value = '';
        status.textContent = 'Pick the first point on this model.';
    }

    function pick(event) {
        const { points, target } = session;
        if (points.length === 2) return;
        const hit = ui.findIntersectedRaw(event).find(item => item.object.isMesh && !item.object.vrodos_internal_helper);
        if (!hit || VRODOS.utils.findParentSceneObject(hit.object) !== target) {
            status.textContent = 'Pick a visible point on the selected model.';
            return;
        }
        if (points.length) {
            const distance = points[0].distanceTo(hit.point);
            if (!Number.isFinite(distance) || distance <= 0) {
                status.textContent = 'Choose a different second point.';
                return;
            }
            session.distance = distance;
            reading.textContent = metres(distance);
            status.textContent = 'Measured ' + reading.textContent;
            element('entry').hidden = false;
            input.focus();
        } else {
            status.textContent = 'Pick the second point on this model.';
        }
        points.push(hit.point.clone());
        schedule();
    }

    function apply() {
        if (!session?.distance) return;
        const { target, distance, matrix } = session;
        target.updateMatrix();
        if (target !== editor.transforms.getRealObject() || !target.matrix.equals(matrix) ||
            editor.transforms.isLockedObject(target)) {
            cancel();
            return;
        }
        const factor = input.valueAsNumber * Number(element('unit').value) / distance;
        const scale = target.scale.clone().multiplyScalar(factor);
        if (!(factor > 0) || !scale.toArray().every(Number.isFinite)) {
            status.textContent = 'Enter a finite distance greater than zero.';
            input.focus();
            return;
        }
        cancel();
        if (Math.abs(factor - 1) < 1e-12) return;
        const undo = { _oldTRS: captureGuiTransformState(target) };
        target.scale.copy(scale);
        commitUndoTransformFromInput(undo);
        editor.transforms.finishObjectChange(target, { commit: true, reason: 'calibration' });
        editor.transforms.syncGui(target);
    }

    element('start').addEventListener('click', start);
    element('frame').addEventListener('click', () => editor.envir.frameOrbitObject(editor.transforms.getRealObject()));
    element('cancel').addEventListener('click', cancel);
    element('apply').addEventListener('click', apply);
    panel.addEventListener('keydown', event => {
        event.stopPropagation();
        if (event.key === 'Enter' && event.target === input) {
            event.preventDefault();
            apply();
        }
    });
    document.addEventListener('keydown', event => {
        if (!session || event.key !== 'Escape') return;
        event.stopImmediatePropagation();
        cancel();
    }, true);
    document.addEventListener('add_movement', cancel);
    panel.addEventListener('toggle', () => {
        if (!panel.open) cancel();
    });
    const timeline = document.getElementById('vrodos-diary-timeline');
    if (timeline) {
        new window.ResizeObserver(() => {
            bar.style.top = timeline.offsetHeight ? timeline.offsetTop + timeline.offsetHeight + 12 + 'px' : '';
        }).observe(timeline);
    }
    window.addEventListener('resize', schedule);
    return { sync, refresh, alignOverlay, cancel, pick, get calibrating() { return Boolean(session); } };
})();
