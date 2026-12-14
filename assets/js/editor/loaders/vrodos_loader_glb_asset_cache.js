'use strict';

window.VRODOS = window.VRODOS || {};
VRODOS.editor = VRODOS.editor || {};
VRODOS.loader = VRODOS.loader || {};

(function initVrodosGlbAssetCache() {
    const entries = new Map();
    let instanceRoots = new WeakMap();
    const retired = new Set();
    let trimTimer = null;
    let resourceOwners = new WeakMap();
    const totals = {
        hits: 0,
        misses: 0,
        coalesced: 0
    };

    function normalizeKey(url) {
        const value = String(url || '').trim();
        if (!value) {
            return '';
        }

        const baseUrl = typeof document !== 'undefined' && document.baseURI
            ? document.baseURI
            : (typeof window !== 'undefined' && window.location ? window.location.href : '');

        if (typeof URL !== 'function' || !baseUrl) {
            return value;
        }

        try {
            const resolved = new URL(value, baseUrl);
            resolved.hash = '';
            return resolved.href;
        } catch (_error) {
            return value;
        }
    }

    function forEachMaterial(materialOrMaterials, callback) {
        const materials = Array.isArray(materialOrMaterials) ? materialOrMaterials : [materialOrMaterials];
        materials.forEach((material) => {
            if (material) callback(material);
        });
    }

    function forEachMaterialTexture(material, callback) {
        if (!material) return;

        for (const key in material) {
            if (!Object.prototype.hasOwnProperty.call(material, key)) continue;
            const value = material[key];
            if (value && value.isTexture) {
                callback(value);
            }
        }
    }

    function registerTemplateResources(template) {
        const resources = new Set();
        template.scene.traverse((node) => {
            if (node.geometry) resources.add(node.geometry);
            forEachMaterial(node.material, (material) => {
                if (resources.has(material)) return;
                resources.add(material);
                forEachMaterialTexture(material, texture => resources.add(texture));
            });
        });
        for (const resource of resources) resourceOwners.set(resource, (resourceOwners.get(resource) || 0) + 1);
        return resources;
    }

    function hasSkinnedMesh(object) {
        let result = false;
        object.traverse((node) => {
            if (node.isSkinnedMesh) {
                result = true;
            }
        });
        return result;
    }

    function cloneSceneGraph(scene) {
        if (
            hasSkinnedMesh(scene) &&
            THREE.SkeletonUtils &&
            typeof THREE.SkeletonUtils.clone === 'function'
        ) {
            return THREE.SkeletonUtils.clone(scene);
        }

        return scene.clone(true);
    }

    function createDrawBatches(object, batches) {
        if (!batches.length) return;
        const nodes = [];
        object.traverse((node) => nodes.push(node));
        object.vrodosDrawBatches = [];
        for (const batch of batches) {
            const sources = batch.map(item => nodes[item.index]);
            const first = sources[0];
            const material = first.material.clone();
            const draw = new THREE.InstancedMesh(first.geometry, material, sources.length);
            draw.castShadow = first.castShadow;
            draw.receiveShadow = first.receiveShadow;
            draw.renderOrder = first.renderOrder;
            draw.vrodosBatch = { sources, items: batch };
            sources.forEach((source, i) => {
                draw.setMatrixAt(i, batch[i].matrix);
                source.material = material;
                source.vrodosBatchSource = true;
                source.layers.disableAll();
            });
            // The original leaves still supply exact bounds, BVH hits, normals and UVs.
            draw.boundingBox = new THREE.Box3();
            draw.computeBoundingSphere();
            draw.raycast = raycastBatch;
            object.add(draw);
            object.vrodosDrawBatches.push(draw);
        }
    }

    function cloneInstanceMaterials(object) {
        object.traverse((node) => {
            if (node.vrodosBatchSource || node.vrodosBatch) return;
            if (!node.material) return;

            if (Array.isArray(node.material)) {
                node.material = node.material.map((material) => (
                    material && typeof material.clone === 'function' ? material.clone() : material
                ));
                return;
            }

            if (typeof node.material.clone === 'function') {
                node.material = node.material.clone();
            }
        });
    }

    function raycastBatch(raycaster, hits) {
        const sphere = this.boundingSphere.clone().applyMatrix4(this.matrixWorld);
        if (!raycaster.ray.intersectsSphere(sphere)) return;
        for (const source of this.vrodosBatch.sources) {
            source.raycast(raycaster, hits);
        }
    }

    // Median splits keep distant copies out of close-up views, even in uneven clusters.
    function splitBatch(items, batches) {
        if (items.length <= 64) {
            batches.push(items);
            return;
        }
        const bounds = new THREE.Box3();
        for (const item of items) bounds.expandByPoint(item.center);
        const size = bounds.getSize(new THREE.Vector3());
        const axis = size.x > size.y && size.x > size.z ? 'x' : size.y > size.z ? 'y' : 'z';
        items.sort((a, b) => a.center[axis] - b.center[axis]);
        const middle = Math.floor(items.length / 2);
        splitBatch(items.slice(0, middle), batches);
        splitBatch(items.slice(middle), batches);
    }

    function planStaticBatches(template) {
        const root = template.scene;
        if (template.animations.length || !root.isGroup || hasSkinnedMesh(root)) return [];
        const groups = new Map();
        let index = 0;
        root.traverse((mesh) => {
            const nodeIndex = index++;
            const mat = mesh.material;
            if (!staticTriangleCount(mesh) || mesh.children.length || mesh.layers.mask !== 1 ||
                !mesh.frustumCulled || !mat?.isMeshStandardMaterial || mat.transparent ||
                mat.transmission || mat.opacity !== 1 || !mat.depthWrite || !mat.visible) return;
            const matrix = new THREE.Matrix4();
            for (let node = mesh; node !== root; node = node.parent) {
                if (!node.visible || node.isLOD || node.scale.x <= 0 || node.scale.y <= 0 || node.scale.z <= 0 ||
                    (node !== mesh && node.renderOrder)) return;
                if (node.matrixAutoUpdate) node.updateMatrix();
                matrix.premultiply(node.matrix);
            }
            // Instance normals require orthogonal axes. Nested nonuniform scales may shear.
            const x = new THREE.Vector3();
            const y = new THREE.Vector3();
            const z = new THREE.Vector3();
            matrix.extractBasis(x, y, z);
            x.normalize();
            y.normalize();
            z.normalize();
            if (matrix.determinant() <= 0 || Math.max(Math.abs(x.dot(y)), Math.abs(y.dot(z)), Math.abs(z.dot(x))) > 1e-5) return;
            const key = [mesh.geometry.id, mat.id, mesh.castShadow, mesh.receiveShadow, mesh.renderOrder].join('/');
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key).push({ index: nodeIndex, matrix, center: new THREE.Vector3().setFromMatrixPosition(matrix) });
        });
        const batches = [];
        for (const items of groups.values()) {
            if (items.length >= 8) splitBatch(items, batches);
        }
        return batches;
    }

    const buildQueue = [];
    const pendingTrees = new Map();
    const primary = { busy: false, worker: null };
    const helper = { busy: false, worker: null };

    function staticTriangleCount(mesh) {
        const geometry = mesh.geometry;
        // Static trees cannot follow skinning, morphs, or instance transforms.
        if (!mesh.isMesh || mesh.isSkinnedMesh || mesh.isInstancedMesh || !geometry ||
            mesh.raycast !== THREE.Mesh.prototype.raycast ||
            geometry.attributes.skinIndex || geometry.attributes.skinWeight ||
            Object.keys(geometry.morphAttributes || {}).length) return 0;
        return (geometry.index?.count || geometry.attributes.position?.count || 0) / 3;
    }

    function ownTree(geometry, tree) {
        geometry.boundsTree = tree;
        const onDispose = () => {
            if (geometry.boundsTree === tree) window.VRODOS_COLLISION_BVH.disposeBoundsTree.call(geometry);
            geometry.removeEventListener('dispose', onDispose);
        };
        geometry.addEventListener('dispose', onDispose);
    }

    function releaseWorker(slot) {
        if (slot.idleTimer) window.clearTimeout(slot.idleTimer);
        slot.idleTimer = null;
        slot.worker?.dispose();
        slot.worker = null;
    }

    function fitsHelper(geometry, count) {
        // Bound both the worker's triangle scratch space and the packed inputs.
        // A sparse index can reference a very large position attribute.
        const position = geometry.attributes.position;
        const bytes = position.count * position.itemSize * position.array.BYTES_PER_ELEMENT +
            (geometry.index?.array.byteLength || 0);
        return count <= 250000 && bytes <= 8 * 1024 * 1024;
    }

    async function drainBuildQueue(slot) {
        if (slot.busy) return;
        if (slot.idleTimer) window.clearTimeout(slot.idleTimer);
        slot.idleTimer = null;
        slot.busy = true;
        while (buildQueue.length) {
            // Recheck the live profile between jobs, including after a scene reset.
            if (slot === helper && !(VRODOS.editor.envir?.editorPerformanceProfile?.loaderConcurrency > 1)) break;
            const index = slot === primary ? 0 : buildQueue.findIndex(job => job.small);
            if (index < 0) break;
            const [job] = buildQueue.splice(index, 1);
            const { entry, geometry } = job;
            try {
                if (!geometry.boundsTree && !entry.workerFailed) {
                    slot.worker ??= new window.VRODOS_COLLISION_BVH.GenerateMeshBVHWorker();
                    const tree = await slot.worker.generate(geometry, { indirect: true });
                    if (entries.get(entry.key) === entry && !geometry.boundsTree) ownTree(geometry, tree);
                }
            } catch (error) {
                entry.workerFailed = true;
                releaseWorker(slot);
                console.warn('Editor picking acceleration unavailable for this model.', error);
            } finally {
                if (entries.get(entry.key) !== entry) releaseWorker(slot);
                if (pendingTrees.get(geometry) === job) pendingTrees.delete(geometry);
                job.resolve();
            }
        }
        slot.busy = false;
        // Keep workers across a burst of models, then release their build heaps.
        if (slot.worker) slot.idleTimer = window.setTimeout(() => releaseWorker(slot), 2000);
    }

    async function preparePickingTrees(entry) {
        const bvh = window.VRODOS_COLLISION_BVH;
        const geometries = new Map();
        let triangles = 0;
        entry.template.scene.traverse((mesh) => {
            const count = staticTriangleCount(mesh);
            if (count < 2000 || mesh.geometry.boundsTree || geometries.has(mesh.geometry)) return;
            geometries.set(mesh.geometry, count);
            triangles += count;
        });

        const builds = [];
        for (const [geometry, count] of geometries) {
            const pending = pendingTrees.get(geometry);
            if (pending) {
                builds.push(pending.promise);
            } else if (triangles < 20000) {
                // Avoid worker startup and round trips for small templates.
                ownTree(geometry, bvh.computeBoundsTree.call(geometry, { indirect: true }));
            } else {
                const job = { entry, geometry, small: fitsHelper(geometry, count) };
                job.promise = new Promise(resolve => { job.resolve = resolve; });
                pendingTrees.set(geometry, job);
                buildQueue.push(job);
                builds.push(job.promise);
            }
        }
        if (!builds.length) return;
        drainBuildQueue(primary);
        drainBuildQueue(helper);
        await Promise.all(builds);
    }

    function prepareInstanceRaycasts(object) {
        object.traverse((mesh) => {
            if (mesh.geometry?.boundsTree && staticTriangleCount(mesh) >= 2000) {
                mesh.raycast = window.VRODOS_COLLISION_BVH.acceleratedRaycast;
            }
        });
    }

    function recordDiagnostic(result) {
        const diagnostics = VRODOS.editor && VRODOS.editor.diagnostics;
        if (diagnostics && typeof diagnostics.recordParsedGlbCache === 'function') {
            diagnostics.recordParsedGlbCache(result);
        }
    }

    function disposeTemplate(entry) {
        if (!entry.resources) return;
        // A geometry, material or map can be shared across different templates.
        for (const resource of entry.resources) {
            const owners = resourceOwners.get(resource);
            if (owners > 1) {
                resourceOwners.set(resource, owners - 1);
            } else {
                resourceOwners.delete(resource);
                resource.dispose?.();
            }
        }
        entry.resources.clear();
    }

    // A deleted object may still be restored without reloading. Check ownership
    // after the removal/undo transaction and allow a reload to reuse its URLs.
    function trimUnusedTemplates() {
        trimTimer = null;
        if (!retired.size) return;
        const editor = VRODOS.editor;
        if (editor.envir.isSceneLoading) {
            trimTimer = window.setTimeout(trimUnusedTemplates, 2000);
            return;
        }
        const keep = node => retired.delete(instanceRoots.get(node)?.entry);
        editor.envir.scene.traverse(keep);
        const history = editor.undoManager;
        if (history) {
            for (const stack of [history.undoStack, history.redoStack]) {
                for (const command of stack) command.object3D?.traverse(keep);
            }
        }
        if (!retired.size) return;

        for (const entry of retired) {
            entries.delete(entry.key);
            disposeTemplate(entry);
        }
        retired.clear();
    }

    const cache = {
        getKey(url) {
            return normalizeKey(url);
        },

        load(url, loadFactory, prepareBuffers) {
            const key = normalizeKey(url);
            if (!key) {
                return Promise.reject(new Error('Cannot cache a GLB without a load URL.'));
            }

            const existing = entries.get(key);
            if (existing) {
                retired.delete(existing);
                if (existing.status === 'pending') {
                    totals.coalesced++;
                    recordDiagnostic('coalesced');
                } else {
                    totals.hits++;
                    recordDiagnostic('hit');
                }
                return existing.promise;
            }

            totals.misses++;
            recordDiagnostic('miss');

            const entry = {
                key,
                status: 'pending',
                instances: 0,
                template: null,
                promise: null
            };

            entry.promise = Promise.resolve()
                .then(() => loadFactory())
                .then(async (gltf) => {
                    if (!gltf || !gltf.scene || typeof gltf.scene.traverse !== 'function') {
                        throw new Error(`GLB loader returned no scene for ${key}`);
                    }

                    window.VRODOSGlbLighting.normalize(gltf.scene);

                    entry.template = {
                        scene: gltf.scene,
                        animations: Array.isArray(gltf.animations) ? gltf.animations : []
                    };
                    if (entries.get(key) === entry) {
                        entry.resources = registerTemplateResources(entry.template);
                        entry.batches = planStaticBatches(entry.template);
                        // The worker copies its inputs. GPU preparation can read
                        // the same arrays while the picking trees are built.
                        await Promise.all([
                            preparePickingTrees(entry),
                            prepareBuffers?.(gltf.scene, () => entries.get(key) === entry)
                        ]);
                        entry.status = 'ready';
                    }
                    return entry.template;
                })
                .catch((error) => {
                    if (entries.get(key) === entry) {
                        entries.delete(key);
                        disposeTemplate(entry);
                    }
                    throw error;
                });

            entries.set(key, entry);
            return entry.promise;
        },

        instantiate(url, category) {
            const key = normalizeKey(url);
            const entry = entries.get(key);
            if (!entry || entry.status !== 'ready' || !entry.template) {
                throw new Error(`GLB cache entry is not ready for ${key}`);
            }

            const scene = cloneSceneGraph(entry.template.scene);
            const batchable = category === 'walkable-surface' || category === 'decoration';
            if (batchable) createDrawBatches(scene, entry.batches);
            cloneInstanceMaterials(scene);
            prepareInstanceRaycasts(scene);
            scene.userData = Object.assign({}, scene.userData || {}, {
                vrodosGlbCacheInstance: true,
                vrodosGlbCacheKey: key
            });
            // Count placements awaiting shader compilation as well as attached ones.
            entry.instances++;
            instanceRoots.set(scene, { entry, released: false });
            retired.delete(entry);

            return {
                scene,
                animations: entry.template.animations.slice(),
                cacheKey: key
            };
        },

        isInstance(object) {
            return Boolean(
                object &&
                (instanceRoots.has(object) || (object.userData && object.userData.vrodosGlbCacheInstance === true))
            );
        },

        releaseInstance(node) {
            const instance = instanceRoots.get(node);
            if (!instance) return;
            const { entry } = instance;
            if (!instance.released) {
                instance.released = true;
                entry.instances--;
            }
            if (entries.get(entry.key) === entry) cache.releaseUnused(entry.key);
        },

        releaseUnused(url) {
            const entry = entries.get(normalizeKey(url));
            if (!entry || entry.status !== 'ready' || entry.instances) return;
            retired.add(entry);
            if (!trimTimer) trimTimer = window.setTimeout(trimUnusedTemplates, 2000);
        },

        isSharedGeometry(geometry) {
            return resourceOwners.has(geometry);
        },

        isSharedMaterial(material) {
            return resourceOwners.has(material);
        },

        isSharedTexture(texture) {
            return resourceOwners.has(texture);
        },

        snapshot() {
            let pending = 0;
            let ready = 0;
            entries.forEach((entry) => {
                if (entry.status === 'pending') pending++;
                if (entry.status === 'ready') ready++;
            });

            return {
                entries: entries.size,
                pending,
                ready,
                hits: totals.hits,
                misses: totals.misses,
                coalesced: totals.coalesced
            };
        },

        clear(options) {
            const opts = Object.assign({ dispose: true }, options || {});
            if (opts.dispose) {
                entries.forEach(disposeTemplate);
            }

            entries.clear();
            retired.clear();
            if (trimTimer) window.clearTimeout(trimTimer);
            trimTimer = null;
            pendingTrees.clear();
            for (const job of buildQueue.splice(0)) job.resolve();
            // Running workers must settle before termination. The entry check
            // discards their results even if the same URL is loaded again.
            for (const slot of [primary, helper]) if (!slot.busy) releaseWorker(slot);
            instanceRoots = new WeakMap();
            resourceOwners = new WeakMap();
        }
    };

    VRODOS.loader.glbAssetCache = cache;
})();
