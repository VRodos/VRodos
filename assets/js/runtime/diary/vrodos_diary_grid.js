(function () {
    'use strict';

    const textureSize = 1024;
    const listTop = 148;
    const listBottom = 884;
    const listHeight = listBottom - listTop;
    const rowHeight = 92;
    const scrollEdge = 914;
    const scrollButtonHeight = 62;
    const frontFace = 4;
    const gridTitle = 'Excavation Grid';
    const instructions = 'Select an area to teleport there.';
    const overviewFov = 24;
    const overviewDuration = 920;

    class GridDestinations {
        constructor(component) {
            this.component = component;
            this.areas = component.dataSet.gridDestinations;
            this.resources = window.VRODOSMaster.RuntimeResources.createRegistry();
            this.cursors = new Set();
            this.scroll = 0;
            this.maxScroll = Math.max(0, this.areas.length * rowHeight - listHeight);
            this.rowRight = this.maxScroll ? scrollEdge - 20 : 970;
            this.message = instructions;
        }

        mount() {
            if (this.desktop) return;
            this.desktop = new DesktopGridDestinations(this);
            const sync = () => this.syncPresentation();
            this.resources.listen(this.component.el, 'enter-vr', sync);
            this.resources.listen(this.component.el, 'exit-vr', sync);
            this.resources.listen(document, 'fullscreenchange', sync);
            this.syncPresentation();
        }

        syncPresentation() {
            const immersive = window.VRODOSRuntimeOverlay.getPresentationMode() === 'immersive-xr';
            this.desktop.setVisible(!immersive);
            if (immersive) this.mountBoard();
            if (this.board) {
                this.board.setAttribute('visible', immersive);
                this.board.classList.toggle('raycastable', immersive);
                if (!immersive) this.cursors.clear();
            }
        }

        mountBoard() {
            if (this.board) return;
            const scene = this.component.el;
            const settings = scene.components['scene-settings'].data;
            const spawn = new THREE.Vector3().fromArray(settings.cam_position.trim().split(/\s+/).map(Number));
            const yaw = THREE.MathUtils.degToRad(settings.cam_rotation_y);
            const offset = new THREE.Vector3(1.35, -0.12, -3);
            const boardYaw = yaw - Math.atan2(offset.x, -offset.z);
            offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);

            const board = document.createElement('a-entity');
            board.classList.add('raycastable');
            board.setAttribute('aria-label', gridTitle);
            this.component.world.append(board);
            board.object3D.position.copy(spawn).add(offset);
            board.object3D.rotation.y = boardYaw;
            this.board = board;

            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = textureSize;
            this.context = canvas.getContext('2d');
            this.texture = this.resources.track(new THREE.CanvasTexture(canvas));
            this.texture.colorSpace = THREE.SRGBColorSpace;
            const geometry = this.resources.track(new THREE.BoxGeometry(1.62, 1.62, 0.075));
            const sides = this.resources.track(new THREE.MeshBasicMaterial({ color: '#e0e5e8', toneMapped: false }));
            const face = this.resources.track(new THREE.MeshBasicMaterial({ map: this.texture, toneMapped: false }));
            board.setObject3D('mesh', new THREE.Mesh(geometry, [sides, sides, sides, sides, face, sides]));
            this.draw();

            const style = document.createElement('style');
            style.textContent = 'canvas.vrodos-grid-pointer { cursor: pointer !important; }\n' +
                'canvas.vrodos-grid-passive { cursor: default !important; }';
            document.head.append(style);
            this.resources.cleanup(() => {
                scene.canvas.classList.remove('vrodos-grid-pointer', 'vrodos-grid-passive');
                style.remove();
            });
            this.resources.listen(board, 'mouseenter', event => { this.cursors.add(event.detail.cursorEl); });
            this.resources.listen(board, 'mouseleave', event => { this.cursors.delete(event.detail.cursorEl); });
            this.resources.listen(board, 'click', event => {
                if (event.detail.originalEvent?.button > 0 || !this.interactive()) return;
                const action = this.actionAt(event.detail.intersection);
                if (action === 'up' || action === 'down') {
                    this.scrollBy((action === 'up' ? -1 : 1) * 3 * rowHeight);
                } else if (Number.isInteger(action)) {
                    this.message = this.teleport(this.areas[action].points, this.board) ? instructions : 'No safe landing found in this area.';
                    this.draw();
                }
            });
            this.resources.listen(scene.canvas, 'wheel', event => {
                if (!this.maxScroll || !this.interactive()) return;
                for (const cursor of this.cursors) {
                    if (cursor?.components.cursor?.data.rayOrigin !== 'mouse') continue;
                    const hit = cursor.components.raycaster.getIntersection(board);
                    if (hit?.face?.materialIndex !== frontFace) continue;
                    event.preventDefault();
                    this.scrollBy(event.deltaY * (event.deltaMode ? rowHeight : 2));
                    break;
                }
            }, { passive: false });
        }

        interactive() {
            return !window.VRODOSSpatialUI?.getActivePanel() && this.component.movement?.canStartTeleport();
        }

        actionAt(hit) {
            if (!hit?.uv || hit.face?.materialIndex !== frontFace) return;
            const x = hit.uv.x * textureSize;
            const y = (1 - hit.uv.y) * textureSize;
            if (y < listTop || y >= listBottom || x < 54 || x > 970) return;
            if (this.maxScroll && x >= scrollEdge) {
                if (y < listTop + scrollButtonHeight && this.scroll > 0) return 'up';
                if (y >= listBottom - scrollButtonHeight && this.scroll < this.maxScroll) return 'down';
                return;
            }
            if (x > this.rowRight) return;
            const index = Math.floor((y - listTop + this.scroll) / rowHeight);
            if (index < this.areas.length) return index;
        }

        updateHover() {
            if (!this.board) return;
            let hovered;
            let mouseCursor;
            if (this.cursors.size) {
                const interactive = this.interactive();
                for (const cursor of this.cursors) {
                    const hit = cursor?.components.raycaster?.getIntersection(this.board);
                    if (!hit) continue;
                    const action = interactive ? this.actionAt(hit) : undefined;
                    if (action !== undefined) hovered = action;
                    if (cursor.components.cursor?.data.rayOrigin === 'mouse') {
                        mouseCursor = action === undefined ? 'default' : 'pointer';
                    }
                }
            }
            if (mouseCursor !== this.mouseCursor) {
                const { classList } = this.component.el.canvas;
                classList.toggle('vrodos-grid-pointer', mouseCursor === 'pointer');
                classList.toggle('vrodos-grid-passive', mouseCursor === 'default');
                this.mouseCursor = mouseCursor;
            }
            if (hovered !== this.hovered) {
                this.hovered = hovered;
                this.draw();
            }
        }

        scrollBy(distance) {
            const next = THREE.MathUtils.clamp(this.scroll + distance, 0, this.maxScroll);
            if (next === this.scroll) return;
            this.scroll = next;
            this.draw();
        }

        draw() {
            const ctx = this.context;
            const rowRight = this.rowRight;
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, textureSize, textureSize);
            ctx.fillStyle = '#14252b';
            ctx.font = '700 68px system-ui, sans-serif';
            ctx.textBaseline = 'middle';
            ctx.fillText(gridTitle, 64, 82);

            ctx.save();
            ctx.beginPath();
            ctx.rect(54, listTop, rowRight - 54, listHeight);
            ctx.clip();
            const first = Math.floor(this.scroll / rowHeight);
            for (let i = first; i < this.areas.length; i++) {
                const y = listTop + i * rowHeight - this.scroll;
                if (y >= listBottom) break;
                if (i === this.hovered) {
                    ctx.fillStyle = '#e2f4ef';
                    ctx.fillRect(54, y, rowRight - 54, rowHeight);
                }
                ctx.fillStyle = '#d5dfe0';
                ctx.fillRect(54, y, rowRight - 54, 2);
                ctx.fillStyle = '#456269';
                ctx.font = '600 30px system-ui, sans-serif';
                ctx.fillText(String(i + 1).padStart(2, '0'), 70, y + rowHeight / 2);
                ctx.fillStyle = '#14252b';
                ctx.font = '600 42px system-ui, sans-serif';
                ctx.fillText(this.areas[i].name, 166, y + rowHeight / 2, rowRight - 250);
                ctx.fillText('›', rowRight - 45, y + rowHeight / 2);
            }
            ctx.restore();
            if (this.maxScroll) this.drawScrollbar(ctx);

            ctx.fillStyle = '#d5dfe0';
            ctx.fillRect(54, listBottom, 916, 2);
            ctx.fillStyle = this.message === instructions ? '#456269' : '#9b2727';
            ctx.font = '500 29px system-ui, sans-serif';
            ctx.fillText(this.message, 64, 946);
            this.texture.needsUpdate = true;
        }

        drawScrollbar(ctx) {
            const trackTop = listTop + scrollButtonHeight;
            const trackHeight = listHeight - 2 * scrollButtonHeight;
            const thumbHeight = Math.max(44, trackHeight * listHeight / (listHeight + this.maxScroll));
            ctx.fillStyle = '#e5ecee';
            ctx.fillRect(937, trackTop, 12, trackHeight);
            ctx.fillStyle = '#557277';
            ctx.fillRect(937, trackTop + (trackHeight - thumbHeight) * this.scroll / this.maxScroll, 12, thumbHeight);
            for (const [action, y, enabled, direction] of [
                ['up', listTop, this.scroll > 0, -1],
                ['down', listBottom - scrollButtonHeight, this.scroll < this.maxScroll, 1]
            ]) {
                ctx.fillStyle = this.hovered === action && enabled ? '#d2ebe4' : '#edf3f3';
                ctx.fillRect(scrollEdge, y, 56, scrollButtonHeight);
                const middle = y + scrollButtonHeight / 2;
                ctx.strokeStyle = enabled ? '#29434a' : '#a9b9bd';
                ctx.lineWidth = 5;
                ctx.beginPath();
                ctx.moveTo(930, middle - 6 * direction);
                ctx.lineTo(942, middle + 6 * direction);
                ctx.lineTo(954, middle - 6 * direction);
                ctx.stroke();
            }
        }

        *groundCandidates(points) {
            const movement = this.component.movement;
            if (!movement) return;
            const eyeY = movement.getNavigationWorldPosition().y;
            movement.refreshNavMeshRoots();
            const bounds = new THREE.Box3();
            for (const root of movement.navMeshRoots) bounds.expandByObject(root);
            if (bounds.isEmpty()) return;

            // Prefer ground below the viewer's elevation. A higher pass reaches raised areas.
            const ceiling = movement.renderedToAuthoredPosition(bounds.max, new THREE.Vector3()).y;
            const heights = ceiling > eyeY ? [eyeY, ceiling] : [eyeY];
            const probe = new THREE.Vector3();
            for (const y of heights) {
                for (const [x, z] of points) {
                    const ground = movement.getTeleportGround(probe.set(x, y, z));
                    if (ground) yield ground.point;
                }
            }
        }

        teleport(points, source) {
            const movement = this.component.movement;
            if (!movement?.canStartTeleport()) return false;
            for (const ground of this.groundCandidates(points)) {
                if (movement.teleportToPoint(ground, source)) return true;
            }
            return false;
        }

        remove() {
            this.desktop?.remove();
            this.board?.remove();
            this.resources.disposeAll();
        }
    }

    class DesktopGridDestinations {
        constructor(grid) {
            this.grid = grid;
            grid.component.el.components['vrodos-controls-hint'].ensureDesktopStyle();
            const resources = grid.resources;
            this.style = document.createElement('style');
            this.style.textContent = `
.vrodos-kanavos { position:fixed; right:max(20px,env(safe-area-inset-right)); bottom:max(20px,env(safe-area-inset-bottom)); z-index:10001; display:flex; gap:8px; color:#fff; font:14px/1.35 system-ui,sans-serif; }
.vrodos-kanavos[hidden], .vrodos-kanavos [hidden], .vrodos-kanavos-map[hidden] { display:none; }
.vrodos-kanavos button { color:inherit; font:inherit; cursor:pointer; }
.vrodos-kanavos button:focus-visible { outline:2px solid #5eead4; outline-offset:2px; }
.vrodos-kanavos__overview:disabled { cursor:wait; }
.vrodos-kanavos__toggle[aria-expanded=true], .vrodos-kanavos__overview[aria-pressed=true] { border-color:#5eead4; }
.vrodos-kanavos__dialog { position:absolute; right:0; bottom:calc(100% + 8px); box-sizing:border-box; width:min(288px,calc(100vw - 48px)); padding:12px; border:1px solid #ffffff47; border-radius:14px; background:rgb(15 31 39 / 62%); backdrop-filter:blur(8px); box-shadow:0 10px 24px #0003; }
.vrodos-kanavos-map { position:fixed; inset:0; pointer-events:none; overflow:hidden; z-index:9999; }
.vrodos-kanavos-map span { position:absolute; transform:translate(-50%,-50%); max-width:9rem; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; padding:3px 6px; border-radius:4px; background:rgb(15 31 39 / 82%); color:#fff; font:600 12px system-ui,sans-serif; }
canvas.vrodos-kanavos-overview { pointer-events:none; }
.vrodos-kanavos__header { display:flex; align-items:center; justify-content:space-between; margin-block-end:6px; }
.vrodos-kanavos__header h2 { margin:0; font-size:17px; font-weight:650; }
.vrodos-kanavos__close { width:32px; height:32px; padding:0; border:0; border-radius:6px; background:transparent; font-size:21px !important; }
.vrodos-kanavos__list { display:grid; gap:3px; max-height:min(46dvh,26rem); overflow:auto; overscroll-behavior:contain; scrollbar-width:thin; }
.vrodos-kanavos__area { display:flex; align-items:center; gap:10px; min-height:40px; padding:6px 9px; border:1px solid transparent; border-radius:7px; background:rgb(255 255 255 / 5%); text-align:start; overflow-wrap:anywhere; }
.vrodos-kanavos__area:is(:hover,:focus-visible), .vrodos-kanavos__close:hover { background:rgb(94 234 212 / 18%); }
.vrodos-kanavos__area span { flex:none; color:#c2f3ea; font-size:12px; font-variant-numeric:tabular-nums; }
.vrodos-kanavos__status { margin:6px 0 0; color:#fecaca; font-size:12px; }
.vrodos-kanavos__status:empty { display:none; }
`;
            document.head.append(this.style);

            this.root = document.createElement('div');
            this.root.className = 'vrodos-kanavos';
            this.root.innerHTML = `
<button type="button" class="vrodos-kanavos__overview vrodos-view-mode__toggle" title="Bird’s-eye view" aria-label="Bird’s-eye view" aria-pressed="false">
    <i data-lucide="bird" aria-hidden="true"></i>
</button>
<button type="button" class="vrodos-kanavos__toggle vrodos-view-mode__toggle" title="${gridTitle}" aria-label="${gridTitle}" aria-haspopup="dialog" aria-controls="vrodos-kanavos-dialog" aria-expanded="false">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="1" stroke-dasharray="3 3"/></svg>
</button>
<section id="vrodos-kanavos-dialog" class="vrodos-kanavos__dialog" role="dialog" aria-labelledby="vrodos-kanavos-title" tabindex="-1" hidden>
    <header class="vrodos-kanavos__header"><h2 id="vrodos-kanavos-title">${gridTitle}</h2><button type="button" class="vrodos-kanavos__close" aria-label="Close">×</button></header>
    <div class="vrodos-kanavos__list"></div><p class="vrodos-kanavos__status" role="status"></p>
</section>`;
            this.toggle = this.root.querySelector('.vrodos-kanavos__toggle');
            this.overviewToggle = this.root.querySelector('.vrodos-kanavos__overview');
            window.lucide?.createIcons({ root: this.overviewToggle });
            this.dialog = this.root.querySelector('.vrodos-kanavos__dialog');
            this.status = this.root.querySelector('.vrodos-kanavos__status');
            const list = this.root.querySelector('.vrodos-kanavos__list');
            grid.areas.forEach((area, index) => {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'vrodos-kanavos__area';
                const number = document.createElement('span');
                number.textContent = String(index + 1).padStart(2, '0');
                button.append(number, document.createTextNode(area.name));
                list.append(button);
                resources.listen(button, 'pointerenter', () => { this.pointerArea = area; this.syncPreview(); });
                resources.listen(button, 'pointerleave', () => { this.pointerArea = null; this.syncPreview(); });
                resources.listen(button, 'focus', () => {
                    if (button.matches(':focus-visible')) this.focusArea = area;
                    this.syncPreview();
                });
                resources.listen(button, 'blur', () => { this.focusArea = null; this.syncPreview(); });
                resources.listen(button, 'click', () => {
                    if (this.overview?.landing) return;
                    const started = this.overview ? this.startOverviewLanding(area.points) : grid.teleport(area.points);
                    if (started) this.setOpen(false, true);
                    else this.status.textContent = 'No safe landing found in this area.';
                });
            });
            resources.listen(this.toggle, 'click', () => this.setOpen(this.dialog.hidden));
            resources.listen(this.overviewToggle, 'click', () => {
                if (this.overview) this.animateOverview(1 - this.overview.destination);
                else this.openOverview();
            });
            resources.listen(window, 'resize', () => {
                if (this.root.hidden) return;
                this.positionControls();
                this.fitOverview();
            });
            resources.listen(this.root.querySelector('.vrodos-kanavos__close'), 'click', () => this.setOpen(false, true));
            resources.listen(document, 'pointerdown', event => {
                if (!this.dialog.hidden && !this.root.contains(event.target)) this.setOpen(false);
            });
            resources.listen(document, 'keydown', event => {
                if (event.key !== 'Escape') return;
                if (!this.dialog.hidden) {
                    event.preventDefault();
                    this.setOpen(false, true);
                } else if (this.overview) {
                    event.preventDefault();
                    if (this.overview.landing) this.closeOverview();
                    else this.animateOverview(0);
                    this.overviewToggle.focus();
                }
            });
            for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'dblclick', 'touchstart', 'touchend', 'wheel']) {
                resources.listen(this.root, type, event => event.stopPropagation());
            }
        }

        setVisible(visible) {
            if (!visible) {
                this.setOpen(false);
                this.closeOverview();
            }
            this.root.hidden = !visible;
            if (!visible) return;
            const fullscreen = document.fullscreenElement;
            const host = fullscreen && !['CANVAS', 'IFRAME'].includes(fullscreen.tagName) ? fullscreen : document.body;
            if (this.root.parentNode !== host) host.append(this.root);
            if (this.overview && this.overview.labels.parentNode !== host) host.append(this.overview.labels);
            this.positionControls();
            this.fitOverview();
        }

        positionControls() {
            const fullscreen = this.grid.component.el.querySelector('.a-enter-vr-button');
            const rect = fullscreen?.getBoundingClientRect();
            if (!rect?.width || !rect.height) {
                this.root.style.removeProperty('right');
                this.root.style.removeProperty('bottom');
                return;
            }
            this.root.style.right = `${Math.max(0, window.innerWidth - rect.right + (rect.width - this.toggle.offsetWidth) / 2)}px`;
            this.root.style.bottom = `${Math.max(0, window.innerHeight - rect.top + 8)}px`;
        }

        openOverview() {
            const { el: scene, world, movement, processing } = this.grid.component;
            const overlay = window.VRODOSRuntimeOverlay;
            if (!scene.camera || overlay.interactionLocked || processing || movement?.teleportTravel) return;

            const previousCamera = scene.camera;
            const bounds = new THREE.Box3();
            const meshBounds = new THREE.Box3();
            const authored = world.object3D;
            authored.updateWorldMatrix(true, true);
            authored.traverseVisible(object => {
                if (!object.isMesh || object === this.pillar) return;
                const source = object.isInstancedMesh ? object : object.geometry;
                if (!source.boundingBox) source.computeBoundingBox();
                if (!source.boundingBox.isEmpty()) bounds.union(meshBounds.copy(source.boundingBox).applyMatrix4(object.matrixWorld));
            });
            const surfaceY = bounds.isEmpty() ? 0 : bounds.max.y;
            for (const { vertices } of this.grid.areas) {
                vertices.forEach(([x, z]) => bounds.expandByPoint(new THREE.Vector3(x, surfaceY, z)));
            }

            const resources = window.VRODOSMaster.RuntimeResources.createRegistry();
            const material = { transparent: true, depthTest: false, depthWrite: false, toneMapped: false };
            const fill = resources.track(new THREE.MeshBasicMaterial({ ...material, color: '#14b8a6' }));
            const activeFill = resources.track(new THREE.MeshBasicMaterial({ ...material, color: '#5eead4' }));
            const edge = resources.track(new THREE.LineBasicMaterial({ ...material, color: '#5eead4' }));
            const group = new THREE.Group();
            group.name = 'KanavosOverview';
            group.position.y = surfaceY + .05;
            group.renderOrder = 51;
            authored.add(group);
            const labels = document.createElement('div');
            labels.className = 'vrodos-kanavos-map';
            labels.setAttribute('aria-hidden', 'true');
            this.root.parentNode.append(labels);
            const areas = this.grid.areas.map(area => {
                const shape = new THREE.Shape(area.vertices.map(([x, z]) => new THREE.Vector2(x, -z)));
                const surface = new THREE.Mesh(resources.track(new THREE.ShapeGeometry(shape)), fill);
                surface.rotation.x = -Math.PI / 2;
                const lineGeometry = new THREE.BufferGeometry().setFromPoints(area.vertices.map(([x, z]) => new THREE.Vector3(x, 0, z)));
                const outline = new THREE.LineLoop(resources.track(lineGeometry), edge);
                outline.renderOrder = 1;
                group.add(surface, outline);
                const label = document.createElement('span');
                label.textContent = area.name;
                labels.append(label);
                return { area, surface, label };
            });

            const camera = new THREE.PerspectiveCamera(previousCamera.fov, previousCamera.aspect, previousCamera.near, previousCamera.far);
            camera.el = previousCamera.el;
            this.overview = {
                camera, previousCamera, bounds, group, labels, areas, resources, fill, activeFill, edge,
                startPosition: previousCamera.getWorldPosition(new THREE.Vector3()),
                startRotation: previousCamera.getWorldQuaternion(new THREE.Quaternion()),
                topPosition: new THREE.Vector3(),
                topRotation: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2),
                progress: 0
            };
            overlay.lockSceneInteraction(true);
            scene.camera = camera;
            scene.canvas.classList.add('vrodos-kanavos-overview');
            this.fitOverview();
            this.syncPreview();
            this.animateOverview(1);
        }

        fitOverview() {
            if (!this.overview) return;
            const { camera, previousCamera, bounds, group, topPosition, landing } = this.overview;
            const rect = this.grid.component.el.canvas.getBoundingClientRect();
            const aspect = Math.max(1, rect.width) / Math.max(1, rect.height);
            camera.aspect = aspect;
            if (landing) {
                camera.updateProjectionMatrix();
                return;
            }
            const center = bounds.getCenter(new THREE.Vector3());
            const size = bounds.getSize(new THREE.Vector3());
            const radius = Math.max(size.x / aspect, size.z, 1) * .59;
            const distance = radius / Math.tan(THREE.MathUtils.degToRad(overviewFov / 2));
            camera.far = Math.max(previousCamera.far, size.y + distance + 1);
            topPosition.set(center.x, group.position.y + distance, center.z);
            this.overview.rect = rect;
            this.updateOverviewCamera();
        }

        animateOverview(destination) {
            const state = this.overview;
            state.cancelFrame?.();
            state.destination = destination;
            this.overviewToggle.setAttribute('aria-pressed', String(destination === 1));
            const start = state.progress;
            const reducedMotion = this.grid.component.reducedMotion.matches;
            if (start === destination || reducedMotion) {
                state.progress = destination;
                this.updateOverviewCamera();
                if (destination === 0) this.closeOverview();
                return;
            }
            const startedAt = performance.now();
            const duration = Math.max(220, overviewDuration * Math.abs(destination - start));
            const advance = (now) => {
                const progress = THREE.MathUtils.smoothstep(now - startedAt, 0, duration);
                state.progress = THREE.MathUtils.lerp(start, destination, progress);
                this.updateOverviewCamera();
                if (progress < 1) state.cancelFrame = state.resources.frame(advance);
                else if (destination === 0) this.closeOverview();
            };
            state.cancelFrame = state.resources.frame(advance);
        }

        updateOverviewCamera() {
            const { camera, previousCamera, progress, startPosition, startRotation, topPosition, topRotation,
                group, labels, fill, activeFill, edge, rect, areas } = this.overview;
            // Lift before drifting toward the center. The return retraces the same path.
            camera.position.lerpVectors(startPosition, topPosition, progress * progress);
            camera.position.y = THREE.MathUtils.lerp(startPosition.y, topPosition.y, progress);
            camera.quaternion.slerpQuaternions(startRotation, topRotation, progress);
            camera.fov = THREE.MathUtils.lerp(previousCamera.fov, overviewFov, progress);
            camera.zoom = THREE.MathUtils.lerp(previousCamera.zoom, 1, progress);
            camera.updateProjectionMatrix();
            camera.updateMatrixWorld(true);
            const opacity = THREE.MathUtils.smoothstep(progress, .64, 1);
            group.visible = opacity > 0;
            labels.style.opacity = String(opacity);
            if (!group.visible) return;
            fill.opacity = .20 * opacity;
            activeFill.opacity = .52 * opacity;
            edge.opacity = opacity;
            const point = new THREE.Vector3();
            for (const { area, label } of areas) {
                const [x, z] = area.points[0];
                point.set(x, 0, z);
                group.localToWorld(point).project(camera);
                label.hidden = point.z < -1 || point.z > 1 || Math.abs(point.x) > 1 || Math.abs(point.y) > 1;
                label.style.left = `${rect.left + (point.x + 1) * rect.width / 2}px`;
                label.style.top = `${rect.top + (1 - point.y) * rect.height / 2}px`;
            }
        }

        startOverviewLanding(points) {
            const state = this.overview;
            const { movement, reducedMotion } = this.grid.component;
            const overlay = window.VRODOSRuntimeOverlay;
            overlay.lockSceneInteraction(false);
            if (!this.grid.teleport(points)) {
                overlay.lockSceneInteraction(true);
                return false;
            }

            // Navigation owns the landing. Keep rendering the current camera until it arrives.
            const travel = state.landing = movement.teleportTravel;
            state.cancelFrame?.();
            if (reducedMotion.matches) {
                movement.tickTeleport(travel.duration);
                this.closeOverview();
                return true;
            }

            const { camera, previousCamera, group, labels, resources } = state;
            const startPosition = camera.position.clone();
            const startRotation = camera.quaternion.clone();
            const startFov = camera.fov;
            const startZoom = camera.zoom;
            const offset = previousCamera.getWorldPosition(new THREE.Vector3()).sub(travel.start);
            const endRotation = previousCamera.getWorldQuaternion(new THREE.Quaternion());
            const endPosition = new THREE.Vector3();
            travel.duration = Math.max(travel.duration, 1250);
            group.visible = false;
            labels.hidden = true;
            this.overviewToggle.disabled = true;
            this.overviewToggle.setAttribute('aria-pressed', 'false');

            const advance = () => {
                if (movement.teleportTravel !== travel) {
                    this.closeOverview();
                    return;
                }
                const progress = THREE.MathUtils.smoothstep(travel.elapsed, 0, travel.duration);
                const descent = progress * progress;
                endPosition.copy(travel.end).add(offset);
                camera.position.lerpVectors(startPosition, endPosition, progress);
                camera.position.y = THREE.MathUtils.lerp(startPosition.y, endPosition.y, descent);
                camera.quaternion.slerpQuaternions(startRotation, endRotation, descent);
                camera.fov = THREE.MathUtils.lerp(startFov, previousCamera.fov, progress);
                camera.zoom = THREE.MathUtils.lerp(startZoom, previousCamera.zoom, progress);
                camera.updateProjectionMatrix();
                camera.updateMatrixWorld(true);
                resources.frame(advance);
            };
            resources.frame(advance);
            return true;
        }

        closeOverview() {
            if (!this.overview) return;
            const { camera, previousCamera, group, labels, resources, landing } = this.overview;
            const { el: scene, movement } = this.grid.component;
            if (landing && movement.teleportTravel === landing) movement.cancelTeleport();
            if (scene.camera === camera) scene.camera = previousCamera;
            group.removeFromParent();
            labels.remove();
            resources.disposeAll();
            this.overview = null;
            scene.canvas.classList.remove('vrodos-kanavos-overview');
            if (!landing) window.VRODOSRuntimeOverlay.lockSceneInteraction(false);
            this.overviewToggle.disabled = false;
            this.overviewToggle.setAttribute('aria-pressed', 'false');
            this.syncPreview();
        }

        setOpen(open, restoreFocus = false) {
            this.dialog.hidden = !open;
            this.toggle.setAttribute('aria-expanded', String(open));
            this.status.textContent = '';
            if (open) this.dialog.focus();
            else {
                this.pointerArea = this.focusArea = null;
                this.syncPreview();
                if (restoreFocus) this.toggle.focus();
            }
        }

        syncPreview() {
            const area = this.dialog.hidden ? null : this.pointerArea || this.focusArea;
            if (this.overview) {
                const { areas, fill, activeFill } = this.overview;
                areas.forEach(entry => { entry.surface.material = entry.area === area ? activeFill : fill; });
                this.clearPillar();
                this.previewArea = null;
                return;
            }
            if (area === this.previewArea) return;
            this.clearPillar();
            this.previewArea = area;
            if (!area) return;
            const ground = this.grid.groundCandidates(area.points).next().value;
            this.pillar = window.VRODOSTeleport.createHoverPillar(area.vertices);
            this.pillar.name = 'KanavosHoverPillar';
            this.pillar.position.y = ground?.y ?? 0;
            this.pillar.visible = true;
            this.grid.component.world.object3D.add(this.pillar);
        }

        clearPillar() {
            if (this.pillar) {
                this.pillar.removeFromParent();
                this.pillar.geometry.dispose();
                this.pillar.material.dispose();
                this.pillar = null;
            }
        }

        remove() {
            this.setOpen(false);
            this.closeOverview();
            this.root.remove();
            this.style.remove();
        }
    }

    window.VRODOSGridDestinations = GridDestinations;
})();
