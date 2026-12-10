import * as THREE from 'three';
import type { WeaponId } from './types';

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

function createAnimationClips(baseTorsoY: number): THREE.AnimationClip[] {
  const idleClip = new THREE.AnimationClip('Idle', 2.2, [
    new THREE.VectorKeyframeTrack(
      'Torso.position',
      [0, 1.1, 2.2],
      [0, baseTorsoY, 0, 0, baseTorsoY + 0.022, 0, 0, baseTorsoY, 0],
    ),
    makeEulerTrack('Torso', [0, 2.2], [[0, 0, 0], [0, 0, 0]]),
    makeEulerTrack('Head', [0, 1.1, 2.2], [[0, 0.04, 0], [-0.02, -0.05, 0], [0, 0.04, 0]]),
    makeEulerTrack('ArmL', [0, 1.1, 2.2], [[0.03, 0, 0.07], [-0.03, 0, 0.09], [0.03, 0, 0.07]]),
    makeEulerTrack('ArmR', [0, 1.1, 2.2], [[-0.03, 0, -0.07], [0.03, 0, -0.09], [-0.03, 0, -0.07]]),
    makeEulerTrack('LegL', [0, 2.2], [[0, 0, 0], [0, 0, 0]]),
    makeEulerTrack('LegR', [0, 2.2], [[0, 0, 0], [0, 0, 0]]),
    new THREE.VectorKeyframeTrack('LegL.position', [0, 2.2], [-0.105, baseTorsoY, 0, -0.105, baseTorsoY, 0]),
    new THREE.VectorKeyframeTrack('LegR.position', [0, 2.2], [0.105, baseTorsoY, 0, 0.105, baseTorsoY, 0]),
  ]);

  const walkClip = new THREE.AnimationClip('Walk', 0.8, [
    new THREE.VectorKeyframeTrack(
      'Torso.position',
      [0, 0.2, 0.4, 0.6, 0.8],
      [0, baseTorsoY - 0.01, 0, 0, baseTorsoY + 0.025, 0, 0, baseTorsoY - 0.01, 0, 0, baseTorsoY + 0.025, 0, 0, baseTorsoY - 0.01, 0],
    ),
    makeEulerTrack('Torso', [0, 0.8], [[0.04, 0, 0], [0.04, 0, 0]]),
    makeEulerTrack('LegL', [0, 0.2, 0.4, 0.6, 0.8], [[0, 0, 0], [0.55, 0, 0], [0, 0, 0], [-0.55, 0, 0], [0, 0, 0]]),
    makeEulerTrack('LegR', [0, 0.2, 0.4, 0.6, 0.8], [[0, 0, 0], [-0.55, 0, 0], [0, 0, 0], [0.55, 0, 0], [0, 0, 0]]),
    makeEulerTrack('ArmL', [0, 0.2, 0.4, 0.6, 0.8], [[0, 0, 0.07], [-0.45, 0, 0.07], [0, 0, 0.07], [0.45, 0, 0.07], [0, 0, 0.07]]),
    makeEulerTrack('ArmR', [0, 0.2, 0.4, 0.6, 0.8], [[0, 0, -0.07], [0.45, 0, -0.07], [0, 0, -0.07], [-0.45, 0, -0.07], [0, 0, -0.07]]),
  ]);

  const runClip = new THREE.AnimationClip('Run', 0.52, [
    new THREE.VectorKeyframeTrack(
      'Torso.position',
      [0, 0.13, 0.26, 0.39, 0.52],
      [0, baseTorsoY - 0.03, 0, 0, baseTorsoY + 0.045, 0, 0, baseTorsoY - 0.03, 0, 0, baseTorsoY + 0.045, 0, 0, baseTorsoY - 0.03, 0],
    ),
    makeEulerTrack('Torso', [0, 0.52], [[0.2, 0, 0], [0.2, 0, 0]]),
    makeEulerTrack('LegL', [0, 0.13, 0.26, 0.39, 0.52], [[0, 0, 0], [0.95, 0, 0], [0, 0, 0], [-0.9, 0, 0], [0, 0, 0]]),
    makeEulerTrack('LegR', [0, 0.13, 0.26, 0.39, 0.52], [[0, 0, 0], [-0.9, 0, 0], [0, 0, 0], [0.95, 0, 0], [0, 0, 0]]),
    makeEulerTrack('ArmL', [0, 0.13, 0.26, 0.39, 0.52], [[0, 0, 0.09], [-0.88, 0, 0.09], [0, 0, 0.09], [0.88, 0, 0.09], [0, 0, 0.09]]),
    makeEulerTrack('ArmR', [0, 0.13, 0.26, 0.39, 0.52], [[0, 0, -0.09], [0.88, 0, -0.09], [0, 0, -0.09], [-0.88, 0, -0.09], [0, 0, -0.09]]),
  ]);

  const crouchClip = new THREE.AnimationClip('Crouch', 1.2, [
    new THREE.VectorKeyframeTrack('Torso.position', [0, 0.6, 1.2], [0, 0.56, 0, 0, 0.54, 0, 0, 0.56, 0]),
    makeEulerTrack('Torso', [0, 1.2], [[0.32, 0, 0], [0.32, 0, 0]]),
    new THREE.VectorKeyframeTrack('LegL.position', [0, 1.2], [-0.11, 0.62, 0.05, -0.11, 0.62, 0.05]),
    new THREE.VectorKeyframeTrack('LegR.position', [0, 1.2], [0.11, 0.62, -0.08, 0.11, 0.62, -0.08]),
    makeEulerTrack('LegL', [0, 1.2], [[-0.65, 0, 0], [-0.65, 0, 0]]),
    makeEulerTrack('LegR', [0, 1.2], [[-0.4, 0, 0], [-0.4, 0, 0]]),
    makeEulerTrack('ArmR', [0, 1.2], [[-0.95, 0, -0.1], [-0.95, 0, -0.1]]),
    makeEulerTrack('ArmL', [0, 1.2], [[-0.75, 0.2, 0.12], [-0.75, 0.2, 0.12]]),
  ]);

  const proneClip = new THREE.AnimationClip('Prone', 1.2, [
    new THREE.VectorKeyframeTrack('Torso.position', [0, 1.2], [0, 0.26, -0.1, 0, 0.26, -0.1]),
    makeEulerTrack('Torso', [0, 1.2], [[1.35, 0, 0], [1.35, 0, 0]]),
    new THREE.VectorKeyframeTrack('LegL.position', [0, 1.2], [-0.11, 0.16, -0.12, -0.11, 0.16, -0.12]),
    new THREE.VectorKeyframeTrack('LegR.position', [0, 1.2], [0.11, 0.16, -0.12, 0.11, 0.16, -0.12]),
    makeEulerTrack('LegL', [0, 1.2], [[1.48, 0, 0], [1.48, 0, 0]]),
    makeEulerTrack('LegR', [0, 1.2], [[1.48, 0, 0], [1.48, 0, 0]]),
    makeEulerTrack('Head', [0, 1.2], [[-0.95, 0, 0], [-0.95, 0, 0]]),
    makeEulerTrack('ArmR', [0, 1.2], [[-1.35, 0, -0.1], [-1.35, 0, -0.1]]),
    makeEulerTrack('ArmL', [0, 1.2], [[-1.25, 0.15, 0.1], [-1.25, 0.15, 0.1]]),
  ]);

  const jumpClip = new THREE.AnimationClip('Jump', 0.6, [
    makeEulerTrack('Torso', [0, 0.3, 0.6], [[-0.08, 0, 0], [0.05, 0, 0], [-0.08, 0, 0]]),
    makeEulerTrack('ArmL', [0, 0.3, 0.6], [[-0.65, 0, 0.42], [-0.85, 0, 0.52], [-0.65, 0, 0.42]]),
    makeEulerTrack('ArmR', [0, 0.3, 0.6], [[-0.65, 0, -0.42], [-0.85, 0, -0.52], [-0.65, 0, -0.42]]),
    makeEulerTrack('LegL', [0, 0.3, 0.6], [[0.48, 0, 0], [0.58, 0, 0], [0.48, 0, 0]]),
    makeEulerTrack('LegR', [0, 0.3, 0.6], [[-0.36, 0, 0], [-0.26, 0, 0], [-0.36, 0, 0]]),
  ]);

  const landClip = new THREE.AnimationClip('Land', 0.28, [
    new THREE.VectorKeyframeTrack(
      'Torso.position',
      [0, 0.12, 0.28],
      [0, baseTorsoY - 0.12, 0, 0, baseTorsoY - 0.15, 0, 0, baseTorsoY, 0],
    ),
    makeEulerTrack('Torso', [0, 0.12, 0.28], [[0.22, 0, 0], [0.28, 0, 0], [0, 0, 0]]),
    makeEulerTrack('ArmL', [0, 0.12, 0.28], [[0.25, 0, 0.25], [0.3, 0, 0.28], [0, 0, 0.07]]),
    makeEulerTrack('ArmR', [0, 0.12, 0.28], [[0.25, 0, -0.25], [0.3, 0, -0.28], [0, 0, -0.07]]),
    makeEulerTrack('LegL', [0, 0.12, 0.28], [[-0.28, 0, 0], [-0.34, 0, 0], [0, 0, 0]]),
    makeEulerTrack('LegR', [0, 0.12, 0.28], [[-0.28, 0, 0], [-0.34, 0, 0], [0, 0, 0]]),
  ]);

  const waveClip = new THREE.AnimationClip('Wave', 1.0, [
    makeEulerTrack('ArmR', [0, 0.25, 0.5, 0.75, 1.0], [[0, 0, -0.1], [0, 0, -2.4], [0, 0, -2.0], [0, 0, -2.5], [0, 0, -0.1]]),
    makeEulerTrack('Head', [0, 0.5, 1.0], [[0, 0, 0], [-0.08, 0.15, 0], [0, 0, 0]]),
  ]);

  const sitClip = new THREE.AnimationClip('Sit', 2.0, [
    new THREE.VectorKeyframeTrack('Torso.position', [0, 1.0, 2.0], [0, 0.54, -0.05, 0, 0.55, -0.05, 0, 0.54, -0.05]),
    new THREE.VectorKeyframeTrack('LegL.position', [0, 2.0], [-0.13, 0.52, 0.08, -0.13, 0.52, 0.08]),
    new THREE.VectorKeyframeTrack('LegR.position', [0, 2.0], [0.13, 0.52, 0.08, 0.13, 0.52, 0.08]),
    makeEulerTrack('LegL', [0, 2.0], [[-1.35, 0, 0.08], [-1.35, 0, 0.08]]),
    makeEulerTrack('LegR', [0, 2.0], [[-1.35, 0, -0.08], [-1.35, 0, -0.08]]),
    makeEulerTrack('ArmL', [0, 1.0, 2.0], [[-0.65, 0, 0.12], [-0.62, 0, 0.12], [-0.65, 0, 0.12]]),
    makeEulerTrack('ArmR', [0, 1.0, 2.0], [[-0.65, 0, -0.12], [-0.62, 0, -0.12], [-0.65, 0, -0.12]]),
  ]);

  const actionClip = new THREE.AnimationClip('Action', 0.3, [
    makeEulerTrack('ArmR', [0, 0.12, 0.3], [[-1.48, 0, 0], [-1.72, 0, 0], [-1.48, 0, 0]]),
    makeEulerTrack('Torso', [0, 0.12, 0.3], [[0, 0.1, 0], [-0.06, 0.16, 0], [0, 0.1, 0]]),
  ]);

  const reloadClip = new THREE.AnimationClip('Reload', 0.7, [
    makeEulerTrack('ArmR', [0, 0.35, 0.7], [[-0.7, 0.25, -0.1], [-1.1, 0.35, -0.15], [-0.7, 0.25, -0.1]]),
    makeEulerTrack('ArmL', [0, 0.35, 0.7], [[-0.85, -0.35, 0.2], [-1.15, -0.45, 0.25], [-0.85, -0.35, 0.2]]),
  ]);

  return [idleClip, walkClip, runClip, crouchClip, proneClip, jumpClip, landClip, waveClip, sitClip, actionClip, reloadClip];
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
  matJacket.name = 'MatJacket';
  const matShirt = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.82, metalness: 0.05 });
  const matPants = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.84, metalness: 0.06 });
  matPants.name = 'MatPants';
  const matBelt = new THREE.MeshStandardMaterial({ color: 0x1f140e, roughness: 0.4, metalness: 0.35 });
  const matVisor = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xdc2626,
    emissiveIntensity: 0.9,
    roughness: 0.2,
    metalness: 0.85,
  });
  matVisor.name = 'MatVisor';
  const matSneakers = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.25 });
  const matSole = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7 });

  const torsoPivot = new THREE.Group();
  torsoPivot.name = 'Torso';
  torsoPivot.position.set(0, 0.92, 0);
  root.add(torsoPivot);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.165, 0.16, 12), matPants);
  pelvis.name = 'PelvisMesh';
  pelvis.scale.set(1.12, 1, 0.74);
  pelvis.position.set(0, 0.03, 0);
  torsoPivot.add(pelvis);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.184, 0.184, 0.045, 12), matBelt);
  belt.scale.set(1.13, 1, 0.76);
  belt.position.set(0, 0.11, 0);
  torsoPivot.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.042, 0.03), matVisor);
  buckle.name = 'VisorMesh';
  buckle.position.set(0, 0.11, 0.138);
  torsoPivot.add(buckle);

  const innerShirt = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.165, 0.46, 12), matShirt);
  innerShirt.scale.set(1.16, 1, 0.72);
  innerShirt.position.set(0, 0.34, 0);
  torsoPivot.add(innerShirt);

  const jacketBody = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.185, 0.44, 14), matJacket);
  jacketBody.name = 'JacketMesh';
  jacketBody.scale.set(1.18, 1, 0.76);
  jacketBody.position.set(0, 0.34, -0.01);
  torsoPivot.add(jacketBody);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.09, 12), matJacket);
  collar.name = 'JacketMesh';
  collar.position.set(0, 0.56, -0.01);
  torsoPivot.add(collar);

  const zipAccentL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.38, 0.03), matVisor);
  zipAccentL.name = 'VisorMesh';
  zipAccentL.position.set(-0.08, 0.34, 0.145);
  const zipAccentR = zipAccentL.clone();
  zipAccentR.position.x = 0.08;
  torsoPivot.add(zipAccentL, zipAccentR);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.075, 0.13, 10), matSkin);
  neck.position.set(0, 0.6, 0.01);
  torsoPivot.add(neck);

  const headPivot = new THREE.Group();
  headPivot.name = 'Head';
  headPivot.position.set(0, 0.65, 0.01);
  torsoPivot.add(headPivot);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.132, 14, 12), matSkin);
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

  const hairCrown = new THREE.Mesh(new THREE.SphereGeometry(0.137, 12, 10), matHair);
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
    shoulder.name = `${name}Sleeve`;
    shoulder.position.set(0, -0.02, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.28, 10), matJacket);
    sleeve.name = `${name}Sleeve`;
    sleeve.position.set(0, -0.17, 0);
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.22, 10), matSkin);
    forearm.position.set(0, -0.39, 0);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.095, 0.075), matSkin);
    hand.position.set(0, -0.52, 0.01);
    armPivot.add(shoulder, sleeve, forearm, hand);

    if (name === 'ArmL') {
      const watch = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.032, 0.062), matVisor);
      watch.name = 'VisorMesh';
      watch.position.set(0, -0.46, 0);
      armPivot.add(watch);
    }

    if (name === 'ArmR') {
      const handMount = new THREE.Group();
      handMount.name = 'HandMountR';
      handMount.position.set(0, -0.52, 0.07);
      armPivot.add(handMount);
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
    thigh.name = `${name}Thigh`;
    thigh.position.set(0, -0.22, 0);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.062, 0.4, 10), matPants);
    shin.name = `${name}Shin`;
    shin.position.set(0, -0.6, 0);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.24), matSneakers);
    shoe.position.set(0, -0.84, 0.035);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.126, 0.035, 0.246), matSole);
    sole.position.set(0, -0.895, 0.035);
    legPivot.add(thigh, shin, shoe, sole);
  };
  buildLeg('LegL', -0.105);
  buildLeg('LegR', 0.105);

  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return { scene: root, animations: createAnimationClips(0.92) };
}

