import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import gsap from 'gsap';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  MapPin,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { CurvePoint, LotSimulationResult } from '../engine/lotPhysics';
import { CREW_PROFILES, OPERATIONAL_STEPS, type CameraPresetId } from '../data/lotKnowledge';
import type { Lang } from '../data/i18n';
import {
  createDiamondPlateTexture,
  createFabricCoverallTextures,
  createGaugeDialTexture,
  createIndustrialPaintTextures,
  createKoomeyFaceplateTexture,
  createSedimentaryRockTextures,
} from './pbrTextures';

export type ThemeMode = 'light' | 'dark';

interface Lot3DStageProps {
  sim: LotSimulationResult;
  current: CurvePoint;
  lang: Lang;
  theme: ThemeMode;
  activePreset: CameraPresetId;
  presetVersion: number;
  isPlaying: boolean;
  speed: number;
  onTogglePlay: () => void;
  onChangeSpeed: (s: number) => void;
  onJumpStep: (idx: number) => void;
  onScrubTime: (tMin: number) => void;
  onReset: () => void;
  onSelectPreset: (preset: CameraPresetId) => void;
  onSelectEquipment: (equipId: string) => void;
}

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { pos: [number, number, number]; target: [number, number, number]; labelAr: string; labelEn: string }
> = {
  overview: { pos: [10.8, 5.8, 12.6], target: [0.0, 0.9, 0.0], labelAr: 'الموقع الكامل', labelEn: 'Full Rig' },
  bop: { pos: [3.2, 2.8, 4.3], target: [0.0, 1.9, 0.0], labelAr: 'مانع الانفجار', labelEn: 'BOP' },
  flanges: { pos: [2.4, 1.5, 2.9], target: [0.0, 1.0, 0.0], labelAr: 'الفلنجات والبراغي', labelEn: 'Bolts' },
  cement_unit: { pos: [-5.6, 2.2, 4.5], target: [-4.2, 0.9, 0.0], labelAr: 'وحدة التسميت', labelEn: 'Pump Unit' },
  koomey: { pos: [3.1, 1.55, 4.15], target: [2.2, 1.38, 1.65], labelAr: 'لوحة Koomey', labelEn: 'Koomey' },
  shoe: { pos: [1.8, -2.5, 5.9], target: [0.0, -3.55, 0.0], labelAr: 'الحذاء والشق', labelEn: 'Shoe & Frac' },
  crew: { pos: [0.5, 2.3, 6.2], target: [0.0, 1.05, 0.9], labelAr: 'طاقم العمل', labelEn: 'Crew' },
};

const WORLD_PINS: Array<{
  id: string;
  equipId: string;
  preset: CameraPresetId;
  pos: [number, number, number];
  labelAr: string;
  labelEn: string;
}> = [
  { id: 'pin_td', equipId: 'drillstring_bit', preset: 'overview', pos: [0, 4.95, 0.5], labelAr: 'محرك الحفر العلوي', labelEn: 'Top Drive' },
  { id: 'pin_bop', equipId: 'annular_bop', preset: 'bop', pos: [0, 3.25, 0.72], labelAr: 'مانع الانفجار الحلقي', labelEn: 'Annular BOP' },
  { id: 'pin_bolts', equipId: 'api_flange_bolts', preset: 'flanges', pos: [0.95, 0.95, 0.65], labelAr: 'فلنجات API 6B', labelEn: 'API 6B Bolts' },
  { id: 'pin_koomey', equipId: 'koomey_panel', preset: 'koomey', pos: [2.25, 2.05, 1.55], labelAr: 'لوحة كومي', labelEn: 'Koomey Panel' },
  { id: 'pin_pump', equipId: 'triplex_pump', preset: 'cement_unit', pos: [-4.3, 1.88, 0.2], labelAr: 'مضخة التسميت', labelEn: 'Triplex Pump' },
  { id: 'pin_shoe', equipId: 'open_hole_rathole', preset: 'shoe', pos: [0.9, -3.85, 0.6], labelAr: 'منطقة الفحص 3–5 م', labelEn: '3–5 m Test Zone' },
];

function createSoftboxEnv(renderer: THREE.WebGLRenderer, darkMode: boolean): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(darkMode ? '#090f1a' : '#eae6dd');

  const overhead = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 12),
    new THREE.MeshBasicMaterial({
      color: darkMode ? new THREE.Color(1.4, 1.65, 2.1) : new THREE.Color(1.9, 1.88, 1.82),
      side: THREE.DoubleSide,
    })
  );
  overhead.position.set(0, 12, 2);
  overhead.rotation.x = Math.PI * 0.5;
  envScene.add(overhead);

  const warmSide = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 6),
    new THREE.MeshBasicMaterial({
      color: darkMode ? new THREE.Color(1.9, 1.15, 0.55) : new THREE.Color(1.55, 1.38, 1.15),
      side: THREE.DoubleSide,
    })
  );
  warmSide.position.set(-12, 4.5, -8);
  warmSide.lookAt(0, 0, 0);
  envScene.add(warmSide);

  const coolFill = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 6),
    new THREE.MeshBasicMaterial({
      color: darkMode ? new THREE.Color(0.55, 1.2, 1.9) : new THREE.Color(1.15, 1.35, 1.6),
      side: THREE.DoubleSide,
    })
  );
  coolFill.position.set(12, 4.5, 8);
  coolFill.lookAt(0, 0, 0);
  envScene.add(coolFill);

  const envRT = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return envRT.texture;
}

