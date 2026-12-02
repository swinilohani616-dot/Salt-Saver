/**
 * The pills that drift behind the front page's opening: glossy two-tone capsules, film-coated
 * caplets and matte round tablets in pale clinical colours, at different depths.
 *
 * landing.js decides when things happen (appear, make way for the hero capsule, fade on scroll).
 * This file decides what each pill looks like and how it moves. Places are kept in screen terms
 * (-1…1 across the view at the pill's depth), so one arrangement fits a phone and a wide screen.
 */

const PEARL = 0xfafaf7;
const BONE = 0xf3efe8;
const MINT = 0xa6e3cc;
const BLUE = 0xaac6ec;
const TEAL = 0x8fd3cf;
const MIST = 0xdbe6f4;

const KINDS = ['capsule', 'tablet', 'caplet', 'capsule', 'tablet', 'capsule', 'caplet', 'tablet'];
const CAPSULE_COLOURS = [[PEARL, BLUE], [BONE, MINT], [PEARL, TEAL], [MIST, BLUE], [BONE, BONE]];
const TABLET_COLOURS = [PEARL, BONE, MIST, 0xd6efe5];
const CAPLET_COLOURS = [BLUE, TEAL, PEARL, MINT];
const SIZE = { capsule: [0.3, 0.42], caplet: [0.55, 0.75], tablet: [0.62, 0.86] };

export const MAX_PILLS = 16;
const CAM_Z = 9;

/** One capsule half: open end at y=0, dome at the far end. */
export function capsuleHalf(THREE, r, len, segments = 72) {
  const p = [new THREE.Vector2(r * 0.9, 0), new THREE.Vector2(r, 0), new THREE.Vector2(r, len)];
  for (let i = 1; i <= 18; i++) {
    const a = (i / 18) * Math.PI / 2;
    p.push(new THREE.Vector2(Math.max(Math.cos(a) * r, 0.0001), len + Math.sin(a) * r));
  }
  return new THREE.LatheGeometry(p, segments);
}

/** A round biconvex tablet: two shallow domes joined by a rounded edge. Faces point outwards. */
function tabletGeometry(THREE) {
  const r = 0.5;
  const rim = 0.07;
  const edge = 0.1;
  const dome = 0.08;
  const top = [];
  for (let i = 0; i <= 10; i++) {
    const s = i / 10;
    top.push([Math.max(s * (r - rim), 0.0001), edge + dome * (1 - s * s)]);
  }
  for (let i = 1; i <= 8; i++) {
    const a = (i / 8) * Math.PI / 2;
    top.push([r - rim + Math.sin(a) * rim, edge * Math.cos(a)]);
  }
  const profile = [...top.map(([x, y]) => [x, -y]), ...top.slice(0, -1).reverse()];
  return new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 40);
}

/** Small seeded random numbers, so the arrangement is the same on every visit. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * @param THREE  the Three.js namespace
 * @param keepClear  {u, v} screen spot the hero capsule starts from; pills keep away from it
 */