export function buildNpcModel(): BuiltModelAsset {
  const root = new THREE.Group();
  root.name = 'NpcRoot';

  const matJacket = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.72, metalness: 0.12 });
  const matPants = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.85, metalness: 0.05 });
  const matBoots = new THREE.MeshStandardMaterial({ color: 0x0f1218, roughness: 0.35, metalness: 0.35 });
  const matSkin = new THREE.MeshStandardMaterial({ color: 0xc28a65, roughness: 0.65, metalness: 0.02 });
  const matHair = new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.75 });
  const matVisor = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.6,
    roughness: 0.2,
    metalness: 0.8,
  });

  const torsoPivot = new THREE.Group();
  torsoPivot.name = 'Torso';
  torsoPivot.position.set(0, 0.88, 0);
  root.add(torsoPivot);

  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.21), matPants);
  pelvis.name = 'PelvisMesh';
  pelvis.position.set(0, 0.04, 0);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.24), matJacket);
  chest.name = 'JacketMesh';
  chest.position.set(0, 0.32, 0);
  torsoPivot.add(pelvis, chest);

  const headPivot = new THREE.Group();
  headPivot.name = 'Head';
  headPivot.position.set(0, 0.62, 0);
  torsoPivot.add(headPivot);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8), matSkin);
  headMesh.position.set(0, 0.14, 0);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), matHair);
  hair.scale.set(1, 0.65, 1);
  hair.position.set(0, 0.2, -0.01);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 0.04), matVisor);
  visor.name = 'VisorMesh';
  visor.position.set(0, 0.15, 0.115);
  headPivot.add(headMesh, hair, visor);

  const buildArm = (name: string, xOffset: number) => {
    const armPivot = new THREE.Group();
    armPivot.name = name;
    armPivot.position.set(xOffset, 0.52, 0);
    torsoPivot.add(armPivot);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.38, 0.12), matJacket);
    sleeve.name = `${name}Sleeve`;
    sleeve.position.set(0, -0.21, 0);
    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.11, 0.11), matSkin);
    glove.position.set(0, -0.45, 0);
    armPivot.add(sleeve, glove);
  };
  buildArm('ArmL', -0.28);
  buildArm('ArmR', 0.28);

  const buildLeg = (name: string, xOffset: number) => {
    const legPivot = new THREE.Group();
    legPivot.name = name;
    legPivot.position.set(xOffset, 0.88, 0);
    root.add(legPivot);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.39, 0.15), matPants);
    thigh.name = `${name}Thigh`;
    thigh.position.set(0, -0.22, 0);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.34, 0.14), matPants);
    shin.name = `${name}Shin`;
    shin.position.set(0, -0.58, 0);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.13, 0.22), matBoots);
    boot.position.set(0, -0.81, 0.03);
    legPivot.add(thigh, shin, boot);
  };
  buildLeg('LegL', -0.11);
  buildLeg('LegR', 0.11);

  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return { scene: root, animations: createAnimationClips(0.88) };
}

