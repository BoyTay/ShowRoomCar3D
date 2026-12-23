import {
  Color,
  CustomBlending,
  DoubleSide,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  type Texture,
} from "three";

export const DEPTH = 24;
/** Half the building's width. */
export const HALF = 18;
const GOLD = 0xffb950;

/** Values the shaders share; the walk changes them. */
export function createUniforms() {
  return {
    /** Seconds; stands still for reduced motion. */
    t: { value: 0 },
    inside: { value: 0.55 },
    door: { value: 0 },
    run: { value: 0 },
    dusk: { value: 1 },
    /** How much further away than planned the camera stands (narrow screens). */
    far: { value: 0 },
    /** The night around the building, for the glass to mirror. */
    env: { value: null as Texture | null },
  };
}
export type Uniforms = ReturnType<typeof createUniforms>;

const TONE = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;

/** World position in `w`, for single meshes and for instanced ones. */
const WORLD_VERTEX = /* glsl */ `
  varying vec3 w;
  void main() {
    vec4 q = vec4(position, 1.);
    #ifdef USE_INSTANCING
      q = instanceMatrix * q;
    #endif
    vec4 p = modelMatrix * q;
    w = p.xyz;
    gl_Position = projectionMatrix * viewMatrix * p;
  }`;

const NOISE = /* glsl */ `
  float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(h(i), h(i + vec2(1, 0)), f.x),
               mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
  }`;

export function createMaterials(u: Uniforms) {
  const metal = new MeshStandardMaterial({
    color: 0x0c0d10,
    roughness: 0.42,
    metalness: 0.75,
  });
  const dark = new MeshStandardMaterial({ color: 0x15171c, roughness: 0.8 });
  const stone = new MeshStandardMaterial({
    color: 0x3c3d41,
    roughness: 0.42,
    metalness: 0.1,
  });
  const fin = new MeshStandardMaterial({
    color: 0x2b2824,
    roughness: 0.45,
    metalness: 0.7,
  });
  const brass = new MeshStandardMaterial({
    color: 0xd7b26a,
    roughness: 0.25,
    metalness: 1,
  });
  const glass = new MeshStandardMaterial({
    color: 0x9fb6c8,
    roughness: 0.08,
    metalness: 0.9,
    transparent: true,
    opacity: 0.07,
    depthWrite: false,
    side: DoubleSide,
  });
  const lamp = new MeshBasicMaterial({
    color: new Color(0xfff0d6).multiplyScalar(2.2),
    fog: false,
  });
  const gold = { value: new Color(GOLD) };

  // The front: every pane mirrors the night a little differently, as real
  // glass does, more so at a flat angle.
  const front = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    uniforms: { env: u.env, dusk: u.dusk },
    vertexShader: WORLD_VERTEX,
    fragmentShader: /* glsl */ `
      uniform samplerCube env;
      uniform float dusk;
      varying vec3 w;
      float h(float x) { return fract(sin(x * 91.7) * 4375.8); }
      void main() {
        vec3 v = normalize(w - cameraPosition);
        float id = floor(w.x / 3. + .01) + floor(w.y / 4.6) * 17.;
        vec3 n = normalize(vec3((h(id) - .5) * .035, (h(id + 7.) - .5) * .03, 1.));
        if (v.z > 0.) n = -n;
        vec3 q = reflect(v, n);
        float c = clamp(-dot(v, n), 0., 1.), F = .05 + .95 * pow(1. - c, 4.);
        vec3 e = textureCube(env, vec3(-q.x, q.y, q.z)).rgb;
        e = mix(e, vec3(.012, .014, .018), smoothstep(.02, -.1, q.y));
        float indoors = v.z > 0. ? .35 : 1.;
        float sheen = smoothstep(0., 1., w.y / 9.1) * .012;
        gl_FragColor = vec4(
          (e * (1.15 + F * 2.6) + vec3(.55, .7, 1.) * sheen) * indoors * mix(.7, 1., dusk),
          (.07 + F * .5) * indoors);
        ${TONE}
      }`,
  });

  // LED lines: a slow gleam runs along them.
  const led = new ShaderMaterial({
    uniforms: { t: u.t, c: gold },
    vertexShader: WORLD_VERTEX,
    fragmentShader: /* glsl */ `
      uniform float t;
      uniform vec3 c;
      varying vec3 w;
      void main() {
        float s = abs(w.x) + w.y * .6 - w.z * .35;
        float gleam = pow(.5 + .5 * sin(s * .32 - t * 1.1), 10.);
        gl_FragColor = vec4(c * (1.5 + gleam * 1.7), 1.);
        ${TONE}
      }`,
  });

  // LED in the paving: runs to the door, all lit once the visitor walks.
  const path = new ShaderMaterial({
    uniforms: { t: u.t, run: u.run, c: gold },
    vertexShader: WORLD_VERTEX,
    fragmentShader: /* glsl */ `
      uniform float t, run;
      uniform vec3 c;
      varying vec3 w;
      void main() {
        float p = pow(.5 + .5 * sin(w.z * .42 + t * 1.5), 8.);
        float go = smoothstep(0., 4., run * 34. - (28. - w.z));
        gl_FragColor = vec4(c * (1. + p * 1.1 + go * 1.8), 1.);
        ${TONE}
      }`,
  });

  return { metal, dark, stone, fin, brass, glass, lamp, front, led, path };
}
export type Materials = ReturnType<typeof createMaterials>;

