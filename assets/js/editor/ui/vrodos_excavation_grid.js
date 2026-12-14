'use strict';

window.VRODOS.ui.createExcavationGrid = function ({ areas, available, previewAvailable, save, open, newId }) {
    const control = (name) => document.getElementById('excavation-grid-' + name);
    const toggle = control('toggle');
    const previewToggle = control('preview-toggle');
    const panel = control('panel');
    const overlay = control('overlay');
    const select = control('area');
    const name = control('name');
    const undo = control('undo');
    const remove = control('delete');
    const cancel = control('cancel');
    const mode = control('mode').querySelector('span');
    const status = panel.querySelector('[role=status]');
    const environment = () => window.VRODOS.editor.envir;
    const viewport = panel.closest('#vr_editor_main_div');
    const sceneControls = '#assetBrowserToolbar, #right-elements-panel, #object-controls-panel, #create-object-menu, ' +
        '.lightpawnbutton, #editorPreviewLoadActions, #save-scene-elements, #toggleViewSceneContentBtn, #vrodos-diary-edit, #vrodos-diary-timeline';
    const suspendedControls = [];
    window.VRODOS.ui.isEditingExcavationGrid = () => !panel.hidden;
    let draft = null;
    let drawing = false;
    let pointer = null;
    let pending = null;
    let orbit = null;
    let frame = 0;
    let drawingHover = null;
    let showPreview = false;
    let preview;

    function setCursor(cursor) {
        const canvas = environment()?.renderer.domElement;
        if (!canvas || canvas.dataset.gridCursor === cursor) return;
        overlay.toggleAttribute('data-close-ready', cursor === 'close-polygon');
        if (cursor) canvas.dataset.gridCursor = cursor;
        else delete canvas.dataset.gridCursor;
    }

    function syncMode() {
        const editing = !panel.hidden;
        toggle.classList.toggle('toggle-active', editing);
        toggle.setAttribute('aria-pressed', String(editing));
        toggle.setAttribute('aria-expanded', String(editing));
        panel.toggleAttribute('data-drawing', drawing);
        mode.textContent = drawing ? 'Draw area' : 'Edit area';
        undo.hidden = !drawing;
        undo.disabled = Boolean(pending) || !draft?.vertices.length;
        remove.hidden = drawing;
        if (!drawing || pending) drawingHover = null;
        setCursor(drawing && !pending ? 'crosshair' : undefined);
    }

    function selectArea(id = '') {
        const area = areas().find((item) => item.id === id);
        draft = area ? { ...area, vertices: area.vertices.map((v) => [...v]) } : { id: newId(), vertices: [] };
        drawing = !area;
        select.replaceChildren(new Option('New area', ''), ...areas().map((item) => new Option(item.name, item.id)));
        select.value = area?.id || '';
        name.value = area?.name || '';
        updateArea();
    }

    function updateArea() {
        if (!drawing) status.textContent = 'Drag a corner or the area. Click outside to save.';
        else if (!draft.vertices.length) status.textContent = 'Click to draw or select an existing area.';
        else if (draft.vertices.length < 3) status.textContent = 'Place at least three corners.';
        else status.textContent = 'Click the first corner to close and save.';
        syncMode();
        schedule();
    }

    function finishEdit(done) {
        if (pending) return;
        const current = !drawing && areas().find((item) => item.id === draft.id);
        if (current && (name.value.trim() !== current.name || JSON.stringify(draft.vertices) !== JSON.stringify(current.vertices))) {
            select.value = current.id;
            const edited = { ...draft, name: name.value.trim() };
            saveAreas(areas().map((area) => area === current ? edited : area), done);
            return;
        }
        done();
    }

    function switchArea(id) {
        finishEdit(() => selectArea(id));
    }

    function close() {
        panel.hidden = true;
        for (const control of suspendedControls.splice(0)) control.inert = false;
        draft = null;
        drawing = false;
        releasePointer();
        syncMode();
        schedule();
    }

    function refresh() {
        const env = environment();
        toggle.hidden = !env?.is2d;
        toggle.disabled = Boolean(pending) || !available();
        if (toggle.hidden || !available()) close();
        if (orbit !== env?.orbitControls) {
            orbit?.removeEventListener('change', schedule);
            orbit = env?.orbitControls;
            orbit?.addEventListener('change', schedule);
        }
        refreshPreview();
        schedule();
    }

    function schedule() {
        if (!frame) frame = requestAnimationFrame(paint);
    }

    function svg(tag, attributes) {
        const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
        for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
        return node;
    }

    function project([x, z], rect) {
        const point = new THREE.Vector3(x, 0, z).project(orbit.object);
        return [(point.x + 1) * rect.width / 2, (1 - point.y) * rect.height / 2];
    }

    // Choose the widest interior span through the middle, also for concave areas.
    function labelPosition(points) {
        const ys = points.map((p) => p[1]);
        const y = (Math.min(...ys) + Math.max(...ys)) / 2;
        const xs = [];
        let a = points.at(-1);
        for (const b of points) {
            if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
            a = b;
        }
        xs.sort((l, r) => l - r);
        let width = 0;
        let x = a[0];
        for (let i = 0; i + 1 < xs.length; i += 2) {
            if (xs[i + 1] - xs[i] <= width) continue;
            width = xs[i + 1] - xs[i];
            x = xs[i] + width / 2;
        }
        return [x, y];
    }

    function createPreview(gridAreas) {
        const height = 0.25;
        const group = new THREE.Group();
        group.name = 'excavationGridPreview';
        group.renderOrder = 1;
        group.visible = false;
        const positions = [];
        for (const { name, vertices } of gridAreas) {
            let [previousX, previousZ] = vertices.at(-1);
            for (const [x, z] of vertices) {
                positions.push(previousX, 0, previousZ, x, 0, z,
                    previousX, height, previousZ, x, height, z, x, 0, z, x, height, z);
                previousX = x;
                previousZ = z;
            }
            const element = document.createElement('span');
            element.className = 'excavation-grid-preview-label';
            element.textContent = name;
            const [x, z] = labelPosition(vertices);
            const label = new THREE.CSS2DObject(element);
            label.position.set(x, height + 0.05, z);
            group.add(label);
        }

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        // The two depth tests draw each edge once, with lower opacity where scene geometry covers it.
        const materials = [
            new THREE.LineBasicMaterial({ color: 0x5eead4, depthWrite: false, transparent: true }),
            new THREE.LineBasicMaterial({ color: 0x5eead4, depthWrite: false, transparent: true, depthFunc: THREE.GreaterDepth, opacity: 0.25 })
        ];
        for (const material of materials) {
            const edges = new THREE.LineSegments(geometry, material);
            edges.raycast = () => { /* The preview is display only. */ };
            group.add(edges);
        }
        group.traverse((object) => { object.vrodos_internal_helper = true; });
        return {
            group,
            areas: gridAreas,
            dispose() {
                group.removeFromParent();
                group.remove(...group.children);
                geometry.dispose();
                materials.forEach((material) => material.dispose());
            }
        };
    }

    function refreshPreview() {
        const env = environment();
        const gridAreas = areas();
        const canShow = Boolean(env?.scene && !env.is2d && !window.VRODOS.editor.avatarControlsEnabled &&
            previewAvailable() && gridAreas.length);
        previewToggle.hidden = !canShow;
        const visible = canShow && showPreview;
        previewToggle.classList.toggle('toggle-active', visible);
        previewToggle.setAttribute('aria-pressed', String(visible));

        let changed = false;
        if (preview && preview.areas !== gridAreas) {
            changed = preview.group.visible;
            preview.dispose();
            preview = null;
        }
        if (visible) {
            preview ??= createPreview(gridAreas);
            if (preview.group.parent !== env.scene) {
                env.scene.add(preview.group);
                changed = true;
            }
        }
        if (preview && preview.group.visible !== visible) {
            preview.group.visible = visible;
            changed = true;
        }
        if (changed) window.VRODOS.editor.requestRender('excavation-grid-preview');
    }

    const savedLayer = svg('g', {});
    const draftLayer = svg('g', {});
    overlay.append(savedLayer, draftLayer);
    let projectedAreas = [];
    let lastAreas;
    let hiddenArea;
    let lastWidth;
    let lastHeight;
    const projection = new THREE.Matrix4();
    const previousProjection = new THREE.Matrix4();

    function drawPolygon(layer, area, points, active) {
        const polygon = svg('polygon', { 'data-area-id': area.id, class: active ? 'active' : '' });
        const label = svg('text', { 'text-anchor': 'middle' });
        label.textContent = area.name;
        layer.append(polygon, label);
        const item = { area, polygon, label };
        positionPolygon(item, points);
        return item;
    }

    function positionPolygon(item, points) {
        item.points = points;
        item.polygon.setAttribute('points', points.join(' '));
        const [x, y] = labelPosition(points);
        item.label.setAttribute('x', x);
        item.label.setAttribute('y', y);
        const bounds = new THREE.Box2();
        for (const [px, py] of points) bounds.expandByPoint(new THREE.Vector2(px, py));
        item.bounds = bounds.expandByScalar(10);
    }

    function paintSavedAreas(rect) {
        const records = areas();
        projection.multiplyMatrices(orbit.object.projectionMatrix, orbit.object.matrixWorldInverse);
        if (lastAreas !== records) {
            savedLayer.replaceChildren();
            projectedAreas = records.map(area =>
                drawPolygon(savedLayer, area, area.vertices.map(v => project(v, rect)), false));
            lastAreas = records;
            hiddenArea = null;
        } else if (rect.width !== lastWidth || rect.height !== lastHeight || !previousProjection.equals(projection)) {
            for (const item of projectedAreas) positionPolygon(item, item.area.vertices.map(v => project(v, rect)));
        }
        // The editable copy lives above the saved polygons and owns shared edges.
        if (hiddenArea && hiddenArea.area.id !== draft?.id) {
            hiddenArea.polygon.style.display = hiddenArea.label.style.display = '';
            hiddenArea = null;
        }
        if (!hiddenArea && draft && !drawing) {
            hiddenArea = projectedAreas.find(item => item.area.id === draft.id);
            if (hiddenArea) hiddenArea.polygon.style.display = hiddenArea.label.style.display = 'none';
        }
        lastWidth = rect.width;
        lastHeight = rect.height;
        previousProjection.copy(projection);
    }

    let activePolygon;
    function paint() {
        frame = 0;
        draftLayer.replaceChildren();
        activePolygon = null;
        if (!environment()?.is2d || !orbit) {
            savedLayer.replaceChildren();
            projectedAreas = [];
            hiddenArea = null;
            lastAreas = null;
            return;
        }
        const rect = environment().renderer.domElement.getBoundingClientRect();
        const host = overlay.parentElement.getBoundingClientRect();
        Object.assign(overlay.style, { left: rect.left - host.left + 'px', top: rect.top - host.top + 'px',
            width: rect.width + 'px', height: rect.height + 'px' });
        orbit.object.updateWorldMatrix(true, false);
        paintSavedAreas(rect);
        if (!draft?.vertices.length) return;
        if (drawing && !pending) setCursor(canClose(drawingHover, rect) ? 'close-polygon' : 'crosshair');
        const points = draft.vertices.map(v => project(v, rect));
        if (drawing) {
            draftLayer.append(svg('polyline', { points: points.join(' '), class: 'active', 'data-area-id': draft.id }));
        } else {
            activePolygon = drawPolygon(draftLayer, draft, points, true);
        }
        for (const [index, [cx, cy]] of points.entries()) {
            draftLayer.append(svg('circle', { cx, cy, r: drawing && !index ? 7 : 4 }));
        }
        if (drawing && points.length >= 3) {
            const [cx, cy] = points[0];
            const left = cx > rect.width / 2;
            const cue = svg('g', { class: 'grid-close-cue' });
            const hint = svg('text', { x: cx + (left ? -16 : 16), y: cy < 24 ? cy + 24 : cy - 14,
                'text-anchor': left ? 'end' : 'start' });
            hint.textContent = 'Click to close area';
            cue.append(svg('circle', { cx, cy, r: 10 }), hint);
            draftLayer.append(cue);
        }
    }

    function nearest(vertices, event, rect) {
        let index = -1;
        let distance = 10;
        vertices.forEach((v, i) => {
            const [x, y] = project(v, rect);
            const d = Math.hypot(event.clientX - rect.left - x, event.clientY - rect.top - y);
            if (d <= distance) { index = i; distance = d; }
        });
        return index;
    }

    function canClose(position, rect) {
        return position && draft.vertices.length >= 3 && nearest([draft.vertices[0]], position, rect) === 0;
    }

    function vertexPoint(event, rect) {
        // Reuse a neighbour's exact vertex to author a shared edge.
        const position = new THREE.Vector2(event.clientX - rect.left, event.clientY - rect.top);
        let snapped;
        let distance = 10;
        for (const { bounds, area, points } of projectedAreas) {
            if (area.id === draft.id || !bounds.containsPoint(position)) continue;
            for (const [i, [x, y]] of points.entries()) {
                const d = Math.hypot(position.x - x, position.y - y);
                if (d <= distance) { snapped = area.vertices[i]; distance = d; }
            }
        }
        return snapped ? [...snapped] : worldPoint(event, rect);
    }

    function worldPoint(event, rect) {
        const ray = new THREE.Raycaster();
        ray.setFromCamera(new THREE.Vector2((event.clientX - rect.left) / rect.width * 2 - 1,
            1 - (event.clientY - rect.top) / rect.height * 2), orbit.object);
        const p = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
        return p && [Number(p.x.toFixed(4)), Number(p.z.toFixed(4))];
    }

    function saveAreas(next, done) {
        if (pending || !available()) return;
        const candidate = draft;
        status.textContent = 'Saving grid…';
        const check = save(next).then(() => {
            if (draft === candidate) done();
        }).catch((error) => {
            if (draft === candidate) status.textContent = error.message;
            throw error;
        }).finally(() => { pending = null; lock(false); });
        pending = check;
        lock(true);
        check.catch(() => { /* Displayed above. A concurrent scene save receives the rejection too. */ });
    }

    function lock(checking) {
        name.disabled = select.disabled = remove.disabled = cancel.disabled = checking;
        toggle.disabled = checking || !available();
        syncMode();
    }

    function releasePointer() {
        if (!pointer) return;
        const { canvas, id } = pointer;
        pointer = null;
        if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    }

    function hit(event, rect) {
        if (drawing && draft.vertices.length) return null;
        const vertex = nearest(draft.vertices, event, rect);
        if (vertex >= 0) return { vertex, cursor: 'grab' };
        const position = new window.DOMPoint(event.clientX - rect.left, event.clientY - rect.top);
        // The last painted polygon owns a shared edge, with the selected area drawn on top.
        for (let i = projectedAreas.length; i >= 0; i--) {
            const item = i === projectedAreas.length ? activePolygon : projectedAreas[i];
            if (!item || item === hiddenArea || !item.bounds.containsPoint(position)) continue;
            const { polygon, area } = item;
            if (polygon.isPointInFill(position) || polygon.isPointInStroke(position)) {
                const id = area.id;
                // A shared corner can be the first point of the next area.
                if (drawing && nearest(area.vertices, event, rect) >= 0) return null;
                return id === draft.id ? { cursor: 'move' } : { selectId: id, cursor: 'pointer' };
            }
        }
        return null;
    }

    function handlePointer(event) {
        const canvas = environment()?.renderer.domElement;
        if (panel.hidden || pending || event.target !== canvas || (pointer && event.pointerId !== pointer.id)) return;
        const rect = canvas.getBoundingClientRect();
        if (drawing && event.type === 'pointerout') {
            drawingHover = null;
            setCursor('crosshair');
            return;
        }
        if (event.type === 'pointerout') return;
        if (drawing && draft.vertices.length && ['pointermove', 'pointerdown', 'pointerup'].includes(event.type)) {
            drawingHover = { clientX: event.clientX, clientY: event.clientY };
            setCursor(canClose(drawingHover, rect) ? 'close-polygon' : 'crosshair');
        }
        if (!pointer && event.type === 'pointermove') {
            if (!drawing || !draft.vertices.length) setCursor(hit(event, rect)?.cursor || (drawing ? 'crosshair' : undefined));
            return;
        }
        if (event.type === 'pointerdown') {
            if (event.button !== 0) return;
            const target = hit(event, rect);
            pointer = { id: event.pointerId, canvas, x: event.clientX, y: event.clientY, target,
                vertices: draft.vertices, origin: target && !target.selectId && worldPoint(event, rect) };
            canvas.setPointerCapture(event.pointerId);
            if (target && !target.selectId) setCursor('grabbing');
        } else if (!pointer) return;
        // Empty-space drags still belong to OrbitControls. Only a click edits the grid.
        if (pointer.target) {
            event.preventDefault();
            event.stopImmediatePropagation();
        }
        if (event.type === 'pointercancel' || event.type === 'lostpointercapture') {
            drawingHover = null;
            draft.vertices = pointer.vertices;
            releasePointer();
            syncMode();
            schedule();
            return;
        }
        if (!pointer.target || pointer.target.selectId) {
            if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 5) pointer.moved = true;
            if (event.type === 'pointerup') {
                const { target, moved } = pointer;
                releasePointer();
                if (moved) return;
                const released = hit(event, rect);
                if (target) {
                    if (released?.selectId === target.selectId) switchArea(target.selectId);
                } else if (!released) {
                    if (drawing) addVertex(event, rect);
                    else switchArea('');
                }
            }
            return;
        }
        if (event.type !== 'pointerdown' && (pointer.moved || event.clientX !== pointer.x || event.clientY !== pointer.y)) {
            pointer.moved = true;
            const vertex = pointer.target.vertex;
            if (vertex !== undefined) {
                const p = vertexPoint(event, rect);
                if (p) draft.vertices = pointer.vertices.map((v, i) => i === vertex ? p : v);
            } else if (pointer.origin) {
                const p = worldPoint(event, rect);
                if (p) {
                    const dx = p[0] - pointer.origin[0];
                    const dz = p[1] - pointer.origin[1];
                    draft.vertices = pointer.vertices.map(([x, z]) => [Number((x + dx).toFixed(4)), Number((z + dz).toFixed(4))]);
                }
            }
            schedule();
        }
        if (event.type !== 'pointerup') return;
        releasePointer();
        setCursor(hit(event, rect)?.cursor);
    }

    function addVertex(event, rect) {
        if (canClose(event, rect)) {
            if (!name.value.trim()) {
                status.textContent = 'Enter a name, then click the first corner again.';
                name.focus();
                return;
            }
            const area = { ...draft, name: name.value.trim() };
            saveAreas([...areas(), area], () => selectArea(area.id));
            return;
        }
        const p = vertexPoint(event, rect);
        if (p) draft.vertices.push(p);
        updateArea();
    }

    toggle.addEventListener('click', () => {
        if (!panel.hidden) { finishEdit(close); return; }
        open();
        panel.hidden = false;
        window.VRODOS.editor.selection.clear({ source: 'excavation-grid' });
        for (const control of viewport.querySelectorAll(sceneControls)) {
            if (control.inert) continue;
            control.inert = true;
            suspendedControls.push(control);
        }
        selectArea();
        name.focus();
    });
    select.addEventListener('change', () => switchArea(select.value));
    undo.addEventListener('click', () => {
        draft.vertices.pop();
        updateArea();
    });
    remove.addEventListener('click', () => {
        saveAreas(areas().filter((area) => area.id !== draft.id), selectArea);
    });
    cancel.addEventListener('click', () => finishEdit(close));
    panel.addEventListener('keydown', (event) => event.stopPropagation());
    document.addEventListener('keydown', (event) => {
        if (panel.hidden || event.key !== 'Escape') return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (pending) return;
        close();
        toggle.focus();
    }, true);
    function suppressSceneSelection(event) {
        if (panel.hidden || event.target !== environment()?.renderer.domElement) return;
        if (event.type === 'contextmenu') event.preventDefault();
        event.stopImmediatePropagation();
    }
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointerout', 'pointercancel', 'lostpointercapture']) {
        document.addEventListener(type, handlePointer, true);
    }
    for (const type of ['mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu']) {
        document.addEventListener(type, suppressSceneSelection, true);
    }
    function suppressSceneDrop(event) {
        if (panel.hidden) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (event.dataTransfer) event.dataTransfer.dropEffect = 'none';
    }
    for (const type of ['dragover', 'drop']) {
        viewport.addEventListener(type, suppressSceneDrop, true);
    }
    document.getElementById('dim-change-btn').addEventListener('click', () => requestAnimationFrame(refresh));
    previewToggle.addEventListener('click', () => {
        showPreview = !showPreview;
        refreshPreview();
    });
    document.addEventListener('add_movement', refreshPreview);
    document.addEventListener('remove_movement', refreshPreview);
    window.addEventListener('resize', schedule);
    return { refresh, close, get pending() { return pending; } };
};
