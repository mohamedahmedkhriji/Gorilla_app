import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RotateCw } from 'lucide-react';
import { BODY_MAP_MUSCLE_NAME, type BodyMapLevels, type BodyMapMuscle } from '../lib/muscle-map';
import { type BodyMapBody } from '../lib/body-map-body';
import {
  classifyMuscleAtPoint,
  fillMuscleOverlayVertexColors,
  SKIN_TONE_PRESETS,
  type MusclePaletteRgb,
  type SkinToneId,
  type SkinTonePreset,
} from '../lib/body-map-3d-zones';

type BodyMap3DProps = {
  body: BodyMapBody;
  className?: string;
  levels?: BodyMapLevels;
  onMuscle?: (muscle: BodyMapMuscle) => void;
  selected?: BodyMapMuscle | null;
  view?: 'front' | 'back' | 'both';
  onToggleBody?: (nextBody: BodyMapBody) => void;
  allowBodySwitch?: boolean;
  onWebGLUnsupported?: () => void;
};

type OverlayEntry = {
  colorAttr: THREE.BufferAttribute;
  glowColorAttr: THREE.BufferAttribute;
  positions: Float32Array;
  normals: Float32Array | null;
  vertexMuscles: Array<{ muscle: BodyMapMuscle; strength: number } | null>;
};

type SkinMaterialTarget = {
  material: THREE.MeshStandardMaterial;
  originalTexture: THREE.Texture | null;
  appliedTexture: THREE.Texture | null;
};

const SKIN_TONE_STORAGE_KEY = 'bodyMapSkinTone';

const MODEL_URLS: Record<BodyMapBody, string> = {
  male: '/models/male-body.glb?v=2',
  female: '/models/female-body.glb?v=2',
};

function getStoredSkinTone(): SkinToneId {
  if (typeof window === 'undefined') return 'natural';
  const saved = window.localStorage.getItem(SKIN_TONE_STORAGE_KEY);
  if (SKIN_TONE_PRESETS.some((p) => p.id === saved)) return saved as SkinToneId;
  return 'natural';
}

function parseCssColorToRgb(colorStr: string, fallback: [number, number, number]): [number, number, number] {
  const c = new THREE.Color();
  try {
    const trimmed = colorStr.trim();
    if (/^\d+\s+\d+\s+\d+$/.test(trimmed)) {
      const [r, g, b] = trimmed.split(/\s+/).map(Number);
      return [r / 255, g / 255, b / 255];
    }
    c.set(trimmed);
    return [c.r, c.g, c.b];
  } catch {
    return fallback;
  }
}

function resolvePaletteFromElement(el: HTMLElement | null, className: string): MusclePaletteRgb {
  const styles = el ? getComputedStyle(el) : null;
  const accent = parseCssColorToRgb(styles?.getPropertyValue('--color-accent') || '', [0.73, 1.0, 0.36]);
  const accentDark = parseCssColorToRgb(styles?.getPropertyValue('--color-accent-dark') || '', [0.49, 0.78, 0.14]);
  const error = parseCssColorToRgb(styles?.getPropertyValue('--color-error') || '', [0.97, 0.44, 0.44]);
  const purple = parseCssColorToRgb(styles?.getPropertyValue('--color-purple') || '', [0.96, 0.62, 0.04]);
  const textPrimary = parseCssColorToRgb(styles?.getPropertyValue('--color-text-primary') || '', [1, 1, 1]);

  if (className.includes('recovery-bodymap')) {
    return {
      1: error,
      2: purple,
      3: accentDark,
      4: accent,
      selected: textPrimary,
    };
  }

  if (className.includes('dashboard-bodymap')) {
    return {
      1: accent,
      2: [0.98, 0.8, 0.08],
      3: [0.98, 0.57, 0.24],
      4: error,
      selected: textPrimary,
    };
  }

  if (className.includes('target-bodymap')) {
    return {
      1: [0.49, 0.78, 0.14],
      2: [0.49, 0.78, 0.14],
      3: [0.49, 0.78, 0.14],
      4: [0.73, 1.0, 0.36],
      selected: textPrimary,
    };
  }

  return {
    1: [0.94, 0.27, 0.27],
    2: [0.98, 0.45, 0.09],
    3: [0.92, 0.7, 0.03],
    4: [0.13, 0.77, 0.37],
    selected: textPrimary,
  };
}

