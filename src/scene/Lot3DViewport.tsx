import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import gsap from 'gsap';
import { Eye, EyeOff, MapPin, RotateCcw, Tag } from 'lucide-react';
import type { CurvePoint, LotSimulationResult } from '../engine/lotPhysics';
import { CREW_PROFILES, OPERATIONAL_STEPS, type CameraPresetId } from '../data/lotKnowledge';
import { UI_COPY, type Lang } from '../data/i18n';
import {
  createDiamondPlateTexture,
  createGaugeDialTexture,
  createKoomeyFaceplateTexture,
  createRockBumpTexture,
} from './pbrTextures';

export type ThemeMode = 'light' | 'dark';

interface Lot3DViewportProps {
  sim: LotSimulationResult;
  current: CurvePoint;
  lang: Lang;
  theme: ThemeMode;
  activePreset: CameraPresetId;
  presetVersion: number;
  onSelectPreset: (preset: CameraPresetId) => void;
  onSelectEquipment: (equipId: string) => void;
}

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { pos: [number, number, number]; target: [number, number, number]; labelAr: string; labelEn: string }
> = {
  overview: { pos: [9.0, 5.1, 11.2], target: [0.0, 0.2, 0.0], labelAr: 'الموقع الكامل', labelEn: 'Full Site' },
  bop: { pos: [3.2, 2.8, 4.3], target: [0.0, 1.9, 0.0], labelAr: 'مانع الانفجار BOP', labelEn: 'BOP Stack' },
  flanges: { pos: [2.4, 1.5, 2.9], target: [0.0, 1.0, 0.0], labelAr: 'الفلنجات والبراغي', labelEn: 'Flanges & Bolts' },
  cement_unit: { pos: [-5.6, 2.2, 4.5], target: [-4.2, 0.9, 0.0], labelAr: 'وحدة التسميت', labelEn: 'Cement Unit' },
  koomey: { pos: [3.3, 1.9, 3.6], target: [2.2, 1.25, 1.55], labelAr: 'لوحة Koomey', labelEn: 'Koomey Panel' },
  shoe: { pos: [1.8, -2.5, 5.9], target: [0.0, -3.55, 0.0], labelAr: 'الحذاء والشق الصخري', labelEn: 'Shoe & Fracture' },
  crew: { pos: [0.5, 2.3, 6.2], target: [0.0, 1.05, 0.9], labelAr: 'طاقم العمل', labelEn: 'Rig Crew' },
};

const WORLD_PINS: Array<{
  id: string;
  equipId: string;
  preset: CameraPresetId;
  pos: [number, number, number];
  labelAr: string;
  labelEn: string;
}> = [
  { id: 'pin_bop', equipId: 'annular_bop', preset: 'bop', pos: [0, 3.25, 0.72], labelAr: 'مانع الانفجار الحلقي', labelEn: 'Annular BOP' },
  { id: 'pin_bolts', equipId: 'api_flange_bolts', preset: 'flanges', pos: [0.95, 0.95, 0.65], labelAr: 'فلنجات وبراغي API 6B', labelEn: 'API 6B Bolts' },
  { id: 'pin_koomey', equipId: 'koomey_panel', preset: 'koomey', pos: [2.25, 2.05, 1.55], labelAr: 'لوحة كومي', labelEn: 'Koomey Panel' },
  { id: 'pin_pump', equipId: 'triplex_pump', preset: 'cement_unit', pos: [-4.3, 1.88, 0.2], labelAr: 'مضخة التسميت', labelEn: 'Triplex Pump' },
  { id: 'pin_shoe', equipId: 'open_hole_rathole', preset: 'shoe', pos: [0.9, -3.85, 0.6], labelAr: 'منطقة الفحص 3–5 م', labelEn: '3–5 m Test Zone' },
];

