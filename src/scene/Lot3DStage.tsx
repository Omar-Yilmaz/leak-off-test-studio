import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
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
  overview: { pos: [13.2, 6.4, 15.8], target: [-0.3, 1.35, 0.0], labelAr: 'الموقع الكامل', labelEn: 'Full Rig' },
  bop: { pos: [3.4, 2.9, 4.5], target: [0.0, 2.0, 0.0], labelAr: 'مانع الانفجار', labelEn: 'BOP' },
  flanges: { pos: [2.5, 1.5, 3.0], target: [0.0, 1.0, 0.0], labelAr: 'الفلنجات والبراغي', labelEn: 'Bolts' },
  cement_unit: { pos: [-5.9, 2.4, 4.8], target: [-4.3, 0.9, 0.2], labelAr: 'وحدة التسميت', labelEn: 'Pump Unit' },
  koomey: { pos: [3.08, 1.56, 2.98], target: [2.32, 1.44, 1.62], labelAr: 'لوحة Koomey', labelEn: 'Koomey' },
  shoe: { pos: [1.9, -2.5, 6.2], target: [0.0, -3.65, 0.0], labelAr: 'الحذاء والشق', labelEn: 'Shoe & Frac' },
  crew: { pos: [0.0, 2.35, 9.2], target: [-0.4, 1.0, 1.6], labelAr: 'طاقم العمل', labelEn: 'Crew' },
};

const WORLD_PINS: Array<{
  id: string;
  equipId: string;
  preset: CameraPresetId;
  pos: [number, number, number];
  labelAr: string;
  labelEn: string;
}> = [
  { id: 'pin_td', equipId: 'drillstring_bit', preset: 'overview', pos: [0, 5.1, 0.5], labelAr: 'محرك الحفر العلوي', labelEn: 'Top Drive' },
  { id: 'pin_bop', equipId: 'annular_bop', preset: 'bop', pos: [0, 3.35, 0.8], labelAr: 'مانع الانفجار الحلقي', labelEn: 'Annular BOP' },
  { id: 'pin_bolts', equipId: 'api_flange_bolts', preset: 'flanges', pos: [1.0, 0.98, 0.7], labelAr: 'فلنجات API 6B', labelEn: 'API 6B Bolts' },
  { id: 'pin_koomey', equipId: 'koomey_panel', preset: 'koomey', pos: [2.35, 2.12, 1.62], labelAr: 'لوحة كومي', labelEn: 'Koomey Panel' },
  { id: 'pin_pump', equipId: 'triplex_pump', preset: 'cement_unit', pos: [-4.4, 1.98, 0.25], labelAr: 'مضخة التسميت', labelEn: 'Triplex Pump' },
  { id: 'pin_shoe', equipId: 'open_hole_rathole', preset: 'shoe', pos: [0.95, -3.95, 0.65], labelAr: 'منطقة الفحص 3–5 م', labelEn: '3–5 m Test Zone' },
];

function createSoftboxEnv(renderer: THREE.WebGLRenderer, darkMode: boolean): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(darkMode ? '#141920' : '#ebe8e0');

  const overhead = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 16),
    new THREE.MeshBasicMaterial({
      color: darkMode ? new THREE.Color(1.5, 1.7, 1.9) : new THREE.Color(2.0, 1.96, 1.88),
      side: THREE.DoubleSide,
    })
  );
  overhead.position.set(0, 13, 2);
  overhead.rotation.x = Math.PI * 0.5;
  envScene.add(overhead);

  const warmKey = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 8),
    new THREE.MeshBasicMaterial({
      color: darkMode ? new THREE.Color(1.85, 1.38, 0.85) : new THREE.Color(1.65, 1.50, 1.25),
      side: THREE.DoubleSide,
    })
  );
  warmKey.position.set(-12, 5.5, -9);
  warmKey.lookAt(0, 0, 0);
  envScene.add(warmKey);

  const tealRim = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 8),
    new THREE.MeshBasicMaterial({
      color: darkMode ? new THREE.Color(0.55, 1.45, 1.45) : new THREE.Color(1.05, 1.35, 1.45),
      side: THREE.DoubleSide,
    })
  );
  tealRim.position.set(12, 5.5, 9);
  tealRim.lookAt(0, 0, 0);
  envScene.add(tealRim);

  const envRT = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return envRT.texture;
}

