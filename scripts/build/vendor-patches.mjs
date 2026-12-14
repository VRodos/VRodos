import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fromPluginRoot } from './paths.mjs';

const takramCloudsSharedPath = fromPluginRoot(
  'node_modules/@takram/three-clouds/build/shared.js'
);
const takramAtmosphereSharedPath = fromPluginRoot(
  'node_modules/@takram/three-atmosphere/build/shared.js'
);

function replaceRequired(source, original, replacement, label) {
  if (!source.includes(original)) {
    throw new Error(`Takram atmosphere moon shader patch failed: ${label}`);
  }
  return source.replace(original, replacement);
}

function patchTakramAtmosphereMoonSource(source) {
  source = replaceRequired(
    source,
    `uniform float lunarRadianceScale;
uniform vec3 groundAlbedo;

#include "sky"`,
    `uniform float lunarRadianceScale;
// VRODOS_TEXTURED_MOON_SHADER_PATCH
uniform vec3 vrodosMoonLightDirection;
uniform mat4 vrodosMoonFixedToECEFMatrix;
uniform sampler2D vrodosMoonColorTexture;
uniform float vrodosMoonIllumination;
uniform float vrodosMoonHaloRadiusScale;
uniform float vrodosMoonHaloStrength;
uniform float vrodosMoonCloudVisibility;
uniform mat4 inverseViewMatrix;
uniform mat4 worldToECEFMatrix;
uniform vec3 groundAlbedo;

#include "sky"`,
    'SkyMaterial moon uniforms did not match the expected upstream form'
  );

  source = replaceRequired(
    source,
    `  #ifdef MOON
  float intersection = intersectSphere(rayDirection, moonDirection, moonAngularRadius);`,
    `  #ifdef MOON
  float intersection;
  float vrodosMoonScreenRadius = -1.0;
  vec2 vrodosMoonScreenUv = vec2(0.0);
  #ifdef VRODOS_PROJECTED_MOON_DISC
  // VRODOS_PROJECTED_MOON_DISC_SHADER_PATCH
  vec3 vrodosMoonWorldDirection = transpose(mat3(worldToECEFMatrix)) * moonDirection;
  vec3 vrodosMoonViewDirection = transpose(mat3(inverseViewMatrix)) * vrodosMoonWorldDirection;
  vec3 vrodosRayWorldDirection = transpose(mat3(worldToECEFMatrix)) * rayDirection;
  vec3 vrodosRayViewDirection = transpose(mat3(inverseViewMatrix)) * vrodosRayWorldDirection;
  if (vrodosMoonViewDirection.z < -1e-5 && vrodosRayViewDirection.z < -1e-5) {
    vec2 vrodosMoonScreenSlope = vrodosMoonViewDirection.xy / -vrodosMoonViewDirection.z;
    vec2 vrodosRayScreenSlope = vrodosRayViewDirection.xy / -vrodosRayViewDirection.z;
    vrodosMoonScreenUv =
      (vrodosRayScreenSlope - vrodosMoonScreenSlope) /
      max(tan(moonAngularRadius), 1e-6);
    vrodosMoonScreenRadius = length(vrodosMoonScreenUv);
  }
  intersection = vrodosMoonScreenRadius >= 0.0 && vrodosMoonScreenRadius <= 1.0 ? 1.0 : -1.0;
  #else
  intersection = intersectSphere(rayDirection, moonDirection, moonAngularRadius);
  #endif // VRODOS_PROJECTED_MOON_DISC

  #ifdef VRODOS_CINEMATIC_MOON_HALO
  // VRODOS_CINEMATIC_MOON_HALO_SHADER_PATCH
  float vrodosMoonHalo;
  #ifdef VRODOS_PROJECTED_MOON_DISC
  vrodosMoonHalo = vrodosMoonScreenRadius >= 0.0
    ? 1.0 - smoothstep(0.0, vrodosMoonHaloRadiusScale, vrodosMoonScreenRadius)
    : 0.0;
  #else
  float vrodosMoonViewDot = dot(rayDirection, moonDirection);
  float vrodosMoonAngle = acos(clamp(vrodosMoonViewDot, -1.0, 1.0));
  float vrodosMoonHaloOuter = moonAngularRadius * vrodosMoonHaloRadiusScale;
  vrodosMoonHalo = 1.0 - smoothstep(0.0, vrodosMoonHaloOuter, vrodosMoonAngle);
  #endif // VRODOS_PROJECTED_MOON_DISC
  vrodosMoonHalo *= vrodosMoonHalo;
  if (vrodosMoonHalo > 0.0 && vrodosMoonIllumination > 0.0) {
    radiance +=
      transmittance *
      getLunarRadiance(moonAngularRadius) *
      lunarRadianceScale *
      vec3(0.93, 0.96, 1.0) *
      (vrodosMoonHaloStrength * vrodosMoonIllumination * vrodosMoonCloudVisibility * vrodosMoonHalo);
  }
  #endif // VRODOS_CINEMATIC_MOON_HALO`,
    'Takram moon block did not match the expected upstream form'
  );

  source = replaceRequired(
    source,
    `    vec3 normal = normalize(moonDirection - rayDirection * intersection);
    float diffuse = orenNayarDiffuse(-sunDirection, rayDirection, normal);
    float viewDotMoon = dot(rayDirection, moonDirection);`,
    `    vec3 normal;
    #ifdef VRODOS_PROJECTED_MOON_DISC
    vec3 vrodosCameraRightECEF = normalize(
      mat3(worldToECEFMatrix) * mat3(inverseViewMatrix) * vec3(1.0, 0.0, 0.0)
    );
    vec3 vrodosCameraUpECEF = normalize(
      mat3(worldToECEFMatrix) * mat3(inverseViewMatrix) * vec3(0.0, 1.0, 0.0)
    );
    vec3 vrodosMoonTangentRight = normalize(
      vrodosCameraRightECEF - moonDirection * dot(vrodosCameraRightECEF, moonDirection)
    );
    vec3 vrodosMoonTangentUp = normalize(cross(moonDirection, vrodosMoonTangentRight));
    if (dot(vrodosMoonTangentUp, vrodosCameraUpECEF) < 0.0) {
      vrodosMoonTangentUp = -vrodosMoonTangentUp;
    }
    float vrodosMoonSurfaceZ = sqrt(max(0.0, 1.0 - dot(vrodosMoonScreenUv, vrodosMoonScreenUv)));
    normal = normalize(
      moonDirection * vrodosMoonSurfaceZ +
      vrodosMoonTangentRight * vrodosMoonScreenUv.x +
      vrodosMoonTangentUp * vrodosMoonScreenUv.y
    );
    #else
    normal = normalize(moonDirection - rayDirection * intersection);
    #endif // VRODOS_PROJECTED_MOON_DISC
    vec3 moonLightDirection = -sunDirection;
    vec3 moonColor = vec3(1.0);
    #ifdef VRODOS_TEXTURED_MOON
    moonLightDirection = normalize(vrodosMoonLightDirection);
    vec3 normalMoonFixed = (transpose(mat3(vrodosMoonFixedToECEFMatrix)) * normal).xzy;
    vec2 moonUv = vec2(
      atan(normalMoonFixed.z, normalMoonFixed.x) / (2.0 * PI) + 0.5,
      asin(clamp(normalMoonFixed.y, -1.0, 1.0)) / PI + 0.5
    );
    // The NASA color map is decoded to linear sRGB. Normalize its sampled
    // mean luminance so it modulates Takram's existing lunar radiance instead
    // of applying lunar albedo a second time.
    const float VRODOS_MOON_COLOR_GAIN = 3.2;
    const float VRODOS_MOON_COLOR_SATURATION = 0.06;
    vec3 sampledMoonColor = texture(vrodosMoonColorTexture, moonUv).rgb;
    float moonLuminance = dot(sampledMoonColor, vec3(0.2126, 0.7152, 0.0722));
    moonColor = mix(
      vec3(moonLuminance),
      sampledMoonColor,
      VRODOS_MOON_COLOR_SATURATION
    ) * VRODOS_MOON_COLOR_GAIN;
    #endif // VRODOS_TEXTURED_MOON
    float diffuse = orenNayarDiffuse(moonLightDirection, rayDirection, normal);
    float viewDotMoon = dot(rayDirection, moonDirection);`,
    'Oren-Nayar moon shading block did not match the expected upstream form'
  );

  source = replaceRequired(
    source,
    `    float angle = acos(clamp(viewDotMoon, -1.0, 1.0));
    float antialias = smoothstep(moonAngularRadius, moonAngularRadius - fragmentAngle, angle);`,
    `    float angle = acos(clamp(viewDotMoon, -1.0, 1.0));
    float antialias;
    #ifdef VRODOS_PROJECTED_MOON_DISC
    float vrodosMoonAntialiasWidth = max(fragmentAngle / max(moonAngularRadius, 1e-6), 1e-4);
    antialias = 1.0 - smoothstep(
      1.0 - vrodosMoonAntialiasWidth,
      1.0,
      vrodosMoonScreenRadius
    );
    #else
    antialias = smoothstep(moonAngularRadius, moonAngularRadius - fragmentAngle, angle);
    #endif // VRODOS_PROJECTED_MOON_DISC`,
    'Moon antialias block did not match the expected upstream form'
  );

  source = replaceRequired(
    source,
    `      lunarRadianceScale *
      diffuse *`,
    `      lunarRadianceScale *
      moonColor *
      diffuse *`,
    'lunar radiance expression did not match the expected upstream form'
  );

  source = replaceRequired(
    source,
    `        lunarRadianceScale: new d(o),
        groundAlbedo: new d(s.clone()),`,
    `        lunarRadianceScale: new d(o),
        vrodosMoonLightDirection: new d(new p(0, 0, 1)),
        vrodosMoonFixedToECEFMatrix: new d(new D()),
        vrodosMoonColorTexture: new d(null),
        vrodosMoonIllumination: new d(1),
        vrodosMoonHaloRadiusScale: new d(1),
        vrodosMoonHaloStrength: new d(0),
        vrodosMoonCloudVisibility: new d(1),
        groundAlbedo: new d(s.clone()),`,
    'SkyMaterial uniform construction did not match the expected upstream form'
  );

  source = replaceRequired(
    source,
    `uniform vec3 sunDirection;

in vec3 vCameraPosition;
in vec3 vRayDirection;`,
    `uniform vec3 sunDirection;
// VRODOS_MOON_STAR_OCCLUSION_SHADER_PATCH
uniform vec3 vrodosMoonOcclusionDirection;
uniform float vrodosMoonOcclusionCosine;
uniform mat4 viewMatrix;
uniform mat4 worldToECEFMatrix;

in vec3 vCameraPosition;
in vec3 vRayDirection;`,
    'StarsMaterial fragment uniforms did not match the expected upstream form'
  );

  source = replaceRequired(
    source,
    `  #ifdef BACKGROUND
  vec3 rayDirection = normalize(vRayDirection);
  float r = length(vCameraPosition);`,
    `  #ifdef BACKGROUND
  vec3 rayDirection = normalize(vRayDirection);
  if (vrodosMoonOcclusionCosine < 1.0) {
    vec3 vrodosStarWorldDirection = transpose(mat3(worldToECEFMatrix)) * rayDirection;
    vec3 vrodosMoonWorldDirection = transpose(mat3(worldToECEFMatrix)) * normalize(vrodosMoonOcclusionDirection);
    vec3 vrodosStarViewDirection = mat3(viewMatrix) * vrodosStarWorldDirection;
    vec3 vrodosMoonViewDirection = mat3(viewMatrix) * vrodosMoonWorldDirection;
    if (vrodosMoonViewDirection.z < -1e-5 && vrodosStarViewDirection.z < -1e-5) {
      vec2 vrodosStarScreenSlope = vrodosStarViewDirection.xy / -vrodosStarViewDirection.z;
      vec2 vrodosMoonScreenSlope = vrodosMoonViewDirection.xy / -vrodosMoonViewDirection.z;
      float vrodosOcclusionAngularRadius = acos(clamp(vrodosMoonOcclusionCosine, -1.0, 1.0));
      float vrodosOcclusionSlopeRadius = max(tan(vrodosOcclusionAngularRadius), 1e-6);
      if (length(vrodosStarScreenSlope - vrodosMoonScreenSlope) < vrodosOcclusionSlopeRadius) {
        discard;
      }
    }
  }
  float r = length(vCameraPosition);`,
    'StarsMaterial background fragment block did not match the expected upstream form'
  );

  source = replaceRequired(
    source,
    `        magnitudeRange: new d(new oe(-2, 8)),
        intensity: new d(r),
        ...o.uniforms`,
    `        magnitudeRange: new d(new oe(-2, 8)),
        intensity: new d(r),
        vrodosMoonOcclusionDirection: new d(new p(0, 0, 1)),
        vrodosMoonOcclusionCosine: new d(1),
        ...o.uniforms`,
    'StarsMaterial uniform construction did not match the expected upstream form'
  );

  return source;
}

