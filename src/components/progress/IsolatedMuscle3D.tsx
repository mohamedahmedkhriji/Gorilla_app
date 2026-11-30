import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  type AnatomySkeletonKind,
  MUSCLE_ANATOMY_SPECS,
  type MuscleCurveSpec,
} from '../../lib/muscle-anatomy-catalog';
import { type BodyMapMuscle } from '../../lib/muscle-map';

interface IsolatedMuscle3DProps {
  muscle: BodyMapMuscle;
  muscleTitle: string;
  selectedSubPartId: string | null;
  onSelectSubPart?: (subPartId: string | null) => void;
  subPartLabels?: Record<string, string>;
  frontLabel?: string;
  backLabel?: string;
  hintLabel?: string;
}

type MuscleMeshEntry = {
  subPartId: string;
  material: THREE.MeshStandardMaterial;
  baseHex: string;
  isTendon: boolean;
};

function createStriatedMuscleMaps(hexColor: string, isTendonOnly: boolean) {
  const w = 512;
  const h = 256;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bctx = bumpCanvas.getContext('2d');

  if (ctx && bctx) {
    const base = new THREE.Color(hexColor);
    const bright = base.clone().lerp(new THREE.Color('#ffffff'), 0.2);
    const deep = base.clone().lerp(new THREE.Color('#0b1018'), 0.28);

    const tendonR = 236;
    const tendonG = 239;
    const tendonB = 244;

    if (isTendonOnly) {
      ctx.fillStyle = '#EAECEF';
      ctx.fillRect(0, 0, w, h);
    } else {
      // Base longitudinal gradient: white tendon ends (u near 0 and 1) fading into muscle color
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0.0, `rgb(${tendonR},${tendonG},${tendonB})`);
      grad.addColorStop(0.08, `rgb(${tendonR},${tendonG},${tendonB})`);
      grad.addColorStop(0.18, `#${base.getHexString()}`);
      grad.addColorStop(0.5, `#${bright.getHexString()}`);
      grad.addColorStop(0.82, `#${base.getHexString()}`);
      grad.addColorStop(0.92, `rgb(${tendonR},${tendonG},${tendonB})`);
      grad.addColorStop(1.0, `rgb(${tendonR},${tendonG},${tendonB})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, w, h);

    // Fine longitudinal sarcomere striations along UV x-axis
    for (let y = 0; y < h; y += 2) {
      const wave = 0.5 + 0.5 * Math.sin(y * 0.42) * Math.cos(y * 0.17);
      const bumpVal = Math.round(110 + wave * 90);
      bctx.fillStyle = `rgb(${bumpVal},${bumpVal},${bumpVal})`;
      bctx.fillRect(0, y, w, 2);

      if (!isTendonOnly) {
        ctx.fillStyle = wave > 0.55
          ? `rgba(${Math.round(deep.r * 255)}, ${Math.round(deep.g * 255)}, ${Math.round(deep.b * 255)}, 0.16)`
          : `rgba(255, 255, 255, 0.08)`;
        ctx.fillRect(Math.round(w * 0.1), y, Math.round(w * 0.8), 1.5);
      }
    }

    // Subtle aponeurosis feathering near tendon junctions
    if (!isTendonOnly) {
      const sheenLeft = ctx.createLinearGradient(w * 0.05, 0, w * 0.24, 0);
      sheenLeft.addColorStop(0, 'rgba(244,246,250,0.92)');
      sheenLeft.addColorStop(1, 'rgba(244,246,250,0)');
      ctx.fillStyle = sheenLeft;
      ctx.fillRect(w * 0.05, 0, w * 0.19, h);

      const sheenRight = ctx.createLinearGradient(w * 0.76, 0, w * 0.95, 0);
      sheenRight.addColorStop(0, 'rgba(244,246,250,0)');
      sheenRight.addColorStop(1, 'rgba(244,246,250,0.92)');
      ctx.fillStyle = sheenRight;
      ctx.fillRect(w * 0.76, 0, w * 0.19, h);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.ClampToEdgeWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

function buildSculptedMuscleGeometry(spec: MuscleCurveSpec): THREE.BufferGeometry {
  const vectors = spec.points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(vectors);
  const tubularSegments = 44;
  const radialSegments = 20;
  const centerU = spec.bellyCenter ?? 0.5;
  const isTendon = spec.materialKind === 'tendon';

  const pts = curve.getSpacedPoints(tubularSegments);
  const tangents = pts.map((_, i) => curve.getTangentAt(i / tubularSegments).normalize());

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const refAxis = new THREE.Vector3(0, 0, 1);
  const sideVec = new THREE.Vector3();
  const depthVec = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const u = i / tubularSegments;
    const p = pts[i];
    const t = tangents[i];

    // Pick stable perpendicular basis avoiding gimbal lock when tangent approaches Z
    const fallbackAxis = Math.abs(t.dot(refAxis)) > 0.92 ? new THREE.Vector3(1, 0, 0) : refAxis;
    sideVec.crossVectors(fallbackAxis, t).normalize();
    depthVec.crossVectors(t, sideVec).normalize();

    let profile: number;
    if (isTendon) {
      profile = 0.65 + 0.35 * Math.sin(Math.PI * u);
    } else {
      // Skewed bell envelope peaking at bellyCenter and tapering smoothly to tendon tips
      const skewedU =
        u <= centerU
          ? 0.5 * (u / Math.max(0.05, centerU))
          : 0.5 + 0.5 * ((u - centerU) / Math.max(0.05, 1 - centerU));
      const sinEnv = Math.sin(Math.PI * Math.min(1, Math.max(0, skewedU)));
      profile = 0.22 + 0.78 * Math.pow(sinEnv, 0.72);
    }

    const rx = spec.radiusX * profile;
    const rz = spec.radiusZ * profile;

    for (let j = 0; j <= radialSegments; j++) {
      const v = j / radialSegments;
      const theta = v * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const vx = p.x + sideVec.x * cosT * rx + depthVec.x * sinT * rz;
      const vy = p.y + sideVec.y * cosT * rx + depthVec.y * sinT * rz;
      const vz = p.z + sideVec.z * cosT * rx + depthVec.z * sinT * rz;

      positions.push(vx, vy, vz);
      uvs.push(u, v);
    }
  }

  const ringStride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * ringStride + j;
      const b = (i + 1) * ringStride + j;
      const c = (i + 1) * ringStride + (j + 1);
      const d = i * ringStride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createBoneTube(
  points: Array<[number, number, number]>,
  endRadius: number,
  midRadius: number,
  mat: THREE.Material,
  disposableGeos: THREE.BufferGeometry[],
) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const tubularSegments = 24;
  const radialSegments = 14;
  const geo = new THREE.TubeGeometry(curve, tubularSegments, 1, radialSegments, false);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const ringStride = radialSegments + 1;

  for (let i = 0; i <= tubularSegments; i++) {
    const u = i / tubularSegments;
    const center = curve.getPointAt(u);
    const flare = Math.abs(2 * u - 1);
    const scale = midRadius + (endRadius - midRadius) * Math.pow(flare, 2.2);

    for (let j = 0; j <= radialSegments; j++) {
      const idx = i * ringStride + j;
      const dx = pos.getX(idx) - center.x;
      const dy = pos.getY(idx) - center.y;
      const dz = pos.getZ(idx) - center.z;
      pos.setXYZ(idx, center.x + dx * scale, center.y + dy * scale, center.z + dz * scale);
    }
  }

  geo.computeVertexNormals();
  disposableGeos.push(geo);
  return new THREE.Mesh(geo, mat);
}

function createBoneSphere(
  center: [number, number, number],
  rx: number,
  ry: number,
  rz: number,
  mat: THREE.Material,
  disposableGeos: THREE.BufferGeometry[],
) {
  const geo = new THREE.SphereGeometry(1, 20, 16);
  disposableGeos.push(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(center[0], center[1], center[2]);
  mesh.scale.set(rx, ry, rz);
  return mesh;
}

function buildSkeletonGroup(
  kind: AnatomySkeletonKind,
  boneMat: THREE.Material,
  cartilageMat: THREE.Material,
  disposableGeos: THREE.BufferGeometry[],
) {
  const group = new THREE.Group();

  if (kind === 'shoulder_arm') {
    // Scapula blade, acromion, coracoid & clavicle matching medical shoulder/upper-arm diagram
    const blade = createBoneSphere([0.28, 0.34, -0.09], 0.19, 0.24, 0.045, boneMat, disposableGeos);
    blade.rotation.z = -0.22;
    group.add(blade);
    group.add(createBoneTube([[0.12, 0.44, -0.10], [0.24, 0.48, -0.07], [0.42, 0.49, -0.02]], 0.032, 0.026, boneMat, disposableGeos));
    // Clavicle curving forward/medially
    group.add(createBoneTube([[0.02, 0.56, 0.07], [0.22, 0.58, 0.11], [0.44, 0.52, 0.03]], 0.03, 0.022, boneMat, disposableGeos));
    // Acromion + coracoid landmarks
    group.add(createBoneSphere([0.04, 0.52, -0.02], 0.065, 0.035, 0.055, boneMat, disposableGeos));
    group.add(createBoneSphere([0.14, 0.43, 0.10], 0.038, 0.028, 0.045, boneMat, disposableGeos));
    // Shoulder cartilage & humeral head
    group.add(createBoneSphere([-0.03, 0.42, 0.0], 0.088, 0.088, 0.085, cartilageMat, disposableGeos));
    group.add(createBoneSphere([-0.04, 0.42, 0.01], 0.075, 0.08, 0.075, boneMat, disposableGeos));
    // Humerus shaft
    group.add(createBoneTube([[-0.03, 0.41, 0.0], [-0.02, -0.08, 0.01], [-0.01, -0.53, 0.01]], 0.068, 0.044, boneMat, disposableGeos));
    // Elbow condyles & capsule
    group.add(createBoneSphere([-0.01, -0.55, 0.01], 0.095, 0.058, 0.058, cartilageMat, disposableGeos));
    // Proximal radius & ulna bones at bottom
    group.add(createBoneTube([[-0.05, -0.58, 0.02], [-0.08, -0.78, 0.02]], 0.035, 0.028, boneMat, disposableGeos));
    group.add(createBoneTube([[0.04, -0.57, -0.01], [0.02, -0.78, -0.02]], 0.038, 0.028, boneMat, disposableGeos));
  } else if (kind === 'forearm_hand') {
    group.add(createBoneTube([[0.0, 0.55, 0.0], [0.0, 0.29, 0.0]], 0.062, 0.045, boneMat, disposableGeos));
    group.add(createBoneSphere([0.0, 0.27, 0.0], 0.095, 0.055, 0.055, cartilageMat, disposableGeos));
    // Radius (lateral) & Ulna (medial)
    group.add(createBoneTube([[-0.05, 0.24, 0.02], [-0.07, -0.10, 0.03], [-0.05, -0.46, 0.02]], 0.042, 0.028, boneMat, disposableGeos));
    group.add(createBoneTube([[0.05, 0.25, -0.01], [0.04, -0.10, -0.02], [0.03, -0.46, -0.01]], 0.042, 0.026, boneMat, disposableGeos));
    group.add(createBoneSphere([-0.01, -0.49, 0.01], 0.08, 0.045, 0.048, cartilageMat, disposableGeos));
    // Metacarpals
    [-0.055, -0.025, 0.005, 0.032].forEach((mx) => {
      group.add(createBoneTube([[mx, -0.51, 0.01], [mx * 1.15, -0.71, 0.01]], 0.016, 0.013, boneMat, disposableGeos));
    });
  } else if (kind === 'torso_front' || kind === 'torso_back') {
    // Sternum + Clavicles
    group.add(createBoneTube([[0, 0.52, 0.13], [0, 0.28, 0.15], [0, 0.10, 0.14]], 0.042, 0.034, boneMat, disposableGeos));
    [-1, 1].forEach((side) => {
      group.add(createBoneTube([[side * 0.03, 0.52, 0.13], [side * 0.22, 0.54, 0.10], [side * 0.42, 0.48, 0.03]], 0.025, 0.019, boneMat, disposableGeos));
      // Ribcage arches (6 bilateral pairs)
      [0.42, 0.34, 0.26, 0.18, 0.10, 0.03].forEach((ry, idx) => {
        const w = 0.24 + Math.sin(((idx + 1) / 7) * Math.PI) * 0.11;
        group.add(
          createBoneTube(
            [
              [side * 0.05, ry + 0.03, -0.12],
              [side * w, ry, 0.0],
              [side * (w * 0.52), ry - 0.02, 0.13],
            ],
            0.017,
            0.015,
            boneMat,
            disposableGeos,
          ),
        );
      });
      // Pelvis iliac crest wings
      const wing = createBoneSphere([side * 0.20, -0.34, 0.0], 0.12, 0.11, 0.075, boneMat, disposableGeos);
      wing.rotation.z = side * -0.25;
      group.add(wing);
    });
    group.add(createBoneSphere([0, -0.44, 0.09], 0.09, 0.045, 0.045, boneMat, disposableGeos));
    // Spine column
    group.add(createBoneTube([[0, 0.74, -0.08], [0, 0.30, -0.11], [0, -0.10, -0.09], [0, -0.38, -0.09]], 0.055, 0.045, boneMat, disposableGeos));
    if (kind === 'torso_back') {
      [-1, 1].forEach((side) => {
        const scap = createBoneSphere([side * 0.25, 0.34, -0.12], 0.13, 0.17, 0.035, boneMat, disposableGeos);
        scap.rotation.z = side * 0.14;
        group.add(scap);
      });
    }
  } else if (kind === 'pelvis_thigh') {
    // Pelvis + Sacrum + Bilateral Femurs + Patellas
    [-1, 1].forEach((side) => {
      const ilium = createBoneSphere([side * 0.19, 0.56, 0.0], 0.13, 0.13, 0.08, boneMat, disposableGeos);
      ilium.rotation.z = side * -0.28;
      group.add(ilium);
      group.add(createBoneSphere([side * 0.22, 0.42, 0.0], 0.068, 0.068, 0.068, cartilageMat, disposableGeos));
      // Femur head -> greater trochanter -> knee
      group.add(createBoneTube([[side * 0.22, 0.42, 0.0], [side * 0.29, 0.39, 0.0], [side * 0.22, 0.0, 0.02], [side * 0.17, -0.52, 0.02]], 0.064, 0.042, boneMat, disposableGeos));
      group.add(createBoneSphere([side * 0.17, -0.54, 0.07], 0.048, 0.048, 0.032, cartilageMat, disposableGeos));
      group.add(createBoneSphere([side * 0.17, -0.55, 0.02], 0.086, 0.056, 0.062, boneMat, disposableGeos));
      group.add(createBoneTube([[side * 0.17, -0.58, 0.02], [side * 0.17, -0.74, 0.01]], 0.05, 0.038, boneMat, disposableGeos));
    });
    group.add(createBoneTube([[0, 0.80, -0.02], [0, 0.44, -0.05]], 0.06, 0.045, boneMat, disposableGeos));
    group.add(createBoneSphere([0, 0.45, 0.05], 0.12, 0.055, 0.055, boneMat, disposableGeos));
  } else if (kind === 'lower_leg') {
    // Distal femur condyles + knee capsule + Tibia + Fibula + Foot bones
    group.add(createBoneTube([[0, 0.72, 0.0], [0, 0.54, 0.0]], 0.076, 0.05, boneMat, disposableGeos));
    group.add(createBoneSphere([0, 0.51, 0.01], 0.095, 0.065, 0.065, cartilageMat, disposableGeos));
    group.add(createBoneSphere([0, 0.52, 0.08], 0.045, 0.045, 0.03, cartilageMat, disposableGeos));
    // Tibia (shin) & Fibula (lateral)
    group.add(createBoneTube([[0.01, 0.46, 0.01], [0.01, 0.05, 0.015], [0.01, -0.49, 0.0]], 0.064, 0.042, boneMat, disposableGeos));
    group.add(createBoneTube([[-0.08, 0.42, -0.02], [-0.08, 0.04, -0.025], [-0.07, -0.50, -0.02]], 0.026, 0.018, boneMat, disposableGeos));
    // Ankle & Heel Calcaneus + Foot
    group.add(createBoneSphere([-0.02, -0.53, -0.01], 0.075, 0.055, 0.07, cartilageMat, disposableGeos));
    group.add(createBoneTube([[0, -0.57, -0.10], [0, -0.62, 0.0], [0.01, -0.65, 0.14]], 0.048, 0.04, boneMat, disposableGeos));
  }

  return group;
}

export default function IsolatedMuscle3D({
  muscle,
  selectedSubPartId,
  onSelectSubPart,
  frontLabel = 'Front',
  backLabel = 'Back',
}: IsolatedMuscle3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const spec = MUSCLE_ANATOMY_SPECS[muscle];
  const [activeFace, setActiveFace] = useState<'front' | 'back'>(spec.defaultFace);
  const [hoveredPartId, setHoveredPartId] = useState<string | null>(null);

  const meshEntriesRef = useRef<MuscleMeshEntry[]>([]);
  const pickTargetsRef = useRef<THREE.Mesh[]>([]);
  const targetAzimuthRef = useRef<number | null>(null);
  const onSelectSubPartRef = useRef(onSelectSubPart);
  onSelectSubPartRef.current = onSelectSubPart;

  // Update visual emphasis smoothly when sub-part selection or hover changes
  useEffect(() => {
    const activeId = hoveredPartId || selectedSubPartId;
    for (const entry of meshEntriesRef.current) {
      if (entry.isTendon) {
        entry.material.emissive.setHex(activeId === entry.subPartId ? 0x38bdf8 : 0x000000);
        entry.material.emissiveIntensity = activeId === entry.subPartId ? 0.35 : 0;
        entry.material.opacity = 1;
        continue;
      }

      const isFocused = !activeId || activeId === entry.subPartId;
      entry.material.opacity = isFocused ? 1 : 0.38;
      entry.material.emissive.set(entry.baseHex);
      entry.material.emissiveIntensity = activeId === entry.subPartId ? 0.24 : 0.04;
      entry.material.needsUpdate = true;
    }
  }, [selectedSubPartId, hoveredPartId]);

  useEffect(() => {
    setActiveFace(spec.defaultFace);
    targetAzimuthRef.current = spec.defaultFace === 'back' ? Math.PI : 0;
  }, [muscle, spec.defaultFace]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    let disposed = false;
    const width = Math.max(host.clientWidth, 240);
    const height = Math.max(host.clientHeight, 340);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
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
    const cameraDist = 2.65;
    const initialAz = spec.defaultFace === 'back' ? Math.PI : 0;
    camera.position.set(
      Math.sin(initialAz) * cameraDist,
      0.18,
      Math.cos(initialAz) * cameraDist,
    );

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 1.45;
    controls.maxDistance = 4.2;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI - 0.15;
    controls.target.set(0, -0.02, 0);
    controls.update();

    scene.add(new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.35));
    const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.65);
    keyLight.position.set(2.2, 3.4, 3.0);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.85);
    rimLight.position.set(-2.5, 1.8, -2.5);
    scene.add(rimLight);

    const disposableGeos: THREE.BufferGeometry[] = [];
    const disposableMats: THREE.Material[] = [];
    const disposableTextures: THREE.Texture[] = [];

    const specimenGroup = new THREE.Group();
    scene.add(specimenGroup);

    const boneMat = new THREE.MeshStandardMaterial({
      color: 0xddd2be,
      roughness: 0.62,
      metalness: 0.03,
    });
    const cartilageMat = new THREE.MeshStandardMaterial({
      color: 0xeaf0f6,
      roughness: 0.26,
      metalness: 0.06,
    });
    disposableMats.push(boneMat, cartilageMat);

    specimenGroup.add(buildSkeletonGroup(spec.skeleton, boneMat, cartilageMat, disposableGeos));

    const entries: MuscleMeshEntry[] = [];
    const pickTargets: THREE.Mesh[] = [];

    for (const subPart of spec.subParts) {
      for (const curveSpec of subPart.meshes) {
        const isTendon = curveSpec.materialKind === 'tendon';
        const { map, bumpMap } = createStriatedMuscleMaps(curveSpec.hex, isTendon);
        disposableTextures.push(map, bumpMap);

        const mat = new THREE.MeshStandardMaterial({
          map,
          bumpMap,
          bumpScale: isTendon ? 0.005 : 0.016,
          roughness: isTendon ? 0.42 : 0.48,
          metalness: 0.04,
          transparent: true,
          opacity: 1,
        });
        disposableMats.push(mat);

        const geo = buildSculptedMuscleGeometry(curveSpec);
        disposableGeos.push(geo);

        const mesh = new THREE.Mesh(geo, mat);
        mesh.userData = { subPartId: subPart.id };
        specimenGroup.add(mesh);

        pickTargets.push(mesh);
        entries.push({
          subPartId: subPart.id,
          material: mat,
          baseHex: curveSpec.hex,
          isTendon,
        });
      }
    }

    // Center & auto-scale specimen cleanly
    const box = new THREE.Box3().setFromObject(specimenGroup);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const maxDim = Math.max(size.x, size.y, size.z, 0.5);
    const scale = 1.48 / maxDim;
    specimenGroup.scale.setScalar(scale);
    specimenGroup.position.set(-center.x * scale, -center.y * scale, -center.z * scale);

    // Soft studio ground contact shadow under specimen
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 256;
    const sctx = shadowCanvas.getContext('2d');
    if (sctx) {
      const grad = sctx.createRadialGradient(128, 128, 12, 128, 128, 118);
      grad.addColorStop(0, 'rgba(15, 23, 42, 0.28)');
      grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.10)');
      grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 256, 256);
    }
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    disposableTextures.push(shadowTex);
    const shadowGeo = new THREE.PlaneGeometry(1.5, 0.9);
    const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
    disposableGeos.push(shadowGeo);
    disposableMats.push(shadowMat);
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, -((size.y * scale) * 0.5) - 0.08, 0);
    scene.add(shadowPlane);

    meshEntriesRef.current = entries;
    pickTargetsRef.current = pickTargets;

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const pickPart = (clientX: number, clientY: number): string | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(pickTargetsRef.current, false);
      if (!hits.length) return null;
      return String(hits[0].object.userData?.subPartId || '') || null;
    };

    const handleDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
      targetAzimuthRef.current = null;
    };

    const handleUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const partId = pickPart(e.clientX, e.clientY);
      if (partId) {
        onSelectSubPartRef.current?.(partId);
      }
    };

    const handleMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const partId = pickPart(e.clientX, e.clientY);
      renderer.domElement.style.cursor = partId ? 'pointer' : 'grab';
      setHoveredPartId((prev) => (prev === partId ? prev : partId));
    };

    const handleLeave = () => setHoveredPartId(null);

    renderer.domElement.addEventListener('pointerdown', handleDown);
    renderer.domElement.addEventListener('pointerup', handleUp);
    renderer.domElement.addEventListener('pointermove', handleMove);
    renderer.domElement.addEventListener('pointerleave', handleLeave);

    const resizeObserver = new ResizeObserver((items) => {
      const item = items[0];
      if (!item || disposed) return;
      const w = Math.max(Math.round(item.contentRect.width), 200);
      const h = Math.max(Math.round(item.contentRect.height), 260);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(host);

    let raf = 0;
    const animate = () => {
      if (disposed) return;
      raf = window.requestAnimationFrame(animate);

      if (targetAzimuthRef.current !== null) {
        const targetAz = targetAzimuthRef.current;
        const offset = camera.position.clone().sub(controls.target);
        const radius = Math.hypot(offset.x, offset.z) || cameraDist;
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
      const face = Math.abs(az) > Math.PI * 0.5 ? 'back' : 'front';
      setActiveFace((prev) => (prev === face ? prev : face));
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handleDown);
      renderer.domElement.removeEventListener('pointerup', handleUp);
      renderer.domElement.removeEventListener('pointermove', handleMove);
      renderer.domElement.removeEventListener('pointerleave', handleLeave);
      controls.dispose();
      for (const tex of disposableTextures) tex.dispose();
      for (const geo of disposableGeos) geo.dispose();
      for (const mat of disposableMats) mat.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
      meshEntriesRef.current = [];
      pickTargetsRef.current = [];
    };
  }, [muscle, spec]);

  return (
    <div
      className="relative w-full overflow-hidden rounded-2xl border border-white/15"
      style={{
        height: 'clamp(23rem, 54vh, 34rem)',
        background: 'radial-gradient(circle at 50% 42%, #F8FAFC 0%, #E6ECF3 70%, #DCE3EC 100%)',
      }}
    >
      <div ref={hostRef} className="h-full w-full touch-none" />

      <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-full border border-slate-900/15 bg-slate-900/75 p-1 backdrop-blur-md">
        <button
          type="button"
          onClick={() => {
            targetAzimuthRef.current = 0;
          }}
          className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
            activeFace === 'front' ? 'bg-accent text-black' : 'text-white/80 hover:text-white'
          }`}
        >
          {frontLabel}
        </button>
        <button
          type="button"
          onClick={() => {
            targetAzimuthRef.current = Math.PI;
          }}
          className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
            activeFace === 'back' ? 'bg-accent text-black' : 'text-white/80 hover:text-white'
          }`}
        >
          {backLabel}
        </button>
      </div>
    </div>
  );
}
