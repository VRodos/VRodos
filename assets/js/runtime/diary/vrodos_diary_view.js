(function () {
    'use strict';

    const element = (tag, text = '') => {
        const node = document.createElement(tag);
        node.textContent = text;
        return node;
    };

    function diaryIcon(name) {
        const icon = element('i');
        icon.setAttribute('data-lucide', name);
        icon.setAttribute('aria-hidden', 'true');
        return icon;
    }

    function button(text, action, iconName) {
        const node = element('button', text);
        node.type = 'button';
        if (iconName) node.prepend(diaryIcon(iconName));
        node.addEventListener('click', action);
        return node;
    }

    function dateAndTitle(entry) {
        return [entry?.recorded_on, entry?.title].filter(Boolean).join(' · ');
    }

    function findTitle(find) {
        return [find.find_label, find.gridLocation].filter(Boolean).join(' · ');
    }

    class DiaryView {
        constructor(component) {
            this.component = component;
            this.scene = component.el;
            this.resources = component.resources;
            this.stages = component.dataSet.stages;
            this.finds = component.dataSet.finds;
            this.initializing = this.stages.length > 0;
            this.menuTitle = this.stages.length ? 'Excavation diary' : 'Find diaries';
            this.menuIcon = this.stages.length ? 'shovel' : 'amphora';
            this.markers = new Map();
            this.stageIndexes = new Map(this.stages.map((stage, index) => [stage.stage_id, index]));
            this.buildDesktop();
            const left = this.scene.querySelector('#oculusLeft');
            if (left) this.resources.listen(left, 'thumbstickdown', (event) => {
                if (!this.inVr() || this.initializing) return;
                event.stopPropagation();
                if (this.find || this.panel) this.closePanel();
                else if (!window.VRODOSSpatialUI?.getActivePanel()) this.openDiaryMenu();
            });
            for (const type of ['enter-vr', 'exit-vr']) this.resources.listen(this.scene, type, () => this.presentationChanged());
            this.resources.listen(document, 'fullscreenchange', () => this.mountDesktop());
            this.resources.listen(document, 'keydown', (event) => {
                if (event.key === 'Escape' && this.find && !this.inVr()) this.closeFind();
            });
            if (this.scene.canvas) this.resources.listen(this.scene.canvas, 'click', (event) => this.pickDesktopPin(event));
            this.presentationChanged();
        }

        inVr() {
            return window.VRODOSRuntimeOverlay?.shouldUseVrPanel();
        }

        buildDesktop() {
            this.style = element('style', `
.vrodos-diary-ui { color: #fff; font: 14px/1.4 system-ui, sans-serif; text-shadow: 0 1px 3px #000a; position: fixed; top: max(10px,env(safe-area-inset-top)); inset-inline: max(10px,env(safe-area-inset-left)) max(10px,env(safe-area-inset-right)); margin-inline: auto; z-index: 10005; max-width: 520px; pointer-events: none; }
.vrodos-diary-ui section { display: grid; gap: 6px; padding: 6px 10px; max-height: 48dvh; overflow: auto; border: 1px solid #ffffff47; border-radius: 12px; background: rgb(17 33 42 / .46); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); box-shadow: 0 2px 8px #0003; pointer-events: auto; }
.vrodos-diary-ui .diary-index { display: grid; justify-items: center; gap: 5px; background: none; border: 0; padding: 0; overflow: visible; max-height: none; box-shadow: none; backdrop-filter: none; -webkit-backdrop-filter: none; pointer-events: none; }
.diary-index-controls { display: flex; justify-content: center; align-items: flex-start; gap: 4px; width: 100%; }
.diary-index details { min-width: 0; }
.diary-index :is(summary,.diary-index-list,[role=status]:not(:empty),button.diary-retry,button.diary-step) { background: rgb(18 36 42 / .58); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border: 1px solid #ffffff53; border-radius: 10px; box-shadow: 0 2px 9px #0e1e2b30; pointer-events: auto; }
.diary-index button.diary-step { display: grid; place-items: center; flex: none; width: 38px; height: 38px; padding: 0; }
.diary-step::before { content: ''; width: 8px; height: 8px; border: solid currentColor; border-width: 0 2px 2px 0; transform: rotate(-45deg); }
.diary-step:first-child::before { transform: rotate(135deg); }
.diary-index summary { display: flex; align-items: center; gap: 12px; width: fit-content; max-width: 100%; box-sizing: border-box; margin: auto; padding: 8px 13px; font-weight: 600; cursor: pointer; list-style: none; }
.diary-index summary::-webkit-details-marker { display: none; }
.diary-index summary::after { content: ''; flex: none; width: 7px; height: 7px; border: solid currentColor; border-width: 0 1.5px 1.5px 0; transform: translateY(-2px) rotate(45deg); }
.diary-index details[open] summary::after { transform: translateY(2px) rotate(225deg); }
.diary-index summary:focus-visible { outline: 2px solid #89eed0; outline-offset: -3px; }
.diary-index summary span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.diary-index .diary-index-number, .diary-index time { flex: none; color: #d4f4e9; font-size: 11px; font-weight: 650; letter-spacing: .06em; text-transform: uppercase; }
.diary-index-list { display: grid; gap: 4px; box-sizing: border-box; width: fit-content; min-width: min(220px,100%); max-width: 100%; max-height: 48dvh; overflow-y: auto; overscroll-behavior: contain; margin: 5px auto 0; padding: 4px; }
.vrodos-diary-ui .diary-index-dates { display: grid; gap: 2px; }
.vrodos-diary-ui .diary-index-dates button { display: flex; align-items: baseline; gap: 12px; min-height: 32px; border: 0; background: transparent; padding: 6px 10px; text-align: start; }
.vrodos-diary-ui .diary-index-dates button:is(:hover,[aria-current=step]) { background: #d5fff21b; }
.diary-index-dates [aria-current=step]::after { content: '✓'; margin-inline-start: auto; color: #bce9d7; }
.diary-index [role=status]:not(:empty) { padding: 4px 10px; }
.vrodos-diary-ui :is(h2,h3,p) { margin: 0; }
.vrodos-diary-ui :is(p,small,nav):empty { display: none; }
.vrodos-diary-ui [data-lucide] { display: inline-block; vertical-align: -.2em; width: 1em; height: 1em; margin-inline-end: .45em; }
.vrodos-diary-ui p { white-space: pre-wrap; max-height: 8rem; overflow: auto; }
.vrodos-diary-ui :is(h2,h3,p,small,button) { overflow-wrap: anywhere; min-width: 0; }
.vrodos-diary-ui nav { display: flex; flex-wrap: wrap; align-items: center; gap: 7px; }
.vrodos-diary-ui button { background: rgb(12 30 35 / .32); color: inherit; border: 1px solid #ffffff61; border-radius: 6px; padding: 4px 8px; min-height: 28px; cursor: pointer; }
.vrodos-diary-ui button:enabled:hover { background: rgb(12 30 35 / .65); }
.vrodos-diary-ui button:focus-visible { outline: 2px solid #89eed0; outline-offset: 2px; }
.vrodos-diary-ui button:disabled { opacity: .45; cursor: default; }
.vrodos-diary-ui [data-error=true] { color: #fecaca; }
.vrodos-diary-ui .vrodos-find-inspector { max-width: 290px; margin-inline: auto; max-height: 65dvh; }
.vrodos-diary-ui[hidden], .vrodos-diary-ui [hidden] { display: none; }
`);
            document.head.append(this.style);
            this.desktop = element('aside');
            this.desktop.className = 'vrodos-diary-ui';
            this.desktop.setAttribute('aria-label', this.menuTitle);
            this.timeline = element('section');
            this.findList = element('nav');
            this.findList.setAttribute('aria-label', 'Find diaries');
            if (this.stages.length) {
                this.buildDesktopTimeline();
            } else {
                const heading = element('h2', this.menuTitle);
                heading.prepend(diaryIcon(this.menuIcon));
                this.timeline.append(heading, this.findList);
                window.lucide?.createIcons({ root: heading });
            }
            this.desktop.append(this.timeline);
            for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'touchstart', 'touchend', 'wheel', 'keydown', 'keyup']) {
                this.resources.listen(this.desktop, type, (event) => {
                    if (event.key !== 'Escape') event.stopPropagation();
                });
            }
        }

        buildDesktopTimeline() {
            this.timeline.className = 'diary-index';
            const index = element('details');
            const summary = element('summary');
            const stepButton = (label, offset) => {
                const control = button('', () => {
                    index.open = false;
                    this.component.select(this.selection() + offset);
                    if (control.disabled) summary.focus();
                });
                control.className = 'diary-step';
                control.title = label;
                control.setAttribute('aria-label', label);
                return control;
            };
            this.previous = stepButton('Previous entry', -1);
            this.next = stepButton('Next entry', 1);
            this.counter = element('span');
            this.counter.className = 'diary-index-number';
            this.title = element('span', this.menuTitle);
            summary.append(this.counter, this.title);
            const dates = element('nav');
            dates.className = 'diary-index-dates';
            dates.setAttribute('aria-label', 'Excavation dates');
            this.dateButtons = this.stages.map((stage, i) => {
                const choice = button('', () => {
                    index.open = false;
                    summary.focus();
                    this.component.select(i);
                });
                if (stage.recorded_on) {
                    const time = element('time', stage.recorded_on);
                    time.dateTime = stage.recorded_on;
                    if (stage.recorded_on.length > 4) {
                        const day = stage.recorded_on.length === 10;
                        const iso = day ? stage.recorded_on : stage.recorded_on + '-01';
                        time.textContent = new Date(iso).toLocaleDateString(undefined, {
                            year: 'numeric', month: 'short', day: day ? 'numeric' : undefined, timeZone: 'UTC'
                        });
                    }
                    choice.append(time);
                }
                choice.append(element('span', stage.title || `Entry ${i + 1}`));
                dates.append(choice);
                return choice;
            });
            this.notes = element('p');
            this.source = element('small');
            const list = element('div');
            list.className = 'diary-index-list';
            list.append(dates, this.notes, this.source, this.findList);
            index.append(summary, list);
            this.statusLine = element('p');
            this.statusLine.setAttribute('role', 'status');
            this.retry = button('Retry', () => this.component.select(this.component.target));
            this.retry.className = 'diary-retry';
            this.retry.hidden = true;
            const controls = element('div');
            controls.className = 'diary-index-controls';
            controls.append(this.previous, index, this.next);
            this.timeline.append(controls, this.statusLine, this.retry);
            this.resources.listen(document, 'pointerdown', (event) => {
                if (index.open && !index.contains(event.target)) index.open = false;
            });
            this.resources.listen(index, 'keydown', (event) => {
                if (event.key === 'Escape' && index.open) {
                    event.stopPropagation();
                    index.open = false;
                    summary.focus();
                }
            });
        }

        mountDesktop() {
            const fullscreen = document.fullscreenElement;
            const host = fullscreen && !['CANVAS', 'IFRAME'].includes(fullscreen.tagName) ? fullscreen : document.body;
            if (this.desktop.parentNode !== host) host.append(this.desktop);
        }

        presentationChanged() {
            this.closePanel();
            this.desktop.hidden = this.initializing || this.inVr();
            this.mountDesktop();
        }

        selection() {
            return Math.max(0, this.component.target);
        }

        availableFinds() {
            const index = this.component.index;
            return this.finds.filter((find) => find.discovery_stage_id === '' ||
                (this.stageIndexes.get(find.discovery_stage_id) ?? Infinity) <= index);
        }

        update() {
            if (this.initializing) {
                if (this.component.processing || (this.component.index < 0 && !this.failed)) return;
                this.initializing = false;
                this.presentationChanged();
            }
            if (this.stages.length) {
                const current = this.stages[this.component.index];
                const i = this.component.index;
                this.previous.disabled = this.selection() === 0;
                this.next.disabled = this.selection() >= this.stages.length - 1;
                this.counter.textContent = `${current ? i + 1 : '–'} / ${this.stages.length}`;
                this.title.textContent = current ? current.title || current.recorded_on || `Entry ${i + 1}` : this.menuTitle;
                this.dateButtons.forEach((choice, n) => {
                    if (n === i) choice.setAttribute('aria-current', 'step');
                    else choice.removeAttribute('aria-current');
                });
                this.notes.textContent = current?.notes || '';
                this.source.textContent = [current?.context_id, current?.source_ref].filter(Boolean).join(' · ');
                this.retry.hidden = !this.failed || this.component.processing;
            }
            this.syncMarkers();
            if (this.panel && !this.find) this.renderDiaryMenu(this.panel);
        }

        status(text, failed = false) {
            this.message = text;
            this.failed = failed;
            this.statusLine.textContent = text;
            this.statusLine.dataset.error = String(failed);
            this.retry.hidden = !failed;
            if (this.panel && !this.find) this.renderDiaryMenu(this.panel);
        }

        syncMarkers() {
            const available = this.availableFinds();
            const ids = new Set(available.map((find) => find.find_id));
            let changed = false;
            for (const [id, marker] of this.markers) {
                if (ids.has(id)) continue;
                marker.remove();
                this.markers.delete(id);
                changed = true;
            }
            for (const find of available) {
                if (this.markers.has(find.find_id)) continue;
                const marker = element('a-entity');
                const [x, y, z] = find.point;
                marker.setAttribute('position', `${x} ${y + 0.18} ${z}`);
                marker.setAttribute('geometry', 'primitive: sphere; radius: 0.105; segmentsWidth: 12; segmentsHeight: 8');
                marker.setAttribute('material', 'shader: flat; color: #68f1c2');
                marker.setAttribute('title', findTitle(find));
                marker.classList.add('raycastable');
                marker.addEventListener('click', () => this.openFind(find));
                this.component.world.append(marker);
                this.markers.set(find.find_id, marker);
                changed = true;
            }
            if (changed) {
                this.findList.replaceChildren(...available.map((find) => button(findTitle(find), () => this.openFind(find), 'amphora')));
                window.lucide?.createIcons({ root: this.findList });
            }
        }

        openDiaryMenu() {
            this.panel = window.VRODOSSpatialUI?.openPanel({
                id: 'spatial-diary', width: 1.25, height: 0.93, distance: 1.7,
                centerAtEyeLevel: true, lockInteraction: false, blockSceneRaycasts: true,
                trimControllerRays: true, showRayHitDot: true,
                render: (api) => this.renderDiaryMenu(api), cleanup: () => { this.panel = null; }
            });
        }

        renderDiaryMenu(api) {
            const current = this.stages[this.component.index];
            api.frame({ title: this.menuTitle, titleIcon: this.menuIcon, titleSize: 32, headerHeight: 78, footerHeight: 76 });
            if (current) api.text(api.content, { text: [dateAndTitle(current), current.notes, current.source_ref].filter(Boolean).join('\n'), fontSize: 22 });
            if (this.message) api.text(api.content, { text: this.message, fontSize: 22, color: this.failed ? '#991b1b' : '#14534a' });
            this.stages.forEach((stage, index) => api.button(api.content, {
                label: `${index === this.component.index ? '✓ ' : ''}${dateAndTitle(stage)}`,
                variant: index === this.component.index ? 'primary' : 'secondary', width: '100%', height: 54, fontSize: 23,
                onClick: () => this.component.select(index)
            }));
            for (const find of this.availableFinds()) api.button(api.content, {
                label: `Inspect ${findTitle(find)}`, variant: 'secondary', width: '100%', height: 52, fontSize: 23,
                onClick: () => this.resources.frame(() => this.openFind(find))
            });
            if (this.stages.length) {
                api.button(api.footer, { label: 'Previous', disabled: this.selection() === 0, height: 48, fontSize: 23,
                    onClick: () => this.component.select(this.selection() - 1) });
                api.button(api.footer, { label: 'Next', disabled: this.selection() === this.stages.length - 1, height: 48, fontSize: 23,
                    onClick: () => this.component.select(this.selection() + 1) });
            }
        }

        closePanel() {
            if (this.panel) this.panel.close('diary-close');
            else if (this.find) this.closeFind();
        }

        openFind(find) {
            if (this.find === find) return;
            if (this.component.processing) return;
            if (window.VRODOSSpatialUI?.getActivePanel() && !this.panel) return;
            if (!this.panel && window.VRODOSRuntimeOverlay?.interactionLocked) return;
            this.closePanel();
            this.find = find;
            this.findIndex = -1;
            this.rotation = 0;
            this.lift = 0;
            this.objectHost = new THREE.Group();
            this.siteVisibility = this.component.world.object3D.visible;
            this.component.world.object3D.visible = false;
            if (this.inVr()) {
                this.panel = window.VRODOSSpatialUI?.openPanel({
                    id: 'find-diary', width: 1.15, height: 1.05, distance: 1.85,
                    centerAtEyeLevel: true, lockInteraction: true, blockSceneRaycasts: true,
                    trimControllerRays: true, showRayHitDot: true,
                    render: (api) => this.setupVrFind(api), cleanup: () => { this.panel = null; this.closeFind(); }
                });
                if (!this.panel) { this.closeFind(); return; }
            } else {
                this.timeline.hidden = true;
                window.VRODOSRuntimeOverlay?.lockSceneInteraction(true);
                this.desktopLocked = true;
                this.inspector = element('section');
                this.inspector.className = 'vrodos-find-inspector';
                this.inspector.setAttribute('aria-label', 'Find diary');
                this.desktop.append(this.inspector);
                // World-space placement keeps the find on the same renderer as the site.
                this.scene.object3D.add(this.objectHost);
                const camera = this.scene.camera;
                camera.updateWorldMatrix(true, false);
                this.objectHost.position.copy(camera.localToWorld(new THREE.Vector3(-0.32, 0.03, -1.3)));
                camera.getWorldQuaternion(this.objectHost.quaternion);
            }
            this.selectFindEntry(0);
        }

        setupVrFind(api) {
            api.group.add(this.objectHost);
            this.objectHost.position.set(-0.84, 0.02, 0.18);
            this.renderVrFind(api);
        }

        async selectFindEntry(index) {
            const find = this.find;
            if (!find?.entries[index]) return;
            const generation = (this.findGeneration || 0) + 1;
            this.findGeneration = generation;
            const modelId = find.entries.slice(0, index + 1).reverse().find((entry) => entry.model)?.model;
            this.findStatus = 'Loading model…';
            this.renderFind();
            let record;
            try {
                if (this.findModel?.id !== modelId) {
                    record = this.component.loadModel(modelId, this.scene, true);
                    await record.promise;
                    if (generation !== this.findGeneration) return;
                    this.clearPins();
                    if (this.findModel) this.component.discard(this.findModel);
                    this.findModel = record;
                    const entity = record.entity.object3D;
                    const mesh = record.entity.getObject3D('mesh');
                    const bounds = new THREE.Box3().setFromObject(mesh);
                    const center = entity.worldToLocal(bounds.getCenter(new THREE.Vector3()));
                    const dimensions = bounds.getSize(new THREE.Vector3());
                    const scale = 0.68 / Math.max(0.001, dimensions.x, dimensions.y, dimensions.z);
                    this.objectHost.add(entity);
                    entity.position.copy(center.multiplyScalar(-scale));
                    entity.scale.setScalar(scale);
                    if (!Number.isFinite(center.x)) throw new Error('The find cannot be framed.');
                    mesh.traverse((node) => { if (node.isMesh) node.castShadow = false; });
                    record.entity.setAttribute('visible', 'true');
                }
                this.findIndex = index;
                this.pinIndex = -1;
                this.findStatus = '';
                this.buildPins(find.entries[index]);
                this.applyRotation();
            } catch (error) {
                if (generation === this.findGeneration) this.findStatus = error.message;
            } finally {
                if (record && this.findModel !== record) this.component.discard(record);
                if (generation === this.findGeneration) this.renderFind();
            }
        }

        clearPins() {
            for (const pin of this.pins || []) {
                pin.removeFromParent(); pin.geometry.dispose(); pin.material.dispose();
            }
            this.pins = [];
        }

        buildPins(entry) {
            this.clearPins();
            const root = this.findModel?.entity.object3D;
            if (!root) return;
            for (const data of entry.pins) {
                const pin = new THREE.Mesh(new THREE.SphereGeometry(0.017 / root.scale.x, 12, 8), new THREE.MeshBasicMaterial({
                    color: '#59e6bd', depthTest: false, depthWrite: false
                }));
                pin.position.fromArray(data.point);
                pin.renderOrder = 9;
                root.add(pin);
                this.pins.push(pin);
            }
        }

        selectPin(index) {
            this.pinIndex = index;
            this.pins.forEach((pin, pinIndex) => pin.material.color.set(pinIndex === index ? '#ffbd5b' : '#59e6bd'));
            this.renderFind();
        }

        pickDesktopPin(event) {
            if (!this.find || this.inVr() || !this.pins?.length) return;
            const bounds = this.scene.canvas.getBoundingClientRect();
            const mouse = new THREE.Vector2((event.clientX - bounds.left) * 2 / bounds.width - 1,
                1 - (event.clientY - bounds.top) * 2 / bounds.height);
            const ray = new THREE.Raycaster();
            ray.setFromCamera(mouse, this.scene.camera);
            const hit = ray.intersectObjects(this.pins, false)[0];
            if (hit) this.selectPin(this.pins.indexOf(hit.object));
        }

        applyRotation() {
            const model = this.findModel?.entity.object3D;
            if (!model) return;
            const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(this.lift, this.rotation, 0, 'YXZ'));
            const pivot = model.userData.diaryPivot || (model.userData.diaryPivot = model.position.clone());
            model.position.copy(pivot).applyQuaternion(rotation);
            model.quaternion.copy(rotation);
        }

        rotate(yaw, pitch = 0) {
            this.rotation += yaw;
            this.lift = THREE.MathUtils.clamp(this.lift + pitch, -Math.PI / 2, Math.PI / 2);
            this.applyRotation();
        }

        renderFind() {
            if (this.panel) this.renderVrFind(this.panel);
            if (!this.inspector) return;
            const entry = this.find.entries[this.findIndex];
            const entries = element('select');
            entries.setAttribute('aria-label', 'Find timeline');
            entries.add(new Option('Select an entry', '-1'));
            this.find.entries.forEach((record, index) => entries.add(new Option(dateAndTitle(record), String(index))));
            entries.value = String(this.findIndex);
            entries.addEventListener('change', () => this.selectFindEntry(Number(entries.value)));
            const actions = element('nav');
            actions.append(button('Rotate left', () => this.rotate(-0.36)), button('Rotate right', () => this.rotate(0.36)),
                button('Tilt up', () => this.rotate(0, -0.25)), button('Tilt down', () => this.rotate(0, 0.25)));
            const pins = element('nav');
            entry?.pins.forEach((pin, index) => pins.append(button(`Pin ${index + 1}`, () => this.selectPin(index))));
            const title = element('h2', findTitle(this.find));
            title.prepend(diaryIcon('amphora'));
            this.inspector.replaceChildren(title, entries, element('p', entry?.notes || ''),
                element('small', entry?.source_ref || ''), element('p', this.findStatus || ''), actions, pins,
                element('p', entry?.pins[this.pinIndex]?.text || ''),
                button(this.stages.length ? 'Back to excavation' : 'Back to find diaries', () => this.closeFind()));
            window.lucide?.createIcons({ root: title });
        }

        renderVrFind(api) {
            const entry = this.find.entries[this.findIndex];
            api.frame({ title: findTitle(this.find), titleIcon: 'amphora', titleSize: 32, headerHeight: 78, footerHeight: 80 });
            api.text(api.content, { text: [entry?.notes, entry?.source_ref, this.findStatus].filter(Boolean).join('\n'), fontSize: 23 });
            this.find.entries.forEach((record, index) => api.button(api.content, {
                label: dateAndTitle(record), width: '100%', height: 52, fontSize: 23,
                variant: index === this.findIndex ? 'primary' : 'secondary', onClick: () => this.selectFindEntry(index)
            }));
            entry?.pins.forEach((pin, index) => api.button(api.content, {
                label: `Pin ${index + 1}${index === this.pinIndex ? ` · ${pin.text}` : ''}`,
                width: '100%', height: 54, fontSize: 23, onClick: () => this.selectPin(index)
            }));
            api.button(api.footer, { label: 'Rotate left', height: 48, fontSize: 22, onClick: () => this.rotate(-0.36) });
            api.button(api.footer, { label: 'Rotate right', height: 48, fontSize: 22, onClick: () => this.rotate(0.36) });
        }

        closeFind() {
            if (!this.find) return;
            this.findGeneration = (this.findGeneration || 0) + 1;
            this.clearPins();
            if (this.findModel) this.component.discard(this.findModel);
            this.findModel = null;
            this.objectHost?.removeFromParent();
            this.component.world.object3D.visible = this.siteVisibility;
            this.find = null;
            this.inspector?.remove();
            this.inspector = null;
            this.timeline.hidden = false;
            if (this.desktopLocked) window.VRODOSRuntimeOverlay?.lockSceneInteraction(false);
            this.desktopLocked = false;
        }

        remove() {
            this.removed = true;
            this.closePanel();
            for (const marker of this.markers.values()) marker.remove();
            this.desktop.remove();
            this.style.remove();
        }
    }

    window.VRODOSDiaryView = DiaryView;
})();