export function createTakramAtmosphereMoonShaderPatchPlugin() {
  const sharedPath = path.normalize(takramAtmosphereSharedPath);
  return {
    name: 'vrodos-takram-atmosphere-moon-shader-patch',
    setup(buildContext) {
      buildContext.onLoad(
        { filter: /@takram[\\/]three-atmosphere[\\/]build[\\/]shared\.js$/ },
        async (args) => {
          if (path.normalize(args.path) !== sharedPath) {
            return null;
          }
          const source = await readFile(args.path, 'utf8');
          return {
            contents: patchTakramAtmosphereMoonSource(source),
            loader: 'js'
          };
        }
      );
    }
  };
}

function patchTakramCloudsSharedSource(source) {
  const original = `vec2 getGlobeUv(const vec3 position) {
  return getCubeSphereUv(position);
}`;
  const replacement = `vec2 getVrodosLocalHorizonUv(const vec3 position) {
  vec3 worldPosition = (ecefToWorldMatrix * vec4(position - altitudeCorrection, 1.0)).xyz;
  return worldPosition.xz / (2.0 * bottomRadius) + vec2(0.5);
}

vec2 getGlobeUv(const vec3 position) {
  #ifdef VRODOS_LOCAL_HORIZON_WEATHER_UV
  return getVrodosLocalHorizonUv(position);
  #else
  return getCubeSphereUv(position);
  #endif
}`;
  if (!source.includes(original)) {
    throw new Error(
      'Takram clouds shader patch failed: getGlobeUv() source did not match the expected upstream form'
    );
  }
  return source.replace(original, replacement);
}