export function createPillField(THREE, { keepClear = { u: 0.5, v: 0.38 } } = {}) {
  const group = new THREE.Group();
  const rnd = seeded(20261126);
  const range = (lo, hi) => lo + (hi - lo) * rnd();
  const pick = (list) => list[Math.floor(rnd() * list.length)];

  const capG = capsuleHalf(THREE, 0.52, 1.0, 36);
  capG.translate(0, -0.2, 0);
  const bodyG = capsuleHalf(THREE, 0.5, 1.05, 36);
  bodyG.rotateX(Math.PI);
  bodyG.translate(0, 0.2, 0);
  const capletG = new THREE.CapsuleGeometry(0.32, 0.85, 8, 28);
  capletG.scale(1, 1, 0.78);
  const tabletG = tabletGeometry(THREE);

  // Gel capsules are glossy, film-coated caplets a little less so, pressed tablets are chalky.
  const finish = {
    capsule: { roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.12 },
    caplet: { roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.2 },
    tablet: { roughness: 0.62, clearcoat: 0.15, clearcoatRoughness: 0.5 },
  };
  const material = (kind, color) =>
    new THREE.MeshPhysicalMaterial({ color, ...finish[kind], transparent: true, opacity: 0 });

  const pills = [];
  for (let i = 0; i < MAX_PILLS; i++) {
    const kind = KINDS[i % KINDS.length];
    const node = new THREE.Group();
    const mats = [];
    if (kind === 'capsule') {
      const [a, b] = pick(CAPSULE_COLOURS);
      mats.push(material(kind, a), material(kind, b));
      // The cap is drawn first: where the halves overlap, the body inside it then fails the
      // depth test, so a faded capsule never shows its inner tube.
      const capMesh = new THREE.Mesh(capG, mats[0]);
      const bodyMesh = new THREE.Mesh(bodyG, mats[1]);
      bodyMesh.renderOrder = 1;
      node.add(capMesh, bodyMesh);
    } else {
      mats.push(material(kind, pick(kind === 'tablet' ? TABLET_COLOURS : CAPLET_COLOURS)));
      node.add(new THREE.Mesh(kind === 'tablet' ? tabletG : capletG, mats[0]));
    }
    node.visible = false;
    group.add(node);

    // A loose ring around the centre (golden-angle spacing), clear of the hero capsule's spot.
    let angle = i * 2.39996 + range(-0.25, 0.25);
    const r = 0.32 + 0.7 * Math.sqrt((i + 0.5) / MAX_PILLS) + range(-0.05, 0.05);
    for (let tries = 0; tries < 8; tries++) {
      const du = Math.cos(angle) * r - keepClear.u;
      const dv = Math.sin(angle) * r - keepClear.v;
      if (du * du + dv * dv > 0.09) break;
      angle += 0.55;
    }
    const axis = new THREE.Vector3(range(-1, 1), range(-1, 1), range(-1, 1)).normalize();
    const q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(range(0, 6.28), range(0, 6.28), range(0, 6.28)));
    pills.push({
      node,
      mats,
      appear: 0, // 0 → 1, animated by landing.js
      angle,
      r,
      z: range(-7, 1.2),
      size: range(...SIZE[kind]),
      axis,
      q0,
      phase: range(0, 6.28),
      spin: range(0.18, 0.42) * (rnd() < 0.5 ? -1 : 1),
      wander: [range(0.16, 0.32), range(0.12, 0.26), range(0.13, 0.27), range(0.11, 0.23), range(0, 6.28), range(0, 6.28)],
      bob: [range(0.05, 0.1), range(0.55, 0.85), range(0, 6.28)],
    });
  }

  // Faded pills are drawn back to front, one whole pill at a time (a Group's renderOrder keeps
  // its meshes together), after the hero capsule.
  [...pills].sort((a, b) => a.z - b.z).forEach((p, rank) => {
    p.node.renderOrder = rank + 1;
  });

  let active = MAX_PILLS;
  let clock = 0;
  const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(15));

  return {
    group,
    pills,
    /** How many pills to show: fewer on small screens, for calm and battery. */
    setActive(n) {
      active = Math.max(0, Math.min(MAX_PILLS, n));
    },
    /**
     * @param dt  seconds since the last frame
     * @param disperse  0 → 1: pills slow down, thin out and drift to just past the edges
     * @param crowd  0 → 1: overall visibility (fades out as the visitor scrolls on)
     * @param motion  false when the visitor prefers reduced motion: pills hold still
     * @param aspect  view width / height
     * @param rest  how visible pills stay once dispersed (0 = gone)
     */
    update(dt, { disperse, crowd, motion, aspect, rest = 0.3 }) {
      if (motion) clock += dt * (1 - 0.68 * disperse);
      const t = clock;
      for (let i = 0; i < pills.length; i++) {
        const p = pills[i];
        // Fully opaque within the first third of the fade-in, so its see-through moment is short.
        const alpha = Math.min(1, p.appear * 3) * (1 - (1 - rest) * disperse) * crowd;
        p.node.visible = i < active && alpha > 0.004;
        if (!p.node.visible) continue;
        const r = p.r + (1.04 + 0.3 * p.r - p.r) * disperse;
        const reach = (CAM_Z - p.z) * tanHalfFov;
        const [ax, ay, wx, wy, px, py] = p.wander;
        const [bh, bw, bp] = p.bob;
        p.node.position.set(
          Math.cos(p.angle) * r * reach * aspect + ax * Math.sin(wx * t + px),
          Math.sin(p.angle) * r * reach + ay * Math.sin(wy * t + py) + bh * Math.sin(bw * t + bp) - (1 - p.appear) * 0.6,
          p.z,
        );
        p.node.quaternion.setFromAxisAngle(p.axis, p.phase + p.spin * t).multiply(p.q0);
        p.node.scale.setScalar(p.size * (0.55 + 0.45 * p.appear));
        for (const m of p.mats) m.opacity = alpha;
      }
    },
  };
}