function createSkyDome(darkMode: boolean): { mesh: THREE.Mesh; uniforms: { topColor: { value: THREE.Color }; bottomColor: { value: THREE.Color } } } {
  const uniforms = {
    topColor: { value: new THREE.Color(darkMode ? '#0d1117' : '#bcd2e3') },
    bottomColor: { value: new THREE.Color(darkMode ? '#1e252c' : '#edeae2') },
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
        float t = smoothstep(-0.18, 0.72, h);
        gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(78, 28, 18), mat);
  return { mesh, uniforms };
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
    rigSpot: THREE.SpotLight;
    bloom: UnrealBloomPass;
    deckMat: THREE.MeshStandardMaterial;
    apronMat: THREE.MeshStandardMaterial;
    skyUniforms: { topColor: { value: THREE.Color }; bottomColor: { value: THREE.Color } };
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
    gsap.to(ctx.camera.position, { x: preset.pos[0], y: preset.pos[1], z: preset.pos[2], duration: 0.85, ease: 'power3.out' });
    gsap.to(ctx.controls.target, { x: preset.target[0], y: preset.target[1], z: preset.target[2], duration: 0.85, ease: 'power3.out' });
  }, [activePreset, presetVersion]);

  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    const dark = theme === 'dark';
    const fogHex = dark ? '#181e24' : '#eae7df';
    ctx.scene.fog = new THREE.FogExp2(fogHex, dark ? 0.016 : 0.0085);
    ctx.skyUniforms.topColor.value.set(dark ? '#0c1015' : '#b7cee0');
    ctx.skyUniforms.bottomColor.value.set(dark ? '#1d242b' : '#edeae2');
    ctx.scene.environment = dark ? ctx.envDarkTex : ctx.envLightTex;
    ctx.hemi.color.set(dark ? '#a4b9ce' : '#ffffff');
    ctx.hemi.groundColor.set(dark ? '#23282e' : '#c6c0b2');
    ctx.hemi.intensity = dark ? 0.92 : 1.25;
    ctx.key.intensity = dark ? 1.85 : 2.3;
    ctx.rim.color.set(dark ? '#2dd4bf' : '#8ec5cb');
    ctx.rim.intensity = dark ? 1.25 : 0.78;
    ctx.rigSpot.intensity = dark ? 95 : 15;
    ctx.bloom.strength = dark ? 0.13 : 0.05;
    ctx.renderer.toneMappingExposure = dark ? 1.10 : 1.00;
    ctx.deckMat.map = dark ? ctx.deckDarkTex : ctx.deckLightTex;
    ctx.deckMat.metalness = dark ? 0.42 : 0.14;
    ctx.deckMat.roughness = dark ? 0.56 : 0.78;
    ctx.deckMat.needsUpdate = true;
    ctx.apronMat.color.set(dark ? '#1b2026' : '#d8d4c8');
    ctx.apronMat.needsUpdate = true;
  }, [theme]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const initialDark = theme === 'dark';
    const initialFog = initialDark ? '#181e24' : '#eae7df';
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(initialFog, initialDark ? 0.019 : 0.014);

    const sky = createSkyDome(initialDark);
    scene.add(sky.mesh);

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(300, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 140);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = initialDark ? 1.15 : 1.02;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Post-processing composer: RenderPass -> subtle UnrealBloomPass -> OutputPass
    const rt = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType });
    const composer = new EffectComposer(renderer, rt);
    composer.setSize(width, height);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(width, height), initialDark ? 0.13 : 0.05, 0.32, 0.96);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());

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

    // Studio & Field Lighting Rig (tuned shadows, zero acne)
    const hemi = new THREE.HemisphereLight(
      initialDark ? '#a4b9ce' : '#ffffff',
      initialDark ? '#23282e' : '#c6c0b2',
      initialDark ? 0.92 : 1.25
    );
    scene.add(hemi);

    const key = new THREE.DirectionalLight('#fff6e5', initialDark ? 1.85 : 2.3);
    key.position.set(10, 16, 11);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 44;
    key.shadow.camera.left = -13;
    key.shadow.camera.right = 13;
    key.shadow.camera.top = 13;
    key.shadow.camera.bottom = -13;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.025;
    scene.add(key);

    const rim = new THREE.DirectionalLight(initialDark ? '#2dd4bf' : '#8ec5cb', initialDark ? 1.25 : 0.78);
    rim.position.set(-11, 8.5, -10);
    scene.add(rim);

    // Overhead warm halogen rig floodlight pool aimed at BOP & working crew
    const rigSpot = new THREE.SpotLight('#ffe4b8', initialDark ? 95 : 15, 22, Math.PI / 3.4, 0.55, 2);
    rigSpot.position.set(0.6, 6.3, 1.5);
    rigSpot.target.position.set(0.0, 1.0, 0.4);
    scene.add(rigSpot);
    scene.add(rigSpot.target);

    // Procedural PBR Textures
    const gaugeDialTex = createGaugeDialTexture();
    const koomeyFaceTex = createKoomeyFaceplateTexture();
    const deckLightTex = createDiamondPlateTexture(false);
    const deckDarkTex = createDiamondPlateTexture(true);

    const redPaint = createIndustrialPaintTextures('#a9221a', 1);
    const yellowPaint = createIndustrialPaintTextures('#d29320', 2);
    const petrolPaint = createIndustrialPaintTextures('#0e5b60', 3);
    const galvSteel = createIndustrialPaintTextures('#8e97a1', 4);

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

    // Raised Diamond-Plate Rig Floor with Wellbore Cutout
    const deckMat = new THREE.MeshStandardMaterial({
      map: initialDark ? deckDarkTex : deckLightTex,
      metalness: initialDark ? 0.42 : 0.14,
      roughness: initialDark ? 0.56 : 0.78,
      transparent: true,
      opacity: 0.96,
    });
    const deckShape = new THREE.Shape();
    deckShape.moveTo(-7.8, -4.6);
    deckShape.lineTo(7.8, -4.6);
    deckShape.lineTo(7.8, 4.6);
    deckShape.lineTo(-7.8, 4.6);
    deckShape.closePath();
    const deckHole = new THREE.Path();
    deckHole.absarc(0, 0, 1.55, 0, Math.PI * 2, true);
    deckShape.holes.push(deckHole);
    const deck = new THREE.Mesh(new THREE.ShapeGeometry(deckShape, 36), deckMat);
    deck.rotation.x = -Math.PI * 0.5;
    deck.receiveShadow = true;
    scene.add(deck);

    // Wide Concrete/Gravel Wellsite Ground Apron around the rig floor
    const apronMat = new THREE.MeshStandardMaterial({
      color: initialDark ? '#1b2026' : '#d8d4c8',
      roughness: 0.94,
      metalness: 0.04,
      transparent: true,
      opacity: 0.90,
    });
    const apronShape = new THREE.Shape();
    apronShape.absarc(0, 0, 26, 0, Math.PI * 2, false);
    const apronHole = new THREE.Path();
    apronHole.absarc(0, 0, 3.0, 0, Math.PI * 2, true);
    apronShape.holes.push(apronHole);
    const apron = new THREE.Mesh(new THREE.ShapeGeometry(apronShape, 48), apronMat);
    apron.rotation.x = -Math.PI * 0.5;
    apron.position.y = -0.04;
    apron.receiveShadow = true;
    scene.add(apron);

    sceneCtxRef.current = {
      scene, renderer, camera, controls, hemi, key, rim, rigSpot, bloom,
      deckMat, apronMat, skyUniforms: sky.uniforms,
      envLightTex, envDarkTex, deckLightTex, deckDarkTex,
    };

    // Wellbore Bridge Conduit connecting surface rig down to subsurface shoe
    const conduit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.115, 1.95, 16),
      new THREE.MeshStandardMaterial({ color: '#0d7377', emissive: '#14b8a6', emissiveIntensity: 0.25, transparent: true, opacity: 0.56, roughness: 0.25 })
    );
    conduit.position.set(0, -0.88, 0);
    scene.add(conduit);

    // Fig. 1502 Treating Iron Curve from Cement Unit to BOP inlet
    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.15, 0.64, -0.10),
      new THREE.Vector3(-1.35, 0.52, 0.36),
      new THREE.Vector3(0.55, 0.45, 0.56),
      new THREE.Vector3(1.92, 0.56, 0.56),
    ]);
    const hoseMesh = new THREE.Mesh(
      new THREE.TubeGeometry(hoseCurve, 32, 0.058, 12, false),
      new THREE.MeshStandardMaterial({ map: redPaint.map, bumpMap: redPaint.bumpMap, bumpScale: 0.012, metalness: 0.38, roughness: 0.36 })
    );
    hoseMesh.castShadow = true;
    scene.add(hoseMesh);

    // Instanced Pressurized Mud Flow Particles (24 beads)
    const particleCount = 24;
    const particleGeo = new THREE.SphereGeometry(0.082, 10, 10);
    const particleMat = new THREE.MeshBasicMaterial({ color: '#14b8a6' });
    const particleInst = new THREE.InstancedMesh(particleGeo, particleMat, particleCount);
    particleInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(particleInst);
    const dummy = new THREE.Object3D();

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
        mesh.material = new THREE.MeshStandardMaterial({ map: gaugeDialTex, roughness: 0.34, metalness: 0.04 });
        return;
      }
      if (n === 'KoomeyFaceplate') {
        mesh.material = new THREE.MeshStandardMaterial({ map: koomeyFaceTex, roughness: 0.34, metalness: 0.08 });
        return;
      }
      if (n.includes('Shale') || n.includes('Marl')) {
        mesh.material = new THREE.MeshStandardMaterial({ map: shaleTex.map, bumpMap: shaleTex.bumpMap, bumpScale: 0.052, roughness: 0.92, metalness: 0.0 });
        return;
      }
      if (n.includes('Sand')) {
        mesh.material = new THREE.MeshStandardMaterial({ map: sandTex.map, bumpMap: sandTex.bumpMap, bumpScale: 0.055, roughness: 0.90, metalness: 0.0 });
        return;
      }
      if (n.includes('Lime') || n.includes('TestFormation')) {
        mesh.material = new THREE.MeshStandardMaterial({ map: limeTex.map, bumpMap: limeTex.bumpMap, bumpScale: 0.048, roughness: 0.88, metalness: 0.0 });
        return;
      }
      if (n === 'CementSheath') {
        mesh.material = new THREE.MeshStandardMaterial({ map: cementTex.map, bumpMap: cementTex.bumpMap, bumpScale: 0.038, roughness: 0.84, metalness: 0.0 });
        return;
      }
      if (n.startsWith('RamBody') || n.startsWith('RamFront') || n.startsWith('RamBonnetDoor') || n === 'TravelingBlock' || n === 'PipeElevator') {
        mesh.material = new THREE.MeshStandardMaterial({ map: redPaint.map, bumpMap: redPaint.bumpMap, roughnessMap: redPaint.roughnessMap, bumpScale: 0.015, metalness: 0.15, roughness: 0.36 });
        return;
      }
      if (n.startsWith('AnnularDome') || n.startsWith('BOPFront') || n.startsWith('AnnularRib') || n === 'TopDriveBody') {
        mesh.material = new THREE.MeshStandardMaterial({ map: yellowPaint.map, bumpMap: yellowPaint.bumpMap, roughnessMap: yellowPaint.roughnessMap, bumpScale: 0.014, metalness: 0.12, roughness: 0.36 });
        return;
      }
      if (n === 'PumpPowerEnd' || n === 'PulsationDampener' || n === 'KoomeyCabinet' || n === 'ReserveTank') {
        mesh.material = new THREE.MeshStandardMaterial({ map: petrolPaint.map, bumpMap: petrolPaint.bumpMap, roughnessMap: petrolPaint.roughnessMap, bumpScale: 0.014, metalness: 0.18, roughness: 0.34 });
        return;
      }
      if (n.startsWith('Derrick') || n.startsWith('Substruct') || n === 'WellheadBaseSkid' || n === 'RotaryTableCollar') {
        mesh.material = new THREE.MeshStandardMaterial({ map: galvSteel.map, bumpMap: galvSteel.bumpMap, roughnessMap: galvSteel.roughnessMap, bumpScale: 0.018, metalness: 0.82, roughness: 0.36 });
        return;
      }
      if (n.includes('Chest') || n.includes('Leg_') || n.includes('Upper') || n.includes('Lower') || n.includes('Pelvis') || n.includes('Collar') || n.includes('Pocket')) {
        const tex = n.includes('Driller')
          ? suitDrillerTex
          : n.includes('Roughneck')
            ? suitRoughTex
            : n.includes('Cementer')
              ? suitCemTex
              : suitCompTex;
        mesh.material = new THREE.MeshStandardMaterial({ map: tex.map, bumpMap: tex.bumpMap, bumpScale: 0.016, roughness: 0.84, metalness: 0.0 });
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
          Crew_Driller: { pos: [3.55, 0, 2.15], rotY: Math.PI * 0.72 },
          Crew_Roughneck: { pos: [-1.58, 0, 1.42], rotY: Math.PI },
          Crew_Cementer: { pos: [-3.58, 0, 1.82], rotY: Math.PI * 0.92 },
          Crew_CompanyMan: { pos: [1.05, 0, 2.62], rotY: -Math.PI * 0.78 },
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
      composer.setSize(w, h);
    });
    resizeObs.observe(container);

    let animTime = 0;
    let lastTs = performance.now();
    const projVec = new THREE.Vector3();
    const tmpPos = new THREE.Vector3();
    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const { sim: s, current: cur, cutawayOpen: cut, showPins: pinsOn, speed: spd } = simRef.current;
      animTime += dt * Math.max(0.2, spd);

      controls.update();

      refs.bopCutaways.forEach((o) => { o.visible = !cut; });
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
        (refs.koomeyLedOpen.material as THREE.MeshStandardMaterial).emissiveIntensity = cur.bopClosed ? 0.1 : 3.4;
      }
      if (refs.koomeyLedClosed) {
        (refs.koomeyLedClosed.material as THREE.MeshStandardMaterial).emissiveIntensity = cur.bopClosed ? 3.8 : 0.1;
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

      if (refs.drillBit) {
        const targetY = cur.bitInsideShoe ? 0.58 : -0.35;
        refs.drillBit.position.y += (targetY - refs.drillBit.position.y) * 0.05;
        if (cur.phaseId === '01_DRILL_OUT') refs.drillBit.rotation.y += dt * 4.5 * spd;
      }
      if (refs.topDrive) {
        const tdTargetY = cur.bitInsideShoe ? 5.65 : 4.95;
        refs.topDrive.position.y += (tdTargetY - refs.topDrive.position.y) * 0.04;
      }

      const fracScale = Math.min(1.4, cur.fractureLengthM / 2.2);
      refs.fractures.forEach((fw) => {
        fw.visible = fracScale > 0.02;
        fw.scale.set(Math.max(0.01, fracScale), 1, 1);
      });

      // Instanced mud flow beads
      const showFlow = cur.pumpRunning || cur.bleedValveOpen;
      particleInst.visible = showFlow;
      if (showFlow) {
        particleMat.color.set(
          cur.bleedValveOpen ? '#10b981' : cur.surfacePressure > s.maxSurfacePressure * 0.7 ? '#f59e0b' : '#14b8a6'
        );
        for (let i = 0; i < particleCount; i++) {
          const u = (animTime * 0.55 + i / particleCount) % 1;
          if (cur.pumpRunning) {
            if (u < 0.45) hoseCurve.getPoint(u / 0.45, tmpPos);
            else tmpPos.set(0, 1.5 - ((u - 0.45) / 0.55) * 5.2, 0);
          } else {
            tmpPos.set(-u * 1.9, -0.5 + u * 1.15, 0.48 * u);
          }
          dummy.position.copy(tmpPos);
          dummy.scale.setScalar(0.85 + 0.25 * Math.sin(animTime * 6 + i));
          dummy.updateMatrix();
          particleInst.setMatrixAt(i, dummy.matrix);
        }
        particleInst.instanceMatrix.needsUpdate = true;
      }

      // Crew actions synced cleanly with operational step & slow-mo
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

      composer.render();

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
      resizeObs.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      gsap.killTweensOf(camera.position);
      gsap.killTweensOf(controls.target);
      controls.dispose();
      rt.dispose();
      composer.dispose();
      allDisposableTex.forEach((tx) => tx.dispose());
      renderer.dispose();
      sceneCtxRef.current = null;
    };
  }, []);

  const stepIdx = Math.max(0, OPERATIONAL_STEPS.findIndex((s) => s.id === current.phaseId));
  const step = OPERATIONAL_STEPS[stepIdx];
  const crew = CREW_PROFILES[step.activeCrew];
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
      <div ref={containerRef} className="h-full w-full" />

      {/* Projected 3D Callout Pins */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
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

      {/* Top-Start Floating Telemetry Strip (Stitch v4 style) */}
      <div className="pointer-events-none absolute top-3 start-3 flex flex-wrap gap-1.5">
        <div className="glass-hud rounded-[6px] px-3 py-1.5 flex items-center gap-3.5 text-[12px] font-mono-num">
          <div className="flex flex-col leading-none">
            <span className="text-[10px] uppercase text-[var(--text-muted)] tracking-wider">SPP</span>
            <span className="font-semibold text-[var(--accent-teal)]">{Math.round(current.surfacePressure)} <span className="text-[10px] font-normal text-[var(--text-muted)]">{u.pressure}</span></span>
          </div>
          <div className="h-5 w-px bg-[var(--border-hairline)]" />
          <div className="flex flex-col leading-none">
            <span className="text-[10px] uppercase text-[var(--text-muted)] tracking-wider">BHP</span>
            <span className="font-semibold text-[var(--text-primary)]">{Math.round(current.bhpAtShoe)}</span>
          </div>
          <div className="h-5 w-px bg-[var(--border-hairline)]" />
          <div className="flex flex-col leading-none">
            <span className="text-[10px] uppercase text-[var(--text-muted)] tracking-wider">EMW</span>
            <span className="font-semibold text-[var(--accent-safe)]">{current.emwAtShoe.toFixed(2)} <span className="text-[10px] font-normal text-[var(--text-muted)]">{u.mudWeight}</span></span>
          </div>
          <div className="hidden sm:flex items-center gap-3.5">
            <div className="h-5 w-px bg-[var(--border-hairline)]" />
            <div className="flex flex-col leading-none">
              <span className="text-[10px] uppercase text-[var(--text-muted)] tracking-wider">VOL</span>
              <span className="font-semibold text-[var(--text-primary)]">{current.volumePumped.toFixed(2)} <span className="text-[10px] font-normal text-[var(--text-muted)]">{u.volume}</span></span>
            </div>
          </div>
        </div>
      </div>

      {/* Top-End Floating Camera Presets & Cutaway/Pins */}
      <div className="absolute top-3 end-3 flex flex-col items-end gap-1.5 max-w-[65vw]">
        <div className="glass-hud flex flex-wrap justify-end gap-1 rounded-[6px] p-1 text-[11px]">
          <button
            type="button"
            onClick={() => setCutawayOpen((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-[4px] px-2.5 py-1 font-semibold transition-colors ${
              cutawayOpen ? 'bg-[var(--accent-teal)] text-[var(--accent-teal-contrast)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {cutawayOpen ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{lang === 'ar' ? 'تشريحي' : 'Cutaway'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowPins((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-[4px] px-2.5 py-1 font-semibold transition-colors ${
              showPins ? 'bg-[var(--surface-inset)] text-[var(--accent-teal)] border border-[var(--accent-teal)]/50' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <MapPin className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{lang === 'ar' ? 'تسميات' : 'Pins'}</span>
          </button>
        </div>

        <div className="hidden md:flex flex-wrap justify-end gap-1 glass-hud rounded-[6px] p-1 text-[11px]">
          {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((pid) => (
            <button
              key={pid}
              type="button"
              onClick={() => onSelectPreset(pid)}
              className={`rounded-[4px] px-2 py-1 font-medium transition-colors ${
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

      {/* Floating Bottom Cinema Transport Deck (max-width 860px) */}
      <div className="absolute inset-x-3 bottom-3 max-w-[860px] mx-auto">
        <div className="glass-hud rounded-[8px] px-3.5 py-2.5 flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: statusColor }} />
              <span className="font-mono-num text-[11px] font-semibold text-[var(--accent-teal)] shrink-0">0{step.stepNum}/08</span>
              <span className="font-semibold text-[var(--text-primary)] truncate">
                {lang === 'ar' ? step.titleAr : step.titleEn}
              </span>
            </div>
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: crew.helmetColor }} />
              {lang === 'ar' ? crew.nameAr : crew.nameEn}
            </span>
          </div>

          <p className="text-[12px] text-[var(--text-secondary)] leading-snug line-clamp-2">
            «{lang === 'ar' ? step.speechAr : step.speechEn}»
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button type="button" onClick={() => onJumpStep(stepIdx - 1)} disabled={stepIdx === 0} aria-label="Previous step" className="rounded-[4px] border border-[var(--border-hairline)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-35">
              {lang === 'ar' ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-[var(--accent-teal)] px-3 py-1.5 text-[11px] font-semibold text-[var(--accent-teal-contrast)] transition-opacity hover:opacity-90"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? (lang === 'ar' ? 'إيقاف' : 'Pause') : (lang === 'ar' ? 'تشغيل' : 'Play')}</span>
            </button>
            <button type="button" onClick={() => onJumpStep(stepIdx + 1)} disabled={stepIdx === 7} aria-label="Next step" className="rounded-[4px] border border-[var(--border-hairline)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-35">
              {lang === 'ar' ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </button>
            <button type="button" onClick={onReset} aria-label="Reset" className="rounded-[4px] border border-[var(--border-hairline)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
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
              className="telemetry-slider flex-1 min-w-[100px]"
            />

            <div className="inline-flex rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-0.5 text-[11px] font-mono-num">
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
