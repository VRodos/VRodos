'use strict';

window.VRODOS.ui.createExcavationGrid = function ({ areas, available, validate, commit, open, newId }) {
    const control = (name) => document.getElementById('excavation-grid-' + name);
    const toggle = control('toggle');
    const panel = control('panel');
    const overlay = control('overlay');
    const select = control('area');
    const name = control('name');
    const apply = control('apply');
    const remove = control('delete');
    const cancel = control('cancel');
    const mode = control('mode');
    const status = panel.querySelector('[role=status]');
    const environment = () => window.VRODOS.editor.envir;
    let draft = null;
    let drawing = false;
    let pointer = null;
    let pending = null;
    let orbit = null;
    let frame = 0;
    let renderedAreas;

    function setCursor(cursor) {
        const canvas = environment()?.renderer.domElement;
        if (!canvas || canvas.dataset.gridCursor === cursor) return;
        if (cursor) canvas.dataset.gridCursor = cursor;
        else delete canvas.dataset.gridCursor;
    }

    function syncMode() {
        const editing = !panel.hidden;
        toggle.classList.toggle('toggle-active', editing);
        toggle.setAttribute('aria-pressed', String(editing));
        toggle.setAttribute('aria-expanded', String(editing));
        panel.toggleAttribute('data-drawing', drawing);
        mode.textContent = drawing ? 'Drawing area' : 'Grid edit mode';
        setCursor(drawing && !pending ? 'crosshair' : undefined);
    }

    function selectArea(id = '') {
        const area = areas().find((item) => item.id === id);
        draft = area ? { ...area, vertices: area.vertices.map((v) => [...v]) } : null;
        drawing = false;
        select.replaceChildren(new Option('New area', ''), ...areas().map((item) => new Option(item.name, item.id)));
        select.value = area?.id || '';
        name.value = area?.name || '';
        apply.textContent = area ? 'Apply changes' : 'Draw area';
        remove.hidden = !area;
        status.textContent = area ? 'Drag a corner to reshape the area or drag inside to move it. Apply changes when ready.' : '';
        syncMode();
        schedule();
    }

    function close() {
        panel.hidden = true;
        draft = null;
        drawing = false;
        releasePointer();
        syncMode();
        schedule();
    }

    function refresh() {
        const env = environment();
        toggle.hidden = !env?.is2d;
        toggle.disabled = !available();
        if (toggle.hidden || !available()) close();
        if (orbit !== env?.orbitControls) {
            orbit?.removeEventListener('change', schedule);
            orbit = env?.orbitControls;
            orbit?.addEventListener('change', schedule);
        }
        if (renderedAreas !== areas()) {
            renderedAreas = areas();
            if (!panel.hidden && !draft) selectArea();
        }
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

    function paint() {
        frame = 0;
        overlay.replaceChildren();
        if (!environment()?.is2d || !orbit || (!areas().length && !draft)) return;
        const rect = environment().renderer.domElement.getBoundingClientRect();
        const host = overlay.parentElement.getBoundingClientRect();
        Object.assign(overlay.style, { left: rect.left - host.left + 'px', top: rect.top - host.top + 'px',
            width: rect.width + 'px', height: rect.height + 'px' });
        orbit.object.updateWorldMatrix(true, false);
        const visible = draft ? [...areas().filter((area) => area.id !== draft.id), draft] : areas();
        for (const area of visible) {
            const points = area.vertices.map((v) => project(v, rect));
            if (!points.length) continue;
            const active = area === draft;
            overlay.append(svg(active && drawing ? 'polyline' : 'polygon', {
                points: points.map((v) => v.join(',')).join(' '), class: active ? 'active' : ''
            }));
            if (active) {
                for (const [index, [cx, cy]] of points.entries()) {
                    overlay.append(svg('circle', { cx, cy, r: drawing && !index ? 7 : 4 }));
                }
            }
            if (drawing && active) continue;
            const [x, y] = labelPosition(points);
            const label = svg('text', { x, y, 'text-anchor': 'middle' });
            label.textContent = area.name;
            overlay.append(label);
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

    function vertexPoint(event, rect) {
        // Reuse a neighbour's exact vertex to author a shared edge.
        const vertices = areas().filter((area) => area.id !== draft.id).flatMap((area) => area.vertices);
        const index = nearest(vertices, event, rect);
        if (index >= 0) return [...vertices[index]];
        return worldPoint(event, rect);
    }

    function worldPoint(event, rect) {
        const ray = new THREE.Raycaster();
        ray.setFromCamera(new THREE.Vector2((event.clientX - rect.left) / rect.width * 2 - 1,
            1 - (event.clientY - rect.top) / rect.height * 2), orbit.object);
        const p = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
        return p && [Number(p.x.toFixed(4)), Number(p.z.toFixed(4))];
    }

    function submit() {
        if (!draft || pending || !available()) return;
        const candidate = draft;
        candidate.name = name.value.trim();
        const next = drawing ? [...areas(), candidate] : areas().map((a) => a.id === candidate.id ? candidate : a);
        status.textContent = 'Checking outline…';
        const check = validate(next).then((result) => {
            if (draft !== candidate) return;
            commit(result.areas);
            selectArea(candidate.id);
            status.textContent = 'Area updated. Save Scene to keep it.';
        }).catch((error) => {
            if (draft === candidate) status.textContent = error.message;
            throw error;
        }).finally(() => { pending = null; lock(false); });
        pending = check;
        lock(true);
        check.catch(() => { /* Displayed above. A concurrent scene save receives the rejection too. */ });
    }

    function lock(checking) {
        name.disabled = select.disabled = remove.disabled = checking;
        apply.disabled = checking;
        syncMode();
    }

    function releasePointer() {
        if (!pointer) return;
        const { canvas, id } = pointer;
        pointer = null;
        if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    }

    function hit(event, rect) {
        const vertex = nearest(draft.vertices, event, rect);
        if (vertex >= 0) return { vertex, cursor: 'grab' };
        const polygon = overlay.querySelector('polygon.active');
        const position = new window.DOMPoint(event.clientX - rect.left, event.clientY - rect.top);
        return polygon?.isPointInFill(position) ? { cursor: 'move' } : null;
    }

    function handlePointer(event) {
        const canvas = environment()?.renderer.domElement;
        if (panel.hidden || !draft || pending || event.target !== canvas || (pointer && event.pointerId !== pointer.id)) return;
        const rect = canvas.getBoundingClientRect();
        if (!pointer && event.type === 'pointermove') {
            setCursor(drawing ? 'crosshair' : hit(event, rect)?.cursor);
            return;
        }
        if (event.type === 'pointerdown') {
            if (event.button !== 0) return;
            const target = drawing ? null : hit(event, rect);
            if (!drawing && !target) return;
            pointer = { id: event.pointerId, canvas, x: event.clientX, y: event.clientY, target,
                vertices: draft.vertices, origin: target && worldPoint(event, rect) };
            canvas.setPointerCapture(event.pointerId);
            if (target) setCursor('grabbing');
        } else if (!pointer) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (event.type === 'pointercancel' || event.type === 'lostpointercapture') {
            draft.vertices = pointer.vertices;
            releasePointer();
            syncMode();
            schedule();
            return;
        }
        if (pointer.target && event.type !== 'pointerdown' && (pointer.moved || event.clientX !== pointer.x || event.clientY !== pointer.y)) {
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
        const click = Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) <= 5;
        releasePointer();
        setCursor(drawing ? 'crosshair' : hit(event, rect)?.cursor);
        if (!drawing || !click) return;
        if (draft.vertices.length >= 3 && nearest([draft.vertices[0]], event, rect) === 0) { submit(); return; }
        const p = vertexPoint(event, rect);
        if (p) draft.vertices.push(p);
        schedule();
    }

    toggle.addEventListener('click', () => {
        if (!panel.hidden) { close(); return; }
        open();
        panel.hidden = false;
        selectArea();
        name.focus();
    });
    select.addEventListener('change', () => selectArea(select.value));
    apply.addEventListener('click', () => {
        if (drawing) {
            draft.vertices.pop();
            schedule();
        } else if (draft) submit();
        else if (name.value.trim()) {
            draft = { id: newId(), name: name.value.trim(), vertices: [] };
            drawing = true;
            syncMode();
            apply.textContent = 'Undo vertex';
            status.textContent = 'Click each vertex, then click the first to close. Esc cancels.';
        } else { status.textContent = 'Enter an area name first.'; name.focus(); }
    });
    remove.addEventListener('click', () => {
        if (!draft || !available()) return;
        commit(areas().filter((area) => area.id !== draft.id));
        selectArea();
    });
    cancel.addEventListener('click', close);
    panel.addEventListener('keydown', (event) => event.stopPropagation());
    document.addEventListener('keydown', (event) => {
        if (panel.hidden || event.key !== 'Escape') return;
        event.preventDefault();
        event.stopImmediatePropagation();
        close();
        toggle.focus();
    }, true);
    function suppressSceneSelection(event) {
        if (!panel.hidden && draft && event.button === 0 && event.target === environment()?.renderer.domElement) event.stopImmediatePropagation();
    }
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture']) {
        document.addEventListener(type, handlePointer, true);
    }
    for (const type of ['mousedown', 'mouseup', 'dblclick']) {
        document.addEventListener(type, suppressSceneSelection, true);
    }
    document.getElementById('dim-change-btn').addEventListener('click', () => requestAnimationFrame(refresh));
    window.addEventListener('resize', schedule);
    return { refresh, close, get pending() { return pending; } };
};
