import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
const { PI, sin, cos, abs, sign } = Math,
  tau = 2 * PI;
const canvas = document.querySelector("#car"),
  viewer = canvas.parentNode;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(28, 1, 0.05, 90);
const renderer = new T.WebGLRenderer({
  canvas,
  alpha: true,
  antialias: true,
  powerPreference: "low-power",
});
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.14;
const vehicle = new T.Group();
scene.add(vehicle);
function texture(w, h, paint) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  paint(el.getContext("2d"), w, h);
  const t = new T.CanvasTexture(el);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
// Long softboxes reflected in the clear coat give the bodywork its contour.
const studio = texture(1024, 512, (c, w, h) => {
  const grad = c.createLinearGradient(0, 0, 0, h);
  ["#858da3", "#171926", "#383844", "#16131a", "#111116"].forEach((v, i) =>
    grad.addColorStop(i / 4, v),
  );
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);
  for (const [x, y, a, b, col] of [
    [0, 112, 360, 32, "#fff"],
    [387, 77, 413, 40, "#fff"],
    [850, 135, 175, 12, "#fff"],
    [20, 214, 400, 8, "#eee"],
    [640, 202, 345, 6, "#ffdace"],
    [768, 155, 30, 106, "#fff"],
    [443, 165, 91, 86, "#fb2b13"],
    [182, 158, 43, 66, "#fcefe6"],
  ]) {
    c.fillStyle = col;
    c.fillRect(x, y, a, b);
  }
});
studio.mapping = T.EquirectangularReflectionMapping;
scene.environment = studio;
scene.environmentIntensity = 1.32;
const paint = (color, metalness = 0.3, roughness = 0.32) =>
  new T.MeshStandardMaterial({
    color,
    metalness,
    roughness,
    side: T.DoubleSide,
  });
const red = new T.MeshPhysicalMaterial({
  color: 0xe40713,
  metalness: 0.46,
  roughness: 0.24,
  clearcoat: 0.86,
  clearcoatRoughness: 0.15,
  side: T.DoubleSide,
});
const scarlet = paint(0xff1018, 0.3, 0.24),
  carbon = paint(0x17191e, 0.54, 0.37),
  black = paint(0x08090b, 0.18, 0.59),
  rubber = paint(0x151519, 0.06, 0.64);
const silver = paint(0x82848c, 0.85, 0.23),
  cream = paint(0xf9eee0, 0.1, 0.32),
  rim = paint(0x33363b, 0.75, 0.29),
  gold = paint(0xc89532, 0.5, 0.35);