/** Mist drifting through `uv`; `strength` 0 to 1. */
export function mistMaterial(u: Uniforms, strength: number, speed: number) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { t: u.t, k: { value: strength }, sp: { value: speed } },
    vertexShader: /* glsl */ `
      varying vec2 q;
      void main() {
        q = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: /* glsl */ `
      uniform float t, k, sp;
      varying vec2 q;
      ${NOISE}
      void main() {
        vec2 p = vec2(q.x * 7. + t * sp, q.y * 1.8);
        float a = n(p) * .6 + n(p * 2.3 + t * sp * .6) * .4;
        a = smoothstep(.28, .85, a)
          * smoothstep(0., .35, q.y) * smoothstep(1., .45, q.y)
          * smoothstep(0., .12, q.x) * smoothstep(1., .88, q.x);
        gl_FragColor = vec4(.33, .4, .52, a * k);
        ${TONE}
      }`,
  });
}

/**
 * The floor as a shader for three's Reflector: wet stone outside, polished
 * stone inside, both with a real reflection, blurred by `samples` taps. Fewer
 * taps need less `blur` (0 to 1), or the picture turns grainy.
 */
export function groundShader(samples: number, blur: number) {
  return {
    name: "Ground",
    // Reflector fills these three; the shared ones are put in afterwards.
    uniforms: {
      color: { value: null },
      tDiffuse: { value: null },
      textureMatrix: { value: null },
      t: { value: 0 },
      run: { value: 0 },
      inside: { value: 0 },
      door: { value: 0 },
      far: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform mat4 textureMatrix;
      varying vec4 vUv;
      varying vec3 w;
      void main() {
        vUv = textureMatrix * vec4(position, 1.);
        vec4 p = modelMatrix * vec4(position, 1.);
        w = p.xyz;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform float inside, door, far, t, run;
      varying vec4 vUv;
      varying vec3 w;
      ${NOISE}
      void main() {
        vec2 uv = vUv.xy / vUv.w;
        float d = length(cameraPosition - w);
        vec3 v = (cameraPosition - w) / d;
        bool room = w.z < 0. && w.z > -${DEPTH}. && abs(w.x) < ${HALF}.;
        // Slabs, with joints that fade before they flicker.
        vec2 g = w.xz / (room ? 2.4 : 1.5);
        vec2 f = abs(fract(g) - .5);
        float aa = fwidth(g.x) + fwidth(g.y);
        float line = smoothstep(.492 - aa, .496, max(f.x, f.y)) * clamp(1. - d / 45., 0., 1.);
        float tile = h(floor(g));
        float wet = smoothstep(.25, .75, n(w.xz * .35) + n(w.xz * 1.7) * .25);
        // The mirror image, blurred with distance and roughness.
        float rough = room ? .0035 : mix(.012, .004, wet) + tile * .003;
        vec3 r = vec3(0.);
        float a = h(gl_FragCoord.xy) * 6.28;
        for (int i = 0; i < ${samples}; i++) {
          float k = (float(i) + .5) / ${samples}.;
          float q = a + float(i) * 2.4;
          r += texture2D(tDiffuse, uv + vec2(cos(q) * .35, sin(q) * 1.6)
            * sqrt(k) * rough * ${blur.toFixed(2)} * (1. + 4. / d)).rgb;
        }
        r /= ${samples}.;
        float fr = pow(1. - max(v.y, 0.), 4.);
        vec3 c;
        if (room) {
          vec3 base = vec3(.062, .059, .056) * (1. + tile * .12)
            * (.35 + inside) * (1. - .35 * smoothstep(8., 18., abs(w.x)));
          c = base + r * mix(.24, .7, fr);
        } else {
          vec3 base = vec3(.014, .016, .02) * (.8 + tile * .5);
          float s = max(w.z, 0.);
          // Light falling out through the front, with the frame's shadows.
          float spill = exp(-s * .13) * (1. - smoothstep(13., 24., abs(w.x)));
          float xg = w.x * 9. / (s + 9.), soft = .05 + s * .022;
          float bar = 1. - .5 * smoothstep(.1 + soft, 0., abs(abs(fract(xg / 3. + .5) - .5) * 3.));
          bar *= 1. - .85 * smoothstep(.42 + soft * 1.6, .2, abs(abs(xg) - 5.4));
          bar *= 1. - .85 * smoothstep(.42 + soft * 1.6, .2, abs(abs(xg) - 17.5));
          base += vec3(.15, .112, .066) * spill * bar * (.35 + inside * .5);
          // Glow of the LED lines in the paving.
          float lp = pow(.5 + .5 * sin(w.z * .42 + t * 1.5), 8.);
          float go = smoothstep(0., 4., run * 34. - (28. - w.z));
          float on = smoothstep(2.9, 3.4, w.z) * smoothstep(28.2, 27.4, w.z);
          float dx = abs(abs(w.x) - 2.55);
          base += vec3(1., .62, .26) * on
            * (exp(-dx * 4.5) * .12 + exp(-dx * 1.2) * .02) * (.6 + lp * 1.1 + go * 1.6);
          // The open door.
          base += vec3(.42, .32, .19) * door * exp(-s * .17)
            * smoothstep(1.7 + s * .28, .6, abs(w.x));
          c = base + r * mix(.1, .78, fr) * mix(.45, 1., wet);
        }
        c *= 1. - line * .55;
        c = mix(c, vec3(.0035, .0045, .0085), smoothstep(38. + far, 92. + far, d));
        gl_FragColor = vec4(c, 1.);
        ${TONE}
      }`,
  };
}
