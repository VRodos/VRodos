import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { BackSide, Mesh, RepeatWrapping, ShaderMaterial, SphereGeometry } from 'three';

// Project directions directly, without view translation or an intermediate cubemap.
// The same shader runs for both eyes and for the scene editor.
function createSky(texture) {
  texture.wrapS = RepeatWrapping;
  const geometry = new SphereGeometry(1, 48, 24);
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: { panorama: { value: texture }, exposure: { value: 1 } },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        vec3 view = mat3(modelViewMatrix) * position;
        gl_Position = (projectionMatrix * vec4(view, 1.0)).xyww;
      }`,
    fragmentShader: `
      #include <common>
      varying vec3 direction;
      uniform sampler2D panorama;
      uniform float exposure;
      void main() {
        vec2 st = equirectUv(normalize(direction));
        gl_FragColor = vec4(texture2D(panorama, st).rgb * exposure, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'VRodos HDRI sky';
  mesh.frustumCulled = false;
  mesh.renderOrder = -10000;
  mesh.raycast = () => {};
  mesh.vrodos_internal_helper = true;
  return {
    mesh,
    update(settings) {
      mesh.rotation.y = Number(settings.hdriRotation) * Math.PI / 180;
      material.uniforms.exposure.value = 2 ** Number(settings.hdriExposure);
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
      texture.dispose();
    }
  };
}

window.VRODOS_HDRI = { EXRLoader, createSky };
