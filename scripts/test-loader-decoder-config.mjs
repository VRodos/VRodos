import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import vm from "node:vm";
import { vendorArtifacts } from "./build/vendor-catalog.mjs";

const root = resolve(import.meta.dirname, "..");

function assert(condition, message) {
    if (!condition) {
        throw new Error(message);
    }
}

class MockDracoLoader {
    setDecoderPath(path) {
        this.decoderPath = path;
        return this;
    }
}

class MockKtx2Loader {
    setTranscoderPath(path) {
        this.transcoderPath = path;
        return this;
    }

    detectSupport(renderer) {
        this.detectedRenderer = renderer;
        return this;
    }
}

class MockGltfLoader {
    register(plugin) {
        this.plugin = plugin;
    }

    constructor(manager) {
        this.manager = manager;
    }

    setDRACOLoader(loader) {
        this.dracoLoader = loader;
        return this;
    }

    setKTX2Loader(loader) {
        this.ktx2Loader = loader;
        return this;
    }

    setMeshoptDecoder(decoder) {
        this.meshoptDecoder = decoder;
        return this;
    }
}

const manager = { name: "manager" };
const renderer = { name: "renderer" };
const meshoptDecoder = { name: "meshopt" };
const context = {
    console,
    VRODOS: {},
    THREE: {
        DefaultLoadingManager: { name: "default-manager" },
        DRACOLoader: MockDracoLoader,
        KTX2Loader: MockKtx2Loader,
        GLTFLoader: MockGltfLoader,
        MeshoptDecoder: meshoptDecoder
    },
    vrodos_three_draco_decoder_path: "/assets/vendor/three-r185/draco/gltf/",
    vrodos_three_decoder_path: "/assets/vendor/three-r185/draco/",
    vrodos_three_basis_transcoder_path: "/assets/vendor/three-r185/basis/"
};
context.window = context;

const source = readFileSync(resolve(root, "assets/js/editor/loaders/vrodos_loader_decoder_config.js"), "utf8");
vm.runInNewContext(source, context, { filename: "vrodos_loader_decoder_config.js" });

const loader = context.VRODOS.loader.createGltfLoader(manager, { renderer });
assert(loader instanceof MockGltfLoader, "createGltfLoader must create the configured GLTF loader");
assert(loader.manager === manager, "createGltfLoader must preserve the supplied loading manager");
assert(loader.dracoLoader?.decoderPath === context.vrodos_three_draco_decoder_path, "Draco must prefer the canonical glTF decoder path");
assert(loader.ktx2Loader?.transcoderPath === context.vrodos_three_basis_transcoder_path, "KTX2 must use the canonical Basis transcoder path");
assert(loader.ktx2Loader?.detectedRenderer === renderer, "KTX2 must detect support against the active renderer");
assert(loader.meshoptDecoder === meshoptDecoder, "Meshopt must use the bundled decoder object");
for (const json of [{ nodes: [{}] }, { nodes: Array(1000), skins: [{}] }, { nodes: Array(1000), animations: [{}] }]) {
    assert(!loader.plugin({ json }).createNodeMesh, "small, skinned and animated scenes keep native scheduling");
}

// Exercise the generated classic bundle with a nonzero view offset and a
// thousand references to a single triangle, without a network or GPU.
let pauses = 0;
const browser = {
    console, URL, TextDecoder, ArrayBuffer, AbortController, Blob, performance,
    setTimeout(callback) { pauses++; queueMicrotask(callback); }
};
browser.window = browser.self = browser;
vm.runInNewContext(readFileSync(resolve(root, vendorArtifacts.three.bundlePath), "utf8"), browser);
vm.runInNewContext(source, browser);
const nodes = Array.from({ length: 1000 }, (_, i) => ({ mesh: 0, name: "part", translation: [i, 0, 0] }));
const json = JSON.stringify({
    asset: { version: "2.0" }, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes,
    buffers: [{ byteLength: 40 }], bufferViews: [{ buffer: 0, byteOffset: 4, byteLength: 36 }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: "VEC3", min: [0, 0, 0], max: [1, 1, 0] }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }]
});
const padded = json.padEnd(Math.ceil(json.length / 4) * 4);
const glb = new ArrayBuffer(28 + padded.length + 40);
new Uint32Array(glb, 0, 5).set([0x46546c67, 2, glb.byteLength, padded.length, 0x4e4f534a]);
new Uint8Array(glb, 20, padded.length).set(Buffer.from(padded));
new Uint32Array(glb, 20 + padded.length, 2).set([40, 0x004e4942]);
new Float32Array(glb, 28 + padded.length).set([99, 0, 0, 0, 1, 0, 0, 0, 1, 0]);
const { scene, parser } = await browser.VRODOS.loader.createGltfLoader().parseAsync(glb, "");
assert(pauses >= 3, "the shared mesh must be cloned in multiple batches");
assert(scene.children.length === 1000 && scene.children.every((node, i) =>
    node.position.x === i && node.geometry === scene.children[0].geometry), "preserve order, transforms and shared geometry");
assert(new Set(scene.children.map(node => node.name)).size === 1000, "preserve disambiguated node names");
assert(scene.children[0].geometry.attributes.position.getX(1) === 1, "read the offset BIN view");
const binary = parser.extensions.KHR_binary_glTF;
assert(binary.binView.buffer === glb, "ordinary buffer views avoid a whole BIN copy");
const full = await parser.getDependency("buffer", 0);
assert(full.byteLength === 40 && new Float32Array(full)[0] === 99 && binary.body === full,
    "whole-buffer consumers get the isolated BIN chunk once");

console.log("GLTF decoder configuration tests passed.");
