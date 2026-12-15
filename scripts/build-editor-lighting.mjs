// One-off regeneration when the studio HDR or Three's PMREM layout changes.
// Uses Playwright and a local WebGL2 browser. See documentation/development/architecture.md#editor-performance.
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const asset = path => new URL('../assets/' + path, import.meta.url);
const hdr = await readFile(asset('images/hdr/spot1Lux.hdr'));
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL });
try {
    const page = await browser.newPage();
    await page.route('https://lighting.local/', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
    await page.goto('https://lighting.local/');
    await page.addScriptTag({ path: fileURLToPath(asset('vendor/three-r185/vrodos-three-r185.bundle.js')) });
    const pixels = await page.evaluate(async base64 => {
        const renderer = new THREE.WebGLRenderer();
        const source = await new THREE.HDRLoader().loadAsync('data:application/octet-stream;base64,' + base64);
        source.mapping = THREE.EquirectangularReflectionMapping;
        const target = new THREE.PMREMGenerator(renderer).fromEquirectangular(source);
        const { width, height } = target;
        if (width !== 768 || height !== 1024) throw new Error('Review the editor CubeUV layout before regenerating.');
        const data = new Uint16Array(width * height * 4);
        renderer.readRenderTargetPixels(target, 0, 0, width, height, data);
        if (!data.some((v, i) => i % 4 !== 3 && v > 0) || data.some(v => (v & 0x7c00) === 0x7c00)) {
            throw new Error('Invalid half-float readback.');
        }
        return new Uint8Array(data.buffer).toBase64();
    }, hdr.toString('base64'));
    const packed = gzipSync(Buffer.from(pixels, 'base64'), { level: 9 });
    await writeFile(asset('images/hdr/spot1Lux-r185.pmrem.bin'), packed);
    console.log(`Wrote ${packed.length} bytes of compressed editor lighting.`);
} finally {
    await browser.close();
}
