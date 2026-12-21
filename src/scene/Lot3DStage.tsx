import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import gsap from 'gsap';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Info,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  Video,
  VideoOff,
} from 'lucide-react';
import type { CurvePoint, LotSimulationResult } from '../engine/lotPhysics';
import { CREW_PROFILES, OPERATIONAL_STEPS, type CameraPresetId, type CrewRole } from '../data/lotKnowledge';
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
  overview: { pos: [14.8, 6.8, 18.2], target: [0.3, 3.0, 0.2], labelAr: 'الموقع الكامل', labelEn: 'Full Rig' },
  manifold: { pos: [-0.25, 1.80, 4.15], target: [-1.32, 1.02, 1.55], labelAr: 'صمامات التحكم', labelEn: 'Valves' },
  bop: { pos: [3.2, 2.35, 4.9], target: [0.0, 2.05, 0.0], labelAr: 'مانع الانفجار', labelEn: 'BOP' },
  flanges: { pos: [2.4, 1.35, 3.1], target: [0.0, 0.85, 0.0], labelAr: 'الفلنجات والبراغي', labelEn: 'Bolts' },
  cement_unit: { pos: [-2.65, 1.92, 4.05], target: [-3.95, 1.08, 1.15], labelAr: 'وحدة التسميت', labelEn: 'Pump Unit' },
  koomey: { pos: [2.78, 1.62, 3.68], target: [3.48, 1.42, 1.42], labelAr: 'لوحة Koomey', labelEn: 'Koomey' },
  shoe: { pos: [0.2, -3.55, 6.1], target: [0.0, -4.55, 0.0], labelAr: 'الحذاء والشق', labelEn: 'Shoe & Frac' },
  crew: { pos: [0.5, 2.65, 11.4], target: [0.2, 1.05, 1.5], labelAr: 'طاقم العمل', labelEn: 'Crew' },
};

// Auto-Director mapping: zooms camera straight onto the exact action zone during playback!
const PHASE_AUTO_PRESET: Record<string, CameraPresetId> = {
  '01_DRILL_OUT': 'shoe',
  '02_PULL_BIT': 'shoe',
  '03_LINE_UP': 'manifold',
  '04_CLOSE_BOP': 'koomey',
  '05_PUMP_ELASTIC': 'cement_unit',
  '06_LEAK_OFF_EVENT': 'shoe',
  '07_SHUT_IN_HOLD': 'bop',
  '08_BLEED_OFF_OPEN': 'manifold',
};

// Exact millimeter-verified stations facing hardware at arm's reach (~0.52-0.55 m):
// Note: Blender -Y exports to Three.js +Z, so rotY=PI faces -Z (into equipment).
// In Blender, RightArm (+X) maps to WEST/LEFT when facing North (rotY=PI).
const CREW_STATIONS: Record<string, { role: CrewRole; pos: [number, number, number]; rotY: number }> = {
  Crew_Driller: { role: 'DRILLER', pos: [3.24, 0, 2.36], rotY: Math.PI - 0.314 },
  Crew_Roughneck: { role: 'ROUGHNECK', pos: [-1.30, 0, 2.29], rotY: Math.PI },
  Crew_Cementer: { role: 'CEMENTER', pos: [-3.35, 0, 1.81], rotY: Math.PI + 0.251 },
  Crew_CompanyMan: { role: 'COMPANY_MAN', pos: [1.35, 0, 2.68], rotY: -Math.PI * 0.80 },
};

const ROLE_TO_CREW_OBJ: Record<CrewRole, string> = {
  DRILLER: 'Crew_Driller',
  ROUGHNECK: 'Crew_Roughneck',
  CEMENTER: 'Crew_Cementer',
  COMPANY_MAN: 'Crew_CompanyMan',
};

const STEP_ACTION_SHORT: Record<string, { ar: string; en: string }> = {
  '01_DRILL_OUT': { ar: 'حفر 3–5 م وتدوير الطين', en: 'Drilling 3–5 m & Circulating' },
  '02_PULL_BIT': { ar: 'رفع المثقب داخل الحذاء', en: 'Pulling Bit into Shoe' },
  '03_LINE_UP': { ar: 'فتح صمام خط التسميت', en: 'Opening Cement Inlet Valve' },
  '04_CLOSE_BOP': { ar: 'سحب ذراع Koomey لإغلاق BOP', en: 'Pulling Koomey Lever (Close BOP)' },
  '05_PUMP_ELASTIC': { ar: 'دفع عتلة الضخ 0.25–0.5 bbl/min', en: 'Engaging Pump Throttle' },
  '06_LEAK_OFF_EVENT': { ar: 'توقف فوراً! وصلنا LOP', en: 'STOP PUMP! LOP Reached' },
  '07_SHUT_IN_HOLD': { ar: 'مراقبة ضغط الإغلاق (10 د)', en: 'Monitoring Shut-In (10 min)' },
  '08_BLEED_OFF_OPEN': { ar: 'فتح صمام التفريغ وقياس الراجع', en: 'Opening Bleed Choke Valve' },
};

const WORLD_PINS: Array<{
  id: string;
  equipId: string;
  preset: CameraPresetId;
  pos: [number, number, number];
  labelAr: string;
  labelEn: string;
}> = [
  { id: 'pin_crown', equipId: 'drillstring_bit', preset: 'overview', pos: [0, 8.75, 0.0], labelAr: 'تاج البرج', labelEn: 'Crown Block' },
  { id: 'pin_bop', equipId: 'annular_bop', preset: 'bop', pos: [0, 3.35, 0.8], labelAr: 'مانع الانفجار الحلقي', labelEn: 'Annular BOP' },
  { id: 'pin_manifold', equipId: 'choke_kill_manifold', preset: 'manifold', pos: [-1.30, 1.50, 1.55], labelAr: 'منصة الصمامات', labelEn: 'Valve Manifold' },
  { id: 'pin_koomey', equipId: 'koomey_panel', preset: 'koomey', pos: [3.55, 2.15, 1.35], labelAr: 'لوحة Koomey', labelEn: 'Koomey Panel' },
  { id: 'pin_pump', equipId: 'triplex_pump', preset: 'cement_unit', pos: [-4.4, 1.98, 0.25], labelAr: 'مضخة التسميت', labelEn: 'Triplex Pump' },
  { id: 'pin_shoe', equipId: 'open_hole_rathole', preset: 'shoe', pos: [0.95, -4.15, 0.65], labelAr: 'منطقة الفحص 3–5 م', labelEn: '3–5 m Test Zone' },
];

function createSoftboxEnv(renderer: THREE.WebGLRenderer, darkMode: boolean): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(darkMode ? '#141920' : '#dfdcd4');

  const overhead = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 16),
    new THREE.MeshBasicMaterial({
      color: darkMode ? new THREE.Color(0.88, 0.95, 1.05) : new THREE.Color(1.08, 1.06, 1.02),
      side: THREE.DoubleSide,
    })
  );
  overhead.position.set(0, 14, 2);
  overhead.rotation.x = Math.PI * 0.5;
  envScene.add(overhead);

  const warmKey = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 8),
    new THREE.MeshBasicMaterial({
      color: darkMode ? new THREE.Color(0.95, 0.78, 0.58) : new THREE.Color(1.02, 0.94, 0.84),
      side: THREE.DoubleSide,
    })
  );
  warmKey.position.set(-13, 6, -9);
  warmKey.lookAt(0, 0, 0);
  envScene.add(warmKey);

  const tealFill = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 8),
    new THREE.MeshBasicMaterial({
      color: darkMode ? new THREE.Color(0.42, 0.72, 0.78) : new THREE.Color(0.75, 0.86, 0.90),
      side: THREE.DoubleSide,
    })
  );
  tealFill.position.set(13, 6, 9);
  tealFill.lookAt(0, 0, 0);
  envScene.add(tealFill);

  const envRT = pmrem.fromScene(envScene, 0.08);
  pmrem.dispose();
  return envRT.texture;
}