const vector = (p) => new T.Vector3(...p);
function add(geo, mat, x = 0, y = 0, z = 0, parent = vehicle) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function box(x, y, z, l, h, w, m, r = 0) {
  return add(
    r ? new RoundedBoxGeometry(l, h, w, 2, r) : new T.BoxGeometry(l, h, w),
    m,
    x,
    y,
    z,
  );
}
function oval(x, y, z, l, h, w, m) {
  const o = add(new T.SphereGeometry(1, 32, 18), m, x, y, z);
  o.scale.set(l, h, w);
  return o;
}
function tube(points, r, m, straight = false) {
  const path = straight
    ? new T.LineCurve3(...points.map(vector))
    : new T.CatmullRomCurve3(points.map(vector));
  return add(
    new T.TubeGeometry(
      path,
      straight ? 1 : Math.max(20, points.length * 5),
      r,
      8,
      false,
    ),
    m,
  );
}
const bar = (a, b, r, m = carbon) => tube([a, b], r, m, true);
function surface(points, indices, m) {
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return add(geo, m);
}
// Each section sets longitudinal position, bottom, top, half-width and lateral offset.
function loft(rows, m, power = 0.62) {
  const xyz = [],
    idx = [],
    n = 48;
  const pow = (a) => sign(a) * abs(a) ** power;
  for (let i = 0; i < rows.length; i++) {
    const [x, lo, hi, w, z = 0] = rows[i];
    for (let j = 0; j < n; j++) {
      const a = (j * tau) / n;
      xyz.push(
        x,
        (hi + lo) / 2 + ((hi - lo) / 2) * pow(cos(a)),
        z + w * pow(sin(a)),
      );
      const k = i * n + j,
        q = i * n + ((j + 1) % n);
      if (i) idx.push(k - n, q - n, k, k, q - n, q);
    }
  }
  const end = (rows.length - 1) * n;
  for (let j = 1; j < n - 1; j++)
    idx.push(0, j + 1, j, end, end + j, end + j + 1);
  return surface(xyz, idx, m);
}
function fin(points, z, thickness, m) {
  const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
  return add(
    new T.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.004,
      bevelThickness: 0.004,
    }),
    m,
    0,
    0,
    z - thickness / 2,
  );
}
function decal(
  txt,
  x,
  y,
  z,
  w,
  h,
  rx,
  ry,
  rz,
  col = "#fff",
  font = "italic 900 126px Arial",
) {
  const tex = texture(512, 160, (c, W, H) => {
    c.font = font;
    c.fillStyle = col;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.save();
    c.translate(W / 2, H / 2 + 4);
    c.scale(480 / c.measureText(txt).width, 1);
    c.fillText(txt, 0, 0);
    c.restore();
  });
  const mesh = add(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
    x,
    y,
    z,
  );
  mesh.rotation.set(rx, ry, rz);
  return mesh;
}
function cylinder(x, y, z, r, w, m) {
  const wheel = add(new T.CylinderGeometry(r, r, w, 64), m, x, y, z);
  wheel.rotation.x = PI / 2;
  return wheel;
}
function ring(x, y, z, r, t, m) {
  return add(new T.TorusGeometry(r, t, 8, 80), m, x, y, z);
}
const tyrePrint = texture(512, 512, (c) => {
  c.translate(256, 256);
  c.strokeStyle = "#ffd539";
  c.lineWidth = 5;
  for (const r of [178, 228]) {
    c.beginPath();
    c.arc(0, 0, r, 0, tau);
    c.stroke();
  }
  c.fillStyle = "#ffdf47";
  c.textAlign = "center";
  c.font = "italic 900 37px Arial";
  for (const [text, angle] of [
    ["V E L O C E", 0],
    ["P • 0 8", PI],
  ]) {
    c.save();
    c.rotate(angle - (text.length - 1) * 0.054);
    for (const l of text) {
      c.fillText(l, 0, -189);
      c.rotate(0.108);
    }
    c.restore();
  }
});
const tireMat = new T.MeshBasicMaterial({
  map: tyrePrint,
  transparent: true,
  depthWrite: false,
  toneMapped: false,
});
function wheel(x, z, w, s) {
  const y = 0.363;
  const profile = [
    [0.212, -0.5],
    [0.31, -0.5],
    [0.338, -0.484],
    [0.352, -0.45],
    [0.36, -0.38],
    [0.363, -0.25],
    [0.363, 0.25],
    [0.36, 0.38],
    [0.352, 0.45],
    [0.338, 0.484],
    [0.31, 0.5],
    [0.212, 0.5],
    [0.212, -0.5],
  ];
  add(
    new T.LatheGeometry(
      profile.map(([r, d]) => new T.Vector2(r, w * d)),
      80,
    ),
    rubber,
    x,
    y,
    z,
  ).rotation.x = PI / 2;
  for (const a of [-1, 1]) {
    const out = z + a * w * 0.502;
    const side = add(new T.PlaneGeometry(0.72, 0.72), tireMat, x, y, out);
    if (a < 0) side.rotation.y = PI;
    ring(x, y, out, 0.221, 0.008, rim);
    ring(x, y, out, 0.328, 0.002, black);
    cylinder(x, y, out - a * 0.01, 0.212, 0.016, carbon);
    ring(x, y, out, 0.184, 0.008, black);
    ring(x, y, out, 0.145, 0.003, rim);
    for (let i = 0; i < 14; i++) {
      const ang = (i * tau) / 14;
      box(
        x + 0.13 * cos(ang),
        y + 0.13 * sin(ang),
        out + a * 0.001,
        0.128,
        0.014,
        0.008,
        black,
      ).rotation.z = ang + 0.23;
    }
    cylinder(x, y, out + a * 0.006, 0.081, 0.023, rim);
    cylinder(x, y, out + a * 0.023, 0.052, 0.02, gold);
    cylinder(x, y, out + a * 0.036, 0.028, 0.013, black);
  }
  for (const k of [-0.35, 0.35]) ring(x, y, z + k * w, 0.361, 0.0017, black);
}
for (const s of [-1, 1]) {
  wheel(-1.58, s * 0.841, 0.31, s);
  wheel(1.9, s * 0.81, 0.386, s);
  for (const [x, root] of [
    [-1.58, -1.43],
    [1.9, 1.72],
  ]) {
    for (const y of [0.23, 0.46]) {
      for (const d of [-1, 1])
        bar([root + d * 0.42, y + 0.025, 0.078 * s], [x, y, 0.756 * s], 0.021);
    }
    bar([root + 0.18, 0.492, s * 0.067], [x, 0.2, s * 0.706], 0.021, silver);
    bar([root - 0.34, 0.34, s * 0.075], [x - 0.085, 0.35, s * 0.73], 0.019);
  }
}
// Flat floor, diffuser, chassis, and a narrow rising nose.
loft(
  [
    [-1.18, 0.068, 0.09, 0.26],
    [-0.89, 0.048, 0.106, 0.765],
    [0.84, 0.05, 0.095, 0.79],
    [1.59, 0.07, 0.13, 0.64],
    [2.32, 0.12, 0.26, 0.51],
  ],
  carbon,
  0.22,
);
loft(
  [
    [-2.79, 0.148, 0.182, 0.043],
    [-2.73, 0.135, 0.217, 0.098],
    [-2.43, 0.157, 0.303, 0.12],
    [-1.92, 0.235, 0.445, 0.136],
    [-1.57, 0.269, 0.515, 0.155],
    [-1.14, 0.166, 0.56, 0.215],
    [-0.9, 0.09, 0.59, 0.278],
    [-0.46, 0.089, 0.608, 0.324],
    [0.24, 0.094, 0.622, 0.329],
    [0.66, 0.09, 0.587, 0.312],
    [1.32, 0.101, 0.485, 0.243],
    [2.14, 0.16, 0.374, 0.136],
    [2.34, 0.19, 0.315, 0.098],
  ],
  red,
  0.69,
);
loft(
  [
    [-1.21, 0.09, 0.108, 0.17],
    [-1.06, 0.076, 0.24, 0.22],
    [-0.62, 0.076, 0.37, 0.29],
    [0.83, 0.06, 0.28, 0.38],
    [1.94, 0.1, 0.257, 0.18],
  ],
  carbon,
);
for (const s of [-1, 1]) {
  const rows = [
    [-0.785, 0.33, 0.48, 0.11, 0.42],
    [-0.737, 0.262, 0.519, 0.219, 0.452],
    [-0.595, 0.237, 0.542, 0.242, 0.46],
    [-0.35, 0.207, 0.551, 0.241, 0.458],
    [0.025, 0.16, 0.529, 0.228, 0.447],
    [0.34, 0.141, 0.475, 0.22, 0.431],
    [0.69, 0.121, 0.379, 0.201, 0.404],
    [1.04, 0.115, 0.301, 0.189, 0.349],
    [1.42, 0.119, 0.271, 0.151, 0.287],
    [1.72, 0.15, 0.222, 0.091, 0.214],
  ];
  loft(
    rows.map(([x, a, b, w, z]) => [x, a, b, w, z * s]),
    red,
    0.56,
  );
  loft(
    [
      [-0.85, 0.098, 0.132, 0.088, 0.595 * s],
      [-0.63, 0.087, 0.237, 0.194, 0.469 * s],
      [0.31, 0.089, 0.22, 0.221, 0.41 * s],
      [1.32, 0.083, 0.176, 0.196, 0.32 * s],
      [1.81, 0.093, 0.15, 0.092, 0.23 * s],
    ],
    carbon,
    0.55,
  );
  oval(-0.776, 0.414, s * 0.45, 0.046, 0.076, 0.192, black);
  tube(
    [
      [-0.82, 0.47, s * 0.31],
      [-0.825, 0.501, s * 0.482],
      [-0.754, 0.49, s * 0.638],
      [-0.55, 0.475, s * 0.692],
    ],
    0.009,
    scarlet,
  );
  tube(
    [
      [-0.705, 0.295, 0.65 * s],
      [-0.45, 0.259, 0.684 * s],
      [0, 0.214, 0.657 * s],
      [0.54, 0.17, 0.611 * s],
      [1.28, 0.153, 0.45 * s],
    ],
    0.012,
    cream,
  );
  tube(
    [
      [-0.965, 0.147, 0.707 * s],
      [-0.794, 0.124, 0.747 * s],
      [0.53, 0.106, 0.764 * s],
      [1.28, 0.113, 0.677 * s],
    ],
    0.014,
    red,
  );
  for (let i = 0; i < 6; i++)
    box(
      0.278 + i * 0.056,
      0.482 - i * 0.014,
      0.438 * s,
      0.026,
      0.009,
      0.22,
      black,
      0.004,
    ).rotation.z = -0.23;
  bar([-0.59, 0.54, 0.225 * s], [-0.51, 0.663, 0.472 * s], 0.014);
  bar([-0.37, 0.55, 0.275 * s], [-0.5, 0.656, 0.453 * s], 0.013);
  oval(-0.53, 0.669, 0.469 * s, 0.066, 0.037, 0.097, scarlet);
  oval(-0.49, 0.668, 0.469 * s, 0.033, 0.027, 0.079, silver);
  decal(
    "ISR",
    -0.252,
    0.39,
    s * 0.708,
    0.53,
    0.218,
    0,
    s > 0 ? 0.06 : PI - 0.06,
    0,
  );
  decal(
    "08",
    -1.29,
    0.422,
    s * 0.208,
    0.252,
    0.155,
    0,
    s > 0 ? -0.145 : PI + 0.145,
    0,
  );
  tube(
    [
      [-2.63, 0.214, 0.091 * s],
      [-2.22, 0.329, 0.11 * s],
      [-1.65, 0.477, 0.128 * s],
      [-1.12, 0.52, 0.197 * s],
      [-0.75, 0.54, 0.26 * s],
    ],
    0.008,
    cream,
  );
}
// Cockpit, halo, driver helmet and sculpted air intake.
oval(-0.05, 0.59, 0, 0.447, 0.079, 0.272, carbon);
oval(-0.044, 0.627, 0, 0.374, 0.079, 0.22, black);
loft(
  [
    [0.198, 0.47, 0.66, 0.226],
    [0.326, 0.478, 0.847, 0.24],
    [0.49, 0.407, 0.944, 0.205],
    [0.632, 0.363, 0.927, 0.188],
    [0.84, 0.338, 0.79, 0.164],
    [1.17, 0.283, 0.62, 0.143],
    [1.61, 0.246, 0.467, 0.116],
    [2.013, 0.238, 0.373, 0.072],
  ],
  red,
  0.75,
);
fin(
  [
    [0.51, 0.936],
    [0.82, 0.902],
    [1.84, 0.646],
    [1.98, 0.379],
    [1.65, 0.399],
    [0.62, 0.63],
  ],
  0,
  0.025,
  red,
);
for (const s of [-1, 1]) {
  fin(
    [
      [0.746, 0.826],
      [1.79, 0.607],
      [1.946, 0.411],
      [1.49, 0.465],
    ],
    s * 0.018,
    0.004,
    carbon,
  );
  decal("08", 1.07, 0.731, 0.037 * s, 0.43, 0.213, 0, s > 0 ? 0 : PI, 0);
  tube(
    [
      [0.25, 0.6, s * 0.201],
      [0.22, 0.784, s * 0.23],
      [0.107, 0.807, s * 0.239],
      [-0.17, 0.793, s * 0.213],
      [-0.384, 0.764, s * 0.124],
      [-0.437, 0.76, 0],
    ],
    0.025,
    carbon,
  );
  bar([0.282, 0.616, 0.21 * s], [0.127, 0.796, 0.237 * s], 0.022);
}
bar([-0.424, 0.6, 0], [-0.437, 0.76, 0], 0.024);
oval(0.407, 0.858, 0, 0.106, 0.097, 0.128, red);
oval(0.341, 0.861, 0, 0.062, 0.066, 0.098, black);
oval(0.081, 0.704, 0, 0.159, 0.157, 0.152, cream);
oval(0.049, 0.728, 0, 0.16, 0.062, 0.155, black);
oval(0.082, 0.789, 0, 0.134, 0.073, 0.137, scarlet);
tube(
  [
    [-0.04, 0.792, 0],
    [0.06, 0.864, 0],
    [0.162, 0.835, 0],
  ],
  0.015,
  cream,
);
bar([-0.657, 0.589, 0], [-0.647, 0.751, 0], 0.006);
bar([0.452, 0.905, 0], [0.452, 0.99, 0], 0.021);
box(0.452, 0.99, 0, 0.075, 0.047, 0.214, carbon, 0.016);
box(0.452, 1.011, 0, 0.08, 0.014, 0.154, gold, 0.006);
decal("08", -2.04, 0.412, 0, 0.21, 0.34, -PI / 2, -0.28, -PI / 2);
// Swept front aerofoils with curved flaps and separate endplates.
for (let i = 0; i < 4; i++) {
  const pts = [],
    ind = [];
  for (let j = 0; j <= 48; j++) {
    const z = (j / 24 - 1) * 0.967,
      a = abs(z);
    const x = -2.87 + i * 0.119 + a * a * 0.193,
      y = 0.069 + i * 0.038 + sin(a * PI) * 0.03 + i * 0.021 * sin(a * PI);
    pts.push(x, y, z, x + 0.145, y + 0.038 + i * 0.007, z);
    if (j) {
      const k = j * 2;
      ind.push(k - 2, k, k - 1, k - 1, k, k + 1);
    }
  }
  surface(pts, ind, i === 2 ? red : carbon);
}
for (const s of [-1, 1]) {
  fin(
    [
      [-2.759, 0.055],
      [-2.66, 0.206],
      [-2.49, 0.244],
      [-2.19, 0.267],
      [-2.16, 0.123],
      [-2.28, 0.052],
    ],
    0.966 * s,
    0.022,
    red,
  );
  fin(
    [
      [-2.75, 0.053],
      [-2.636, 0.075],
      [-2.195, 0.168],
      [-2.16, 0.078],
      [-2.33, 0.046],
    ],
    0.983 * s,
    0.007,
    carbon,
  );
  decal("ISR", -2.445, 0.169, 0.987 * s, 0.267, 0.089, 0, s > 0 ? 0 : PI, 0);
  bar([-2.67, 0.079, 0.09 * s], [-2.53, 0.224, 0.077 * s], 0.022);
  fin(
    [
      [2.128, 0.341],
      [2.221, 0.429],
      [2.247, 0.833],
      [2.545, 0.871],
      [2.582, 0.958],
      [2.147, 0.93],
      [2.081, 0.673],
    ],
    s * 0.109,
    0.027,
    carbon,
  );
  fin(
    [
      [2.129, 0.566],
      [2.104, 0.963],
      [2.605, 0.975],
      [2.62, 0.771],
      [2.46, 0.518],
      [2.286, 0.395],
    ],
    s * 0.557,
    0.021,
    carbon,
  );
  fin(
    [
      [2.122, 0.796],
      [2.102, 0.97],
      [2.615, 0.987],
      [2.615, 0.907],
    ],
    s * 0.577,
    0.01,
    red,
  );
  decal("08", 2.365, 0.77, 0.578 * s, 0.258, 0.169, 0, s > 0 ? 0 : PI, 0);
  for (let i = 0; i < 3; i++)
    fin(
      [
        [1.813, 0.066],
        [2.391, 0.087],
        [2.366, 0.268],
        [2.074, 0.164],
      ],
      s * (0.16 + 0.133 * i),
      0.014,
      carbon,
    );
}
for (const [x, y, w, h, a, m] of [
  [2.32, 0.787, 0.403, 0.054, 0.23, carbon],
  [2.505, 0.918, 0.211, 0.061, 0.51, red],
  [2.298, 0.459, 0.277, 0.028, 0.18, carbon],
]) {
  box(x, y, 0, w, h, 1.122, m, 0.013).rotation.z = a;
}
box(2.523, 0.973, 0, 0.102, 0.013, 1.145, scarlet);
box(
  2.387,
  0.251,
  0,
  0.058,
  0.132,
  0.092,
  new T.MeshBasicMaterial({ color: 0xff2b10 }),
);
decal("ISR", 2.287, 0.831, 0, 0.575, 0.173, -PI / 2, -0.22, PI / 2);
function shadow(x, z, w, d, opacity) {
  const map = texture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "#000");
    g.addColorStop(0.48, "#000b");
    g.addColorStop(1, "#0000");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  add(
    new T.PlaneGeometry(w, d),
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      opacity,
      depthWrite: false,
    }),
    x,
    0.001,
    z,
  ).rotation.x = -PI / 2;
}
shadow(0, 0, 7.3, 3.2, 0.77);
shadow(0.19, 0, 5.9, 2.15, 0.98);
shadow(-2.45, 0, 1.6, 2.78, 0.88);
for (const s of [-1, 1])
  for (const x of [-1.58, 1.9]) shadow(x, s * 0.829, 1.22, 0.94, 1);