export function buildDetailedWeaponMesh(weaponId: WeaponId): THREE.Group | null {
  if (weaponId === 'fist') return null;

  const g = new THREE.Group();
  const metalDark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.32, metalness: 0.85 });
  const gunSteel = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.28, metalness: 0.88 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.72, metalness: 0.08 });
  const oliveMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.65, metalness: 0.25 });

  if (weaponId === 'pistol') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.07, 0.28), metalDark);
    slide.position.set(0, 0.05, 0.1);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.14, 0.07), gunSteel);
    grip.position.set(0, -0.04, 0.02);
    grip.rotation.x = 0.22;
    const sight = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.02, 0.03),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
    );
    sight.position.set(0, 0.095, 0.2);
    g.add(slide, grip, sight);
  } else if (weaponId === 'shotgun') {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.58, 8), gunSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.06, 0.24);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.065, 0.2), woodMat);
    pump.position.set(0, 0.025, 0.28);
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.24), metalDark);
    receiver.position.set(0, 0.04, 0.02);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.22), woodMat);
    stock.position.set(0, 0.01, -0.16);
    stock.rotation.x = 0.15;
    g.add(barrel, pump, receiver, stock);
  } else if (weaponId === 'ak47') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.32), metalDark);
    receiver.position.set(0, 0.04, 0.08);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.42, 8), gunSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.055, 0.42);
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.075, 0.22), woodMat);
    handguard.position.set(0, 0.04, 0.31);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.11, 0.24), woodMat);
    stock.position.set(0, 0.015, -0.18);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.18, 0.075), metalDark);
    mag.position.set(0, -0.09, 0.16);
    mag.rotation.x = -0.35;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.12, 0.06), woodMat);
    grip.position.set(0, -0.05, 0.01);
    grip.rotation.x = 0.28;
    g.add(receiver, barrel, handguard, stock, mag, grip);
  } else if (weaponId === 'sniper') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.09, 0.42), oliveMat);
    body.position.set(0, 0.04, 0.08);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.62, 8), gunSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.06, 0.56);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.26, 10), metalDark);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.12, 0.12);
    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.02, 8),
      new THREE.MeshBasicMaterial({ color: 0x34d399 }),
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0.12, 0.255);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.1, 0.26), oliveMat);
    stock.position.set(0, 0.02, -0.2);
    g.add(body, barrel, scope, lens, stock);
  } else if (weaponId === 'rpg') {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.88, 12), oliveMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.08, 0.16);
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.09, 0.22), woodMat);
    shield.position.set(0, 0.08, 0.18);
    const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.24, 10), new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.5 }));
    warhead.rotation.x = Math.PI / 2;
    warhead.position.set(0, 0.08, 0.68);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.07), metalDark);
    grip.position.set(0, -0.02, 0.24);
    g.add(tube, shield, warhead, grip);
  }

  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return g;
}