function createSkyDome(darkMode: boolean): { mesh: THREE.Mesh; uniforms: { topColor: { value: THREE.Color }; bottomColor: { value: THREE.Color } } } {
  const uniforms = {
    topColor: { value: new THREE.Color(darkMode ? '#0c1015' : '#aec7dc') },
    bottomColor: { value: new THREE.Color(darkMode ? '#1a2128' : '#e6e3da') },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        float t = smoothstep(-0.15, 0.65, h);
        gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(95, 24, 16), mat);
  return { mesh, uniforms };
}

interface CrewRig {
  root: THREE.Object3D;
  torso?: THREE.Object3D;
  head?: THREE.Object3D;
  leftArm?: THREE.Object3D;
  rightArm?: THREE.Object3D;
  leftFore?: THREE.Object3D;
  rightFore?: THREE.Object3D;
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
  const activeBubbleRef = useRef<HTMLDivElement>(null);
  const [cutawayOpen, setCutawayOpen] = useState(true);
  const [autoFollow, setAutoFollow] = useState(true);
  const [showPins, setShowPins] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 768 : true));
  const [mobileSpeechOpen, setMobileSpeechOpen] = useState(false);
  const [loadingCount, setLoadingCount] = useState(4);
  const [loadError, setLoadError] = useState<string | null>(null);

  const simRef = useRef({ sim, current, cutawayOpen, showPins, speed, isPlaying });
  simRef.current = { sim, current, cutawayOpen, showPins, speed, isPlaying };

  const onSelectEquipmentRef = useRef(onSelectEquipment);
  onSelectEquipmentRef.current = onSelectEquipment;

  const lastAutoPhaseRef = useRef<string | null>(null);

  const sceneCtxRef = useRef<{
    scene: THREE.Scene;
    renderer: THREE.WebGLRenderer;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    hemi: THREE.HemisphereLight;
    key: THREE.DirectionalLight;
    rim: THREE.DirectionalLight;
    rigSpot: THREE.SpotLight;
    deckMat: THREE.MeshStandardMaterial;
    apronMat: THREE.MeshStandardMaterial;
    skyUniforms: { topColor: { value: THREE.Color }; bottomColor: { value: THREE.Color } };
    envLightTex: THREE.Texture;
    envDarkTex: THREE.Texture;
    deckLightTex: THREE.CanvasTexture;
    deckDarkTex: THREE.CanvasTexture;
    flyToPreset: (pid: CameraPresetId) => void;
  } | null>(null);

  // Manual preset trigger
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    ctx.flyToPreset(activePreset);
  }, [activePreset, presetVersion]);

  // Re-enable Auto-Cam whenever user clicks Play!
  useEffect(() => {
    if (isPlaying) {
      setAutoFollow(true);
      lastAutoPhaseRef.current = null;
    }
  }, [isPlaying]);

  // Auto-Director Camera: automatically flies straight to the active hardware/worker on each phase change!
  useEffect(() => {
    if (!autoFollow || !isPlaying) return;
    if (lastAutoPhaseRef.current === current.phaseId) return;
    lastAutoPhaseRef.current = current.phaseId;
    const targetPreset = PHASE_AUTO_PRESET[current.phaseId];
    if (targetPreset && sceneCtxRef.current) {
      sceneCtxRef.current.flyToPreset(targetPreset);
    }
  }, [autoFollow, isPlaying, current.phaseId]);

  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    const dark = theme === 'dark';
    const fogHex = dark ? '#161c22' : '#e4e1d8';
    ctx.scene.fog = new THREE.Fog(fogHex, 38, 105);
    ctx.skyUniforms.topColor.value.set(dark ? '#0c1015' : '#aec7dc');
    ctx.skyUniforms.bottomColor.value.set(dark ? '#1a2128' : '#e6e3da');
    ctx.scene.environment = dark ? ctx.envDarkTex : ctx.envLightTex;
    ctx.hemi.color.set(dark ? '#9bb0c4' : '#ffffff');
    ctx.hemi.groundColor.set(dark ? '#252a30' : '#bdb7aa');
    ctx.hemi.intensity = dark ? 0.68 : 0.96;
    ctx.key.intensity = dark ? 1.35 : 1.65;
    ctx.rim.color.set(dark ? '#2dd4bf' : '#80b6bd');
    ctx.rim.intensity = dark ? 0.65 : 0.45;
    ctx.rigSpot.intensity = dark ? 36 : 0;
    ctx.renderer.toneMappingExposure = dark ? 0.98 : 0.92;
    ctx.deckMat.map = dark ? ctx.deckDarkTex : ctx.deckLightTex;
    ctx.deckMat.metalness = dark ? 0.25 : 0.08;
    ctx.deckMat.roughness = dark ? 0.72 : 0.86;
    ctx.deckMat.needsUpdate = true;
    ctx.apronMat.color.set(dark ? '#1a1f24' : '#cac5b8');
    ctx.apronMat.needsUpdate = true;
  }, [theme]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const initialDark = theme === 'dark';
    const initialFog = initialDark ? '#161c22' : '#e4e1d8';
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(initialFog, 38, 105);

    const sky = createSkyDome(initialDark);
    scene.add(sky.mesh);

    const computeFov = (aspect: number) =>
      aspect < 0.85 ? Math.min(60, Math.round(42 / Math.sqrt(Math.max(0.48, aspect)))) : 42;
    const getPortraitView = (pid: CameraPresetId, aspect: number): { pos: [number, number, number]; target: [number, number, number] } => {
      const base = CAMERA_PRESETS[pid];
      if (aspect >= 0.85) return { pos: base.pos, target: base.target };
      if (pid === 'koomey') return { pos: [4.18, 2.02, 3.35], target: [3.50, 1.42, 1.40] };
      const mult = pid === 'overview' ? 0.92 : 1.15;
      const t = new THREE.Vector3(...base.target);
      const p = new THREE.Vector3(...base.pos).sub(t).multiplyScalar(mult).add(t);
      return { pos: [p.x, p.y, p.z], target: base.target };
    };

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(300, container.clientHeight);
    const initAspect = width / height;
    const initView = getPortraitView('overview', initAspect);
    const camera = new THREE.PerspectiveCamera(computeFov(initAspect), initAspect, 0.1, 160);
    camera.position.set(...initView.pos);

    const isMobile = window.innerWidth < 768;
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = initialDark ? 0.98 : 0.92;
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
    controls.minDistance = 1.6;
    controls.maxDistance = 36;
    controls.target.set(...initView.target);

    const flyToPreset = (pid: CameraPresetId) => {
      const preset = CAMERA_PRESETS[pid];
      if (!preset) return;
      const view = getPortraitView(pid, camera.aspect);
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      gsap.killTweensOf(camera.position);
      gsap.killTweensOf(controls.target);
      if (reduced) {
        camera.position.set(...view.pos);
        controls.target.set(...view.target);
        return;
      }
      gsap.to(camera.position, { x: view.pos[0], y: view.pos[1], z: view.pos[2], duration: 0.95, ease: 'power3.out' });
      gsap.to(controls.target, { x: view.target[0], y: view.target[1], z: view.target[2], duration: 0.95, ease: 'power3.out' });
    };

    controls.addEventListener('start', () => {
      gsap.killTweensOf(camera.position);
      gsap.killTweensOf(controls.target);
      setAutoFollow(false);
    });

    const hemi = new THREE.HemisphereLight(
      initialDark ? '#9bb0c4' : '#ffffff',
      initialDark ? '#252a30' : '#bdb7aa',
      initialDark ? 0.68 : 0.96
    );
    scene.add(hemi);

    const key = new THREE.DirectionalLight('#fff8ed', initialDark ? 1.35 : 1.65);
    key.position.set(11, 17, 12);
    key.castShadow = true;
    const smSize = isMobile ? 1024 : 2048;
    key.shadow.mapSize.set(smSize, smSize);
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 48;
    key.shadow.camera.left = -14;
    key.shadow.camera.right = 14;
    key.shadow.camera.top = 14;
    key.shadow.camera.bottom = -14;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.03;
    scene.add(key);

    const rim = new THREE.DirectionalLight(initialDark ? '#2dd4bf' : '#80b6bd', initialDark ? 0.65 : 0.45);
    rim.position.set(-12, 9, -11);
    scene.add(rim);

    const rigSpot = new THREE.SpotLight('#ffebc8', initialDark ? 36 : 0, 22, Math.PI / 3.2, 0.65, 2);
    rigSpot.position.set(0.4, 7.2, 2.0);
    rigSpot.target.position.set(0.5, 1.0, 0.6);
    scene.add(rigSpot);
    scene.add(rigSpot.target);

    const shoeLight = new THREE.PointLight('#f3f6f8', 18, 12, 1.3);
    shoeLight.position.set(0.0, -4.15, 3.8);
    shoeLight.castShadow = false;
    scene.add(shoeLight);

    const gaugeDialTex = createGaugeDialTexture();
    const koomeyFaceTex = createKoomeyFaceplateTexture();
    const deckLightTex = createDiamondPlateTexture(false);
    const deckDarkTex = createDiamondPlateTexture(true);

    const redPaint = createIndustrialPaintTextures('#a9221a', 1);
    const yellowPaint = createIndustrialPaintTextures('#c88d1e', 2);
    const petrolPaint = createIndustrialPaintTextures('#0d595e', 3);
    const galvSteel = createIndustrialPaintTextures('#7e8791', 4);

    const shaleTex = createSedimentaryRockTextures('shale');
    const sandTex = createSedimentaryRockTextures('sandstone');
    const limeTex = createSedimentaryRockTextures('limestone');
    const cementTex = createSedimentaryRockTextures('cement');

    const suitDrillerTex = createFabricCoverallTextures('#1d385c', 11);
    const suitRoughTex = createFabricCoverallTextures('#1c4e46', 12);
    const suitCemTex = createFabricCoverallTextures('#224d6b', 13);
    const suitCompTex = createFabricCoverallTextures('#ad4819', 14);

    const allDisposableTex: THREE.Texture[] = [
      envLightTex, envDarkTex, gaugeDialTex, koomeyFaceTex, deckLightTex, deckDarkTex,
      redPaint.map, redPaint.bumpMap, redPaint.roughnessMap!,
      yellowPaint.map, yellowPaint.bumpMap, yellowPaint.roughnessMap!,
      petrolPaint.map, petrolPaint.bumpMap, petrolPaint.roughnessMap!,
      galvSteel.map, galvSteel.bumpMap, galvSteel.roughnessMap!,
      shaleTex.map, shaleTex.bumpMap, sandTex.map, sandTex.bumpMap,
      limeTex.map, limeTex.bumpMap, cementTex.map, cementTex.bumpMap,
      suitDrillerTex.map, suitDrillerTex.bumpMap, suitRoughTex.map, suitRoughTex.bumpMap,
      suitCemTex.map, suitCemTex.bumpMap, suitCompTex.map, suitCompTex.bumpMap,
    ];

    const deckMat = new THREE.MeshStandardMaterial({
      map: initialDark ? deckDarkTex : deckLightTex,
      metalness: initialDark ? 0.25 : 0.08,
      roughness: initialDark ? 0.72 : 0.86,
      transparent: false,
    });
    const deckShape = new THREE.Shape();
    deckShape.moveTo(-6.4, -4.4);
    deckShape.lineTo(6.4, -4.4);
    deckShape.lineTo(6.4, 4.4);
    deckShape.lineTo(-6.4, 4.4);
    deckShape.closePath();
    const deckHole = new THREE.Path();
    deckHole.absarc(0, 0, 1.50, 0, Math.PI * 2, true);
    deckShape.holes.push(deckHole);
    const deck = new THREE.Mesh(new THREE.ShapeGeometry(deckShape, 36), deckMat);
    deck.rotation.x = -Math.PI * 0.5;
    deck.receiveShadow = true;
    scene.add(deck);

    const apronMat = new THREE.MeshStandardMaterial({
      color: initialDark ? '#1a1f24' : '#cac5b8',
      roughness: 0.96,
      metalness: 0.0,
      transparent: false,
    });
    const apronShape = new THREE.Shape();
    apronShape.absarc(0, 0, 28, 0, Math.PI * 2, false);
    const apronHole = new THREE.Path();
    apronHole.absarc(0, 0, 3.2, 0, Math.PI * 2, true);
    apronShape.holes.push(apronHole);
    const apron = new THREE.Mesh(new THREE.ShapeGeometry(apronShape, 48), apronMat);
    apron.rotation.x = -Math.PI * 0.5;
    apron.position.y = -0.05;
    apron.receiveShadow = true;
    scene.add(apron);

    sceneCtxRef.current = {
      scene, renderer, camera, controls, hemi, key, rim, rigSpot,
      deckMat, apronMat, skyUniforms: sky.uniforms,
      envLightTex, envDarkTex, deckLightTex, deckDarkTex, flyToPreset,
    };

    const conduit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.115, 2.05, 16),
      new THREE.MeshStandardMaterial({ color: '#0d7377', emissive: '#14b8a6', emissiveIntensity: 0.18, transparent: true, opacity: 0.65, roughness: 0.35 })
    );
    conduit.position.set(0, -0.92, 0);
    scene.add(conduit);

    const ratHoleFluidMat = new THREE.MeshStandardMaterial({
      color: '#0e7490',
      emissive: '#14b8a6',
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.62,
      roughness: 0.25,
    });
    const ratHoleFluid = new THREE.Mesh(new THREE.CylinderGeometry(0.355, 0.355, 0.94, 24), ratHoleFluidMat);
    ratHoleFluid.position.set(0, -4.24, 0);
    scene.add(ratHoleFluid);

    const stressRings: THREE.Mesh[] = [];
    for (let ri = 0; ri < 3; ri++) {
      const sMat = new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.0, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.49, 28), sMat);
      ring.rotation.x = -Math.PI * 0.5;
      ring.position.set(0, -3.95 - ri * 0.28, 0);
      stressRings.push(ring);
      scene.add(ring);
    }

    const activeRingMat = new THREE.MeshBasicMaterial({ color: '#14b8a6', transparent: true, opacity: 0.9, side: THREE.DoubleSide });
    const activeRing = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 32), activeRingMat);
    activeRing.rotation.x = -Math.PI * 0.5;
    activeRing.position.set(3.46, 0.025, 2.16);
    scene.add(activeRing);

    // EXACT End-to-End Connected Red Fig. 1502 Treating Iron:
    // Cement Unit right-front brass union (-2.54, 0.62, 0.53) -> Manifold Rack left brass union (-1.98, 0.62, 1.45)
    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.54, 0.62, 0.53),
      new THREE.Vector3(-2.36, 0.62, 0.85),
      new THREE.Vector3(-2.18, 0.62, 1.24),
      new THREE.Vector3(-1.98, 0.62, 1.45),
    ]);
    const hoseMesh = new THREE.Mesh(
      new THREE.TubeGeometry(hoseCurve, 24, 0.064, 12, false),
      new THREE.MeshStandardMaterial({ map: redPaint.map, bumpMap: redPaint.bumpMap, bumpScale: 0.012, metalness: 0.16, roughness: 0.42 })
    );
    hoseMesh.castShadow = true;
    scene.add(hoseMesh);

    const particleCount = 18;
    const particleGeo = new THREE.TorusGeometry(0.076, 0.011, 8, 20);
    const particleMat = new THREE.MeshBasicMaterial({ color: '#14b8a6' });
    const particleInst = new THREE.InstancedMesh(particleGeo, particleMat, particleCount);
    particleInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(particleInst);
    const dummy = new THREE.Object3D();

    const makePolylineSampler = (pts: THREE.Vector3[]) => {
      const cum: number[] = [0];
      let total = 0;
      for (let i = 1; i < pts.length; i++) {
        total += pts[i].distanceTo(pts[i - 1]);
        cum.push(total);
      }
      const safeTotal = Math.max(1e-5, total);
      return (u: number, outPos: THREE.Vector3, outNext: THREE.Vector3) => {
        const d = THREE.MathUtils.clamp(u, 0, 1) * safeTotal;
        let idx = 0;
        while (idx < cum.length - 2 && cum[idx + 1] < d) idx++;
        const segLen = Math.max(1e-5, cum[idx + 1] - cum[idx]);
        const t = THREE.MathUtils.clamp((d - cum[idx]) / segLen, 0, 1);
        outPos.lerpVectors(pts[idx], pts[idx + 1], t);
        outNext.copy(outPos).addScaledVector(
          pts[idx + 1].clone().sub(pts[idx]).normalize(),
          0.1
        );
      };
    };

    const samplePumpPipe = makePolylineSampler([
      ...hoseCurve.getPoints(10),
      new THREE.Vector3(-1.62, 0.62, 1.45),
      new THREE.Vector3(-1.62, 1.02, 1.45),
      new THREE.Vector3(-1.62, 1.02, 0.55),
      new THREE.Vector3(-1.62, 0.54, 0.55),
      new THREE.Vector3(-0.46, 0.54, 0.0),
      new THREE.Vector3(0.0, 0.54, 0.0),
      new THREE.Vector3(0.0, -4.20, 0.0),
    ]);
    const sampleBleedPipe = makePolylineSampler([
      new THREE.Vector3(0.46, 0.54, 0.0),
      new THREE.Vector3(-0.46, 0.54, 0.20),
      new THREE.Vector3(-0.98, 1.02, 0.45),
      new THREE.Vector3(-0.98, 1.02, 1.45),
      new THREE.Vector3(-0.98, 0.62, 1.45),
      new THREE.Vector3(-0.74, 0.62, 1.45),
      new THREE.Vector3(-0.74, 1.38, 1.45),
    ]);

    const refs: {
      bopCutaways: THREE.Object3D[];
      shoeCutaway: THREE.Object3D | null;
      annularPacker: THREE.Object3D | null;
      koomeyLever: THREE.Object3D | null;
      koomeyRamLever: THREE.Object3D | null;
      koomeyLedOpen: THREE.Mesh | null;
      koomeyLedClosed: THREE.Mesh | null;
      cementThrottle: THREE.Object3D | null;
      cementRunLed: THREE.Mesh | null;
      valveBleed: THREE.Object3D | null;
      valveCement: THREE.Object3D | null;
      plungers: THREE.Object3D[];
      tankFluid: THREE.Object3D | null;
      gaugeNeedle: THREE.Object3D | null;
      drillBit: THREE.Object3D | null;
      topDrive: THREE.Object3D | null;
      fractures: THREE.Object3D[];
      crew: Record<string, CrewRig>;
      clickableMeshes: Array<{ obj: THREE.Object3D; equipId: string }>;
    } = {
      bopCutaways: [],
      shoeCutaway: null,
      annularPacker: null,
      koomeyLever: null,
      koomeyRamLever: null,
      koomeyLedOpen: null,
      koomeyLedClosed: null,
      cementThrottle: null,
      cementRunLed: null,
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
        mesh.material = new THREE.MeshStandardMaterial({ map: gaugeDialTex, roughness: 0.45, metalness: 0.0 });
        return;
      }
      if (n === 'KoomeyFaceplate') {
        mesh.material = new THREE.MeshStandardMaterial({ map: koomeyFaceTex, roughness: 0.42, metalness: 0.04 });
        return;
      }
      if (n.includes('Shale') || n.includes('Marl')) {
        mesh.material = new THREE.MeshStandardMaterial({ map: shaleTex.map, bumpMap: shaleTex.bumpMap, bumpScale: 0.052, roughness: 0.94, metalness: 0.0 });
        return;
      }
      if (n.includes('Sand')) {
        mesh.material = new THREE.MeshStandardMaterial({ map: sandTex.map, bumpMap: sandTex.bumpMap, bumpScale: 0.055, roughness: 0.92, metalness: 0.0 });
        return;
      }
      if (n.includes('Lime') || n.includes('TestFormation')) {
        mesh.material = new THREE.MeshStandardMaterial({ map: limeTex.map, bumpMap: limeTex.bumpMap, bumpScale: 0.048, roughness: 0.90, metalness: 0.0 });
        return;
      }
      if (n === 'CementSheath') {
        mesh.material = new THREE.MeshStandardMaterial({ map: cementTex.map, bumpMap: cementTex.bumpMap, bumpScale: 0.038, roughness: 0.88, metalness: 0.0 });
        return;
      }
      if (n.startsWith('RamBody') || n.startsWith('RamFront') || n.startsWith('RamBonnetDoor') || n === 'TravelingBlock' || n === 'PipeElevator') {
        mesh.material = new THREE.MeshStandardMaterial({ map: redPaint.map, bumpMap: redPaint.bumpMap, roughnessMap: redPaint.roughnessMap, bumpScale: 0.015, metalness: 0.08, roughness: 0.48 });
        return;
      }
      if (n.startsWith('AnnularDome') || n.startsWith('BOPFront') || n.startsWith('AnnularRib') || n === 'TopDriveBody') {
        mesh.material = new THREE.MeshStandardMaterial({ map: yellowPaint.map, bumpMap: yellowPaint.bumpMap, roughnessMap: yellowPaint.roughnessMap, bumpScale: 0.014, metalness: 0.08, roughness: 0.48 });
        return;
      }
      if (n === 'PumpPowerEnd' || n === 'PulsationDampener' || n === 'KoomeyCabinet' || n === 'ReserveTank' || n === 'DrawworksHousing') {
        mesh.material = new THREE.MeshStandardMaterial({ map: petrolPaint.map, bumpMap: petrolPaint.bumpMap, roughnessMap: petrolPaint.roughnessMap, bumpScale: 0.014, metalness: 0.12, roughness: 0.46 });
        return;
      }
      if (n.startsWith('Derrick') || n.startsWith('Substruct') || n === 'WellheadBaseSkid' || n === 'RotaryTableCollar' || n.startsWith('CrownBlock')) {
        mesh.material = new THREE.MeshStandardMaterial({ map: galvSteel.map, bumpMap: galvSteel.bumpMap, roughnessMap: galvSteel.roughnessMap, bumpScale: 0.016, metalness: 0.65, roughness: 0.46 });
        return;
      }
      if (n.includes('Chest') || n.includes('Leg_') || n.includes('Upper') || n.includes('Lower') || n.includes('ElbowCap') || n.includes('Pelvis') || n.includes('Collar') || n.includes('Pocket')) {
        const tex = n.includes('Driller')
          ? suitDrillerTex
          : n.includes('Roughneck')
            ? suitRoughTex
            : n.includes('Cementer')
              ? suitCemTex
              : suitCompTex;
        mesh.material = new THREE.MeshStandardMaterial({ map: tex.map, bumpMap: tex.bumpMap, bumpScale: 0.016, roughness: 0.88, metalness: 0.0 });
      }
    };

    const prepModel = (root: THREE.Object3D, castShadow: boolean, receiveShadow: boolean) => {
      root.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          mesh.castShadow = castShadow;
          mesh.receiveShadow = receiveShadow;
          enhanceMaterial(mesh);
        }
      });
    };

    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/draco/');
    dracoLoader.setDecoderConfig({ type: 'wasm' });
    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);
    let remaining = 4;
    const markDone = () => {
      remaining -= 1;
      setLoadingCount(Math.max(0, remaining));
    };

    loader.load(
      '/models/lot_wellhead_bop.glb',
      (gltf) => {
        const root = gltf.scene;
        prepModel(root, true, true);
        scene.add(root);
        root.traverse((obj) => {
          if (obj.name === 'BOPFrontCutaway' || obj.name === 'RamFrontCutaway') refs.bopCutaways.push(obj);
          if (obj.name === 'AnnularPacker') refs.annularPacker = obj;
          if (obj.name === 'KoomeyLever_Annular') refs.koomeyLever = obj;
          if (obj.name === 'KoomeyLever_PipeRams') refs.koomeyRamLever = obj;
          if (obj.name === 'KoomeyLed_Open' && (obj as THREE.Mesh).isMesh) refs.koomeyLedOpen = obj as THREE.Mesh;
          if (obj.name === 'KoomeyLed_Closed' && (obj as THREE.Mesh).isMesh) refs.koomeyLedClosed = obj as THREE.Mesh;
          if (obj.name === 'ValveWheel_ChokeBleed') refs.valveBleed = obj;
          if (obj.name === 'ValveWheel_CementLine') refs.valveCement = obj;
          if (obj.name === 'TopDriveAssembly') refs.topDrive = obj;
          if (obj.name.startsWith('Flange_')) registerEquip(obj, 'api_flange_bolts');
          if (obj.name === 'AnnularDomeMain' || obj.name === 'BOPFrontCutaway') registerEquip(obj, 'annular_bop');
          if (obj.name === 'RamBodyBack' || obj.name === 'RamFrontCutaway') registerEquip(obj, 'pipe_ram_bop');
          if (obj.name === 'KoomeyCabinet') registerEquip(obj, 'koomey_panel');
          if (obj.name === 'ChokeValveBody' || obj.name === 'CementValveBody') registerEquip(obj, 'choke_kill_manifold');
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
        prepModel(root, true, true);
        root.position.set(-4.35, 0, 0.25);
        root.rotation.y = Math.PI * 0.08;
        scene.add(root);
        root.traverse((obj) => {
          if (obj.name.startsWith('PumpPlunger_')) refs.plungers.push(obj);
          if (obj.name === 'TankFluidLevel') refs.tankFluid = obj;
          if (obj.name === 'GaugeNeedle_Pump') refs.gaugeNeedle = obj;
          if (obj.name === 'CementThrottleLever') refs.cementThrottle = obj;
          if (obj.name === 'CementRunLed' && (obj as THREE.Mesh).isMesh) refs.cementRunLed = obj as THREE.Mesh;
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
        prepModel(root, false, false);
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
        prepModel(root, true, true);
        scene.add(root);

        const crewRoots: THREE.Object3D[] = [];
        root.traverse((obj) => {
          if (CREW_STATIONS[obj.name]) crewRoots.push(obj);
        });

        crewRoots.forEach((cObj) => {
          const st = CREW_STATIONS[cObj.name];
          scene.add(cObj);
          cObj.position.set(...st.pos);
          cObj.rotation.y = st.rotY;
          refs.crew[cObj.name] = {
            root: cObj,
            torso: cObj.getObjectByName(`${cObj.name}_Torso`) ?? undefined,
            head: cObj.getObjectByName(`${cObj.name}_Head`) ?? undefined,
            leftArm: cObj.getObjectByName(`${cObj.name}_LeftArm`) ?? undefined,
            rightArm: cObj.getObjectByName(`${cObj.name}_RightArm`) ?? undefined,
            leftFore: cObj.getObjectByName(`${cObj.name}_LeftArmFore`) ?? undefined,
            rightFore: cObj.getObjectByName(`${cObj.name}_RightArmFore`) ?? undefined,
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
      camera.fov = computeFov(camera.aspect);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObs.observe(container);

    let animTime = 0;
    let lastTs = performance.now();
    let isHidden = typeof document !== 'undefined' && document.hidden;
    const onVisibility = () => {
      isHidden = document.hidden;
      if (!isHidden) lastTs = performance.now();
    };
    document.addEventListener('visibilitychange', onVisibility);
    const projVec = new THREE.Vector3();
    const tmpPos = new THREE.Vector3();
    const tmpNext = new THREE.Vector3();
    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (isHidden) return;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const { sim: s, current: cur, cutawayOpen: cut, showPins: pinsOn, speed: spd } = simRef.current;
      animTime += dt * Math.max(0.25, spd);

      controls.update();

      refs.bopCutaways.forEach((o) => { o.visible = !cut; });
      if (refs.shoeCutaway) refs.shoeCutaway.visible = !cut;

      if (refs.annularPacker) {
        const targetXZ = cur.bopClosed ? 0.72 : 1.0;
        refs.annularPacker.scale.x += (targetXZ - refs.annularPacker.scale.x) * 0.1;
        refs.annularPacker.scale.z += (targetXZ - refs.annularPacker.scale.z) * 0.1;
      }
      if (refs.koomeyLever) {
        const targetRot = cur.bopClosed ? 0.35 : -0.35;
        refs.koomeyLever.rotation.x += (targetRot - refs.koomeyLever.rotation.x) * 0.12;
      }
      if (refs.koomeyRamLever) {
        refs.koomeyRamLever.rotation.x += (-0.35 - refs.koomeyRamLever.rotation.x) * 0.12;
      }
      if (refs.koomeyLedOpen) {
        (refs.koomeyLedOpen.material as THREE.MeshStandardMaterial).emissiveIntensity = cur.bopClosed ? 0.1 : 1.8;
      }
      if (refs.koomeyLedClosed) {
        (refs.koomeyLedClosed.material as THREE.MeshStandardMaterial).emissiveIntensity = cur.bopClosed ? 2.0 : 0.1;
      }

      // Cement Operator Console Throttle Lever + Run LED synced with pumpRunning!
      if (refs.cementThrottle) {
        const tRot = cur.pumpRunning ? -0.35 : 0.30;
        refs.cementThrottle.rotation.x += (tRot - refs.cementThrottle.rotation.x) * 0.12;
      }
      if (refs.cementRunLed) {
        (refs.cementRunLed.material as THREE.MeshStandardMaterial).emissiveIntensity = cur.pumpRunning ? 2.2 : 0.1;
      }

      // Vertical handwheels rotate around local Z axis (facing front +Z!)
      if (refs.valveBleed && cur.bleedValveOpen) refs.valveBleed.rotation.z += 0.08 * spd;
      if (refs.valveCement && cur.cementValveOpen && cur.phaseId === '03_LINE_UP') refs.valveCement.rotation.z -= 0.07 * spd;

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

      if (refs.drillBit) {
        const targetY = cur.bitInsideShoe ? 0.58 : -0.35;
        refs.drillBit.position.y += (targetY - refs.drillBit.position.y) * 0.05;
        if (cur.phaseId === '01_DRILL_OUT') refs.drillBit.rotation.y += dt * 4.5 * spd;
      }
      if (refs.topDrive) {
        const tdTargetY = cur.bitInsideShoe ? 5.65 : 4.95;
        refs.topDrive.position.y += (tdTargetY - refs.topDrive.position.y) * 0.04;
      }

      const pNorm = Math.min(1, cur.surfacePressure / Math.max(100, s.maxSurfacePressure));
      ratHoleFluidMat.color.set(pNorm > 0.65 ? '#d97706' : '#0d7377');
      ratHoleFluidMat.emissive.set(pNorm > 0.65 ? '#f59e0b' : '#14b8a6');
      ratHoleFluidMat.emissiveIntensity = 0.25 + pNorm * 0.65 + 0.12 * Math.sin(animTime * 4.0);
      ratHoleFluidMat.opacity = 0.45 + pNorm * 0.35;

      stressRings.forEach((ring, idx) => {
        const activeStress = cur.surfacePressure > 30;
        ring.visible = activeStress;
        if (activeStress) {
          const wave = (animTime * 0.9 + idx * 0.33) % 1;
          const sc = 1.0 + wave * (0.4 + pNorm * 2.2);
          ring.scale.set(sc, sc, 1);
          (ring.material as THREE.MeshBasicMaterial).opacity = (1 - wave) * (0.35 + pNorm * 0.5);
          (ring.material as THREE.MeshBasicMaterial).color.set(pNorm > 0.72 ? '#ef4444' : '#f59e0b');
        }
      });

      const fracScale = Math.min(1.4, cur.fractureLengthM / 2.2);
      refs.fractures.forEach((fw) => {
        fw.visible = fracScale > 0.02;
        fw.scale.set(Math.max(0.01, fracScale), 1, 1);
      });

      // Instanced flow pulse rings coaxially hugging the real pipe centerlines!
      const showFlow = cur.pumpRunning || cur.bleedValveOpen;
      particleInst.visible = showFlow;
      if (showFlow) {
        particleMat.color.set(
          cur.bleedValveOpen ? '#10b981' : cur.surfacePressure > s.maxSurfacePressure * 0.7 ? '#f59e0b' : '#14b8a6'
        );
        const sampler = cur.pumpRunning ? samplePumpPipe : sampleBleedPipe;
        for (let i = 0; i < particleCount; i++) {
          const u = (animTime * 0.42 + i / particleCount) % 1;
          sampler(u, tmpPos, tmpNext);
          dummy.position.copy(tmpPos);
          dummy.lookAt(tmpNext);
          dummy.scale.setScalar(tmpPos.y < 0.45 ? 0.65 : 1.0);
          dummy.updateMatrix();
          particleInst.setMatrixAt(i, dummy.matrix);
        }
        particleInst.instanceMatrix.needsUpdate = true;
      }

      // === FULL-BODY ARTICULATED CREW ANIMATION (EXACT HAND-TO-HARDWARE CONTACT!) ===
      const curStep = OPERATIONAL_STEPS.find((st) => st.id === cur.phaseId) ?? OPERATIONAL_STEPS[0];
      const activeCrewName = ROLE_TO_CREW_OBJ[curStep.activeCrew];
      const activeRig = refs.crew[activeCrewName];
      if (activeRig) {
        activeRing.position.set(activeRig.root.position.x, 0.025, activeRig.root.position.z);
        const pulseS = 1.0 + 0.12 * Math.sin(animTime * 4.5);
        activeRing.scale.set(pulseS, pulseS, 1);
        activeRingMat.color.set(cur.phaseId === '06_LEAK_OFF_EVENT' ? '#f59e0b' : '#14b8a6');
      }

      // 1. Driller — RightArm (local +X, WEST side facing Koomey) physically grips yellow KoomeyLever!
      const driller = refs.crew['Crew_Driller'];
      if (driller) {
        const acting = cur.phaseId === '04_CLOSE_BOP' || cur.bopClosed;
        const breath = Math.sin(animTime * 1.9);
        if (driller.torso) driller.torso.rotation.x = acting ? 0.05 + breath * 0.012 : breath * 0.02;
        if (driller.head) {
          driller.head.rotation.y = acting ? 0.18 + Math.sin(animTime * 1.3) * 0.06 : Math.sin(animTime * 0.8) * 0.18;
        }
        if (driller.rightArm) {
          const tgt = acting ? -1.46 + (cur.bopClosed ? 0.06 : -0.06) : -0.32 + breath * 0.04;
          driller.rightArm.rotation.x += (tgt - driller.rightArm.rotation.x) * 0.14;
        }
        if (driller.rightFore) {
          const tgtF = acting ? -0.26 : -0.22;
          driller.rightFore.rotation.x += (tgtF - driller.rightFore.rotation.x) * 0.14;
        }
        if (driller.leftArm) driller.leftArm.rotation.x = -0.14 + breath * 0.03;
      }

      // 2. Cementer — RightArm physically grips & pushes red CementThrottleLever on new Control Console!
      const cementer = refs.crew['Crew_Cementer'];
      if (cementer) {
        const pumping = cur.pumpRunning;
        const breath = Math.sin(animTime * 2.1 + 1.1);
        if (cementer.torso) cementer.torso.rotation.x = pumping ? 0.06 + breath * 0.012 : breath * 0.02;
        if (cementer.head) {
          // Turn head slightly left toward the PSI pressure gauge while pumping!
          cementer.head.rotation.y = pumping ? -0.32 + Math.sin(animTime * 1.6) * 0.08 : Math.sin(animTime * 0.9) * 0.15;
        }
        if (cementer.rightArm) {
          const tgt = pumping ? -1.16 + Math.sin(animTime * 2.8) * 0.025 : -0.42 + breath * 0.04;
          cementer.rightArm.rotation.x += (tgt - cementer.rightArm.rotation.x) * 0.12;
        }
        if (cementer.rightFore) {
          const tgtF = pumping ? -0.32 : -0.24;
          cementer.rightFore.rotation.x += (tgtF - cementer.rightFore.rotation.x) * 0.12;
        }
        if (cementer.leftArm) cementer.leftArm.rotation.x = -0.18 + breath * 0.03;
      }

      // 3. Roughneck — physically steps between Cement Valve (-1.62) & Bleed Choke Valve (-0.98) and cranks with BOTH hands!
      const roughneck = refs.crew['Crew_Roughneck'];
      if (roughneck) {
        const tgtX =
          cur.phaseId === '03_LINE_UP'
            ? -1.62
            : cur.phaseId === '08_BLEED_OFF_OPEN' || cur.bleedValveOpen
              ? -0.98
              : -1.30;
        roughneck.root.position.x += (tgtX - roughneck.root.position.x) * 0.06;
        const turning = cur.phaseId === '03_LINE_UP' || cur.phaseId === '08_BLEED_OFF_OPEN' || cur.bleedValveOpen;
        const breath = Math.sin(animTime * 2.0 + 2.2);
        if (roughneck.torso) roughneck.torso.rotation.x = turning ? 0.12 + breath * 0.015 : breath * 0.02;
        if (roughneck.head) roughneck.head.rotation.x = turning ? 0.18 : 0;
        if (roughneck.leftArm && roughneck.rightArm) {
          if (turning) {
            roughneck.leftArm.rotation.x = -1.06 + Math.sin(animTime * 4.8) * 0.14;
            roughneck.rightArm.rotation.x = -1.06 - Math.sin(animTime * 4.8) * 0.14;
            if (roughneck.leftFore) roughneck.leftFore.rotation.x = -0.32 + Math.cos(animTime * 4.8) * 0.10;
            if (roughneck.rightFore) roughneck.rightFore.rotation.x = -0.32 - Math.cos(animTime * 4.8) * 0.10;
          } else {
            roughneck.leftArm.rotation.x = -0.22 + breath * 0.04;
            roughneck.rightArm.rotation.x = -0.22 - breath * 0.04;
            if (roughneck.leftFore) roughneck.leftFore.rotation.x = -0.22;
            if (roughneck.rightFore) roughneck.rightFore.rotation.x = -0.22;
          }
        }
      }

      // 4. Company Man — living head tracking, clipboard held in left hand, STOP PUMP wave at Step 06!
      const companyMan = refs.crew['Crew_CompanyMan'];
      if (companyMan) {
        const signalStop = cur.phaseId === '06_LEAK_OFF_EVENT';
        const breath = Math.sin(animTime * 1.8 + 0.7);
        if (companyMan.torso) companyMan.torso.rotation.x = breath * 0.02;
        if (companyMan.head) {
          const lookTarget =
            cur.phaseId === '05_PUMP_ELASTIC' ? -0.45 : cur.phaseId === '04_CLOSE_BOP' ? 0.45 : Math.sin(animTime * 0.7) * 0.15;
          companyMan.head.rotation.y += (lookTarget - companyMan.head.rotation.y) * 0.06;
        }
        if (companyMan.rightArm) {
          companyMan.rightArm.rotation.x = signalStop ? -2.55 + Math.sin(animTime * 7) * 0.18 : -0.32 + breath * 0.04;
          companyMan.rightArm.rotation.z = signalStop ? -0.22 : 0;
        }
        if (companyMan.leftArm) {
          companyMan.leftArm.rotation.x = -0.38;
        }
        if (companyMan.leftFore) {
          companyMan.leftFore.rotation.x = -0.85;
        }
      }

      renderer.render(scene, camera);

      const cw = container.clientWidth;
      const ch = container.clientHeight;

      const bEl = activeBubbleRef.current;
      if (bEl && activeRig) {
        if (pinsOn && cw < 640) {
          bEl.style.display = 'none';
        } else {
          projVec.set(activeRig.root.position.x, 2.15, activeRig.root.position.z).project(camera);
          const vis = projVec.z >= -1 && projVec.z <= 1;
          const bx = (projVec.x * 0.5 + 0.5) * cw;
          const by = (-projVec.y * 0.5 + 0.5) * ch;
          if (!vis || bx < 75 || bx > cw - 75 || by < 104 || by > ch - 145) {
            bEl.style.display = 'none';
          } else {
            bEl.style.display = 'inline-flex';
            bEl.style.transform = `translate(${bx.toFixed(1)}px, ${by.toFixed(1)}px) translate(-50%, -100%)`;
          }
        }
      }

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
        if (!visible || x < 72 || x > cw - 72 || y < 88 || y > ch - 144) {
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
      document.removeEventListener('visibilitychange', onVisibility);
      resizeObs.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      gsap.killTweensOf(camera.position);
      gsap.killTweensOf(controls.target);
      controls.dispose();
      dracoLoader.dispose();
      allDisposableTex.forEach((tx) => tx.dispose());
      renderer.dispose();
      sceneCtxRef.current = null;
    };
  }, []);

  const stepIdx = Math.max(0, OPERATIONAL_STEPS.findIndex((s) => s.id === current.phaseId));
  const step = OPERATIONAL_STEPS[stepIdx];
  const crew = CREW_PROFILES[step.activeCrew];
  const shortAction = STEP_ACTION_SHORT[step.id] ?? { ar: step.titleAr, en: step.titleEn };
  const u = sim.unitLabels;
  const statusColor =
    current.phaseId === '06_LEAK_OFF_EVENT'
      ? 'var(--accent-caution)'
      : current.phaseId === '07_SHUT_IN_HOLD'
        ? 'var(--accent-alarm)'
        : current.bopClosed
          ? 'var(--accent-safe)'
          : 'var(--accent-teal)';

  return (
    <div className="relative h-full w-full overflow-hidden" style={{ backgroundColor: 'var(--stage-bg)' }}>
      <div ref={containerRef} className="h-full w-full touch-none" />

      {/* Projected 3D Callout Pins + Live Active Crew Action Bubble */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          ref={activeBubbleRef}
          style={{ display: 'none', position: 'absolute', left: 0, top: 0 }}
          className="items-center gap-1.5 rounded-[6px] border border-[var(--accent-teal)] bg-[var(--surface-plate)]/95 px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)] shadow-md whitespace-nowrap"
        >
          <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: crew.helmetColor }} />
          <span className="text-[var(--accent-teal)]">{lang === 'ar' ? crew.nameAr : crew.nameEn}:</span>
          <span>{lang === 'ar' ? shortAction.ar : shortAction.en}</span>
        </div>

        {WORLD_PINS.map((pin) => (
          <button
            key={pin.id}
            ref={(el) => { pinElsRef.current[pin.id] = el; }}
            type="button"
            onClick={() => {
              onSelectEquipment(pin.equipId);
              onSelectPreset(pin.preset);
            }}
            style={{ display: 'none', position: 'absolute', left: 0, top: 0 }}
            className="pointer-events-auto items-center gap-1.5 rounded-[5px] glass-hud px-2 py-0.5 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent-teal)] whitespace-nowrap transition-colors"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-teal)]" />
            <span>{lang === 'ar' ? pin.labelAr : pin.labelEn}</span>
          </button>
        ))}
      </div>

      {/* Top-Start Floating Telemetry Strip */}
      <div className="pointer-events-none absolute top-2.5 sm:top-3 start-2 sm:start-3 flex flex-wrap gap-1.5">
        <div className="glass-hud rounded-[6px] px-2 sm:px-3 py-1 sm:py-1.5 flex items-center gap-2 sm:gap-3 text-[11px] sm:text-[12px] font-mono-num">
          <div className="flex flex-col leading-none">
            <span className="text-[9px] sm:text-[10px] uppercase text-[var(--text-muted)] tracking-wider">SPP</span>
            <span className="font-semibold text-[var(--accent-teal)]">{Math.round(current.surfacePressure)} <span className="text-[9px] sm:text-[10px] font-normal text-[var(--text-muted)]">{u.pressure}</span></span>
          </div>
          <div className="hidden sm:block h-5 w-px bg-[var(--border-hairline)]" />
          <div className="hidden sm:flex flex-col leading-none">
            <span className="text-[10px] uppercase text-[var(--text-muted)] tracking-wider">BHP</span>
            <span className="font-semibold text-[var(--text-primary)]">{Math.round(current.bhpAtShoe)}</span>
          </div>
          <div className="h-4 sm:h-5 w-px bg-[var(--border-hairline)]" />
          <div className="flex flex-col leading-none">
            <span className="text-[9px] sm:text-[10px] uppercase text-[var(--text-muted)] tracking-wider">EMW</span>
            <span className="font-semibold text-[var(--accent-safe)]">{current.emwAtShoe.toFixed(2)} <span className="text-[9px] sm:text-[10px] font-normal text-[var(--text-muted)]">{u.mudWeight}</span></span>
          </div>
          <div className="hidden sm:flex items-center gap-3">
            <div className="h-5 w-px bg-[var(--border-hairline)]" />
            <div className="flex flex-col leading-none">
              <span className="text-[10px] uppercase text-[var(--text-muted)] tracking-wider">VOL</span>
              <span className="font-semibold text-[var(--text-primary)]">{current.volumePumped.toFixed(2)} <span className="text-[10px] font-normal text-[var(--text-muted)]">{u.volume}</span></span>
            </div>
          </div>
        </div>
      </div>

      {/* Top-End Compact Single-Row Camera Presets & Auto-Cam Toggle */}
      <div className="absolute top-2.5 sm:top-3 end-2 sm:end-3 flex flex-col items-end gap-1.5 max-w-[84vw]">
        <div className="glass-hud flex flex-nowrap gap-1 rounded-[6px] p-1 text-[11px]">
          <button
            type="button"
            onClick={() => {
              setAutoFollow((v) => {
                const next = !v;
                if (next) lastAutoPhaseRef.current = null;
                return next;
              });
            }}
            className={`inline-flex items-center gap-1 rounded-[4px] px-2 py-1 font-semibold transition-colors whitespace-nowrap ${
              autoFollow ? 'bg-[var(--accent-teal)] text-[var(--accent-teal-contrast)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {autoFollow ? <Video className="h-3.5 w-3.5" /> : <VideoOff className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{lang === 'ar' ? 'تتبع تلقائي' : 'Auto-Cam'}</span>
          </button>
          <button
            type="button"
            onClick={() => setCutawayOpen((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-[4px] px-2 py-1 font-semibold transition-colors whitespace-nowrap ${
              cutawayOpen ? 'bg-[var(--surface-inset)] text-[var(--accent-teal)] border border-[var(--accent-teal)]/50' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {cutawayOpen ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{lang === 'ar' ? 'تشريحي' : 'Cutaway'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowPins((v) => !v)}
            className={`hidden md:inline-flex items-center gap-1 rounded-[4px] px-2 py-1 font-semibold transition-colors whitespace-nowrap ${
              showPins ? 'bg-[var(--surface-inset)] text-[var(--accent-teal)] border border-[var(--accent-teal)]/50' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <MapPin className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{lang === 'ar' ? 'تسميات' : 'Pins'}</span>
          </button>
        </div>

        <div className="hidden md:flex flex-nowrap overflow-x-auto max-w-[82vw] gap-0.5 glass-hud rounded-[6px] p-1 text-[10.5px]">
          {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((pid) => (
            <button
              key={pid}
              type="button"
              onClick={() => {
                setAutoFollow(false);
                onSelectPreset(pid);
              }}
              className={`rounded-[4px] px-1.5 py-1 font-medium whitespace-nowrap transition-colors ${
                activePreset === pid
                  ? 'bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] border border-[var(--accent-teal)]/40'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {lang === 'ar' ? CAMERA_PRESETS[pid].labelAr : CAMERA_PRESETS[pid].labelEn}
            </button>
          ))}
        </div>
      </div>

      {/* Mobile Scrollable 1-Tap Camera Preset Chips */}
      <div className="md:hidden absolute top-[46px] inset-x-2 flex flex-nowrap overflow-x-auto no-scrollbar gap-1 glass-hud rounded-[6px] p-1 text-[10.5px]">
        {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((pid) => (
          <button
            key={`m-${pid}`}
            type="button"
            onClick={() => {
              setAutoFollow(false);
              onSelectPreset(pid);
            }}
            className={`rounded-[4px] px-2 py-1 font-medium whitespace-nowrap shrink-0 transition-colors ${
              activePreset === pid
                ? 'bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] border border-[var(--accent-teal)]/40'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            {lang === 'ar' ? CAMERA_PRESETS[pid].labelAr : CAMERA_PRESETS[pid].labelEn}
          </button>
        ))}
      </div>

      {/* Floating Bottom Cinema Transport Deck */}
      <div className="absolute inset-x-2.5 sm:inset-x-3 bottom-2 sm:bottom-3 max-w-[860px] mx-auto">
        <div className="glass-hud rounded-[8px] px-2.5 py-2 sm:px-3.5 sm:py-2.5 flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: statusColor }} />
              <span className="font-mono-num text-[11px] font-semibold text-[var(--accent-teal)] shrink-0">0{step.stepNum}/08</span>
              <span className="font-semibold text-[var(--text-primary)] truncate">
                {lang === 'ar' ? step.titleAr : step.titleEn}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMobileSpeechOpen((v) => !v)}
              aria-label="Toggle step explanation"
              className={`sm:hidden rounded-[4px] border p-1 transition-colors shrink-0 ${
                mobileSpeechOpen
                  ? 'border-[var(--accent-teal)] bg-[var(--accent-teal-soft)] text-[var(--accent-teal)]'
                  : 'border-[var(--border-hairline)] text-[var(--text-muted)]'
              }`}
            >
              <Info className="h-3.5 w-3.5" />
            </button>
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: crew.helmetColor }} />
              {lang === 'ar' ? crew.nameAr : crew.nameEn}
            </span>
          </div>

          <p className={`${mobileSpeechOpen ? 'block' : 'hidden'} sm:block text-[11px] sm:text-[12px] text-[var(--text-secondary)] leading-snug line-clamp-3`}>
            «{lang === 'ar' ? step.speechAr : step.speechEn}»
          </p>

          <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 sm:gap-2 pt-0.5">
            <button type="button" onClick={() => onJumpStep(stepIdx - 1)} disabled={stepIdx === 0} aria-label="Previous step" className="rounded-[4px] border border-[var(--border-hairline)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-35 shrink-0">
              {lang === 'ar' ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-[var(--accent-teal)] px-2.5 sm:px-3 py-1.5 text-[11px] font-semibold text-[var(--accent-teal-contrast)] transition-opacity hover:opacity-90 shrink-0"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{isPlaying ? (lang === 'ar' ? 'إيقاف' : 'Pause') : (lang === 'ar' ? 'تشغيل' : 'Play')}</span>
            </button>
            <button type="button" onClick={() => onJumpStep(stepIdx + 1)} disabled={stepIdx === 7} aria-label="Next step" className="rounded-[4px] border border-[var(--border-hairline)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-35 shrink-0">
              {lang === 'ar' ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </button>
            <button type="button" onClick={onReset} aria-label="Reset" className="rounded-[4px] border border-[var(--border-hairline)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] shrink-0">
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
              className="telemetry-slider flex-1 min-w-[70px]"
            />

            <button
              type="button"
              onClick={() => {
                const steps = [0.25, 0.5, 1, 2];
                onChangeSpeed(steps[(steps.indexOf(speed) + 1) % steps.length]);
              }}
              className="sm:hidden rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] px-2 py-1 text-[11px] font-mono-num font-semibold text-[var(--accent-teal)] shrink-0"
            >
              {speed}×
            </button>

            <div className="hidden sm:inline-flex rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-0.5 text-[11px] font-mono-num">
              {[0.25, 0.5, 1, 2].map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => onChangeSpeed(sp)}
                  className={`rounded-[3px] px-1.5 py-0.5 font-semibold transition-colors ${
                    speed === sp ? 'bg-[var(--accent-teal)] text-[var(--accent-teal-contrast)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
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
        <div className="absolute inset-0 flex items-center justify-center text-sm font-semibold text-[var(--text-primary)]" style={{ backgroundColor: 'var(--stage-bg)' }}>
          {lang === 'ar' ? 'جاري تجهيز مشهد البئر...' : 'Loading wellsite scene...'} ({4 - loadingCount}/4)
        </div>
      )}

      {loadError && (
        <div className="absolute top-16 start-3 rounded-[6px] border border-[var(--accent-alarm)] glass-hud px-3 py-2 text-xs text-[var(--accent-alarm)]">
          {loadError}
        </div>
      )}
    </div>
  );
};