function light(x, y, z, intensity, col) {
  const l = new T.DirectionalLight(col, intensity);
  l.position.set(x, y, z);
  scene.add(l);
}
light(-4, 7, 3, 2.5, 0xfff9f7);
light(2, 4, -5, 3.75, 0xffe6ea);
light(-3, 0.3, -4, 2.2, 0xff1425);
light(3, 1, 5, 0.85, 0xb6c8ff);
const views = [
  [-0.63, 0.298],
  [0, 0.099],
  [-0.001, 1.569],
  [2.38, 0.368],
];
let [az, el] = views[0],
  targetA = az,
  targetE = el,
  drag,
  frame,
  entered = false,
  visible = true,
  scrollOffset = 0;
const center = new T.Vector3(-0.12, 0.41, 0);
const envelope = [];
for (const [x, y, w] of [
  [-2.76, 0.056, 0.975],
  [-2.15, 0.267, 0.98],
  [-2.87, 0.072, 0],
  [2.63, 0.977, 0.58],
  [2.38, 0.08, 0.54],
  [0.41, 1, 0.15],
  [1.58, 0.828, 0.09],
]) {
  for (const side of [-1, 1]) envelope.push(new T.Vector3(x, y, side * w));
}
for (const x of [-1.58, 1.9])
  for (let i = 0; i < 16; i++)
    for (const side of [-1, 1])
      envelope.push(
        new T.Vector3(
          x + 0.36 * sin((i * PI) / 8),
          0.363 + 0.36 * cos((i * PI) / 8),
          side,
        ),
      );