function getDamagedLevelsForVariant(className: string): Set<number> {
  if (className.includes('recovery-bodymap')) return new Set([1, 2]);
  if (className.includes('dashboard-bodymap')) return new Set([3, 4]);
  return new Set([1]);
}

function rgbTupleToCss(rgb: [number, number, number]): string {
  return `rgb(${Math.round(rgb[0] * 255)}, ${Math.round(rgb[1] * 255)}, ${Math.round(rgb[2] * 255)})`;
}

/**
 * Generates a skin-tone adjusted CanvasTexture while leaving dark athletic wear pixels untouched.
 */
function createSkinTintedTexture(source: THREE.Texture, preset: SkinTonePreset): THREE.Texture | null {
  if (preset.id === 'natural') return source;

  const img = source.image as HTMLImageElement | HTMLCanvasElement | ImageBitmap | undefined;
  if (!img || !('width' in img) || !img.width || !img.height) return null;

  const maxDim = 1024;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(img as CanvasImageSource, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const [sr, sg, sb] = preset.rgbScale;
  const gamma = preset.gamma;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    // Preserve matte black / dark charcoal compression shorts & sports bra
    const maxCh = Math.max(r, g, b);
    const minCh = Math.min(r, g, b);
    const isDarkApparel = maxCh < 70 || (maxCh < 95 && maxCh - minCh < 18);
    if (isDarkApparel) continue;

    const nr = Math.pow(r / 255, gamma) * sr;
    const ng = Math.pow(g / 255, gamma) * sg;
    const nb = Math.pow(b / 255, gamma) * sb;

    data[i] = Math.max(0, Math.min(255, Math.round(nr * 255)));
    data[i + 1] = Math.max(0, Math.min(255, Math.round(ng * 255)));
    data[i + 2] = Math.max(0, Math.min(255, Math.round(nb * 255)));
  }

  ctx.putImageData(imgData, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = source.colorSpace;
  tex.flipY = source.flipY;
  tex.wrapS = source.wrapS;
  tex.wrapT = source.wrapT;
  tex.needsUpdate = true;
  return tex;
}

export default function BodyMap3D({
  body,
  className = '',
  levels = {},
  onMuscle,
  selected = null,
  view = 'both',
  onToggleBody,
  allowBodySwitch = false,
  onWebGLUnsupported,
}: BodyMap3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const targetAzimuthRef = useRef<number | null>(null);
  const overlaysRef = useRef<OverlayEntry[]>([]);
  const glowMaterialsRef = useRef<THREE.MeshBasicMaterial[]>([]);
  const skinTargetsRef = useRef<SkinMaterialTarget[]>([]);
  const baseMeshesRef = useRef<THREE.Mesh[]>([]);
  const onMuscleRef = useRef(onMuscle);
  onMuscleRef.current = onMuscle;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [activeFace, setActiveFace] = useState<'front' | 'back'>(view === 'back' ? 'back' : 'front');
  const [hoveredMuscle, setHoveredMuscle] = useState<BodyMapMuscle | null>(null);
  const [skinTone, setSkinTone] = useState<SkinToneId>(() => getStoredSkinTone());

  const skinToneRef = useRef<SkinToneId>(skinTone);
  skinToneRef.current = skinTone;

  const isTargetOnly = className.includes('target-bodymap');
  const displayMuscle = hoveredMuscle || selected;

  const applySkinToneToMaterials = useCallback((toneId: SkinToneId) => {
    const preset = SKIN_TONE_PRESETS.find((p) => p.id === toneId) || SKIN_TONE_PRESETS[1];
    for (const target of skinTargetsRef.current) {
      if (!target.originalTexture) continue;
      const nextTex = createSkinTintedTexture(target.originalTexture, preset);
      if (!nextTex) continue;
      if (target.appliedTexture && target.appliedTexture !== target.originalTexture) {
        target.appliedTexture.dispose();
      }
      target.material.map = nextTex;
      target.material.needsUpdate = true;
      target.appliedTexture = nextTex;
    }
  }, []);

  const applyOverlayColors = useCallback(
    (nextLevels: BodyMapLevels, nextSelected: BodyMapMuscle | null, nextPalette: MusclePaletteRgb) => {
      const damagedSet = getDamagedLevelsForVariant(className);
      for (const entry of overlaysRef.current) {
        fillMuscleOverlayVertexColors(
          entry.positions,
          entry.normals,
          entry.colorAttr.array as Float32Array,
          entry.glowColorAttr.array as Float32Array,
          entry.vertexMuscles,
          nextLevels,
          nextSelected,
          nextPalette,
          damagedSet,
        );
        entry.colorAttr.needsUpdate = true;
        entry.glowColorAttr.needsUpdate = true;
      }
    },
    [className],
  );

  useEffect(() => {
    const resolvedPalette = resolvePaletteFromElement(containerRef.current, className);
    applyOverlayColors(levels, selected, resolvedPalette);
  }, [levels, selected, className, applyOverlayColors]);

  useEffect(() => {
    applySkinToneToMaterials(skinTone);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(SKIN_TONE_STORAGE_KEY, skinTone);
    }
  }, [skinTone, applySkinToneToMaterials]);

  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return undefined;

    let disposed = false;
    setLoading(true);
    setLoadError(false);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      onWebGLUnsupported?.();
      return undefined;
    }

    const width = Math.max(host.clientWidth, 240);
    const height = Math.max(host.clientHeight, 300);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.outline = 'none';

    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 30);
    const initialAzimuth = view === 'back' ? Math.PI : 0;
    const cameraDistance = 3.6;
    camera.position.set(
      Math.sin(initialAzimuth) * cameraDistance,
      0.12,
      Math.cos(initialAzimuth) * cameraDistance,
    );

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.rotateSpeed = 0.85;
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 2.0;
    controls.minPolarAngle = Math.PI * 0.24;
    controls.maxPolarAngle = Math.PI * 0.72;
    controls.target.set(0, 0.02, 0);
    controls.update();
    controlsRef.current = controls;

    // Warm studio lighting tailored for human skin + crisp muscle contours
    const hemiLight = new THREE.HemisphereLight(0xfff8f2, 0x1e293b, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffaf3, 1.38);
    keyLight.position.set(2.2, 3.0, 2.8);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xa5b4fc, 0.78);
    rimLight.position.set(-2.5, 1.5, -2.5);
    scene.add(rimLight);

    const ringGeo = new THREE.RingGeometry(0.42, 0.45, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
    });
    const groundRing = new THREE.Mesh(ringGeo, ringMat);
    groundRing.rotation.x = -Math.PI / 2;
    groundRing.position.y = -0.96;
    scene.add(groundRing);

    const modelGroup = new THREE.Group();
    scene.add(modelGroup);
    overlaysRef.current = [];
    glowMaterialsRef.current = [];
    skinTargetsRef.current = [];
    baseMeshesRef.current = [];

    const disposableGeos: THREE.BufferGeometry[] = [ringGeo];
    const disposableMats: THREE.Material[] = [ringMat];

    const loader = new GLTFLoader();
    loader.load(
      MODEL_URLS[body],
      (gltf) => {
        if (disposed) return;

        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const targetHeight = 1.9;
        const scale = size.y > 0 ? targetHeight / size.y : 1;
        root.scale.setScalar(scale);
        root.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
        root.updateMatrixWorld(true);

        modelGroup.add(root);

        const baseMeshes: THREE.Mesh[] = [];
        root.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            baseMeshes.push(obj as THREE.Mesh);
          }
        });
        baseMeshesRef.current = baseMeshes;

        const overlayEntries: OverlayEntry[] = [];
        const glowMats: THREE.MeshBasicMaterial[] = [];
        const skinTargets: SkinMaterialTarget[] = [];

        for (const mesh of baseMeshes) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const mat of mats) {
            if (!mat) continue;
            disposableMats.push(mat);
            if ('isMeshStandardMaterial' in mat && (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
              const stdMat = mat as THREE.MeshStandardMaterial;
              stdMat.roughness = Math.max(0.48, stdMat.roughness ?? 0.62);
              stdMat.metalness = Math.min(0.08, stdMat.metalness ?? 0.04);
              skinTargets.push({
                material: stdMat,
                originalTexture: stdMat.map,
                appliedTexture: stdMat.map,
              });
            }
          }

          const overlayGeo = mesh.geometry.clone();
          disposableGeos.push(overlayGeo);

          const posAttr = overlayGeo.getAttribute('position') as THREE.BufferAttribute;
          const normAttr = overlayGeo.getAttribute('normal') as THREE.BufferAttribute | undefined;
          const positions = posAttr.array as Float32Array;
          const normals = normAttr ? (normAttr.array as Float32Array) : null;
          const vertexCount = posAttr.count;

          const worldMatrix = new THREE.Matrix4().copy(mesh.matrixWorld);
          const normalMatrix = new THREE.Matrix3().getNormalMatrix(worldMatrix);
          const tmpPos = new THREE.Vector3();
          const tmpNorm = new THREE.Vector3();

          const vertexMuscles: Array<{ muscle: BodyMapMuscle; strength: number } | null> = new Array(vertexCount);
          for (let i = 0; i < vertexCount; i++) {
            tmpPos.set(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]).applyMatrix4(worldMatrix);
            let nz = tmpPos.z >= 0 ? 1 : -1;
            if (normals) {
              tmpNorm.set(normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]).applyMatrix3(normalMatrix).normalize();
              nz = tmpNorm.z;
            }
            vertexMuscles[i] = classifyMuscleAtPoint(tmpPos.x, tmpPos.y, tmpPos.z, nz);
          }

          const colorArray = new Float32Array(vertexCount * 4);
          const colorAttr = new THREE.BufferAttribute(colorArray, 4);
          overlayGeo.setAttribute('color', colorAttr);

          // Lit MeshStandardMaterial preserves full 3D muscle definition under colored zones
          const overlayMat = new THREE.MeshStandardMaterial({
            vertexColors: true,
            transparent: true,
            depthWrite: false,
            roughness: 0.42,
            metalness: 0.08,
            polygonOffset: true,
            polygonOffsetFactor: -2,
            polygonOffsetUnits: -2,
          });
          disposableMats.push(overlayMat);

          const overlayMesh = new THREE.Mesh(overlayGeo, overlayMat);
          overlayMesh.matrixAutoUpdate = false;
          overlayMesh.matrix.copy(mesh.matrixWorld);
          overlayMesh.matrixWorldNeedsUpdate = true;
          overlayMesh.renderOrder = 2;
          modelGroup.add(overlayMesh);

          // Pulsing additive glow layer for damaged / selected muscles
          const glowGeo = mesh.geometry.clone();
          disposableGeos.push(glowGeo);
          const glowColorArray = new Float32Array(vertexCount * 4);
          const glowColorAttr = new THREE.BufferAttribute(glowColorArray, 4);
          glowGeo.setAttribute('color', glowColorAttr);

          const glowMat = new THREE.MeshBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: 0.28,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -3,
            polygonOffsetUnits: -3,
          });
          disposableMats.push(glowMat);
          glowMats.push(glowMat);

          const glowMesh = new THREE.Mesh(glowGeo, glowMat);
          glowMesh.matrixAutoUpdate = false;
          glowMesh.matrix.copy(mesh.matrixWorld);
          glowMesh.matrixWorldNeedsUpdate = true;
          glowMesh.renderOrder = 3;
          modelGroup.add(glowMesh);

          overlayEntries.push({
            colorAttr,
            glowColorAttr,
            positions,
            normals,
            vertexMuscles,
          });
        }

        overlaysRef.current = overlayEntries;
        glowMaterialsRef.current = glowMats;
        skinTargetsRef.current = skinTargets;

        applySkinToneToMaterials(skinToneRef.current);
        const resolvedPalette = resolvePaletteFromElement(containerRef.current, className);
        applyOverlayColors(levels, selected, resolvedPalette);
        setLoading(false);
      },
      undefined,
      () => {
        if (disposed) return;
        setLoading(false);
        setLoadError(true);
        onWebGLUnsupported?.();
      },
    );

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const pickMuscleAtClientPos = (clientX: number, clientY: number): BodyMapMuscle | null => {
      if (!baseMeshesRef.current.length) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;

      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(baseMeshesRef.current, false);
      if (!hits.length) return null;

      const hit = hits[0];
      let nz = hit.point.z >= 0 ? 1 : -1;
      if (hit.face) {
        const normalMatrix = new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld);
        const worldNormal = hit.face.normal.clone().applyMatrix3(normalMatrix).normalize();
        nz = worldNormal.z;
      }

      const match = classifyMuscleAtPoint(hit.point.x, hit.point.y, hit.point.z, nz);
      return match ? match.muscle : null;
    };

    const handlePointerDown = (event: PointerEvent) => {
      downX = event.clientX;
      downY = event.clientY;
      targetAzimuthRef.current = null;
    };

    const handlePointerUp = (event: PointerEvent) => {
      const dist = Math.hypot(event.clientX - downX, event.clientY - downY);
      if (dist > 6) return;
      const tapHandler = onMuscleRef.current;
      if (!tapHandler) return;
      const muscle = pickMuscleAtClientPos(event.clientX, event.clientY);
      if (muscle) {
        tapHandler(muscle);
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (!onMuscleRef.current || event.pointerType === 'touch') return;
      const muscle = pickMuscleAtClientPos(event.clientX, event.clientY);
      renderer.domElement.style.cursor = muscle ? 'pointer' : 'grab';
      setHoveredMuscle((prev) => (prev === muscle ? prev : muscle));
    };

    const handlePointerLeave = () => {
      setHoveredMuscle(null);
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || disposed) return;
      const w = Math.max(Math.round(entry.contentRect.width), 200);
      const h = Math.max(Math.round(entry.contentRect.height), 240);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(host);

    let rafId = 0;
    const startedAt = performance.now();
    const animate = () => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(animate);

      const elapsed = (performance.now() - startedAt) / 1000;
      const pulseOpacity = 0.22 + 0.16 * (0.5 + 0.5 * Math.sin(elapsed * 3.4));
      for (const gm of glowMaterialsRef.current) {
        gm.opacity = pulseOpacity;
      }

      if (targetAzimuthRef.current !== null) {
        const targetAz = targetAzimuthRef.current;
        const offset = camera.position.clone().sub(controls.target);
        const radius = Math.hypot(offset.x, offset.z) || cameraDistance;
        const currentAz = Math.atan2(offset.x, offset.z);
        let diff = targetAz - currentAz;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;

        if (Math.abs(diff) < 0.02) {
          camera.position.x = controls.target.x + Math.sin(targetAz) * radius;
          camera.position.z = controls.target.z + Math.cos(targetAz) * radius;
          targetAzimuthRef.current = null;
        } else {
          const nextAz = currentAz + diff * 0.16;
          camera.position.x = controls.target.x + Math.sin(nextAz) * radius;
          camera.position.z = controls.target.z + Math.cos(nextAz) * radius;
        }
      }

      controls.update();
      const az = controls.getAzimuthalAngle();
      const nextFace = Math.abs(az) > Math.PI * 0.5 ? 'back' : 'front';
      setActiveFace((prev) => (prev === nextFace ? prev : nextFace));

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      controls.dispose();
      for (const target of skinTargetsRef.current) {
        if (target.appliedTexture && target.appliedTexture !== target.originalTexture) {
          target.appliedTexture.dispose();
        }
      }
      for (const g of disposableGeos) g.dispose();
      for (const m of disposableMats) m.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
      overlaysRef.current = [];
      glowMaterialsRef.current = [];
      skinTargetsRef.current = [];
      baseMeshesRef.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [body, view]);

  const snapToFace = (face: 'front' | 'back') => {
    setAutoRotate(false);
    targetAzimuthRef.current = face === 'back' ? Math.PI : 0;
  };

  if (loadError) {
    return null;
  }

  const displayLevel = displayMuscle ? Math.max(0, Math.min(4, Number(levels[displayMuscle] || 0))) : 0;
  const activePalette = resolvePaletteFromElement(containerRef.current, className);
  const displayDotColor =
    displayMuscle && displayLevel >= 1
      ? rgbTupleToCss(activePalette[displayLevel as 1 | 2 | 3 | 4])
      : displayMuscle
        ? rgbTupleToCss(activePalette.selected)
        : null;

  return (
    <div ref={containerRef} className={`bodymap-3d ${className}`}>
      <div className="bodymap-3d-topbar">
        <span className="bodymap-3d-pill">
          {displayDotColor ? (
            <span className="bodymap-3d-dot" style={{ backgroundColor: displayDotColor }} aria-hidden="true" />
          ) : null}
          {displayMuscle ? BODY_MAP_MUSCLE_NAME[displayMuscle] : 'Drag to rotate 360°'}
        </span>

        <div className="bodymap-3d-actions">
          <div className="bodymap-3d-skin-tones" role="group" aria-label="Skin tone">
            {SKIN_TONE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                title={`Skin tone: ${preset.label}`}
                aria-label={`Skin tone: ${preset.label}`}
                aria-pressed={skinTone === preset.id}
                className={skinTone === preset.id ? 'is-active' : ''}
                style={{ backgroundColor: preset.swatch }}
                onClick={() => setSkinTone(preset.id)}
              />
            ))}
          </div>

          {allowBodySwitch && onToggleBody ? (
            <div className="bodymap-3d-switch" role="group" aria-label="3D body model">
              <button
                type="button"
                className={body === 'male' ? 'is-active' : ''}
                onClick={() => onToggleBody('male')}
              >
                Man
              </button>
              <button
                type="button"
                className={body === 'female' ? 'is-active' : ''}
                onClick={() => onToggleBody('female')}
              >
                Woman
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <div ref={canvasHostRef} className="bodymap-3d-canvas" />

      {loading ? (
        <div className="bodymap-3d-loading" aria-live="polite">
          <div className="bodymap-3d-spinner" />
          <span>Loading 3D {body === 'female' ? 'Woman' : 'Man'} Model…</span>
        </div>
      ) : null}

      <div className="bodymap-3d-controls">
        {!isTargetOnly ? (
          <>
            <button
              type="button"
              className={activeFace === 'front' && !autoRotate ? 'is-active' : ''}
              onClick={() => snapToFace('front')}
            >
              Front
            </button>
            <button
              type="button"
              className={activeFace === 'back' && !autoRotate ? 'is-active' : ''}
              onClick={() => snapToFace('back')}
            >
              Back
            </button>
          </>
        ) : null}
        <button
          type="button"
          className={autoRotate ? 'is-active' : ''}
          onClick={() => {
            targetAzimuthRef.current = null;
            setAutoRotate((prev) => !prev);
          }}
          aria-pressed={autoRotate}
          title="Toggle 360° auto-rotation"
        >
          <RotateCw size={12} />
          <span>360°</span>
        </button>
      </div>
    </div>
  );
}
