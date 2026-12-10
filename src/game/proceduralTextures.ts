import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltRoad: THREE.CanvasTexture;
  intersectionRoad: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  skyscraperFacade: THREE.CanvasTexture;
  houseFacade: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number, lowRam = false): ProceduralTextureSet {
  const texSize = lowRam ? 128 : 256;
  const s = texSize / 256;

  // 1. Bright-day crisp Asphalt Road with center dashed line & shoulder stripes
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = texSize;
  roadCanvas.height = texSize;
  const rCtx = roadCanvas.getContext('2d')!;
  rCtx.fillStyle = '#2b313c';
  rCtx.fillRect(0, 0, texSize, texSize);
  const roadDots = lowRam ? 450 : 1200;
  for (let i = 0; i < roadDots; i++) {
    const x = Math.random() * texSize;
    const y = Math.random() * texSize;
    const v = 38 + Math.floor(Math.random() * 24);
    rCtx.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
    rCtx.fillRect(x, y, 2, 2);
  }
  rCtx.fillStyle = '#e2e8f0';
  rCtx.fillRect(10 * s, 0, Math.max(2, 4 * s), texSize);
  rCtx.fillRect(242 * s, 0, Math.max(2, 4 * s), texSize);
  rCtx.fillStyle = '#facc15';
  for (let y = 16 * s; y < texSize; y += 64 * s) {
    rCtx.fillRect(125 * s, y, Math.max(2, 6 * s), 34 * s);
  }
  const asphaltRoad = finalizeTexture(roadCanvas, maxAnisotropy, 1, 1);

  // 2. Intersection Asphalt with crosswalks
  const intCanvas = document.createElement('canvas');
  intCanvas.width = texSize;
  intCanvas.height = texSize;
  const iCtx = intCanvas.getContext('2d')!;
  iCtx.fillStyle = '#292f3a';
  iCtx.fillRect(0, 0, texSize, texSize);
  iCtx.fillStyle = '#f1f5f9';
  for (let p = 28 * s; p < 228 * s; p += 26 * s) {
    iCtx.fillRect(p, 8 * s, 12 * s, 24 * s);
    iCtx.fillRect(p, 224 * s, 12 * s, 24 * s);
    iCtx.fillRect(8 * s, p, 24 * s, 12 * s);
    iCtx.fillRect(224 * s, p, 24 * s, 12 * s);
  }
  const intersectionRoad = finalizeTexture(intCanvas, maxAnisotropy, 1, 1);

  // 3. Daylight Concrete Sidewalk tiles
  const swCanvas = document.createElement('canvas');
  swCanvas.width = texSize;
  swCanvas.height = texSize;
  const sCtx = swCanvas.getContext('2d')!;
  sCtx.fillStyle = '#94a3b8';
  sCtx.fillRect(0, 0, texSize, texSize);
  sCtx.strokeStyle = '#64748b';
  sCtx.lineWidth = Math.max(1.5, 3 * s);
  for (let g = 0; g <= texSize; g += 64 * s) {
    sCtx.beginPath();
    sCtx.moveTo(g, 0);
    sCtx.lineTo(g, texSize);
    sCtx.stroke();
    sCtx.beginPath();
    sCtx.moveTo(0, g);
    sCtx.lineTo(texSize, g);
    sCtx.stroke();
  }
  const sidewalk = finalizeTexture(swCanvas, maxAnisotropy, 1, 1);

  // 4. Sunny Park Grass
  const gCanvas = document.createElement('canvas');
  gCanvas.width = texSize;
  gCanvas.height = texSize;
  const gCtx = gCanvas.getContext('2d')!;
  gCtx.fillStyle = '#2d6a4f';
  gCtx.fillRect(0, 0, texSize, texSize);
  const blades = lowRam ? 500 : 1400;
  for (let i = 0; i < blades; i++) {
    const g = 90 + Math.floor(Math.random() * 55);
    gCtx.fillStyle = `rgb(38,${g},62)`;
    gCtx.fillRect(Math.random() * texSize, Math.random() * texSize, 3, 3);
  }
  const grass = finalizeTexture(gCanvas, maxAnisotropy, 4, 4);

  // 5. Daylight Glass Skyscraper Facade
  const bCanvas = document.createElement('canvas');
  bCanvas.width = texSize;
  bCanvas.height = lowRam ? 256 : 512;
  const bCtx = bCanvas.getContext('2d')!;
  bCtx.fillStyle = '#334155';
  bCtx.fillRect(0, 0, bCanvas.width, bCanvas.height);
  const cols = 8;
  const rows = 14;
  const padX = 6 * s;
  const padY = 6 * s;
  const wCell = bCanvas.width / cols;
  const hCell = bCanvas.height / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const shade = Math.random();
      bCtx.fillStyle = shade > 0.65 ? '#bae6fd' : shade > 0.3 ? '#7dd3fc' : '#1e3a5f';
      bCtx.fillRect(c * wCell + padX, r * hCell + padY, wCell - padX * 2, hCell - padY * 2);
    }
  }
  const skyscraperFacade = finalizeTexture(bCanvas, maxAnisotropy, 1, 1);

  // 6. Bright Residential House Facade
  const hCanvas = document.createElement('canvas');
  hCanvas.width = texSize;
  hCanvas.height = texSize;
  const hCtx = hCanvas.getContext('2d')!;
  hCtx.fillStyle = '#e2d5c4';
  hCtx.fillRect(0, 0, texSize, texSize);
  hCtx.fillStyle = 'rgba(120, 100, 80, 0.25)';
  for (let y = 0; y < texSize; y += 16 * s) {
    hCtx.fillRect(0, y, texSize, Math.max(1, 2 * s));
  }
  const winCoords = [
    [36 * s, 42 * s],
    [156 * s, 42 * s],
    [36 * s, 146 * s],
    [156 * s, 146 * s],
  ];
  for (const [wx, wy] of winCoords) {
    hCtx.fillStyle = '#334155';
    hCtx.fillRect(wx - 4 * s, wy - 4 * s, 72 * s, 64 * s);
    hCtx.fillStyle = '#bae6fd';
    hCtx.fillRect(wx, wy, 64 * s, 56 * s);
  }
  const houseFacade = finalizeTexture(hCanvas, maxAnisotropy, 1, 1);

  // 7. Radial Contact Shadow
  const cSize = lowRam ? 64 : 128;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = cSize;
  cCanvas.height = cSize;
  const cCtx = cCanvas.getContext('2d')!;
  const halfC = cSize / 2;
  const grad = cCtx.createRadialGradient(halfC, halfC, 4, halfC, halfC, halfC - 4);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, cSize, cSize);
  const contactShadow = new THREE.CanvasTexture(cCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  return {
    asphaltRoad,
    intersectionRoad,
    sidewalk,
    grass,
    skyscraperFacade,
    houseFacade,
    contactShadow,
    dispose: () => {
      asphaltRoad.dispose();
      intersectionRoad.dispose();
      sidewalk.dispose();
      grass.dispose();
      skyscraperFacade.dispose();
      houseFacade.dispose();
      contactShadow.dispose();
    },
  };
}