export function createTakramCloudsShaderPatchPlugin() {
  const sharedPath = path.normalize(takramCloudsSharedPath);
  return {
    name: 'vrodos-takram-clouds-shader-patch',
    setup(buildContext) {
      buildContext.onLoad(
        { filter: /@takram[\\/]three-clouds[\\/]build[\\/]shared\.js$/ },
        async (args) => {
          if (path.normalize(args.path) !== sharedPath) {
            return null;
          }
          const source = await readFile(args.path, 'utf8');
          return {
            contents: patchTakramCloudsSharedSource(source),
            loader: 'js'
          };
        }
      );
    }
  };
}

function patchThreeClassicLoaderUrlSource(source, loaderName) {
  const assetDirectory = loaderName === 'DRACOLoader' ? 'draco' : 'basis';
  const upstreamDirectory = `../libs/${assetDirectory}/`;
  const marker = `const VRODOS_THREE_CLASSIC_BUNDLE_URL =
  (typeof document !== 'undefined' && document.currentScript && document.currentScript.src) ||
  (typeof location !== 'undefined' ? location.href : 'http://localhost/');

`;

  if (!source.includes(upstreamDirectory) || !source.includes('import.meta.url')) {
    throw new Error(
      `${loaderName} classic-bundle URL patch failed: expected r185 import.meta URL defaults were not found`
    );
  }

  return marker + source
    .replaceAll(upstreamDirectory, `./${assetDirectory}/`)
    .replaceAll('import.meta.url', 'VRODOS_THREE_CLASSIC_BUNDLE_URL');
}

