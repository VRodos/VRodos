import './collision-bvh.mjs';
import { GenerateMeshBVHWorker } from 'three-mesh-bvh/worker';

// Keep the worker next to the versioned WordPress script, independent of the page URL.
const script = new URL(document.currentScript.src);
const workerUrl = new URL('./generateMeshBVH.worker.js', script);
workerUrl.search = script.search;

window.VRODOS_COLLISION_BVH.GenerateMeshBVHWorker = class extends GenerateMeshBVHWorker {
  getWorker() {
    return new Worker(workerUrl, { type: 'module' });
  }

  getFallbackWorker() {
    throw new Error('The bundled editor BVH worker could not start.');
  }
};