function createSoftboxEnv(renderer: THREE.WebGLRenderer, darkMode: boolean): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(darkMode ? '#0c121e' : '#EAE6DD');

  const overhead = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 10),
    new THREE.MeshBasicMaterial({
      color: darkMode ? new THREE.Color(1.4, 1.65, 2.0) : new THREE.Color(1.9, 1.88, 1.82),
      side: THREE.DoubleSide,
    })
  );
  overhead.position.set(0, 11, 2);
  overhead.rotation.x = Math.PI * 0.5;
  envScene.add(overhead);

  const warmSide = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 5),
    new THREE.MeshBasicMaterial({
      color: darkMode ? new THREE.Color(1.8, 1.1, 0.55) : new THREE.Color(1.55, 1.38, 1.15),
      side: THREE.DoubleSide,
    })
  );
  warmSide.position.set(-11, 4, -8);
  warmSide.lookAt(0, 0, 0);
  envScene.add(warmSide);

  const coolFill = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 6),
    new THREE.MeshBasicMaterial({
      color: darkMode ? new THREE.Color(0.55, 1.15, 1.8) : new THREE.Color(1.15, 1.35, 1.6),
      side: THREE.DoubleSide,
    })
  );
  coolFill.position.set(11, 4, 8);
  coolFill.lookAt(0, 0, 0);
  envScene.add(coolFill);

  const envRT = pmrem.fromScene(envScene, 0.045);
  pmrem.dispose();
  return envRT.texture;
}

function applyMachinedMetalShader(mat: THREE.MeshStandardMaterial) {
  if (mat.metalness < 0.65 || mat.userData.machinedApplied) return;
  mat.userData.machinedApplied = true;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vLotLocalPos;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvLotLocalPos = position;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vLotLocalPos;`)
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float latheGroove = sin(vLotLocalPos.y * 190.0 + vLotLocalPos.x * 24.0) * 0.5 + 0.5;
        roughnessFactor = clamp(roughnessFactor + (latheGroove - 0.5) * 0.07, 0.08, 0.92);`
      );
  };
  mat.needsUpdate = true;
}