// Only the editor worker needs these changes. Preserve the library's exact
// split decisions and packed format, including pathological one-triangle leaves.
export function createEditorBvhMemoryPlugin() {
  return {
    name: 'vrodos-editor-bvh-memory',
    setup(build) {
      build.onLoad({ filter: /three-mesh-bvh[\\/]src[\\/]core[\\/]build[\\/]buildTree\.js$/ }, async ({ path }) => {
        const source = await readFile(path, 'utf8');
        const start = source.indexOf('const buffer = new BufferConstructor( BYTES_PER_NODE');
        const end = source.indexOf('let nodeCount = 0;', start);
        const next = 'const nodeIndex = nodeCount ++;';
        if (start < 0 || end < 0 || !source.includes(next)) throw new Error('Missing editor BVH node allocation');
        // Start with room for two nodes per half-full leaf. Grow on demand
        // instead of reserving two nodes per triangle on every build.
        const allocation = `
          const limit = Math.max(1, 2 * Math.ceil(count) - 1);
          let capacity = Math.min(limit, Math.max(64, Math.ceil(4 * count / targetLeafSize)));
          let buffer, float32Array, uint32Array, uint16Array;
          function allocate() {
            const previous = uint32Array;
            buffer = new BufferConstructor(BYTES_PER_NODE * capacity);
            float32Array = new Float32Array(buffer);
            uint32Array = new Uint32Array(buffer);
            uint16Array = new Uint16Array(buffer);
            if (previous) uint32Array.set(previous);
          }
          allocate();
        `;
        return { contents: (source.slice(0, start) + allocation + source.slice(end)).replace(next, `
          if (nodeCount === capacity) {
            capacity = Math.min(limit, capacity * 2);
            allocate();
          }
          ${next}`) };
      });
      build.onLoad({ filter: /workers[\\/]generateMeshBVH\.worker\.js$/ }, async ({ path }) => {
        const source = await readFile(path, 'utf8');
        const marker = 'let toTransfer = [ position.buffer, ...serialized.roots ];';
        if (!source.includes(marker)) throw new Error('Missing editor BVH transfer list');
        // Indirect builds leave caller-owned arrays untouched. Return only tree data.
        return { contents: source.replace(marker, `
          if (options.indirect && !options.transferBuffers) {
            serialized.index = null;
            self.postMessage({ serialized, progress: 1 }, [...serialized.roots, serialized.indirectBuffer.buffer]);
            return;
          }
          ${marker}`) };
      });
    }
  };
}