const tmp = new T.Vector3();
function draw() {
  const distance = Math.max(3.9, 12.7 / camera.aspect);
  camera.position.set(
    -0.12 + distance * sin(az) * cos(el),
    0.41 + distance * sin(el),
    distance * cos(az) * cos(el),
  );
  camera.lookAt(center);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  // Fit the silhouette at any angle, including tall views during free orbit.
  let left = Infinity,
    right = -Infinity,
    bottom = Infinity,
    top = -Infinity;
  for (const p of envelope) {
    tmp.copy(p).project(camera);
    left = Math.min(left, tmp.x);
    right = Math.max(right, tmp.x);
    bottom = Math.min(bottom, tmp.y);
    top = Math.max(top, tmp.y);
  }
  const zoom = Math.min(1.88 / (right - left), 1.74 / (top - bottom), 1.6);
  const pm = camera.projectionMatrix.elements;
  pm[0] *= zoom;
  pm[5] *= zoom;
  pm[8] = ((left + right) * zoom) / 2;
  pm[9] = ((top + bottom) * zoom) / 2;
  renderer.render(scene, camera);
}
const spin = document.querySelector(".tour");
let orbit = null;
function stopOrbit() {
  if (!orbit) return;
  orbit = null;
  targetA = az;
  targetE = el;
  spin.setAttribute("aria-pressed", "false");
  spin.title = "Play 360 degree rotation";
  spin.setAttribute("aria-label", spin.title);
  spin.querySelector("span").textContent = "360°";
}
spin.onclick = () => {
  if (orbit) {
    stopOrbit();
    return;
  }
  if (reduced.matches) return;
  scrollOffset = 0;
  entered = true;
  orbit = { start: performance.now(), az, el };
  mark(-1);
  spin.setAttribute("aria-pressed", "true");
  spin.title = "Stop rotation";
  spin.setAttribute("aria-label", spin.title);
  spin.querySelector("span").textContent = "Stop";
  request();
};
reduced.addEventListener("change", () => {
  if (reduced.matches) stopOrbit();
});
function animate() {
  frame = 0;
  if (!visible) return;
  if (orbit) {
    const u = Math.min(1, (performance.now() - orbit.start) / 4800);
    az = orbit.az + tau * (u - Math.sin(tau * u) / tau);
    el = orbit.el + (0.48 - orbit.el) * Math.sin(PI * u);
    draw();
    if (u < 1) request();
    else {
      stopOrbit();
      const i = views.findIndex(
        ([a, b]) => Math.cos(a - az) > 0.99999 && abs(b - el) < 0.005,
      );
      mark(i);
    }
    return;
  }
  const angle = targetA + scrollOffset;
  const ease = reduced.matches ? 1 : 0.125;
  az += (angle - az) * ease;
  el += (targetE - el) * ease;
  draw();
  if (Math.abs(az - angle) + Math.abs(el - targetE) > 0.0006) request();
}
function request() {
  if (!frame) frame = requestAnimationFrame(animate);
}
function resize() {
  const { clientWidth: w, clientHeight: h } = viewer;
  if (!w || !h) return;
  renderer.setPixelRatio(Math.min(devicePixelRatio, w < 550 ? 1.55 : 1.8));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  draw();
}
new ResizeObserver(resize).observe(viewer);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  if (visible) request();
}).observe(viewer);
const controls = [...document.querySelectorAll("[data-view]")];
function mark(i) {
  controls.forEach((el, j) => el.setAttribute("aria-pressed", String(i === j)));
}
function choose(i) {
  stopOrbit();
  const [a, b] = views[i];
  targetA = az + Math.atan2(sin(a - az), cos(a - az));
  targetE = b;
  scrollOffset = 0;
  entered = true;
  mark(i);
  request();
}
function bindViews() {
  controls.forEach((el, i) => (el.onclick = () => choose(i)));
}
bindViews();
canvas.onpointerdown = (e) => {
  if (e.button !== 0) return;
  stopOrbit();
  canvas.setPointerCapture(e.pointerId);
  drag = [e.clientX, e.clientY, az, el];
  entered = true;
  scrollOffset = 0;
};
canvas.onpointermove = (e) => {
  if (!drag) return;
  targetA = drag[2] - (e.clientX - drag[0]) * 0.009;
  targetE = T.MathUtils.clamp(
    drag[3] + (e.clientY - drag[1]) * 0.005,
    0.06,
    1.569,
  );
  mark(-1);
  request();
};
canvas.onlostpointercapture = () => (drag = null);
canvas.onkeydown = (e) => {
  if (e.key === "Home") {
    choose(0);
    return;
  }
  if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key))
    return;
  e.preventDefault();
  stopOrbit();
  entered = true;
  mark(-1);
  targetA += e.key === "ArrowLeft" ? -0.25 : e.key === "ArrowRight" ? 0.25 : 0;
  targetE = T.MathUtils.clamp(
    targetE + (e.key === "ArrowUp" ? 0.15 : e.key === "ArrowDown" ? -0.15 : 0),
    0.06,
    1.569,
  );
  request();
};
addEventListener(
  "scroll",
  () => {
    if (reduced.matches || entered || !visible) return;
    scrollOffset = Math.min(0.57, Math.max(0, scrollY / 1000));
    request();
  },
  { passive: true },
);
canvas.addEventListener("webglcontextlost", () =>
  viewer.classList.remove("ready"),
);
canvas.addEventListener("webglcontextrestored", () => {
  bindViews();
  resize();
  viewer.classList.add("ready");
});
resize();
viewer.classList.add("ready");
if (!reduced.matches) {
  az -= 0.28;
  el += 0.095;
  request();
}