export const Lot3DStage: React.FC<Lot3DStageProps> = ({
  sim,
  current,
  lang,
  theme,
  activePreset,
  presetVersion,
  isPlaying,
  speed,
  onTogglePlay,
  onChangeSpeed,
  onJumpStep,
  onScrubTime,
  onReset,
  onSelectPreset,
  onSelectEquipment,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const pinElsRef = useRef<Record<string, HTMLButtonElement | null>>({});
  const [cutawayOpen, setCutawayOpen] = useState(true);
  const [showPins, setShowPins] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 768 : true));
  const [loadingCount, setLoadingCount] = useState(4);
  const [loadError, setLoadError] = useState<string | null>(null);

  const simRef = useRef({ sim, current, cutawayOpen, showPins, speed });
  simRef.current = { sim, current, cutawayOpen, showPins, speed };

  const onSelectEquipmentRef = useRef(onSelectEquipment);
  onSelectEquipmentRef.current = onSelectEquipment;

  const sceneCtxRef = useRef<{
    scene: THREE.Scene;
    renderer: THREE.WebGLRenderer;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    hemi: THREE.HemisphereLight;
    key: THREE.DirectionalLight;
    rim: THREE.DirectionalLight;
    deckMat: THREE.MeshStandardMaterial;
    grid: THREE.GridHelper;
    envLightTex: THREE.Texture;
    envDarkTex: THREE.Texture;
    deckLightTex: THREE.CanvasTexture;
    deckDarkTex: THREE.CanvasTexture;
  } | null>(null);

  useEffect(() => {
    const ctx = sceneCtxRef.current;
    const preset = CAMERA_PRESETS[activePreset];
    if (!ctx || !preset) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    gsap.killTweensOf(ctx.camera.position);
    gsap.killTweensOf(ctx.controls.target);
    if (reduced) {
      ctx.camera.position.set(...preset.pos);
      ctx.controls.target.set(...preset.target);
      return;
    }
    gsap.to(ctx.camera.position, { x: preset.pos[0], y: preset.pos[1], z: preset.pos[2], duration: 0.9, ease: 'power3.out' });
    gsap.to(ctx.controls.target, { x: preset.target[0], y: preset.target[1], z: preset.target[2], duration: 0.9, ease: 'power3.out' });
  }, [activePreset, presetVersion]);

  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    const dark = theme === 'dark';
    const bgHex = dark ? '#0A101B' : '#EAE6DD';
    ctx.scene.background = new THREE.Color(bgHex);
    ctx.scene.fog = new THREE.Fog(bgHex, 24, 52);
    ctx.scene.environment = dark ? ctx.envDarkTex : ctx.envLightTex;
    ctx.hemi.color.set(dark ? '#93b4e0' : '#ffffff');
    ctx.hemi.groundColor.set(dark ? '#18202c' : '#c7c1b3');
    ctx.hemi.intensity = dark ? 0.72 : 1.15;
    ctx.key.intensity = dark ? 1.65 : 1.9;
    ctx.rim.color.set(dark ? '#38bdf8' : '#9ec5e6');
    ctx.rim.intensity = dark ? 1.15 : 0.85;
    ctx.renderer.toneMappingExposure = dark ? 1.18 : 1.05;
    ctx.deckMat.map = dark ? ctx.deckDarkTex : ctx.deckLightTex;
    ctx.deckMat.metalness = dark ? 0.45 : 0.16;
    ctx.deckMat.roughness = dark ? 0.56 : 0.76;
    ctx.deckMat.needsUpdate = true;
  }, [theme]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const initialDark = theme === 'dark';
    const initialBg = initialDark ? '#0A101B' : '#EAE6DD';
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(initialBg);
    scene.fog = new THREE.Fog(initialBg, 24, 52);

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(300, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = initialDark ? 1.18 : 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const envLightTex = createSoftboxEnv(renderer, false);
    const envDarkTex = createSoftboxEnv(renderer, true);
    scene.environment = initialDark ? envDarkTex : envLightTex;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 1.8;
    controls.maxDistance = 30;
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.addEventListener('start', () => {
      gsap.killTweensOf(camera.position);
      gsap.killTweensOf(controls.target);
    });

    const hemi = new THREE.HemisphereLight(initialDark ? '#93b4e0' : '#ffffff', initialDark ? '#18202c' : '#c7c1b3', initialDark ? 0.72 : 1.15);
    scene.add(hemi);
    const key = new THREE.DirectionalLight('#fff8eb', initialDark ? 1.65 : 1.9);
    key.position.set(9, 15, 10);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 42;
    key.shadow.camera.left = -12;
    key.shadow.camera.right = 12;
    key.shadow.camera.top = 12;
    key.shadow.camera.bottom = -12;
    scene.add(key);

    const rim = new THREE.DirectionalLight(initialDark ? '#38bdf8' : '#9ec5e6', initialDark ? 1.15 : 0.85);
    rim.position.set(-10, 8, -9);
    scene.add(rim);

    // Rich Procedural PBR Texture Sets
    const gaugeDialTex = createGaugeDialTexture();
    const koomeyFaceTex = createKoomeyFaceplateTexture();
    const deckLightTex = createDiamondPlateTexture(false);
    const deckDarkTex = createDiamondPlateTexture(true);

    const redPaint = createIndustrialPaintTextures('#b5231b', 1);
    const yellowPaint = createIndustrialPaintTextures('#d8931a', 2);
    const navyPaint = createIndustrialPaintTextures('#144d7e', 3);
    const steelPaint = createIndustrialPaintTextures('#363d49', 4);

    const shaleTex = createSedimentaryRockTextures('shale');
    const sandTex = createSedimentaryRockTextures('sandstone');
    const limeTex = createSedimentaryRockTextures('limestone');
    const cementTex = createSedimentaryRockTextures('cement');

    const suitDrillerTex = createFabricCoverallTextures('#1d3d6f', 11);
    const suitRoughTex = createFabricCoverallTextures('#1b613c', 12);
    const suitCemTex = createFabricCoverallTextures('#155a8f', 13);
    const suitCompTex = createFabricCoverallTextures('#c9471b', 14);

    const allDisposableTex: THREE.Texture[] = [
      envLightTex, envDarkTex, gaugeDialTex, koomeyFaceTex, deckLightTex, deckDarkTex,
      redPaint.map, redPaint.bumpMap, redPaint.roughnessMap!,
      yellowPaint.map, yellowPaint.bumpMap, yellowPaint.roughnessMap!,
      navyPaint.map, navyPaint.bumpMap, navyPaint.roughnessMap!,
      steelPaint.map, steelPaint.bumpMap, steelPaint.roughnessMap!,
      shaleTex.map, shaleTex.bumpMap, sandTex.map, sandTex.bumpMap,
      limeTex.map, limeTex.bumpMap, cementTex.map, cementTex.bumpMap,
      suitDrillerTex.map, suitDrillerTex.bumpMap, suitRoughTex.map, suitRoughTex.bumpMap,
      suitCemTex.map, suitCemTex.bumpMap, suitCompTex.map, suitCompTex.bumpMap,
    ];

    const deckMat = new THREE.MeshStandardMaterial({
      map: initialDark ? deckDarkTex : deckLightTex,
      metalness: initialDark ? 0.45 : 0.16,
      roughness: initialDark ? 0.56 : 0.76,
      transparent: true,
      opacity: 0.94,
    });
    const deckShape = new THREE.Shape();
    deckShape.moveTo(-7.6, -4.4);
    deckShape.lineTo(7.6, -4.4);
    deckShape.lineTo(7.6, 4.4);
    deckShape.lineTo(-7.6, 4.4);
    deckShape.closePath();
    const deckHole = new THREE.Path();
    deckHole.absarc(0, 0, 1.42, 0, Math.PI * 2, true);
    deckShape.holes.push(deckHole);
    const deck = new THREE.Mesh(new THREE.ShapeGeometry(deckShape, 32), deckMat);
    deck.rotation.x = -Math.PI * 0.5;
    deck.receiveShadow = true;
    scene.add(deck);

    const grid = new THREE.GridHelper(18, 18, initialDark ? 0x2a374c : 0xb2ab9d, initialDark ? 0x162030 : 0xc9c3b6);
    grid.position.y = -0.004;
    scene.add(grid);

    sceneCtxRef.current = { scene, renderer, camera, controls, hemi, key, rim, deckMat, grid, envLightTex, envDarkTex, deckLightTex, deckDarkTex };

    // Wellbore bridge conduit + animated mud pulses
    const conduit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 1.85, 16),
      new THREE.MeshStandardMaterial({ color: '#155E9E', emissive: '#155E9E', emissiveIntensity: 0.22, transparent: true, opacity: 0.52, roughness: 0.25 })
    );
    conduit.position.set(0, -0.82, 0);
    scene.add(conduit);

    const pulseGroup = new THREE.Group();
    const pulseGeo = new THREE.SphereGeometry(0.088, 12, 12);
    const pulseMat = new THREE.MeshBasicMaterial({ color: '#38BDF8' });
    const pulses: THREE.Mesh[] = [];
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(pulseGeo, pulseMat);
      pulses.push(m);
      pulseGroup.add(m);
    }
    scene.add(pulseGroup);

    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.15, 0.62, -0.12),
      new THREE.Vector3(-1.35, 0.52, 0.35),
      new THREE.Vector3(0.55, 0.45, 0.55),
      new THREE.Vector3(1.85, 0.54, 0.55),
    ]);
    const hoseMesh = new THREE.Mesh(
      new THREE.TubeGeometry(hoseCurve, 28, 0.056, 10, false),
      new THREE.MeshStandardMaterial({ map: redPaint.map, bumpMap: redPaint.bumpMap, bumpScale: 0.012, metalness: 0.4, roughness: 0.38 })
    );
    hoseMesh.castShadow = true;
    scene.add(hoseMesh);

    const refs: {
      bopCutaways: THREE.Object3D[];
      shoeCutaway: THREE.Object3D | null;
      annularPacker: THREE.Object3D | null;
      koomeyLever: THREE.Object3D | null;
      koomeyLedOpen: THREE.Mesh | null;
      koomeyLedClosed: THREE.Mesh | null;
      valveBleed: THREE.Object3D | null;
      valveCement: THREE.Object3D | null;
      plungers: THREE.Object3D[];
      tankFluid: THREE.Object3D | null;
      gaugeNeedle: THREE.Object3D | null;
      drillBit: THREE.Object3D | null;
      topDrive: THREE.Object3D | null;
      fractures: THREE.Object3D[];
      crew: Record<string, { root: THREE.Object3D; torso?: THREE.Object3D; rightArm?: THREE.Object3D; leftArm?: THREE.Object3D }>;
      clickableMeshes: Array<{ obj: THREE.Object3D; equipId: string }>;
    } = {
      bopCutaways: [],
      shoeCutaway: null,
      annularPacker: null,
      koomeyLever: null,
      koomeyLedOpen: null,
      koomeyLedClosed: null,
      valveBleed: null,
      valveCement: null,
      plungers: [],
      tankFluid: null,
      gaugeNeedle: null,
      drillBit: null,
      topDrive: null,
      fractures: [],
      crew: {},
      clickableMeshes: [],
    };

    const registerEquip = (obj: THREE.Object3D, equipId: string) => {
      obj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.userData.equipId = equipId;
          refs.clickableMeshes.push({ obj: child, equipId });
        }
      });
    };

    const enhanceMaterial = (mesh: THREE.Mesh) => {
      const n = mesh.name;
      if (n === 'GaugeDialFace') {
        mesh.material = new THREE.MeshStandardMaterial({ map: gaugeDialTex, roughness: 0.35, metalness: 0.05 });
        return;
      }
      if (n === 'KoomeyFaceplate') {
        mesh.material = new THREE.MeshStandardMaterial({ map: koomeyFaceTex, roughness: 0.36, metalness: 0.14 });
        return;
      }
      if (n.includes('Shale')) {
        mesh.material = new THREE.MeshStandardMaterial({ map: shaleTex.map, bumpMap: shaleTex.bumpMap, bumpScale: 0.045, roughness: 0.92, metalness: 0.02 });
        return;
      }
      if (n.includes('Sand')) {
        mesh.material = new THREE.MeshStandardMaterial({ map: sandTex.map, bumpMap: sandTex.bumpMap, bumpScale: 0.048, roughness: 0.9, metalness: 0.02 });
        return;
      }
      if (n.includes('Lime') || n.includes('TestFormation')) {
        mesh.material = new THREE.MeshStandardMaterial({ map: limeTex.map, bumpMap: limeTex.bumpMap, bumpScale: 0.042, roughness: 0.88, metalness: 0.03 });
        return;
      }
      if (n === 'CementSheath') {
        mesh.material = new THREE.MeshStandardMaterial({ map: cementTex.map, bumpMap: cementTex.bumpMap, bumpScale: 0.035, roughness: 0.82, metalness: 0.05 });
        return;
      }
      if (n.startsWith('RamBody') || n.startsWith('RamFront') || n === 'TravelingBlock') {
        mesh.material = new THREE.MeshStandardMaterial({ map: redPaint.map, bumpMap: redPaint.bumpMap, roughnessMap: redPaint.roughnessMap, bumpScale: 0.015, metalness: 0.38, roughness: 0.42 });
        return;
      }
      if (n.startsWith('AnnularDome') || n.startsWith('BOPFront') || n === 'TopDriveBody') {
        mesh.material = new THREE.MeshStandardMaterial({ map: yellowPaint.map, bumpMap: yellowPaint.bumpMap, roughnessMap: yellowPaint.roughnessMap, bumpScale: 0.014, metalness: 0.32, roughness: 0.40 });
        return;
      }
      if (n === 'PumpPowerEnd' || n === 'PulsationDampener') {
        mesh.material = new THREE.MeshStandardMaterial({ map: navyPaint.map, bumpMap: navyPaint.bumpMap, roughnessMap: navyPaint.roughnessMap, bumpScale: 0.014, metalness: 0.42, roughness: 0.38 });
        return;
      }
      if (n.startsWith('Derrick') || n.startsWith('Substruct') || n === 'WellheadBaseSkid' || n === 'RotaryTableCollar') {
        mesh.material = new THREE.MeshStandardMaterial({ map: steelPaint.map, bumpMap: steelPaint.bumpMap, roughnessMap: steelPaint.roughnessMap, bumpScale: 0.018, metalness: 0.72, roughness: 0.44 });
        return;
      }
      // Woven FRC coverall fabric texture
      if (n.includes('Chest') || n.includes('Leg_') || n.includes('Upper') || n.includes('Lower') || n.includes('Pelvis') || n.includes('Collar')) {
        const tex = n.includes('Driller')
          ? suitDrillerTex
          : n.includes('Roughneck')
            ? suitRoughTex
            : n.includes('Cementer')
              ? suitCemTex
              : suitCompTex;
        mesh.material = new THREE.MeshStandardMaterial({ map: tex.map, bumpMap: tex.bumpMap, bumpScale: 0.015, roughness: 0.84, metalness: 0.02 });
      }
    };

    const prepModel = (root: THREE.Object3D) => {
      root.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          enhanceMaterial(mesh);
        }
      });
    };

    const loader = new GLTFLoader();
    let remaining = 4;
    const markDone = () => {
      remaining -= 1;
      setLoadingCount(Math.max(0, remaining));
    };

    loader.load(
      '/models/lot_wellhead_bop.glb',
      (gltf) => {
        const root = gltf.scene;
        prepModel(root);
        scene.add(root);
        root.traverse((obj) => {
          if (obj.name === 'BOPFrontCutaway' || obj.name === 'RamFrontCutaway') refs.bopCutaways.push(obj);
          if (obj.name === 'AnnularPacker') refs.annularPacker = obj;
          if (obj.name === 'KoomeyLever_Annular') refs.koomeyLever = obj;
          if (obj.name === 'KoomeyLed_Open' && (obj as THREE.Mesh).isMesh) refs.koomeyLedOpen = obj as THREE.Mesh;
          if (obj.name === 'KoomeyLed_Closed' && (obj as THREE.Mesh).isMesh) refs.koomeyLedClosed = obj as THREE.Mesh;
          if (obj.name === 'ValveWheel_ChokeBleed') refs.valveBleed = obj;
          if (obj.name === 'ValveWheel_CementLine') refs.valveCement = obj;
          if (obj.name === 'TopDriveAssembly') refs.topDrive = obj;
          if (obj.name.startsWith('Flange_')) registerEquip(obj, 'api_flange_bolts');
          if (obj.name === 'AnnularDomeMain' || obj.name === 'BOPFrontCutaway') registerEquip(obj, 'annular_bop');
          if (obj.name === 'RamBodyBack' || obj.name === 'RamFrontCutaway') registerEquip(obj, 'pipe_ram_bop');
          if (obj.name === 'KoomeyCabinet') registerEquip(obj, 'koomey_panel');
          if (obj.name === 'ChokeValveBody') registerEquip(obj, 'choke_kill_manifold');
        });
        markDone();
      },
      undefined,
      () => {
        setLoadError('Failed to load wellhead assembly.');
        markDone();
      }
    );

    loader.load(
      '/models/lot_cement_unit.glb',
      (gltf) => {
        const root = gltf.scene;
        prepModel(root);
        root.position.set(-4.35, 0, 0.25);
        root.rotation.y = Math.PI * 0.08;
        scene.add(root);
        root.traverse((obj) => {
          if (obj.name.startsWith('PumpPlunger_')) refs.plungers.push(obj);
          if (obj.name === 'TankFluidLevel') refs.tankFluid = obj;
          if (obj.name === 'GaugeNeedle_Pump') refs.gaugeNeedle = obj;
          if (obj.name === 'PumpFluidEnd' || obj.name === 'PumpPowerEnd') registerEquip(obj, 'triplex_pump');
          if (obj.name === 'TankGlassBody') registerEquip(obj, 'displacement_tank');
          if (obj.name === 'TreatingIronLine') registerEquip(obj, 'treating_iron');
          if (obj.name === 'GaugeDialFace') registerEquip(obj, 'pressure_gauges');
        });
        markDone();
      },
      undefined,
      () => {
        setLoadError('Failed to load cementing unit.');
        markDone();
      }
    );

    loader.load(
      '/models/lot_subsurface_shoe.glb',
      (gltf) => {
        const root = gltf.scene;
        prepModel(root);
        root.position.set(0, -3.75, 0);
        scene.add(root);
        root.traverse((obj) => {
          if (obj.name === 'ShoeCutawayCover') {
            refs.shoeCutaway = obj;
            obj.visible = !simRef.current.cutawayOpen;
          }
          if (obj.name === 'DrillBitAssembly') refs.drillBit = obj;
          if (obj.name.startsWith('FractureWing_')) {
            refs.fractures.push(obj);
            obj.scale.set(0.01, 1, 1);
          }
          if (obj.name === 'CasingShoe') registerEquip(obj, 'casing_shoe');
          if (obj.name === 'OpenHoleRatHoleWall') registerEquip(obj, 'open_hole_rathole');
          if (obj.name === 'FloatCollar') registerEquip(obj, 'float_collar');
          if (obj.name === 'CementSheath') registerEquip(obj, 'cement_sheath');
        });
        markDone();
      },
      undefined,
      () => {
        setLoadError('Failed to load subsurface shoe.');
        markDone();
      }
    );

    loader.load(
      '/models/lot_crew_characters.glb',
      (gltf) => {
        const root = gltf.scene;
        prepModel(root);
        scene.add(root);

        const stationMap: Record<string, { pos: [number, number, number]; rotY: number }> = {
          Crew_Driller: { pos: [2.75, 0, 2.35], rotY: Math.PI * 0.78 },
          Crew_Roughneck: { pos: [-1.58, 0, 1.38], rotY: Math.PI },
          Crew_Cementer: { pos: [-3.52, 0, 1.78], rotY: Math.PI * 0.92 },
          Crew_CompanyMan: { pos: [1.02, 0, 2.55], rotY: -Math.PI * 0.78 },
        };

        const crewRoots: THREE.Object3D[] = [];
        root.traverse((obj) => {
          if (stationMap[obj.name]) crewRoots.push(obj);
        });

        crewRoots.forEach((cObj) => {
          const st = stationMap[cObj.name];
          scene.add(cObj);
          cObj.position.set(...st.pos);
          cObj.rotation.y = st.rotY;
          refs.crew[cObj.name] = {
            root: cObj,
            torso: cObj.getObjectByName(`${cObj.name}_Torso`) ?? undefined,
            rightArm: cObj.getObjectByName(`${cObj.name}_RightArm`) ?? undefined,
            leftArm: cObj.getObjectByName(`${cObj.name}_LeftArm`) ?? undefined,
          };
        });
        markDone();
      },
      undefined,
      () => {
        setLoadError('Failed to load crew characters.');
        markDone();
      }
    );

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onPointerDown = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(refs.clickableMeshes.map((x) => x.obj), false);
      if (hits.length > 0 && hits[0].object.userData.equipId) {
        onSelectEquipmentRef.current(hits[0].object.userData.equipId);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    const resizeObs = new ResizeObserver(() => {
      const w = Math.max(260, container.clientWidth);
      const h = Math.max(260, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObs.observe(container);

    let animTime = 0;
    let lastTs = performance.now();
    const projVec = new THREE.Vector3();
    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const { sim: s, current: cur, cutawayOpen: cut, showPins: pinsOn, speed: spd } = simRef.current;
      // Scale mechanical animations cleanly by selected slow-mo speed!
      animTime += dt * Math.max(0.2, spd);

      controls.update();

      refs.bopCutaways.forEach((o) => {
        o.visible = !cut;
      });
      if (refs.shoeCutaway) refs.shoeCutaway.visible = !cut;

      if (refs.annularPacker) {
        const targetXZ = cur.bopClosed ? 0.72 : 1.0;
        refs.annularPacker.scale.x += (targetXZ - refs.annularPacker.scale.x) * 0.1;
        refs.annularPacker.scale.z += (targetXZ - refs.annularPacker.scale.z) * 0.1;
      }
      if (refs.koomeyLever) {
        const targetRot = cur.bopClosed ? 0.78 : -0.45;
        refs.koomeyLever.rotation.x += (targetRot - refs.koomeyLever.rotation.x) * 0.1;
      }
      if (refs.koomeyLedOpen) {
        (refs.koomeyLedOpen.material as THREE.MeshStandardMaterial).emissiveIntensity = cur.bopClosed ? 0.1 : 3.2;
      }
      if (refs.koomeyLedClosed) {
        (refs.koomeyLedClosed.material as THREE.MeshStandardMaterial).emissiveIntensity = cur.bopClosed ? 3.5 : 0.1;
      }

      if (refs.valveBleed && cur.bleedValveOpen) refs.valveBleed.rotation.y += 0.06 * spd;
      if (refs.valveCement && cur.cementValveOpen && cur.phaseId === '03_LINE_UP') refs.valveCement.rotation.y += 0.05 * spd;

      refs.plungers.forEach((p, idx) => {
        if (cur.pumpRunning) p.position.x = -0.02 + Math.sin(animTime * 9.5 + idx * 2.1) * 0.12;
      });

      if (refs.tankFluid) {
        const rem = Math.max(0.14, 1 - (cur.volumePumped - cur.volumeBled) / Math.max(0.1, s.maxVolumePumped * 1.25));
        refs.tankFluid.scale.y += (rem - refs.tankFluid.scale.y) * 0.1;
      }

      if (refs.gaugeNeedle) {
        const pRatio = Math.min(1, cur.surfacePressure / Math.max(100, s.maxSurfacePressure * 1.15));
        const targetZ = 1.9 - pRatio * 3.8;
        refs.gaugeNeedle.rotation.z += (targetZ - refs.gaugeNeedle.rotation.z) * 0.12;
      }

      // Step 01 rotates PDC bit inside rat-hole; Step 02+ lifts string safely inside shoe
      if (refs.drillBit) {
        const targetY = cur.bitInsideShoe ? 0.58 : -0.35;
        refs.drillBit.position.y += (targetY - refs.drillBit.position.y) * 0.05;
        if (cur.phaseId === '01_DRILL_OUT') refs.drillBit.rotation.y += dt * 4.5 * spd;
      }
      if (refs.topDrive) {
        const tdTargetY = cur.bitInsideShoe ? 5.65 : 4.9;
        refs.topDrive.position.y += (tdTargetY - refs.topDrive.position.y) * 0.04;
      }

      const fracScale = Math.min(1.4, cur.fractureLengthM / 2.2);
      refs.fractures.forEach((fw) => {
        fw.visible = fracScale > 0.02;
        fw.scale.set(Math.max(0.01, fracScale), 1, 1);
      });

      pulseGroup.visible = cur.pumpRunning || cur.bleedValveOpen;
      if (pulseGroup.visible) {
        pulseMat.color.set(cur.bleedValveOpen ? '#127347' : cur.surfacePressure > s.maxSurfacePressure * 0.65 ? '#F97316' : '#38BDF8');
        pulses.forEach((m, i) => {
          const u = (animTime * 0.55 + i / pulses.length) % 1;
          const pos = new THREE.Vector3();
          if (cur.pumpRunning) {
            if (u < 0.45) hoseCurve.getPoint(u / 0.45, pos);
            else pos.set(0, 1.4 - ((u - 0.45) / 0.55) * 4.9, 0);
          } else {
            pos.set(-u * 1.8, -0.5 + u * 1.1, 0.45 * u);
          }
          m.position.copy(pos);
        });
      }

      // Crew motion cues scaled by slow-mo
      const driller = refs.crew['Crew_Driller'];
      if (driller?.rightArm) {
        const acting = cur.phaseId === '04_CLOSE_BOP' || cur.phaseId === '08_BLEED_OFF_OPEN' || cur.bopClosed;
        driller.rightArm.rotation.x = acting ? -1.1 + Math.sin(animTime * 2.5) * 0.08 : -0.15 + Math.sin(animTime * 1.1) * 0.03;
        if (driller.torso) driller.torso.rotation.x = acting ? 0.14 : 0;
      }
      const roughneck = refs.crew['Crew_Roughneck'];
      if (roughneck?.leftArm && roughneck?.rightArm) {
        const turning = cur.phaseId === '03_LINE_UP' || cur.phaseId === '08_BLEED_OFF_OPEN' || cur.bleedValveOpen;
        roughneck.rightArm.rotation.x = turning ? -1.05 + Math.sin(animTime * 5) * 0.25 : -0.12;
        roughneck.leftArm.rotation.x = turning ? -1.05 - Math.sin(animTime * 5) * 0.25 : -0.12;
      }
      const cementer = refs.crew['Crew_Cementer'];
      if (cementer?.rightArm) {
        cementer.rightArm.rotation.x = cur.pumpRunning ? -0.95 + Math.sin(animTime * 3.5) * 0.08 : -0.14;
      }
      const companyMan = refs.crew['Crew_CompanyMan'];
      if (companyMan?.rightArm) {
        const signalStop = cur.phaseId === '06_LEAK_OFF_EVENT';
        companyMan.rightArm.rotation.x = signalStop ? -2.65 + Math.sin(animTime * 7) * 0.16 : -0.35;
        companyMan.rightArm.rotation.z = signalStop ? -0.25 : 0;
      }

      renderer.render(scene, camera);

      const cw = container.clientWidth;
      const ch = container.clientHeight;
      WORLD_PINS.forEach((pin) => {
        const el = pinElsRef.current[pin.id];
        if (!el) return;
        if (!pinsOn) {
          el.style.display = 'none';
          return;
        }
        projVec.set(...pin.pos).project(camera);
        const visible = projVec.z >= -1 && projVec.z <= 1;
        const x = (projVec.x * 0.5 + 0.5) * cw;
        const y = (-projVec.y * 0.5 + 0.5) * ch;
        if (!visible || x < 24 || x > cw - 24 || y < 92 || y > ch - 125) {
          el.style.display = 'none';
        } else {
          el.style.display = 'inline-flex';
          el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
        }
      });
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      gsap.killTweensOf(camera.position);
      gsap.killTweensOf(controls.target);
      controls.dispose();
      allDisposableTex.forEach((tx) => tx.dispose());
      renderer.dispose();
      sceneCtxRef.current = null;
    };
  }, []);

  const stepIdx = Math.max(0, OPERATIONAL_STEPS.findIndex((s) => s.id === current.phaseId));
  const step = OPERATIONAL_STEPS[stepIdx];
  const crew = CREW_PROFILES[step.activeCrew];
  const u = sim.unitLabels;

  return (
    <div className="relative h-full w-full overflow-hidden" style={{ backgroundColor: 'var(--stage-bg)' }}>
      <div ref={containerRef} className="h-full w-full" />

      {/* Projected 3D Callout Pins */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {WORLD_PINS.map((pin) => (
          <button
            key={pin.id}
            ref={(el) => {
              pinElsRef.current[pin.id] = el;
            }}
            type="button"
            onClick={() => {
              onSelectEquipment(pin.equipId);
              onSelectPreset(pin.preset);
            }}
            style={{ display: 'none', position: 'absolute', left: 0, top: 0 }}
            className="pointer-events-auto items-center gap-1 rounded-[4px] border border-[var(--border-strong)] bg-[var(--surface-plate)]/92 px-2 py-0.5 text-[10px] font-bold text-[var(--text-primary)] shadow-sm hover:border-[var(--accent-signal)] whitespace-nowrap"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-signal)]" />
            <span>{lang === 'ar' ? pin.labelAr : pin.labelEn}</span>
          </button>
        ))}
      </div>

      {/* Floating Top-Start Live Telemetry Pill */}
      <div className="pointer-events-none absolute top-3 start-3 flex flex-wrap gap-1.5 text-[11px]">
        <div className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-plate)]/90 backdrop-blur-md px-2.5 py-1.5 shadow-sm flex items-center gap-3 lot-mono">
          <span><b className="text-[var(--accent-signal)]">{Math.round(current.surfacePressure)}</b> {u.pressure}</span>
          <span><b className="text-[var(--accent-cobalt)]">{Math.round(current.bhpAtShoe)}</b> BHP</span>
          <span><b className="text-[var(--accent-safe)]">{current.emwAtShoe.toFixed(2)}</b> {u.mudWeight}</span>
          <span className="hidden sm:inline"><b>{current.volumePumped.toFixed(2)}</b> {u.volume}</span>
        </div>
      </div>

      {/* Floating Top-End Camera & Toggle Dock */}
      <div className="absolute top-3 end-3 flex flex-col items-end gap-1.5 max-w-[60vw]">
        <div className="flex flex-wrap justify-end gap-1 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-plate)]/90 backdrop-blur-md p-1 shadow-sm text-[11px]">
          <button
            type="button"
            onClick={() => setCutawayOpen((v) => !v)}
            className={`lot-btn inline-flex items-center gap-1 rounded-[3px] px-2 py-1 font-semibold ${
              cutawayOpen ? 'bg-[var(--accent-signal)] text-white' : 'text-[var(--text-secondary)]'
            }`}
          >
            {cutawayOpen ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{lang === 'ar' ? 'تشريحي' : 'Cutaway'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowPins((v) => !v)}
            className={`lot-btn inline-flex items-center gap-1 rounded-[3px] px-2 py-1 font-semibold ${
              showPins ? 'bg-[var(--accent-cobalt)] text-white' : 'text-[var(--text-secondary)]'
            }`}
          >
            <MapPin className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{lang === 'ar' ? 'دبابيس' : 'Pins'}</span>
          </button>
        </div>

        <div className="hidden md:flex flex-wrap justify-end gap-1 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-plate)]/90 backdrop-blur-md p-1 shadow-sm text-[11px]">
          {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((pid) => (
            <button
              key={pid}
              type="button"
              onClick={() => onSelectPreset(pid)}
              className={`lot-btn rounded-[3px] px-2 py-0.5 font-medium ${
                activePreset === pid ? 'bg-[var(--surface-shell)] text-white' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {lang === 'ar' ? CAMERA_PRESETS[pid].labelAr : CAMERA_PRESETS[pid].labelEn}
            </button>
          ))}
        </div>
      </div>

      {/* Floating Bottom Cinema Playback & Step Narration Bar */}
      <div className="absolute inset-x-3 bottom-3 flex flex-col gap-1.5 max-w-4xl mx-auto">
        <div className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-plate)]/92 backdrop-blur-md px-3 py-2 shadow-lg flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: crew.helmetColor }} />
              <span className="lot-mono text-[11px] font-bold text-[var(--accent-signal)] shrink-0">0{step.stepNum}/08</span>
              <span className="font-bold text-[var(--text-primary)] truncate">
                {lang === 'ar' ? step.titleAr : step.titleEn}
              </span>
            </div>
            <span className="text-[11px] font-semibold text-[var(--text-secondary)] hidden sm:inline">
              {lang === 'ar' ? crew.nameAr : crew.nameEn}
            </span>
          </div>

          <p className="text-[11px] text-[var(--text-secondary)] leading-snug line-clamp-2">
            «{lang === 'ar' ? step.speechAr : step.speechEn}»
          </p>

          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <button type="button" onClick={() => onJumpStep(stepIdx - 1)} disabled={stepIdx === 0} className="lot-btn rounded-[3px] border border-[var(--border-hairline)] p-1 disabled:opacity-35">
              {lang === 'ar' ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              className="lot-btn inline-flex items-center gap-1 rounded-[3px] bg-[var(--accent-signal)] px-2.5 py-1 text-[11px] font-bold text-white"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? (lang === 'ar' ? 'إيقاف' : 'Pause') : (lang === 'ar' ? 'تشغيل' : 'Play')}</span>
            </button>
            <button type="button" onClick={() => onJumpStep(stepIdx + 1)} disabled={stepIdx === 7} className="lot-btn rounded-[3px] border border-[var(--border-hairline)] p-1 disabled:opacity-35">
              {lang === 'ar' ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </button>
            <button type="button" onClick={onReset} className="lot-btn rounded-[3px] border border-[var(--border-hairline)] p-1 text-[var(--text-secondary)]">
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <input
              type="range"
              min={0}
              max={sim.totalTimeMin}
              step={0.05}
              value={current.tMin}
              onChange={(e) => onScrubTime(Number(e.target.value))}
              aria-label="3D Timeline"
              className="flex-1 min-w-[100px] accent-[#F97316] cursor-pointer"
            />

            {/* Independent Ultra-Slow Motion Speed Buttons */}
            <div className="inline-flex rounded-[3px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-0.5 text-[10px] lot-mono">
              {[0.25, 0.5, 1, 2].map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => onChangeSpeed(sp)}
                  className={`lot-btn rounded-[2px] px-1.5 py-0.5 font-bold ${
                    speed === sp ? 'bg-[var(--accent-cobalt)] text-white' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {sp}×
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {loadingCount > 0 && (
        <div className="absolute inset-0 flex items-center justify-center text-sm font-semibold" style={{ backgroundColor: 'var(--stage-bg)' }}>
          {lang === 'ar' ? 'جاري تجهيز مشهد البئر...' : 'Loading wellsite scene...'} ({4 - loadingCount}/4)
        </div>
      )}

      {loadError && (
        <div className="absolute top-14 start-3 rounded-[4px] border border-[var(--accent-signal)] bg-[var(--surface-plate)] px-3 py-2 text-xs text-[var(--accent-signal)]">
          {loadError}
        </div>
      )}
    </div>
  );
};
