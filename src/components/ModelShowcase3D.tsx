import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildBikeModel, buildPlayerModel, buildVehicleModel } from '../game/gltfFactory';

type ShowcaseModelId = 'protagonist' | 'hyper' | 'super_bike';

interface ModelShowcase3DProps {
  className?: string;
}

export const ModelShowcase3D: React.FC<ModelShowcase3DProps> = ({ className = '' }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [selected, setSelected] = useState<ShowcaseModelId>('protagonist');
  const [wireframe, setWireframe] = useState(false);

  const selectedRef = useRef<ShowcaseModelId>(selected);
  const wireRef = useRef<boolean>(wireframe);
  selectedRef.current = selected;
  wireRef.current = wireframe;

  const rebuildModelRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    rebuildModelRef.current?.();
  }, [selected, wireframe]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight));
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0c12);

    const camera = new THREE.PerspectiveCamera(
      45,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      100,
    );
    camera.position.set(2.6, 1.85, 3.8);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = 2.0;
    controls.maxDistance = 7.5;
    controls.target.set(0, 0.85, 0);

    scene.add(new THREE.HemisphereLight(0xbbe1ff, 0x262933, 1.3));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.3);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);

    const crimsonRim = new THREE.DirectionalLight(0xdc2626, 1.6);
    crimsonRim.position.set(-4, 3, -4);
    scene.add(crimsonRim);

    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(2.3, 2.5, 0.12, 32),
      new THREE.MeshStandardMaterial({ color: 0x16171f, roughness: 0.45, metalness: 0.6 }),
    );
    floor.position.y = -0.06;
    scene.add(floor);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.15, 2.26, 48),
      new THREE.MeshBasicMaterial({ color: 0xdc2626, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    scene.add(ring);

    let currentGroup: THREE.Group | null = null;
    let mixer: THREE.AnimationMixer | null = null;

    const rebuild = () => {
      if (currentGroup) {
        scene.remove(currentGroup);
        currentGroup = null;
      }
      mixer = null;

      const id = selectedRef.current;
      const built =
        id === 'protagonist'
          ? buildPlayerModel()
          : id === 'super_bike'
            ? buildBikeModel('super_bike')
            : buildVehicleModel('hyper');

      currentGroup = built.scene;
      if (id === 'hyper') {
        currentGroup.scale.setScalar(0.76);
        controls.target.set(0, 0.55, 0);
      } else if (id === 'super_bike') {
        currentGroup.scale.setScalar(1.05);
        controls.target.set(0, 0.6, 0);
      } else {
        controls.target.set(0, 0.92, 0);
      }

      currentGroup.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.isMesh && m.material) {
          const mat = m.material as THREE.MeshStandardMaterial;
          if (typeof mat.wireframe === 'boolean') {
            mat.wireframe = wireRef.current;
          }
        }
      });

      scene.add(currentGroup);
      if (built.animations.length > 0) {
        mixer = new THREE.AnimationMixer(currentGroup);
        mixer.clipAction(built.animations[0]).play();
      }
    };

    rebuildModelRef.current = rebuild;
    rebuild();

    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      if (currentGroup) {
        currentGroup.rotation.y += dt * 0.42;
      }
      mixer?.update(dt);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className={`overflow-hidden rounded-2xl border border-[#24252d] bg-[#0b0c12] ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#24252d] px-4 py-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'protagonist' as const, label: 'Indian Protagonist' },
            { id: 'hyper' as const, label: 'Phantom Hypercar' },
            { id: 'super_bike' as const, label: 'Ninja Superbike V4' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelected(item.id)}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                selected === item.id
                  ? 'bg-red-600 text-white'
                  : 'border border-[#2b2d36] bg-[#14151c] text-slate-300 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setWireframe((v) => !v)}
          className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-bold ${
            wireframe
              ? 'border-red-500 bg-red-950/60 text-red-300'
              : 'border-[#2b2d36] bg-[#14151c] text-slate-300'
          }`}
        >
          {wireframe ? 'Wireframe: ON' : 'Wireframe: OFF'}
        </button>
      </div>
      <div ref={mountRef} className="h-[320px] w-full sm:h-[380px]" />
      <div className="border-t border-[#24252d] px-4 py-2 text-[11px] text-slate-400">
        Drag to orbit 360° · Scroll or pinch to zoom · Live WebGL GLB Asset Inspection
      </div>
    </div>
  );
};
