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
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Asphalt Road with dashed center line & shoulder stripes
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 256;
  roadCanvas.height = 256;
  const rCtx = roadCanvas.getContext('2d')!;
  rCtx.fillStyle = '#1f232c';
  rCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 24 + Math.floor(Math.random() * 22);
    rCtx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    rCtx.fillRect(x, y, 2, 2);
  }
  // Edge lines
  rCtx.fillStyle = '#94a3b8';
  rCtx.fillRect(10, 0, 4, 256);
  rCtx.fillRect(242, 0, 4, 256);
  // Center dashed yellow line
  rCtx.fillStyle = '#eab308';
  for (let y = 16; y < 256; y += 64) {
    rCtx.fillRect(125, y, 6, 34);
  }
  const asphaltRoad = finalizeTexture(roadCanvas, maxAnisotropy, 1, 1);

  // 2. Intersection Asphalt with crosswalks
  const intCanvas = document.createElement('canvas');
  intCanvas.width = 256;
  intCanvas.height = 256;
  const iCtx = intCanvas.getContext('2d')!;
  iCtx.fillStyle = '#1d2129';
  iCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) {
    const v = 22 + Math.floor(Math.random() * 20);
    iCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    iCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  iCtx.fillStyle = '#cbd5e1';
  for (let s = 28; s < 228; s += 26) {
    iCtx.fillRect(s, 8, 12, 24);
    iCtx.fillRect(s, 224, 12, 24);
    iCtx.fillRect(8, s, 24, 12);
    iCtx.fillRect(224, s, 24, 12);
  }
  const intersectionRoad = finalizeTexture(intCanvas, maxAnisotropy, 1, 1);

  // 3. Concrete Sidewalk tiles
  const swCanvas = document.createElement('canvas');
  swCanvas.width = 256;
  swCanvas.height = 256;
  const sCtx = swCanvas.getContext('2d')!;
  sCtx.fillStyle = '#475569';
  sCtx.fillRect(0, 0, 256, 256);
  sCtx.strokeStyle = '#334155';
  sCtx.lineWidth = 3;
  for (let g = 0; g <= 256; g += 64) {
    sCtx.beginPath();
    sCtx.moveTo(g, 0);
    sCtx.lineTo(g, 256);
    sCtx.stroke();
    sCtx.beginPath();
    sCtx.moveTo(0, g);
    sCtx.lineTo(256, g);
    sCtx.stroke();
  }
  for (let i = 0; i < 900; i++) {
    const shade = 65 + Math.floor(Math.random() * 35);
    sCtx.fillStyle = `rgba(${shade},${shade + 5},${shade + 12},0.35)`;
    sCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const sidewalk = finalizeTexture(swCanvas, maxAnisotropy, 1, 1);

  // 4. Park Grass
  const gCanvas = document.createElement('canvas');
  gCanvas.width = 256;
  gCanvas.height = 256;
  const gCtx = gCanvas.getContext('2d')!;
  gCtx.fillStyle = '#1b3629';
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2000; i++) {
    const g = 45 + Math.floor(Math.random() * 35);
    gCtx.fillStyle = `rgb(20,${g},34)`;
    gCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const grass = finalizeTexture(gCanvas, maxAnisotropy, 4, 4);

  // 5. Skyscraper Lit Window Grid Facade
  const bCanvas = document.createElement('canvas');
  bCanvas.width = 256;
  bCanvas.height = 512;
  const bCtx = bCanvas.getContext('2d')!;
  bCtx.fillStyle = '#141a26';
  bCtx.fillRect(0, 0, 256, 512);
  const cols = 8;
  const rows = 16;
  const padX = 7;
  const padY = 8;
  const wCell = 256 / cols;
  const hCell = 512 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = Math.random();
      if (lit > 0.45) {
        bCtx.fillStyle = lit > 0.85 ? '#fde68a' : lit > 0.68 ? '#7dd3fc' : '#38bdf8';
        bCtx.globalAlpha = 0.55 + Math.random() * 0.45;
      } else {
        bCtx.fillStyle = '#0c121d';
        bCtx.globalAlpha = 1;
      }
      bCtx.fillRect(c * wCell + padX, r * hCell + padY, wCell - padX * 2, hCell - padY * 2);
    }
  }
  bCtx.globalAlpha = 1;
  const skyscraperFacade = finalizeTexture(bCanvas, maxAnisotropy, 1, 1);

  // 6. Residential House Facade
  const hCanvas = document.createElement('canvas');
  hCanvas.width = 256;
  hCanvas.height = 256;
  const hCtx = hCanvas.getContext('2d')!;
  hCtx.fillStyle = '#363d4a';
  hCtx.fillRect(0, 0, 256, 256);
  // Subtle siding lines
  hCtx.fillStyle = 'rgba(15, 23, 42, 0.35)';
  for (let y = 0; y < 256; y += 16) {
    hCtx.fillRect(0, y, 256, 2);
  }
  // Warm windows
  const winCoords = [
    [36, 42],
    [156, 42],
    [36, 146],
    [156, 146],
  ];
  for (const [wx, wy] of winCoords) {
    hCtx.fillStyle = '#1e293b';
    hCtx.fillRect(wx - 4, wy - 4, 72, 64);
    hCtx.fillStyle = Math.random() > 0.25 ? '#fbbf24' : '#334155';
    hCtx.fillRect(wx, wy, 64, 56);
    hCtx.fillStyle = '#1e293b';
    hCtx.fillRect(wx + 30, wy, 4, 56);
    hCtx.fillRect(wx, wy + 26, 64, 4);
  }
  const houseFacade = finalizeTexture(hCanvas, maxAnisotropy, 1, 1);

  // 7. Radial Contact Shadow
  const cCanvas = document.createElement('canvas');
  cCanvas.width = 128;
  cCanvas.height = 128;
  const cCtx = cCanvas.getContext('2d')!;
  const grad = cCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, 128, 128);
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