export const Lot3DViewport: React.FC<Lot3DViewportProps> = ({
  sim,
  current,
  lang,
  theme,
  activePreset,
  presetVersion,
  onSelectPreset,
  onSelectEquipment,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const pinElsRef = useRef<Record<string, HTMLButtonElement | null>>({});
  const [cutawayOpen, setCutawayOpen] = useState(true);
  const [showPins, setShowPins] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 640 : true));
  const [showLabels, setShowLabels] = useState(true);
  const [loadingCount, setLoadingCount] = useState(4);
  const [loadError, setLoadError] = useState<string | null>(null);

  const t = UI_COPY[lang].view3d;
  const simRef = useRef({ sim, current, cutawayOpen, showPins });
  simRef.current = { sim, current, cutawayOpen, showPins };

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

  // Smooth GSAP camera flyTo transitions respecting reduced motion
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
    gsap.to(ctx.camera.position, {
      x: preset.pos[0],
      y: preset.pos[1],
      z: preset.pos[2],
      duration: 0.95,
      ease: 'power3.out',
    });
    gsap.to(ctx.controls.target, {
      x: preset.target[0],
      y: preset.target[1],
      z: preset.target[2],
      duration: 0.95,
      ease: 'power3.out',
    });
  }, [activePreset, presetVersion]);

  // Dynamic Day <-> Night 3D lighting switch without remounting the canvas
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    const dark = theme === 'dark';
    const bgHex = dark ? '#0F1624' : '#ECE9E1';
    ctx.scene.background = new THREE.Color(bgHex);
    ctx.scene.fog = new THREE.Fog(bgHex, 21, 46);
    ctx.scene.environment = dark ? ctx.envDarkTex : ctx.envLightTex;
    ctx.hemi.color.set(dark ? '#93b4e0' : '#ffffff');
    ctx.hemi.groundColor.set(dark ? '#18202c' : '#c7c1b3');
    ctx.hemi.intensity = dark ? 0.72 : 1.12;
    ctx.key.intensity = dark ? 1.55 : 1.9;
    ctx.key.color.set(dark ? '#fff0d4' : '#fffbf2');
    ctx.rim.color.set(dark ? '#38bdf8' : '#9ec5e6');
    ctx.rim.intensity = dark ? 1.1 : 0.85;
    ctx.renderer.toneMappingExposure = dark ? 1.18 : 1.05;
    ctx.deckMat.map = dark ? ctx.deckDarkTex : ctx.deckLightTex;
    ctx.deckMat.metalness = dark ? 0.42 : 0.14;
    ctx.deckMat.roughness = dark ? 0.56 : 0.78;
    ctx.deckMat.needsUpdate = true;
    const gridMats = Array.isArray(ctx.grid.material) ? ctx.grid.material : [ctx.grid.material];
    gridMats.forEach((gm, idx) => {
      if (gm instanceof THREE.LineBasicMaterial) {
        gm.color.set(dark ? (idx === 0 ? '#334155' : '#1e293b') : idx === 0 ? '#b2ab9d' : '#c9c3b6');
      }
    });
  }, [theme]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const initialDark = theme === 'dark';
    const initialBg = initialDark ? '#0F1624' : '#ECE9E1';
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(initialBg);
    scene.fog = new THREE.Fog(initialBg, 21, 46);

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(300, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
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
    controls.maxDistance = 26;
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.addEventListener('start', () => {
      gsap.killTweensOf(camera.position);
      gsap.killTweensOf(controls.target);
    });

    const hemi = new THREE.HemisphereLight(initialDark ? '#93b4e0' : '#ffffff', initialDark ? '#18202c' : '#c7c1b3', initialDark ? 0.72 : 1.12);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(initialDark ? '#fff0d4' : '#fffbf2', initialDark ? 1.55 : 1.9);
    key.position.set(8, 13, 9);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 36;
    key.shadow.camera.left = -10;
    key.shadow.camera.right = 10;
    key.shadow.camera.top = 10;
    key.shadow.camera.bottom = -10;
    scene.add(key);

    const rim = new THREE.DirectionalLight(initialDark ? '#38bdf8' : '#9ec5e6', initialDark ? 1.1 : 0.85);
    rim.position.set(-9, 7, -8);
    scene.add(rim);

    // Textured diamond-plate steel rig deck with central wellbore opening
    const deckLightTex = createDiamondPlateTexture(false);
    const deckDarkTex = createDiamondPlateTexture(true);
    const deckMat = new THREE.MeshStandardMaterial({
      map: initialDark ? deckDarkTex : deckLightTex,
      metalness: initialDark ? 0.42 : 0.14,
      roughness: initialDark ? 0.56 : 0.78,
      transparent: true,
      opacity: 0.94,
    });
    const deckShape = new THREE.Shape();
    deckShape.moveTo(-7.2, -4.0);
    deckShape.lineTo(7.2, -4.0);
    deckShape.lineTo(7.2, 4.0);
    deckShape.lineTo(-7.2, 4.0);
    deckShape.closePath();
    const deckHole = new THREE.Path();
    deckHole.absarc(0, 0, 1.42, 0, Math.PI * 2, true);
    deckShape.holes.push(deckHole);
    const deck = new THREE.Mesh(new THREE.ShapeGeometry(deckShape, 32), deckMat);
    deck.rotation.x = -Math.PI * 0.5;
    deck.receiveShadow = true;
    scene.add(deck);

    const grid = new THREE.GridHelper(16, 16, initialDark ? 0x334155 : 0xb2ab9d, initialDark ? 0x1e293b : 0xc9c3b6);
    grid.position.y = -0.004;
    scene.add(grid);

    sceneCtxRef.current = {
      scene,
      renderer,
      camera,
      controls,
      hemi,
      key,
      rim,
      deckMat,
      grid,
      envLightTex,
      envDarkTex,
      deckLightTex,
      deckDarkTex,
    };

    // Procedural instrumentation textures
    const gaugeDialTex = createGaugeDialTexture();
    const koomeyFaceTex = createKoomeyFaceplateTexture();
    const rockBumpTex = createRockBumpTexture();

    // Transparent wellbore conduit linking BOP down to casing shoe
    const conduit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 1.85, 16),
      new THREE.MeshStandardMaterial({
        color: '#155E9E',
        emissive: '#155E9E',
        emissiveIntensity: 0.2,
        transparent: true,
        opacity: 0.55,
        roughness: 0.24,
      })
    );
    conduit.position.set(0, -0.82, 0);
    scene.add(conduit);

    const pulseGroup = new THREE.Group();
    const pulseGeo = new THREE.SphereGeometry(0.085, 12, 12);
    const pulseMat = new THREE.MeshBasicMaterial({ color: '#155E9E' });
    const pulses: THREE.Mesh[] = [];
    for (let i = 0; i < 10; i++) {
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
      new THREE.TubeGeometry(hoseCurve, 28, 0.055, 10, false),
      new THREE.MeshStandardMaterial({ color: '#B43818', metalness: 0.38, roughness: 0.34 })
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

    const loader = new GLTFLoader();
    const prepModel = (root: THREE.Object3D) => {
      root.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          if (mesh.name === 'GaugeDialFace') {
            mesh.material = new THREE.MeshStandardMaterial({ map: gaugeDialTex, roughness: 0.35, metalness: 0.05 });
            return;
          }
          if (mesh.name === 'KoomeyFaceplate') {
            mesh.material = new THREE.MeshStandardMaterial({ map: koomeyFaceTex, roughness: 0.38, metalness: 0.15 });
            return;
          }
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => {
            if (m instanceof THREE.MeshStandardMaterial) {
              if (mesh.name.startsWith('Strata_') || mesh.name.startsWith('Cover_')) {
                m.bumpMap = rockBumpTex;
                m.bumpScale = 0.032;
                m.roughness = 0.88;
              } else {
                applyMachinedMetalShader(m);
              }
            }
          });
        }
      });
    };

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

    const clock = new THREE.Clock();
    const projVec = new THREE.Vector3();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();
      const { sim: s, current: cur, cutawayOpen: cut, showPins: pinsOn } = simRef.current;

      controls.update();

      refs.bopCutaways.forEach((o) => {
        o.visible = !cut;
      });
      if (refs.shoeCutaway) refs.shoeCutaway.visible = !cut;

      if (refs.annularPacker) {
        const targetXZ = cur.bopClosed ? 0.72 : 1.0;
        refs.annularPacker.scale.x += (targetXZ - refs.annularPacker.scale.x) * 0.12;
        refs.annularPacker.scale.z += (targetXZ - refs.annularPacker.scale.z) * 0.12;
      }
      if (refs.koomeyLever) {
        const targetRot = cur.bopClosed ? 0.78 : -0.45;
        refs.koomeyLever.rotation.x += (targetRot - refs.koomeyLever.rotation.x) * 0.12;
      }
      if (refs.koomeyLedOpen) {
        (refs.koomeyLedOpen.material as THREE.MeshStandardMaterial).emissiveIntensity = cur.bopClosed ? 0.1 : 3.2;
      }
      if (refs.koomeyLedClosed) {
        (refs.koomeyLedClosed.material as THREE.MeshStandardMaterial).emissiveIntensity = cur.bopClosed ? 3.5 : 0.1;
      }

      if (refs.valveBleed && cur.bleedValveOpen) refs.valveBleed.rotation.y += 0.055;
      if (refs.valveCement && cur.cementValveOpen && cur.phaseId === '03_LINE_UP') refs.valveCement.rotation.y += 0.04;

      refs.plungers.forEach((p, idx) => {
        if (cur.pumpRunning) p.position.x = -0.02 + Math.sin(elapsed * 11 + idx * 2.1) * 0.11;
      });

      if (refs.tankFluid) {
        const rem = Math.max(0.14, 1 - (cur.volumePumped - cur.volumeBled) / Math.max(0.1, s.maxVolumePumped * 1.25));
        refs.tankFluid.scale.y += (rem - refs.tankFluid.scale.y) * 0.1;
      }

      if (refs.gaugeNeedle) {
        const pRatio = Math.min(1, cur.surfacePressure / Math.max(100, s.maxSurfacePressure * 1.15));
        const targetZ = 1.9 - pRatio * 3.8;
        refs.gaugeNeedle.rotation.z += (targetZ - refs.gaugeNeedle.rotation.z) * 0.14;
      }

      if (refs.drillBit) {
        const targetY = cur.bitInsideShoe ? 0.58 : -0.35;
        refs.drillBit.position.y += (targetY - refs.drillBit.position.y) * 0.06;
      }

      const fracScale = Math.min(1.35, cur.fractureLengthM / 2.2);
      refs.fractures.forEach((fw) => {
        fw.visible = fracScale > 0.02;
        fw.scale.set(Math.max(0.01, fracScale), 1, 1);
      });

      pulseGroup.visible = cur.pumpRunning || cur.bleedValveOpen;
      if (pulseGroup.visible) {
        pulseMat.color.set(cur.bleedValveOpen ? '#127347' : cur.surfacePressure > s.maxSurfacePressure * 0.65 ? '#D64218' : '#125EA8');
        pulses.forEach((m, i) => {
          const u = (elapsed * 0.65 + i / pulses.length) % 1;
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

      // Realistic crew motion cues
      const driller = refs.crew['Crew_Driller'];
      if (driller?.rightArm) {
        const acting = cur.phaseId === '04_CLOSE_BOP' || cur.phaseId === '08_BLEED_OFF_OPEN' || cur.bopClosed;
        driller.rightArm.rotation.x = acting ? -1.1 + Math.sin(elapsed * 2.5) * 0.08 : -0.15 + Math.sin(elapsed * 1.1) * 0.03;
        if (driller.torso) driller.torso.rotation.x = acting ? 0.14 : 0;
      }
      const roughneck = refs.crew['Crew_Roughneck'];
      if (roughneck?.leftArm && roughneck?.rightArm) {
        const turning = cur.phaseId === '03_LINE_UP' || cur.phaseId === '08_BLEED_OFF_OPEN' || cur.bleedValveOpen;
        roughneck.rightArm.rotation.x = turning ? -1.05 + Math.sin(elapsed * 5) * 0.25 : -0.12;
        roughneck.leftArm.rotation.x = turning ? -1.05 - Math.sin(elapsed * 5) * 0.25 : -0.12;
      }
      const cementer = refs.crew['Crew_Cementer'];
      if (cementer?.rightArm) {
        cementer.rightArm.rotation.x = cur.pumpRunning ? -0.95 + Math.sin(elapsed * 3.5) * 0.08 : -0.14;
      }
      const companyMan = refs.crew['Crew_CompanyMan'];
      if (companyMan?.rightArm) {
        const signalStop = cur.phaseId === '06_LEAK_OFF_EVENT';
        companyMan.rightArm.rotation.x = signalStop ? -2.65 + Math.sin(elapsed * 7) * 0.16 : -0.35;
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
        if (!visible || x < 16 || x > cw - 16 || y < 16 || y > ch - 16) {
          el.style.display = 'none';
        } else {
          el.style.display = 'inline-flex';
          el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
        }
      });
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      gsap.killTweensOf(camera.position);
      gsap.killTweensOf(controls.target);
      controls.dispose();
      envLightTex.dispose();
      envDarkTex.dispose();
      deckLightTex.dispose();
      deckDarkTex.dispose();
      gaugeDialTex.dispose();
      koomeyFaceTex.dispose();
      rockBumpTex.dispose();
      renderer.dispose();
      sceneCtxRef.current = null;
    };
  }, []);

  const step = OPERATIONAL_STEPS.find((s) => s.id === current.phaseId) ?? OPERATIONAL_STEPS[0];
  const activeProfile = CREW_PROFILES[step.activeCrew];

  return (
    <div className="lot-plate p-3 sm:p-4 flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-[var(--text-primary)]">{t.title}</h3>
          <p className="text-xs text-[var(--text-secondary)]">{t.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setCutawayOpen((v) => !v)}
            className={`lot-btn inline-flex items-center gap-1 border px-2.5 py-1 font-medium rounded-[4px] ${
              cutawayOpen
                ? 'border-[var(--surface-shell)] bg-[var(--surface-shell)] text-white'
                : 'border-[var(--border-hairline)] bg-[var(--surface-inset)] text-[var(--text-secondary)]'
            }`}
          >
            {cutawayOpen ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            <span>{t.cutaway}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowPins((v) => !v)}
            className={`lot-btn inline-flex items-center gap-1 border px-2.5 py-1 font-medium rounded-[4px] ${
              showPins
                ? 'border-[var(--accent-cobalt)] bg-[var(--accent-cobalt-soft)] text-[var(--accent-cobalt)]'
                : 'border-[var(--border-hairline)] bg-[var(--surface-inset)] text-[var(--text-secondary)]'
            }`}
          >
            <MapPin className="h-3.5 w-3.5" />
            <span>{t.pins}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowLabels((v) => !v)}
            className={`lot-btn inline-flex items-center gap-1 border px-2.5 py-1 font-medium rounded-[4px] ${
              showLabels
                ? 'border-[var(--accent-signal)] bg-[var(--accent-signal-soft)] text-[var(--accent-signal)]'
                : 'border-[var(--border-hairline)] bg-[var(--surface-inset)] text-[var(--text-secondary)]'
            }`}
          >
            <Tag className="h-3.5 w-3.5" />
            <span>{t.crewNote}</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectPreset('overview')}
            className="lot-btn inline-flex items-center rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] px-2 py-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            aria-label="Reset camera"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 text-[11px]">
        {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((pid) => (
          <button
            key={pid}
            type="button"
            onClick={() => onSelectPreset(pid)}
            className={`lot-btn rounded-[4px] px-2.5 py-1 border ${
              activePreset === pid
                ? 'border-[var(--accent-signal)] bg-[var(--accent-signal)] text-white font-semibold'
                : 'border-[var(--border-hairline)] bg-[var(--surface-inset)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
            }`}
          >
            {lang === 'ar' ? CAMERA_PRESETS[pid].labelAr : CAMERA_PRESETS[pid].labelEn}
          </button>
        ))}
      </div>

      <div
        className="relative border border-[var(--border-strong)] overflow-hidden h-[360px] sm:h-[490px] rounded-[4px]"
        style={{ backgroundColor: 'var(--stage-bg)' }}
      >
        <div ref={containerRef} className="w-full h-full" />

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
              className="pointer-events-auto items-center gap-1 rounded-[4px] border border-[var(--border-strong)] bg-[var(--surface-plate)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--text-primary)] shadow-sm hover:border-[var(--accent-signal)] transition-colors whitespace-nowrap"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-signal)]" />
              <span>{lang === 'ar' ? pin.labelAr : pin.labelEn}</span>
            </button>
          ))}
        </div>

        {loadingCount > 0 && (
          <div
            className="absolute inset-0 flex items-center justify-center text-sm text-[var(--text-primary)] font-semibold"
            style={{ backgroundColor: 'var(--stage-bg)' }}
          >
            {t.loading} ({4 - loadingCount}/4)
          </div>
        )}

        {loadError && (
          <div className="absolute inset-x-3 top-3 border border-[var(--accent-signal)] bg-[var(--surface-plate)] px-3 py-2 text-xs text-[var(--accent-signal)]">
            {loadError}
          </div>
        )}

        {showLabels && (
          <div className="hidden sm:flex pointer-events-none absolute inset-x-3 bottom-3 items-end justify-between gap-2">
            <div className="max-w-lg rounded-[4px] border border-[var(--border-strong)] bg-[var(--surface-plate)]/95 px-3.5 py-2 shadow-sm">
              <div className="flex items-center gap-2 mb-0.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: activeProfile.helmetColor }} />
                <span className="text-xs font-bold text-[var(--text-primary)]">
                  {lang === 'ar'
                    ? `${activeProfile.nameAr} (${activeProfile.titleEn})`
                    : activeProfile.nameEn === activeProfile.titleEn
                      ? activeProfile.nameEn
                      : `${activeProfile.nameEn} (${activeProfile.titleEn})`}
                </span>
                <span className="lot-mono text-[10px] font-semibold text-[var(--accent-signal)]">
                  STEP {step.stepNum}/8
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {lang === 'ar' ? step.speechAr : step.speechEn}
              </p>
            </div>

            <div className="rounded-[4px] border border-[var(--border-strong)] bg-[var(--surface-plate)]/95 px-3 py-1.5 lot-mono text-xs font-bold text-[var(--accent-cobalt)] shrink-0 shadow-sm">
              P: {Math.round(current.surfacePressure)} {sim.unitLabels.pressure} • BHP: {Math.round(current.bhpAtShoe)}
            </div>
          </div>
        )}
      </div>

      {showLabels && (
        <div className="sm:hidden lot-inset px-3 py-2 flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
              <span className="inline-block h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: activeProfile.helmetColor }} />
              {lang === 'ar' ? activeProfile.nameAr : activeProfile.nameEn}
            </span>
            <span className="lot-mono text-[10px] font-semibold text-[var(--accent-signal)]">
              STEP {step.stepNum}/8 • {Math.round(current.surfacePressure)} {sim.unitLabels.pressure}
            </span>
          </div>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            {lang === 'ar' ? step.speechAr : step.speechEn}
          </p>
        </div>
      )}
    </div>
  );
};
