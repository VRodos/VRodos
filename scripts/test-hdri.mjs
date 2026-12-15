import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { DataUtils } from 'three';
import { decode, prepare, reduce } from './prepare-hdri.mjs';

const dir = await mkdtemp(join(tmpdir(), 'vrodos-hdri-'));
try {
  const hdr = join(dir, 'sky.hdr');
  const bytes = Buffer.concat([
    Buffer.from('#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 2 +X 4\n'),
    Buffer.alloc(16, Buffer.from([255, 0, 0, 132])),
    Buffer.alloc(16, Buffer.from([0, 128, 0, 129]))
  ]);
  await writeFile(hdr, bytes);
  const image = decode(bytes, '.hdr');
  assert.equal(image.data[0], 0, 'bottom row first for EXR export');
  assert.equal(DataUtils.fromHalfFloat(image.data[16]), 16);
  const small = reduce(image, 2);
  assert.equal(DataUtils.fromHalfFloat(small.data[0]), 8, 'linear average preserves HDR values');
  assert.equal(reduce(image, 8), image, 'never upscale');
  const result = await prepare(hdr, dir);
  assert.deepEqual(result.sizes, [4], 'identical output sizes share one derivative');
  const exr = await readFile(join(dir, '4.exr'));
  assert.deepEqual(decode(exr, '.exr').data, image.data, 'EXR preserves orientation and range');
  assert.throws(() => decode(Buffer.from('not an image'), '.exr'));
  assert.throws(() => decode(Buffer.from('#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 16384 +X 32768\n'), '.hdr'), /16384/);
  assert.throws(() => decode(Buffer.from('#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 4 +X 4\n'), '.hdr'), /2:1/);
} finally {
  await rm(dir, { recursive: true, force: true });
}
console.log('HDRI decoding, orientation, linear downsampling and EXR export passed.');