// Only the classic editor bundle uses these r185 internals. Fail the build
// on upstream changes instead of silently publishing a mismatched renderer.
function patchEditorThree(source, marker, replacement) {
  if (!source.includes(marker)) throw new Error('Missing Three r185 editor hook: ' + marker);
  return source.replace(marker, replacement);
}

export function createThreeClassicPatchPlugin() {
  return {
    name: 'vrodos-three-classic-patch',
    setup(buildContext) {
      buildContext.onLoad({ filter: /three[\\/]build[\\/]three\.module\.js$/ }, async ({ path }) => {
        // Use Three's own version cache and geometry disposal listener. Index
        // binding belongs to the active VAO, so first leave the last draw's VAO.
        let source = await readFile(path, 'utf8');
        // Share Three's type inference, upload callback and version metadata
        // between normal uploads and completed editor transfers.
        const upload = 'gl.bufferData( bufferType, array, usage );';
        source = patchEditorThree(source, upload, `${upload}
          return describeBuffer(attribute, buffer, size);
        }
        function describeBuffer(attribute, buffer, size) {
          const array = attribute.array;`);
        const methods = 'get: get,\n\t\tremove: remove,\n\t\tupdate: update\n';
        source = patchEditorThree(source.replaceAll('\r\n', '\n'), methods, `
          adopt(attribute, buffer) { buffers.set(attribute, describeBuffer(attribute, buffer, attribute.array.byteLength)); },
          ${methods}`);
        const marker = 'this.initTexture = function ( texture ) {';
        return { contents: patchEditorThree(source, marker, `
          this.vrodosInitAttribute = function (geometry, attribute, stage) {
            const index = attribute === geometry.index;
            const target = index ? _gl.ELEMENT_ARRAY_BUFFER : _gl.ARRAY_BUFFER;
            if (stage && !attributes.get(attribute)) {
              const cache = attributes;
              return stage(attribute, _gl, target, buffer => {
                if (cache !== attributes || cache.get(attribute)) return false;
                if (index) bindingStates.reset();
                _gl.bindBuffer(target, buffer);
                return true;
              }, buffer => {
                geometries.get(null, geometry);
                cache.adopt(attribute, buffer);
              });
            }
            geometries.get(null, geometry);
            if (index) bindingStates.reset();
            attributes.update(attribute, target);
          };
          ${marker}`) };
      });
      buildContext.onLoad({ filter: /three[\\/]examples[\\/]jsm[\\/]loaders[\\/]GLTFLoader\.js$/ }, async ({ path }) => {
        // Slice individual views directly out of the bounded BIN chunk. Keep
        // whole-buffer requests (e.g. Meshopt) returning an ArrayBuffer.
        const source = await readFile(path, 'utf8');
        const lazyBin = patchEditorThree(source, 'this.body = data.slice( byteOffset, byteOffset + chunkLength );', `
          this.binView = new Uint8Array(data, byteOffset, chunkLength);
          Object.defineProperty(this, 'body', { get() {
            if (this.binView.byteOffset) this.binView = this.binView.slice();
            return this.binView.buffer;
          } });`);
        const marker = 'const bufferViewDef = this.json.bufferViews[ bufferViewIndex ];';
        return { contents: patchEditorThree(lazyBin, marker, `${marker}
          const bin = this.extensions[EXTENSIONS.KHR_BINARY_GLTF]?.binView;
          if (bin && bufferViewDef.buffer === 0 && this.json.buffers[0].uri === undefined && !this.json.buffers[0].type) {
            const offset = bufferViewDef.byteOffset || 0;
            return Promise.resolve(bin.slice(offset, offset + bufferViewDef.byteLength).buffer);
          }`) };
      });
      buildContext.onLoad(
        { filter: /three[\\/]examples[\\/]jsm[\\/]loaders[\\/](?:DRACOLoader|KTX2Loader)\.js$/ },
        async (args) => {
          const loaderName = path.basename(args.path, '.js');
          const source = await readFile(args.path, 'utf8');
          return {
            contents: patchThreeClassicLoaderUrlSource(source, loaderName),
            loader: 'js'
          };
        }
      );
    }
  };
}

