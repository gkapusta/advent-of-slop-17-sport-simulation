import * as T from 'three';
import { point, V } from './geometry';
import { grade, clamp, type Race } from './race';
import { landscape } from './land';
import { bay } from './sky';
import { cyclists } from './riders';

export function world() {
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(49, 1, 0.05, 490);
  const canvas = renderer.domElement;
  canvas.id = 'course';
  document.body.prepend(canvas);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  scene.fog = new T.FogExp2(0xc8dae1, 0.007);
  const sun = new T.DirectionalLight(0xfff1db, 2.35);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 0.5, far: 105 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.012;
  sun.shadow.bias = -0.0002;
  sun.shadow.radius = 0.85;
  const sky = bay();
  scene.add(sky, sun, sun.target, new T.HemisphereLight(0xfffcfa, 0xb5b0b5, 1.62));
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const terrain = landscape(scene),
    pack = cyclists(scene);
  function size() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65, 2050 / innerWidth));
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  size();
  function draw(race: Race, view: number | 'rear') {
    const { s, x } = race.me;
    terrain(s);
    const helmetTop = pack(race, view);
    const portrait = camera.aspect < 0.91;
    if (view === 'rear') {
      // Look back over the left shoulder, turning slightly in towards the
      // road centre at the edges. Keep the horizon level through bike lean.
      const eye = point(s + clamp(1.05 / camera.aspect, 0.92, 2.45), x - 0.16, 1.62);
      camera.position.copy(eye);
      camera.fov = portrait ? 91 : 68;
      camera.lookAt(point(s - 5, x * 0.66 + (portrait ? 0.36 : 0), 0.86));
    } else {
      const short = clamp((870 - innerHeight) / 265, 0, 1);
      const away = view === 2 ? 10 : view === 1 ? -0.36 : portrait ? 5.55 : 5.22 + short * 0.44;
      const h = view === 2 ? 7.3 : view === 1 ? 1.46 : 1.88;
      const eye = point(s - away, x, h);
      const forward = point(s + 2)
        .sub(point(s - 2))
        .normalize();
      // Let the rider move a little across the frame when changing line.
      if (view !== 2)
        eye.copy(point(s, view === 0 ? x * (portrait ? 0.89 : 0.75) : x, h)).addScaledVector(forward, -away);
      camera.position.copy(eye);
      const feel = reducedMotion.matches || view === 2 ? 0 : clamp((race.me.v - 8.6) * 0.8, -3.5, 4);
      camera.fov = (view === 2 ? 53 : view === 1 ? 65 : portrait ? 56 : 48) + feel;
      const angle =
        grade(s) -
        (view === 2 ? 0.408 : view === 1 ? 0.108 : portrait ? 0.16 + short * 0.08 : 0.142 + short * 0.055);
      const aim = eye.clone().add(forward.clone().setY(angle).multiplyScalar(5));
      if (view === 2) aim.copy(point(s + 6, x * 0.4, 0));
      camera.lookAt(aim);
    }
    camera.updateProjectionMatrix();
    sky.material.uniforms.rear!.value = view === 'rear';
    sky.position.copy(camera.position);
    sky.material.uniforms.rise!.value = clamp(camera.position.y / 135, 0, 1.55);
    sun.target.position.copy(point(s + (view === 'rear' ? -8 : 8)));
    sun.position.copy(sun.target.position).add(new V(-32, 41, -16));
    renderer.render(scene, camera);
    // Project the animated helmet after the camera matrices have been updated.
    return helmetTop?.project(camera);
  }
  return { draw, size };
}