export function buildWeaponPropMesh(colorHex: number, isRifle = false): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.78 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const barrelLen = isRifle ? 0.64 : 0.36;
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, barrelLen), bodyMat);
  receiver.position.set(0, 0.04, barrelLen * 0.45);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.08), bodyMat);
  grip.position.set(0, -0.05, 0.04);
  grip.rotation.x = 0.25;
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, barrelLen * 0.65), glowMat);
  core.position.set(0, 0.07, barrelLen * 0.5);
  g.add(receiver, grip, core);
  return g;
}

export function buildBikeModel(variant: 'sport_bike' | 'super_bike' | 'dirt_bike'): BuiltModelAsset {
  const root = new THREE.Group();
  root.name = `Bike_${variant}`;

  const colors = {
    sport_bike: 0xdc2626,
    super_bike: 0x0284c7,
    dirt_bike: 0x16a34a,
  };
  const wheelRadius = variant === 'dirt_bike' ? 0.38 : 0.34;
  const tireWidth = variant === 'dirt_bike' ? 0.14 : 0.19;

  const matPaint = new THREE.MeshPhysicalMaterial({
    color: colors[variant],
    metalness: 0.72,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
  });
  const matTrim = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.45 });
  const matSteel = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.88 });
  const matRubber = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.88, metalness: 0.04 });
  const matSeat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.82 });
  const matHeadlight = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 2.0,
  });
  const matTaillight = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.8,
  });

  const chassis = new THREE.Group();
  chassis.name = 'Chassis';
  root.add(chassis);

  // Main Engine & Frame Core
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 1.1), matTrim);
  frame.position.set(0, 0.55, 0);
  chassis.add(frame);

  // Sculpted Fuel Tank
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.52), matPaint);
  tank.name = 'BodyHull';
  tank.position.set(0, 0.88, 0.22);
  tank.rotation.x = -0.18;
  chassis.add(tank);

  // Fairing / Nose Cowl
  const cowl = new THREE.Mesh(
    new THREE.BoxGeometry(variant === 'dirt_bike' ? 0.24 : 0.42, 0.34, 0.48),
    matPaint,
  );
  cowl.name = 'BodyHull';
  cowl.position.set(0, 0.92, 0.58);
  cowl.rotation.x = 0.28;
  chassis.add(cowl);

  if (variant !== 'dirt_bike') {
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.2, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x0b1526, roughness: 0.1, metalness: 0.9 }),
    );
    screen.position.set(0, 1.1, 0.62);
    screen.rotation.x = -0.65;
    chassis.add(screen);
  }

  // Rider Seat
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.68), matSeat);
  seat.position.set(0, 0.82, -0.28);
  chassis.add(seat);

  // Rear Tail Fairing
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.15, 0.45), matPaint);
  tail.name = 'BodyHull';
  tail.position.set(0, 0.88, -0.74);
  tail.rotation.x = -0.25;
  chassis.add(tail);

  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.06), matTaillight);
  tl.name = 'TaillightR';
  tl.position.set(0, 0.92, -0.96);
  chassis.add(tl);

  // Exhaust Pipe
  const exhaustGeo = new THREE.CylinderGeometry(0.055, 0.045, 0.72, 10);
  exhaustGeo.rotateX(Math.PI / 2);
  const exhaust = new THREE.Mesh(exhaustGeo, matSteel);
  exhaust.position.set(0.22, 0.42, -0.45);
  exhaust.rotation.x = -0.15;
  chassis.add(exhaust);

  // Underglow strip
  const underglow = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.025, 0.9),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.2 }),
  );
  underglow.name = 'Underglow';
  underglow.position.set(0, 0.32, 0);
  chassis.add(underglow);

  // Steering Fork + Handlebars + Front Wheel
  const steerFork = new THREE.Group();
  steerFork.name = 'SteerFL';
  steerFork.position.set(0, wheelRadius, 0.76);
  chassis.add(steerFork);

  const forkL = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.85, 8), matSteel);
  forkL.position.set(-0.14, 0.36, -0.06);
  forkL.rotation.x = -0.28;
  const forkR = forkL.clone();
  forkR.position.x = 0.14;
  steerFork.add(forkL, forkR);

  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.68, 8), matTrim);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 0.78, -0.16);
  steerFork.add(handlebar);

  const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.08), matHeadlight);
  headlight.position.set(0, 0.58, 0.02);
  steerFork.add(headlight);

  const buildBikeWheel = (wheelName: string): THREE.Group => {
    const spin = new THREE.Group();
    spin.name = wheelName;
    const tireGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, tireWidth, 18);
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(wheelRadius * 0.64, wheelRadius * 0.64, tireWidth + 0.02, 12);
    rimGeo.rotateZ(Math.PI / 2);
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(tireWidth + 0.03, wheelRadius * 1.15, 0.05), matPaint);
    spin.add(new THREE.Mesh(tireGeo, matRubber), new THREE.Mesh(rimGeo, matSteel), spoke);
    return spin;
  };

  const frontWheel = buildBikeWheel('WheelF');
  steerFork.add(frontWheel);

  const rearWheelHolder = new THREE.Group();
  rearWheelHolder.position.set(0, wheelRadius, -0.76);
  rearWheelHolder.add(buildBikeWheel('WheelR'));
  chassis.add(rearWheelHolder);

  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return { scene: root, animations: [] };
}

