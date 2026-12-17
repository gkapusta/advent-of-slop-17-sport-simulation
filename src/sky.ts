import * as T from 'three';
import { texture, random } from './geometry';
export function bay() {
  const map = texture(4096, 1792, (c) => {
    const R = random(218);
    function polygon(fill: string, ...p: number[]) {
      c.fillStyle = fill;
      c.beginPath();
      c.moveTo(p[0]!, p[1]!);
      for (let i = 2; i < p.length; i += 2) c.lineTo(p[i]!, p[i + 1]!);
      c.closePath();
      c.fill();
    }
    function gradient(y: number, end: number, stops: string[]) {
      const g = c.createLinearGradient(0, y, 0, end);
      stops.forEach((v, i) => g.addColorStop(i / (stops.length - 1), v));
      c.fillStyle = g;
      c.fillRect(0, y, 4096, end - y);
    }
    gradient(0, 420, ['#074d90', '#0752a2']);
    gradient(420, 902, ['#0752a2', '#0c74c8', '#349de5', '#aadef6', '#fff0d4']);
    for (let i = 0; i < 80; i++) {
      const x = R() * 4100,
        y = 350 + R() * 498,
        w = R() * 232 + 45;
      for (let j = 0; j < 20; j++) {
        const dx = (R() - 0.5) * w;
        c.fillStyle = 'rgba(255,253,237,' + (0.03 + R() * 0.115) + ')';
        // Clouds can straddle the join of the panoramic texture.
        const cloud = new Path2D();
        cloud.ellipse(
          x + dx,
          y - R() * (w * 0.16 - Math.abs(dx) * 0.24),
          R() * w * 0.36 + 12,
          R() * w * 0.063 + 1,
          -0.034,
          0,
          Math.PI * 2,
        );
        c.fill(cloud);
        if (x + dx < 120 || x + dx > 3976) {
          c.save();
          c.translate(x + dx < 120 ? 4096 : -4096, 0);
          c.fill(cloud);
          c.restore();
        }
      }
    }
    gradient(900, 1792, ['#5fa9c6', '#057ca7', '#009ab3', '#31bac3', '#157d95']);
    for (let i = 0; i < 12500; i++) {
      c.fillStyle = R() > 0.6 ? '#f1ffff55' : '#046f9224';
      const y = R() * 750;
      c.fillRect(R() * 4096, 902 + y, (0.3 + R()) * (y * 0.08 + 3), R() * 1.65 + 0.24);
    }
    function headland(left: number, right: number, water: number, height: number, shade: number) {
      const steps = 64;
      const edge = (t: number) =>
        height *
        Math.pow(Math.sin(Math.PI * t), 0.55) *
        (0.75 + 0.16 * Math.sin(10 * t) + 0.07 * Math.cos(32 * t) + 0.027 * Math.sin(t * 84) + R() * 0.034);
      const cols = [
        ['#a7bed0', '#a4bbcc', '#92aec3', '#b0c5d0'],
        ['#7499ad', '#7794a1', '#648da6', '#a2b0b0'],
        ['#607d83', '#acaaa0', '#788e91', '#c9baa1'],
        ['#4d6c61', '#c3ad8b', '#878471', '#e9cea1'],
      ][shade]!;
      let h = 0,
        base = left;
      for (let i = 1; i <= steps; i++) {
        const x = left + ((right - left) * i) / steps,
          prev = left + ((right - left) * (i - 1)) / steps;
        const v = edge(i / steps),
          next = x + Math.sin(i * 0.21) * v * 0.08;
        const y = water - h,
          z = water - v;
        const shadeId = Math.sin(i * 0.67) + Math.sin(i * 0.31) + R() * 0.75;
        const foot = water - 0.09 * h;
        polygon(cols[2]!, prev, y, x, z, next, water, base, water);
        polygon(cols[shadeId < 0 ? 2 : shadeId < 1 ? 1 : 3]!, prev, y, x, z, next, water - v * 0.17, base, foot);
        polygon(cols[1]!, prev, y, x, z, next, water - v * (0.45 + R() * 0.5));
        if (R() > 0.5) polygon(cols[3]!, prev, y, x, z, base, water - h * (0.3 + R() * 0.65));
        polygon(cols[0]!, prev, y - 2, x, z - 2, x, z + v * (0.18 + R() * 0.11), prev, y + h * 0.22);
        polygon(cols[0]!, base, water, base, foot - 3, next, water - v * 0.15, next, water);
        c.fillStyle = '#cef7f58a';
        c.fillRect(base, water, Math.max(0, next - base), 1 + R() * 3);
        base = next;
        h = v;
      }
    }
    headland(320, 1320, 905, 105, 0);
    headland(1380, 2700, 912, 156, 1);
    headland(1160, 1295, 929, 51, 2);
    headland(1510, 2240, 948, 140, 2);
    headland(1680, 2260, 1008, 198, 3);
    headland(1960, 3210, 1020, 335, 2);
    headland(20, 924, 978, 266, 2);
    for (const [x, y, size] of [
      [1210, 975, 22],
      [1360, 974, 27],
      [1490, 1012, 49],
      [1580, 1074, 19],
      [1780, 1150, 38],
      [808, 1090, 24],
      [909, 1010, 15],
    ] as const) {
      polygon('#fff7e2', x, y, x + size * 0.36, y, x, y - size);
      polygon('#faf7ed', x - 2, y - size * 0.8, x - 2, y, x - size * 0.39, y);
      polygon(
        '#f9faf3',
        x - size * 0.58,
        y + 2,
        x + size * 0.55,
        y + 2,
        x + size * 0.35,
        y + size * 0.21,
        x - size * 0.38,
        y + size * 0.21,
      );
      c.fillStyle = '#d5fbffe6';
      c.fillRect(x - size * 0.55, y + size * 0.21, size * 1.5, 2);
    }
  });
  // Place the longitude seam behind the active view to keep texture
  // derivatives continuous when looking back across the bay.
  map.wrapS = T.RepeatWrapping;
  const mat = new T.ShaderMaterial({
    uniforms: { image: { value: map }, rise: { value: 0 }, rear: { value: false } },
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D image;uniform float rise;uniform bool rear;varying vec3 dir;
  void main(){vec3 v=normalize(dir);float yaw=rear ? atan(-v.x,v.z)+3.14159265 : atan(v.x,-v.z);
  float y=asin(v.y);float u=0.49+yaw/6.2831853+.049*sin(yaw);float t=0.497+y*.46/(1.+rise*smoothstep(-.02,.16,-y));
  gl_FragColor=texture2D(image,vec2(u,t));
  #include <colorspace_fragment>
  }`,
  });
  const sky = new T.Mesh(new T.SphereGeometry(425, 48, 32), mat);
  sky.renderOrder = -2;
  return sky;
}
