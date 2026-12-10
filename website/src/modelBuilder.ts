import * as THREE from 'three';

export interface BuiltModelAsset {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

function makeEulerTrack(
  nodeName: string,
  times: number[],
  eulerArray: Array<[number, number, number]>,
): THREE.QuaternionKeyframeTrack {
  const values: number[] = [];
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (const [rx, ry, rz] of eulerArray) {
    e.set(rx, ry, rz, 'XYZ');
    q.setFromEuler(e);
    values.push(q.x, q.y, q.z, q.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${nodeName}.quaternion`, times, values);
}

export function buildPlayerModel(): BuiltModelAsset {
  const root = new THREE.Group();
  root.name = 'IndianProtagonistRoot';

  const matSkin = new THREE.MeshStandardMaterial({ color: 0xb87b56, roughness: 0.58, metalness: 0.04 });
  const matHair = new THREE.MeshStandardMaterial({ color: 0x111216, roughness: 0.72, metalness: 0.14 });
  const matEyeWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2 });
  const matIris = new THREE.MeshStandardMaterial({ color: 0x1e130c, roughness: 0.15 });
  const matLip = new THREE.MeshStandardMaterial({ color: 0x8f563e, roughness: 0.65 });
  const matJacket = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.68, metalness: 0.12 });
  const matShirt = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.82, metalness: 0.05 });
  const matPants = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.84, metalness: 0.06 });
  const matBelt = new THREE.MeshStandardMaterial({ color: 0x1f140e, roughness: 0.4, metalness: 0.35 });
  const matVisor = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xdc2626,
    emissiveIntensity: 0.9,
    roughness: 0.2,
    metalness: 0.85,
  });
  const matSneakers = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.25 });
  const matSole = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });

  const torsoPivot = new THREE.Group();
  torsoPivot.name = 'Torso';
  torsoPivot.position.set(0, 0.92, 0);
  root.add(torsoPivot);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.165, 0.16, 12), matPants);
  pelvis.scale.set(1.12, 1, 0.74);
  pelvis.position.set(0, 0.03, 0);
  torsoPivot.add(pelvis);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.184, 0.184, 0.045, 12), matBelt);
  belt.scale.set(1.13, 1, 0.76);
  belt.position.set(0, 0.11, 0);
  torsoPivot.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.042, 0.03), matVisor);
  buckle.position.set(0, 0.11, 0.138);
  torsoPivot.add(buckle);

  const innerShirt = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.165, 0.46, 12), matShirt);
  innerShirt.scale.set(1.16, 1, 0.72);
  innerShirt.position.set(0, 0.34, 0);
  torsoPivot.add(innerShirt);

  const jacketBody = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.185, 0.44, 14), matJacket);
  jacketBody.scale.set(1.18, 1, 0.76);
  jacketBody.position.set(0, 0.34, -0.01);
  torsoPivot.add(jacketBody);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.09, 12), matJacket);
  collar.position.set(0, 0.56, -0.01);
  torsoPivot.add(collar);

  const zipL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.38, 0.03), matVisor);
  zipL.position.set(-0.08, 0.34, 0.145);
  const zipR = zipL.clone();
  zipR.position.x = 0.08;
  torsoPivot.add(zipL, zipR);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.075, 0.13, 10), matSkin);
  neck.position.set(0, 0.6, 0.01);
  torsoPivot.add(neck);

  const headPivot = new THREE.Group();
  headPivot.name = 'Head';
  headPivot.position.set(0, 0.65, 0.01);
  torsoPivot.add(headPivot);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.132, 16, 14), matSkin);
  cranium.scale.set(0.88, 1.06, 0.96);
  cranium.position.set(0, 0.145, 0);
  headPivot.add(cranium);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.14), matSkin);
  jaw.position.set(0, 0.07, 0.025);
  headPivot.add(jaw);

  const browRidge = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.025, 0.045), matSkin);
  browRidge.position.set(0, 0.175, 0.105);
  headPivot.add(browRidge);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.058, 0.045), matSkin);
  nose.position.set(0, 0.125, 0.125);
  nose.rotation.x = -0.18;
  headPivot.add(nose);

  const earL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.055, 0.036), matSkin);
  earL.position.set(-0.118, 0.13, -0.005);
  const earR = earL.clone();
  earR.position.x = 0.118;
  headPivot.add(earL, earR);

  [-0.042, 0.042].forEach((ex) => {
    const sclera = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.018, 0.016), matEyeWhite);
    sclera.position.set(ex, 0.152, 0.112);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), matIris);
    iris.position.set(ex, 0.152, 0.118);
    const eyebrow = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.012, 0.018), matHair);
    eyebrow.position.set(ex, 0.178, 0.12);
    eyebrow.rotation.z = ex < 0 ? 0.06 : -0.06;
    headPivot.add(sclera, iris, eyebrow);
  });

  const beard = new THREE.Mesh(new THREE.BoxGeometry(0.154, 0.068, 0.125), matHair);
  beard.position.set(0, 0.056, 0.045);
  const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.015, 0.025), matHair);
  mustache.position.set(0, 0.092, 0.116);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.012, 0.02), matLip);
  lip.position.set(0, 0.076, 0.114);
  const sideburnL = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.075, 0.05), matHair);
  sideburnL.position.set(-0.108, 0.11, 0.035);
  const sideburnR = sideburnL.clone();
  sideburnR.position.x = 0.108;
  headPivot.add(beard, mustache, lip, sideburnL, sideburnR);

  const hairCrown = new THREE.Mesh(new THREE.SphereGeometry(0.137, 14, 10), matHair);
  hairCrown.scale.set(0.92, 0.68, 1.0);
  hairCrown.position.set(0, 0.205, -0.015);
  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.12, 0.08), matHair);
  hairBack.position.set(0, 0.15, -0.085);
  const hairQuiff = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, 0.11), matHair);
  hairQuiff.position.set(0, 0.245, 0.048);
  hairQuiff.rotation.x = -0.18;
  headPivot.add(hairCrown, hairBack, hairQuiff);

  const buildArm = (name: string, xOffset: number) => {
    const armPivot = new THREE.Group();
    armPivot.name = name;
    armPivot.position.set(xOffset, 0.52, 0);
    torsoPivot.add(armPivot);

    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 10), matJacket);
    shoulder.position.set(0, -0.02, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.28, 10), matJacket);
    sleeve.position.set(0, -0.17, 0);
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.22, 10), matSkin);
    forearm.position.set(0, -0.39, 0);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.095, 0.075), matSkin);
    hand.position.set(0, -0.52, 0.01);
    armPivot.add(shoulder, sleeve, forearm, hand);

    if (name === 'ArmL') {
      const watch = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.032, 0.062), matVisor);
      watch.position.set(0, -0.46, 0);
      armPivot.add(watch);
    }
  };
  buildArm('ArmL', -0.275);
  buildArm('ArmR', 0.275);

  const buildLeg = (name: string, xOffset: number) => {
    const legPivot = new THREE.Group();
    legPivot.name = name;
    legPivot.position.set(xOffset, 0.92, 0);
    root.add(legPivot);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.076, 0.42, 10), matPants);
    thigh.position.set(0, -0.22, 0);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.062, 0.4, 10), matPants);
    shin.position.set(0, -0.6, 0);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.24), matSneakers);
    shoe.position.set(0, -0.84, 0.035);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.126, 0.035, 0.246), matSole);
    sole.position.set(0, -0.895, 0.035);
    legPivot.add(thigh, shin, shoe, sole);
  };
  buildLeg('LegL', -0.105);
  buildLeg('LegR', 0.105);

  const idleClip = new THREE.AnimationClip('Idle', 2.2, [
    new THREE.VectorKeyframeTrack('Torso.position', [0, 1.1, 2.2], [0, 0.92, 0, 0, 0.942, 0, 0, 0.92, 0]),
    makeEulerTrack('Head', [0, 1.1, 2.2], [[0, 0.04, 0], [-0.02, -0.05, 0], [0, 0.04, 0]]),
    makeEulerTrack('ArmL', [0, 1.1, 2.2], [[0.03, 0, 0.07], [-0.03, 0, 0.09], [0.03, 0, 0.07]]),
    makeEulerTrack('ArmR', [0, 1.1, 2.2], [[-0.03, 0, -0.07], [0.03, 0, -0.09], [-0.03, 0, -0.07]]),
  ]);

  return { scene: root, animations: [idleClip] };
}

export function buildVehicleModel(variant: 'hyper' | 'super_bike'): BuiltModelAsset {
  const root = new THREE.Group();
  root.name = `Vehicle_${variant}`;

  const matTrim = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.58, metalness: 0.35 });
  const matGlass = new THREE.MeshStandardMaterial({ color: 0x0b1526, roughness: 0.08, metalness: 0.92 });
  const matRubber = new THREE.MeshStandardMaterial({ color: 0x121417, roughness: 0.88, metalness: 0.05 });
  const matRim = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.2, metalness: 0.92 });
  const matHeadlight = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 2.2 });
  const matTaillight = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.8 });

  if (variant === 'super_bike') {
    const matFairing = new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      metalness: 0.72,
      roughness: 0.22,
      clearcoat: 1.0,
    });
    const chassis = new THREE.Group();
    root.add(chassis);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 1.38), matTrim);
    frame.position.set(0, 0.58, 0);
    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.26, 0.6), matFairing);
    tank.position.set(0, 0.82, 0.22);
    const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.56), matFairing);
    cowl.position.set(0, 0.8, 0.76);
    cowl.rotation.x = 0.28;
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.05), matGlass);
    screen.position.set(0, 1.02, 0.62);
    screen.rotation.x = -0.62;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.52), matRubber);
    seat.position.set(0, 0.78, -0.3);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.11, 0.06), matHeadlight);
    hl.position.set(0, 0.78, 1.04);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.06), matTaillight);
    tl.position.set(0, 0.84, -0.82);
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 0.65, 10), matRim);
    exhaust.rotation.x = Math.PI / 2 - 0.16;
    exhaust.position.set(0.22, 0.44, -0.46);
    chassis.add(frame, tank, cowl, screen, seat, hl, tl, exhaust);

    [-0.78, 0.82].forEach((wz) => {
      const wheel = new THREE.Group();
      wheel.position.set(0, 0.33, wz);
      const tGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.15, 18);
      tGeo.rotateZ(Math.PI / 2);
      const rGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.16, 12);
      rGeo.rotateZ(Math.PI / 2);
      wheel.add(new THREE.Mesh(tGeo, matRubber), new THREE.Mesh(rGeo, matRim));
      root.add(wheel);
    });
    return { scene: root, animations: [] };
  }

  const length = 4.4;
  const width = 2.02;
  const cabinHeight = 0.42;
  const bodyHeight = 0.46;
  const wheelRadius = 0.36;

  const matPaint = new THREE.MeshPhysicalMaterial({
    color: 0xb91c1c,
    metalness: 0.78,
    roughness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
  });

  const chassis = new THREE.Group();
  root.add(chassis);

  const groundClearance = wheelRadius * 0.62;
  const halfL = length / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-halfL, 0);
  shape.lineTo(halfL, 0);
  shape.lineTo(halfL, bodyHeight * 0.72);
  shape.lineTo(halfL * 0.78, bodyHeight);
  shape.lineTo(halfL * 0.35, bodyHeight);
  shape.lineTo(halfL * 0.18, bodyHeight + cabinHeight);
  shape.lineTo(-halfL * 0.48, bodyHeight + cabinHeight);
  shape.lineTo(-halfL * 0.78, bodyHeight);
  shape.lineTo(-halfL, bodyHeight * 0.88);
  shape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: width - 0.12,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  extrudeGeo.translate(0, 0, -(width - 0.12) / 2);
  extrudeGeo.rotateY(-Math.PI / 2);

  const hullMesh = new THREE.Mesh(extrudeGeo, matPaint);
  hullMesh.position.y = groundClearance;
  chassis.add(hullMesh);

  const wing = new THREE.Mesh(new THREE.BoxGeometry(width * 0.92, 0.05, 0.28), matTrim);
  wing.position.set(0, groundClearance + bodyHeight + 0.24, -halfL + 0.16);
  chassis.add(wing);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(width - 0.24, cabinHeight * 0.82, 0.12), matGlass);
  windshield.position.set(0, groundClearance + bodyHeight + cabinHeight * 0.45, halfL * 0.26);
  windshield.rotation.x = -0.62;
  const sideWindows = new THREE.Mesh(new THREE.BoxGeometry(width - 0.04, cabinHeight * 0.64, length * 0.34), matGlass);
  sideWindows.position.set(0, groundClearance + bodyHeight + cabinHeight * 0.46, -halfL * 0.12);
  chassis.add(windshield, sideWindows);

  const hlLeft = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.08), matHeadlight);
  hlLeft.position.set(-width * 0.34, groundClearance + bodyHeight * 0.56, halfL + 0.02);
  const hlRight = hlLeft.clone();
  hlRight.position.x = width * 0.34;

  const tlLeft = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.08), matTaillight);
  tlLeft.position.set(-width * 0.33, groundClearance + bodyHeight * 0.65, -halfL - 0.01);
  const tlRight = tlLeft.clone();
  tlRight.position.x = width * 0.33;
  chassis.add(hlLeft, hlRight, tlLeft, tlRight);

  const underglow = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.72, 0.03, length * 0.65),
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xdc2626,
      emissiveIntensity: 1.4,
    }),
  );
  underglow.position.set(0, groundClearance - 0.02, 0);
  chassis.add(underglow);

  const wheelZFront = halfL * 0.62;
  const wheelZRear = -halfL * 0.62;
  const wheelX = width * 0.46;

  [
    [-wheelX, wheelZFront],
    [wheelX, wheelZFront],
    [-wheelX, wheelZRear],
    [wheelX, wheelZRear],
  ].forEach(([x, z]) => {
    const holder = new THREE.Group();
    holder.position.set(x, wheelRadius, z);
    const tireGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.26, 18);
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(wheelRadius * 0.62, wheelRadius * 0.62, 0.28, 12);
    rimGeo.rotateZ(Math.PI / 2);
    holder.add(
      new THREE.Mesh(tireGeo, matRubber),
      new THREE.Mesh(rimGeo, matRim),
      new THREE.Mesh(new THREE.BoxGeometry(0.29, wheelRadius * 1.1, 0.06), matTrim),
    );
    root.add(holder);
  });

  return { scene: root, animations: [] };
}
