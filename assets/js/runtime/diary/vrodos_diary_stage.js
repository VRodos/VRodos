(function () {
    'use strict';

    const pendingAttribute = 'data-vrodos-diary-pending';
    const colliderSelector = '.vrodos-navmesh,.vrodos-collider';
    const modelSelector = '[data-vrodos-diary-src]';
    const activationAttributes = ['audio-source-controls', 'video-controls', 'immerse-cefr-asset', 'chat-poi'];
    const activationSelector = ['.raycastable', ...activationAttributes.map((name) => `[${name}]`)].join(',');

    function matchingNodes(root, selector) {
        return [...(root.matches(selector) ? [root] : []), ...root.querySelectorAll(selector)];
    }

    function deferAssetActivation(root) {
        return matchingNodes(root, activationSelector).map((node) => {
            const raycastable = node.classList.contains('raycastable');
            const attributes = activationAttributes
                .filter((name) => node.hasAttribute(name))
                .map((name) => [name, node.getAttribute(name)]);
            node.classList.remove('raycastable');
            for (const [name] of attributes) node.removeAttribute(name);
            return () => {
                if (raycastable) node.classList.add('raycastable');
                for (const [name, value] of attributes) node.setAttribute(name, value);
            };
        });
    }

    function disposeModel(root, movement, selection) {
        const materials = new Set();
        const geometries = new Set();
        const textures = new Set();
        root?.traverse((node) => {
            if (!node.isMesh) return;
            movement?.releaseDiaryCollision(node);
            selection?.releaseMesh(node);
            geometries.add(node.geometry);
            for (const material of [node.material].flat().filter(Boolean)) {
                materials.add(material);
                for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
            }
            node.skeleton?.dispose();
        });
        for (const texture of textures) texture.dispose();
        for (const material of materials) material.dispose();
        for (const geometry of geometries) geometry?.dispose();
    }

    function withClipping(records, plane) {
        const materials = new Map();
        for (const record of records) {
            if (record.entity.hasAttribute('data-vrodos-collision-hidden')) continue;
            record.entity.getObject3D('mesh')?.traverse((mesh) => {
                if (!mesh.isMesh) return;
                const original = mesh.material;
                const instances = [original].flat().map((material) => {
                    const instance = material.clone();
                    instance.clippingPlanes = [...(material.clippingPlanes || []), plane];
                    return instance;
                });
                mesh.material = Array.isArray(original) ? instances : instances[0];
                materials.set(mesh, { original, instances, assigned: mesh.material, castShadow: mesh.castShadow });
                // The stage refreshes its shadow maps once at commit.
                mesh.castShadow = false;
            });
        }
        return () => {
            for (const [mesh, { original, instances, assigned, castShadow }] of materials) {
                if (mesh.material === assigned) mesh.material = original;
                mesh.castShadow = castShadow;
                instances.forEach((material) => material.dispose());
            }
        };
    }

    AFRAME.registerComponent('vrodos-spatial-diary', {
        init() {
            this.resources = window.VRODOSMaster.RuntimeResources.createRegistry();
            this.active = new Map();
            this.loading = new Set();
            this.index = -1;
            this.target = -1;
            this.generation = 0;
            this.ready = false;
            this.start = this.start.bind(this);
            this.resources.listen(this.el, 'vrodos-scene-loader-ready', this.start);
            this.resources.listen(this.el, 'loaded', () => {
                if (!this.el.components['vrodos-scene-loader']) this.start();
            });
            if (this.el.hasLoaded && (!this.el.components['vrodos-scene-loader'] || this.el.components['vrodos-scene-loader'].isReady)) {
                this.resources.timeout(this.start, 0);
            }
        },

        start() {
            if (this.ready || this.removed) return;
            this.dataSet = window.VRODOS_RUNTIME_CONTEXT?.spatialDiary;
            this.world = this.el.querySelector('#vrodos-authored-world');
            if (!this.dataSet || !this.world) return;
            const { stages, finds, gridDestinations } = this.dataSet;
            this.templates = new Map([...document.querySelectorAll('template[data-vrodos-diary-model]')]
                .map((template) => [template.dataset.vrodosDiaryModel, template]));
            this.movement = this.el.querySelector('[custom-movement]')?.components['custom-movement'];
            this.safePoint = this.dataSet.safePoint ? new THREE.Vector3(...this.dataSet.safePoint) : null;
            this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
            if (stages.length || finds.length) this.view = new window.VRODOSDiaryView(this);
            if (gridDestinations.length) this.grid = new window.VRODOSGridDestinations(this);
            this.ready = true;
            if (stages.length) this.select(0);
            else {
                this.view?.update();
                this.grid?.mount();
            }
        },

        url(source) {
            const profile = window.VRODOS_ACTIVE_DESKTOP_PROFILE?.id;
            return (profile && source.getAttribute(`data-vrodos-diary-src-${profile}`)) || source.getAttribute('data-vrodos-diary-src');
        },

        loadModel(id, parent, inspect = false) {
            const template = this.templates.get(id);
            if (!template?.content.firstElementChild) throw new Error('A diary asset is missing from this build.');
            const timed = template.hasAttribute('data-vrodos-diary-timed');
            const entity = template.content.firstElementChild.cloneNode(true);
            // The wrapper keeps the asset's own visibility and original IDs available to its components.
            const container = timed ? document.createElement('a-entity') : entity;
            const activate = timed ? deferAssetActivation(entity) : [];
            if (timed) container.append(entity);
            else entity.removeAttribute('id');
            container.setAttribute(pendingAttribute, '');
            container.setAttribute('visible', 'false');
            if (inspect) {
                ['position', 'rotation', 'scale', 'shadow', 'vrodos-glb-animation'].forEach((name) => entity.removeAttribute(name));
                entity.replaceChildren();
                entity.classList.remove('vrodos-navmesh', 'vrodos-collider');
            }

            const models = matchingNodes(entity, modelSelector);
            const selection = this.el.systems?.['vrodos-selection-bvh'];
            const record = { id, entity, container, timed, models, activate, meshes: new Set() };
            this.loading.add(record);
            record.promise = new Promise((resolve, reject) => {
                let remaining = models.length + Number(timed);
                const cancelTimeout = this.resources.timeout(() => {
                    finish(new Error('A diary asset is taking too long to load. Try again.'));
                }, 30000);
                const finish = (error) => {
                    if (!this.loading.delete(record)) return;
                    cancelTimeout();
                    entity.removeEventListener('loaded', entityLoaded);
                    record.cancel = null;
                    if (error) reject(error);
                    else resolve(record);
                };
                const ready = () => { if (--remaining === 0) finish(); };
                const entityLoaded = (event) => {
                    if (event.target !== entity) return;
                    entity.removeEventListener('loaded', entityLoaded);
                    ready();
                };
                record.cancel = () => finish(new Error('Diary asset loading was cancelled.'));
                if (timed) entity.addEventListener('loaded', entityLoaded);
                for (const model of models) {
                    const loaded = (event) => {
                        if (event.target !== model) return;
                        cleanup();
                        const mesh = event.detail.model;
                        if (record.disposed || this.removed) disposeModel(mesh, this.movement, selection);
                        else record.meshes.add(mesh);
                        ready();
                    };
                    const failed = (event) => {
                        if (event.target !== model) return;
                        cleanup();
                        finish(new Error('A diary model could not be loaded. Try again.'));
                    };
                    const cleanup = () => {
                        model.removeEventListener('model-loaded', loaded);
                        model.removeEventListener('model-error', failed);
                    };
                    model.addEventListener('model-loaded', loaded);
                    model.addEventListener('model-error', failed);
                }
                parent.append(container);
                for (const model of models) model.setAttribute('gltf-model', `url(${this.url(model)})`);
                if (!remaining) finish();
            });
            return record;
        },

        discard(record) {
            if (record.disposed) return;
            record.disposed = true;
            record.cancel?.();
            const hiddenHelper = record.entity.components?.['vrodos-collider-helper'];
            if (hiddenHelper) record.entity.removeAttribute('vrodos-collider-helper');
            if (record.timed && this.movement) {
                record.entity.object3D?.traverse((node) => {
                    if (node.isMesh) this.movement.releaseDiaryCollision(node);
                });
            }
            record.container.remove();
            const selection = this.el.systems?.['vrodos-selection-bvh'];
            for (const mesh of record.meshes) disposeModel(mesh, this.movement, selection);
            record.meshes.clear();
        },

        select(index) {
            if (this.removed || !Number.isInteger(index) || !this.dataSet.stages[index]) return;
            if (index === this.target && (this.processing || index === this.index)) return;
            this.grid?.desktop?.closeOverview();
            this.target = index;
            this.generation++;
            this.cancelRelocation?.();
            this.view.update();
            if (!this.processing) this.loadSelection();
        },

        async loadSelection() {
            if (this.removed) return;
            if (this.target === this.index) {
                this.view.status('');
                return;
            }
            const index = this.target;
            const generation = this.generation;
            const stage = this.dataSet.stages[index];
            const incoming = [];
            const outgoing = [...this.active.values()].filter((record) => !stage.layers.includes(record.id));
            this.processing = true;
            this.view.status(`Loading ${stage.title}…`);
            try {
                for (const id of stage.layers) if (!this.active.has(id)) incoming.push(this.loadModel(id, this.world));
                const results = await Promise.allSettled(incoming.map((record) => record.promise));
                if (this.removed || generation !== this.generation) return;
                const failure = results.find((result) => result.status === 'rejected');
                if (failure) throw failure.reason;
                await this.transition(index, generation, incoming, outgoing);
                if (generation === this.generation) this.view.status('');
            } catch (error) {
                if (!this.removed && generation === this.generation) this.view.status(error.message, true);
            } finally {
                for (const record of incoming) if (this.active.get(record.id) !== record) this.discard(record);
                this.processing = false;
                if (!this.removed) {
                    this.view.update();
                    if (generation !== this.generation) this.loadSelection();
                    else if (this.index === index) {
                        this.grid?.mount();
                        this.prefetchNext();
                    }
                }
            }
        },

        inspect(incoming, outgoing) {
            const physical = [...incoming, ...outgoing].some(({ entity }) => entity.matches(colliderSelector) || entity.querySelector(colliderSelector));
            if (!physical) return null;
            if (this.movement?.getNavigationMode() !== 'walkable') return null;
            const ground = this.movement.inspectDiaryGround(incoming.map(({ entity }) => entity), outgoing.map(({ entity }) => entity), this.safePoint);
            if (!ground) throw new Error('There is no safe landing for this entry. Return to stable ground and try again.');
            return ground;
        },

        async transition(index, generation, incoming, outgoing) {
            let ground = this.inspect(incoming, outgoing);
            const movement = this.movement;
            const animate = !this.reducedMotion.matches;
            let travel;
            const canContinue = () => {
                if (this.removed || generation !== this.generation) return false;
                if (travel && movement.teleportTravel !== travel) throw new Error('Movement was interrupted. Try this entry again.');
                return true;
            };
            const relocate = async () => {
                travel = movement.startDiaryTravel(ground);
                if (!travel) return true;
                this.cancelRelocation = () => {
                    if (movement.teleportTravel === travel) movement.cancelTeleport();
                };
                this.view.status('Moving to the safe viewpoint…');
                await travel.arrival;
                return canContinue();
            };
            const reveal = () => {
                this.view.status(`Revealing ${this.dataSet.stages[index].title}…`);
                return this.sweep(incoming, outgoing, generation);
            };
            if (movement) movement.diaryTransition = true;
            try {
                if (animate && ground?.relocate && !(await relocate())) return;
                if (animate && (incoming.length || outgoing.length) && (this.index >= 0 || travel)) await reveal();
                if (!canContinue()) return;
                // Room-scale movement may change the tracked footprint during the reveal.
                ground = this.inspect(incoming, outgoing);
                if (animate && ground?.relocate && !travel) {
                    if (!(await relocate())) return;
                    if (travel) await reveal();
                    if (!canContinue()) return;
                    ground = this.inspect(incoming, outgoing);
                }
                this.commit(index, incoming, outgoing, ground);
            } finally {
                this.cancelRelocation?.();
                this.cancelRelocation = null;
                if (movement) movement.diaryTransition = false;
            }
        },

        sweep(incoming, outgoing, generation) {
            // Timed assets include media and interactive objects that activate together at commit.
            incoming = incoming.filter((record) => !record.timed);
            outgoing = outgoing.filter((record) => !record.timed);
            const bounds = new THREE.Box3();
            for (const { entity } of [...incoming, ...outgoing]) {
                if (!entity.hasAttribute('data-vrodos-collision-hidden')) bounds.expandByObject(entity.object3D);
            }
            if (bounds.isEmpty()) return Promise.resolve();
            const renderer = this.el.renderer;
            const clipping = renderer.localClippingEnabled;
            renderer.localClippingEnabled = true;
            const oldPlane = new THREE.Plane(new THREE.Vector3(1, 0, 0));
            const newPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0));
            const restoreOld = withClipping(outgoing, oldPlane);
            const restoreNew = withClipping(incoming, newPlane);
            const started = performance.now();
            return new Promise((resolve) => {
                const finish = () => {
                    restoreOld();
                    restoreNew();
                    this.cancelSweep = null;
                    // The spatial UI can enable renderer clipping in the meantime.
                    if (!clipping && !window.VRODOSSpatialUI?.getActivePanel?.()) renderer.localClippingEnabled = false;
                    for (const record of incoming) record.entity.object3D.visible = false;
                    resolve();
                };
                this.cancelSweep = finish;
                const advance = () => {
                    if (this.removed || generation !== this.generation) return finish();
                    const t = Math.min(1, (performance.now() - started) / 350);
                    const x = THREE.MathUtils.lerp(bounds.min.x - 0.001, bounds.max.x + 0.001, t * t * (3 - 2 * t));
                    oldPlane.constant = -x;
                    newPlane.constant = x;
                    for (const record of incoming) record.entity.object3D.visible = true;
                    if (t === 1) finish();
                    else this.resources.frame(advance);
                };
                advance();
            });
        },

        commit(index, incoming, outgoing, ground) {
            for (const record of outgoing) {
                this.active.delete(record.id);
                this.discard(record);
            }
            for (const record of incoming) {
                record.container.removeAttribute(pendingAttribute);
                for (const activate of record.activate) activate();
                record.activate.length = 0;
                record.container.setAttribute('visible', 'true');
                const selection = this.el.systems?.['vrodos-selection-bvh'];
                if (record.timed && selection) {
                    for (const model of record.models) selection.prepareEntity(model);
                }
                this.active.set(record.id, record);
            }
            if (ground) this.movement.commitDiaryGround(ground);
            const settings = this.el.components['scene-settings'];
            settings?.markShadowDirty('diary-entry');
            settings?.queueQualityRefresh(false);
            this.index = index;
            this.view.update();
        },

        prefetchNext() {
            this.prefetch?.abort();
            const next = this.dataSet.stages[this.index + 1];
            if (!next) return;
            const controller = new AbortController();
            this.prefetch = controller;
            const urls = new Set();
            for (const id of next.layers) {
                const source = this.templates.get(id)?.content.firstElementChild;
                if (source && !this.active.has(id)) {
                    for (const model of matchingNodes(source, modelSelector)) urls.add(this.url(model));
                }
            }
            this.resources.timeout(async () => {
                for (const url of urls) {
                    if (controller.signal.aborted || this.index !== this.target) return;
                    try {
                        const response = await fetch(url, { signal: controller.signal, priority: 'low' });
                        if (response.ok && response.body) {
                            const reader = response.body.getReader();
                            while (!(await reader.read()).done) { /* Fill the immutable browser cache. */ }
                        }
                    } catch { /* Playback reports errors for selected entries. */ }
                }
            }, 500);
        },

        tick() {
            this.grid?.updateHover();
        },

        remove() {
            this.removed = true;
            this.prefetch?.abort();
            this.cancelRelocation?.();
            this.cancelSweep?.();
            this.view?.remove();
            this.grid?.remove();
            for (const record of this.loading) this.discard(record);
            for (const record of this.active.values()) this.discard(record);
            this.active.clear();
            if (this.movement) {
                this.movement.diaryTransition = false;
                if (!this.movement.removed) this.movement.markNavMeshDirty();
            }
            this.resources.disposeAll();
        }
    });
})();