export function buildVehicleModel(variant: 'sedan' | 'coupe' | 'suv' | 'hyper'): BuiltModelAsset {
  const root = new THREE.Group();
  root.name = `Vehicle_${variant}`;

  const bodyColors = {
    sedan: 0x1e293b,
    coupe: 0x991b1b,
    suv: 0x14532d,
    hyper: 0xb91c1c,
  };
  const length = variant === 'coupe' ? 4.1 : variant === 'suv' ? 4.5 : variant === 'hyper' ? 4.4 : 4.3;
  const width = variant === 'suv' ? 1.98 : variant === 'hyper' ? 2.02 : 1.88;
  const cabinHeight = variant === 'suv' ? 0.72 : variant === 'hyper' ? 0.42 : variant === 'coupe' ? 0.5 : 0.58;
  const bodyHeight = variant === 'suv' ? 0.68 : variant === 'hyper' ? 0.46 : 0.56;
  const wheelRadius = variant === 'suv' ? 0.42 : 0.36;

  const matPaint = new THREE.MeshPhysicalMaterial({
    color: bodyColors[variant],
    metalness: 0.78,
    roughness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
  });
  const matTrim = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.58, metalness: 0.35 });
  const matGlass = new THREE.MeshStandardMaterial({ color: 0x0b1526, roughness: 0.08, metalness: 0.92 });
  const matRubber = new THREE.MeshStandardMaterial({ color: 0x121417, roughness: 0.88, metalness: 0.05 });
  const matRim = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.2, metalness: 0.92 });
  const matHeadlight = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 1.8,
    roughness: 0.1,
  });
  const matTaillight = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  const chassis = new THREE.Group();
  chassis.name = 'Chassis';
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
  hullMesh.name = 'BodyHull';
  hullMesh.position.y = groundClearance;
  chassis.add(hullMesh);

  const bumperFront = new THREE.Mesh(new THREE.BoxGeometry(width + 0.02, 0.2, 0.22), matTrim);
  bumperFront.position.set(0, groundClearance + 0.11, halfL - 0.04);
  const bumperRear = new THREE.Mesh(new THREE.BoxGeometry(width + 0.02, 0.22, 0.24), matTrim);
  bumperRear.position.set(0, groundClearance + 0.12, -halfL + 0.04);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(width * 0.48, 0.18, 0.08), matTrim);
  grille.position.set(0, groundClearance + 0.28, halfL + 0.02);
  chassis.add(bumperFront, bumperRear, grille);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(width - 0.24, cabinHeight * 0.82, 0.12), matGlass);
  windshield.position.set(0, groundClearance + bodyHeight + cabinHeight * 0.45, halfL * 0.26);
  windshield.rotation.x = -0.62;
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(width - 0.26, cabinHeight * 0.78, 0.12), matGlass);
  rearGlass.position.set(0, groundClearance + bodyHeight + cabinHeight * 0.45, -halfL * 0.56);
  rearGlass.rotation.x = 0.66;
  const sideWindows = new THREE.Mesh(new THREE.BoxGeometry(width - 0.04, cabinHeight * 0.64, length * 0.34), matGlass);
  sideWindows.position.set(0, groundClearance + bodyHeight + cabinHeight * 0.46, -halfL * 0.12);
  chassis.add(windshield, rearGlass, sideWindows);

  const hlLeft = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.08), matHeadlight);
  hlLeft.position.set(-width * 0.34, groundClearance + bodyHeight * 0.56, halfL + 0.02);
  const hlRight = hlLeft.clone();
  hlRight.position.x = width * 0.34;
  chassis.add(hlLeft, hlRight);

  const tlLeft = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.08), matTaillight);
  tlLeft.name = 'TaillightL';
  tlLeft.position.set(-width * 0.33, groundClearance + bodyHeight * 0.65, -halfL - 0.01);
  const tlRight = tlLeft.clone();
  tlRight.name = 'TaillightR';
  tlRight.position.x = width * 0.33;
  chassis.add(tlLeft, tlRight);

  const mirrorL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.12), matTrim);
  mirrorL.position.set(-width * 0.53, groundClearance + bodyHeight + 0.08, halfL * 0.18);
  const mirrorR = mirrorL.clone();
  mirrorR.position.x = width * 0.53;
  chassis.add(mirrorL, mirrorR);

  const exhaustGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.16, 10);
  exhaustGeo.rotateX(Math.PI / 2);
  const exL = new THREE.Mesh(exhaustGeo, matRim);
  exL.position.set(-width * 0.25, groundClearance + 0.08, -halfL - 0.04);
  const exR = exL.clone();
  exR.position.x = width * 0.25;
  chassis.add(exL, exR);

  if (variant === 'coupe' || variant === 'hyper') {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(width * 0.92, 0.05, 0.28), matTrim);
    wing.position.set(0, groundClearance + bodyHeight + (variant === 'hyper' ? 0.24 : 0.14), -halfL + 0.16);
    chassis.add(wing);
  }

  const underglowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });
  const underglow = new THREE.Mesh(new THREE.BoxGeometry(width * 0.72, 0.03, length * 0.65), underglowMat);
  underglow.name = 'Underglow';
  underglow.position.set(0, groundClearance - 0.02, 0);
  chassis.add(underglow);

  const wheelZFront = halfL * 0.62;
  const wheelZRear = -halfL * 0.62;
  const wheelX = width * 0.46;

  const createWheel = (steerName: string | null, wheelName: string, x: number, z: number) => {
    const holder = new THREE.Group();
    if (steerName) holder.name = steerName;
    holder.position.set(x, wheelRadius, z);
    root.add(holder);

    const spinGroup = new THREE.Group();
    spinGroup.name = wheelName;
    holder.add(spinGroup);

    const tireGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.26, 16);
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(wheelRadius * 0.62, wheelRadius * 0.62, 0.28, 12);
    rimGeo.rotateZ(Math.PI / 2);
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.29, wheelRadius * 1.1, 0.06), matTrim);
    spinGroup.add(new THREE.Mesh(tireGeo, matRubber), new THREE.Mesh(rimGeo, matRim), spoke);
  };

  createWheel('SteerFL', 'WheelFL', -wheelX, wheelZFront);
  createWheel('SteerFR', 'WheelFR', wheelX, wheelZFront);
  createWheel(null, 'WheelRL', -wheelX, wheelZRear);
  createWheel(null, 'WheelRR', wheelX, wheelZRear);

  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return { scene: root, animations: [] };
}

export function buildTreeModel(): BuiltModelAsset {
  const root = new THREE.Group();
  root.name = 'CityTree';

  const matBark = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.9, metalness: 0.02 });
  const matLeaf1 = new THREE.MeshStandardMaterial({ color: 0x227042, roughness: 0.78, metalness: 0.02 });
  const matLeaf2 = new THREE.MeshStandardMaterial({ color: 0x2f8a52, roughness: 0.72, metalness: 0.04 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 2.6, 8), matBark);
  trunk.position.y = 1.3;
  root.add(trunk);

  const curb = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.82, 0.24, 8),
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85, metalness: 0.1 }),
  );
  curb.position.y = 0.12;
  root.add(curb);

  const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 1), matLeaf1);
  crown1.position.set(0, 3.3, 0);
  const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1, 1), matLeaf2);
  crown2.position.set(0.55, 4.0, 0.35);
  const crown3 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0, 1), matLeaf2);
  crown3.position.set(-0.5, 3.85, -0.3);
  root.add(crown1, crown2, crown3);

  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return { scene: root, animations: [] };
}