export async function rewriteTakramCloudBundleAssetDefaults(bundlePath) {
  const source = await readFile(bundlePath, 'utf8');
  const replacements = [
    [
      /`https:\/\/media\.githubusercontent\.com\/media\/takram-design-engineering\/three-geospatial\/\$\{[^}]+\}\/packages\/core\/assets\/stbn\.bin`/g,
      "'assets/vendor/takram-clouds/stbn.bin'"
    ],
    [
      /`https:\/\/media\.githubusercontent\.com\/media\/takram-design-engineering\/three-geospatial\/\$\{[^}]+\}\/packages\/clouds\/assets\/local_weather\.png`/g,
      "'assets/vendor/takram-clouds/local_weather.png'"
    ],
    [
      /`https:\/\/media\.githubusercontent\.com\/media\/takram-design-engineering\/three-geospatial\/\$\{[^}]+\}\/packages\/clouds\/assets\/shape\.bin`/g,
      "'assets/vendor/takram-clouds/shape.bin'"
    ],
    [
      /`https:\/\/media\.githubusercontent\.com\/media\/takram-design-engineering\/three-geospatial\/\$\{[^}]+\}\/packages\/clouds\/assets\/shape_detail\.bin`/g,
      "'assets/vendor/takram-clouds/shape_detail.bin'"
    ],
    [
      /`https:\/\/media\.githubusercontent\.com\/media\/takram-design-engineering\/three-geospatial\/\$\{[^}]+\}\/packages\/clouds\/assets\/turbulence\.png`/g,
      "'assets/vendor/takram-clouds/turbulence.png'"
    ]
  ];
  const rewritten = replacements.reduce(
    (value, [pattern, replacement]) => value.replace(pattern, replacement),
    source
  );

  if (!rewritten.includes('VRODOS_LOCAL_HORIZON_WEATHER_UV')) {
    throw new Error(
      'Takram clouds bundle patch failed: VRODOS_LOCAL_HORIZON_WEATHER_UV define is missing from generated bundle'
    );
  }
  if (rewritten !== source) {
    await writeFile(bundlePath, rewritten, 'utf8');
  }
}

// Upstream AO shaders contain whitespace-only lines and mixed indentation inside
// GLSL template strings. Normalize only these two modules for reproducible diffs.
export function createThreeAoShaderWhitespacePlugin() {
  return {
    name: 'vrodos-three-ao-shader-whitespace',
    setup(context) {
      context.onLoad({ filter: /[\\/]shaders[\\/](?:GTAO|PoissonDenoise)Shader\.js$/ }, async ({ path: sourcePath }) => ({
        contents: (await readFile(sourcePath, 'utf8'))
          .replace(/^[ \t]+$/gm, '')
          .replace(/^[ \t]+/gm, indent => indent.replace(/\t/g, '  ')),
        loader: 'js'
      }));
    }
  };
}
