import { readFile, writeFile } from 'node:fs/promises';
import { join, extname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DataTexture, DataUtils, HalfFloatType, RGBAFormat } from 'three';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { EXRExporter, NO_COMPRESSION, ZIP_COMPRESSION } from 'three/addons/exporters/EXRExporter.js';

// Bound allocations before calling either full-image decoder.
function dimensions(bytes, exr) {
  const header = bytes.subarray(0, 65536);
  if (!exr) {
    const text = header.toString('latin1');
    const size = text.match(/^-Y (\d+) \+X (\d+)\s*$/m);
    if (!text.startsWith('#?') || !size || !text.includes('FORMAT=32-bit_rle_rgbe')) {
      throw Error('Expected a Radiance RGBE panorama (-Y +X).');
    }
    return [Number(size[2]), Number(size[1])];
  }
  if (header.readUInt32LE(0) !== 20000630 || (header.readUInt32LE(4) & 0x1a00)) {
    throw Error('Choose a single, flat scanline OpenEXR panorama.');
  }
  let offset = 8;
  function string() {
    const end = header.indexOf(0, offset);
    if (end < 0) throw Error('Incomplete EXR header.');
    const value = header.toString('ascii', offset, end);
    offset = end + 1;
    return value;
  }
  let size;
  while (offset < header.length && header[offset]) {
    const name = string();
    const type = string();
    const length = header.readUInt32LE(offset);
    offset += 4;
    if (offset + length > header.length) throw Error('Unsupported EXR header size.');
    if (name === 'dataWindow' && type === 'box2i' && length === 16) {
      if (size) throw Error('Duplicate EXR data window.');
      size = [0, 4].map(i => header.readInt32LE(offset+i+8) - header.readInt32LE(offset+i) + 1);
    }
    offset += length;
  }
  if (!size || header[offset] !== 0) throw Error('Missing EXR data window.');
  return size;
}

export function decode(bytes, extension) {
  const exr = extension === '.exr';
  const [width, height] = dimensions(bytes, exr);
  if (width !== height * 2 || width > 16384 || height < 1) {
    throw Error('Choose a 2:1 equirectangular panorama up to 16384 × 8192.');
  }
  const image = (exr ? new EXRLoader() : new HDRLoader()).parse(
    bytes.byteLength === bytes.buffer.byteLength ? bytes.buffer : bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  );
  if (image.width !== width || image.height !== height || image.data.length !== width * height * 4) {
    throw Error('Invalid panorama dimensions or channels.');
  }
  // EXRExporter expects bottom-up rows. RGBE input is top-down.
  if (image.flipY) {
    const stride = width * 4;
    const row = new Uint16Array(stride);
    for (let y = 0; y < height / 2; y++) {
      const first = y * stride, last = (height - y - 1) * stride;
      row.set(image.data.subarray(first, first + stride));
      image.data.copyWithin(first, last, last + stride);
      image.data.set(row, last);
    }
  }
  return image;
}

// Area average in scene-linear space. Fractional coverage also handles 12K -> 8K.
export function reduce(image, width) {
  if (width >= image.width) return image;
  const scale = image.width / width;
  const data = new Uint16Array(width * width * 2);
  const { fromHalfFloat, toHalfFloat } = DataUtils;
  for (let y = 0; y < width / 2; ++y) {
    const y0 = y * scale, y1 = (y + 1) * scale;
    for (let x = 0; x < width; ++x) {
      const x0 = x * scale, x1 = (x + 1) * scale;
      let r = 0, g = 0, b = 0;
      for (let j = Math.floor(y0); j < y1; j++) {
        const wy = Math.min(j+1, y1) - Math.max(j, y0);
        for (let i = Math.floor(x0); i < x1; i++) {
          const weight = wy * (Math.min(i+1, x1) - Math.max(i, x0));
          const p = (j * image.width + i) * 4;
          r += fromHalfFloat(image.data[p]) * weight;
          g += fromHalfFloat(image.data[p+1]) * weight;
          b += fromHalfFloat(image.data[p+2]) * weight;
        }
      }
      const p = (y * width + x) * 4;
      data[p] = toHalfFloat(r / (scale * scale));
      data[p+1] = toHalfFloat(g / (scale * scale));
      data[p+2] = toHalfFloat(b / (scale * scale));
      data[p+3] = 0x3c00;
    }
  }
  return { data, width, height: width / 2 };
}

export async function prepare(source, directory) {
  let image = decode(await readFile(source), extname(source).toLowerCase());
  const { width, height } = image;
  const sizes = [...new Set([8192,4096,2048,1024,512].map(cap => Math.min(cap,width)))];
  for (const size of sizes) {
    image = reduce(image, size);
    const texture = new DataTexture(image.data, image.width, image.height, RGBAFormat, HalfFloatType);
    // Three's ZIP exporter pads partial 16-row blocks, which corrupts short final blocks.
    const compression = image.height % 16 === 0 ? ZIP_COMPRESSION : NO_COMPRESSION;
    await writeFile(join(directory, size + '.exr'), await new EXRExporter().parse(texture, { compression }));
  }
  return { width, height, sizes };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    console.log(JSON.stringify(await prepare(process.argv[2], process.argv[3])));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
