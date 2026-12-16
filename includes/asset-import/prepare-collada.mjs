// Blender 5 dropped COLLADA. Feed its existing glTF importer a private, self-contained file.
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, extname, resolve, sep } from 'node:path';
import assimp from 'assimpjs';

const [source, target] = process.argv.slice(2);
const api = await assimp();
const files = new api.FileList();
files.AddFile('model.dae', readFileSync(source));
const result = api.ConvertFileList(files, 'gltf2');
if (!result.IsSuccess() || !result.FileCount()) throw new Error('Invalid or unsupported COLLADA model.');

const output = new Map();
for (let i = 0; i < result.FileCount(); i++) {
    const file = result.GetFile(i);
    output.set(file.GetPath(), Buffer.from(file.GetContent()));
}
const model = JSON.parse(output.get('result.gltf'));
for (const buffer of model.buffers ?? []) {
    const bytes = output.get(buffer.uri);
    if (!bytes) throw new Error('Missing COLLADA geometry buffer.');
    buffer.uri = 'data:application/octet-stream;base64,' + bytes.toString('base64');
}

// Resolve only image assets inside this upload's extraction directory.
const root = realpathSync(process.cwd()) + sep;
const formats = new Map([['.png', 'png'], ['.jpg', 'jpeg'], ['.jpeg', 'jpeg'], ['.webp', 'webp']]);
for (const image of model.images ?? []) {
    if (!image.uri || image.uri.startsWith('data:')) continue;
    const relative = decodeURIComponent(image.uri).replaceAll('\\', '/');
    const path = realpathSync(resolve(dirname(source), relative));
    const format = formats.get(extname(path).toLowerCase());
    if (!path.startsWith(root) || !format) throw new Error('Invalid COLLADA texture path or format.');
    image.uri = 'data:image/' + format + ';base64,' + readFileSync(path).toString('base64');
}
writeFileSync(target, JSON.stringify(model));
