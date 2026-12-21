import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Gauge,
  Globe,
  Layers,
  Moon,
  Pause,
  Play,
  Printer,
  RotateCcw,
  SlidersHorizontal,
  Square,
  Sun,
  Wrench,
} from 'lucide-react';
import {
  convertInputsUnits,
  defaultInputs,
  emwFromPressure,
  sampleSimulationAtTime,
  simulateTestCurve,
  type CurvePoint,
  type TestCondition,
  type TestMode,
  type UnitSystem,
  type WellInputs,
} from './engine/lotPhysics';
import { CREW_PROFILES, OPERATIONAL_STEPS, type CameraPresetId } from './data/lotKnowledge';
import { UI_COPY, type Lang } from './data/i18n';
import { Lot2DSchematic } from './components/Lot2DSchematic';
import { LotRealtimePlot } from './components/LotRealtimePlot';
import { Lot3DViewport, type ThemeMode } from './scene/Lot3DViewport';
import { EquipmentInspector } from './components/EquipmentInspector';
import { FormulasAndSources } from './components/FormulasAndSources';
import { DiagnosticExam } from './components/DiagnosticExam';
import { PrintableReport } from './components/PrintableReport';

type ActiveTab = 'simulate' | 'equipment' | 'formulas' | 'exam';
type SimPlayMode = 'guided' | 'live_pump';
type StageView = '3d' | '2d' | 'split';

function makeInitialLivePoint(inputs: WellInputs, shoeHydrostatic: number): CurvePoint {
  return {
    tMin: 0,
    volumePumped: 0,
    volumeBled: 0,
    netVolume: 0,
    surfacePressure: 0,
    linearRefPressure: 0,
    bhpAtShoe: shoeHydrostatic,
    emwAtShoe: inputs.mudWeight,
    phaseId: '03_LINE_UP',
    fractureLengthM: 0,
    bopClosed: false,
    pumpRunning: false,
    bleedValveOpen: false,
    cementValveOpen: false,
    standpipeValveOpen: false,
    bitInsideShoe: true,
    isCementChanneling: false,
    isSurfaceLeaking: false,
  };
}

export default function App() {
  const [lang, setLang] = useState<Lang>('ar');
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [inputs, setInputs] = useState<WellInputs>(() => defaultInputs('API', 'LOT'));
  const [activeTab, setActiveTab] = useState<ActiveTab>('simulate');
  const [playMode, setPlayMode] = useState<SimPlayMode>('guided');
  const [stageView, setStageView] = useState<StageView>('3d');

  const [currentTimeMin, setCurrentTimeMin] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<number>(1.5);
  const [showInputsPanel, setShowInputsPanel] = useState<boolean>(false);
  const [selectedEquipmentId, setSelectedEquipmentId] = useState<string | null>('open_hole_rathole');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('overview');
  const [presetVersion, setPresetVersion] = useState<number>(0);

  const [bopOverride, setBopOverride] = useState<boolean | null>(null);
  const [pumpOverride, setPumpOverride] = useState<boolean | null>(null);
  const [bleedOverride, setBleedOverride] = useState<boolean | null>(null);
  const [cementValveOverride, setCementValveOverride] = useState<boolean | null>(null);

  const storyCardRef = useRef<HTMLDivElement>(null);

  const simCompute = useMemo(() => {
    try {
      return { result: simulateTestCurve(inputs), error: null as string | null };
    } catch (err) {
      return {
        result: simulateTestCurve(defaultInputs(inputs.units, inputs.mode)),
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }, [inputs]);

  const sim = simCompute.result;
  const t = UI_COPY[lang];

  const [livePoints, setLivePoints] = useState<CurvePoint[]>(() => [
    makeInitialLivePoint(inputs, sim.shoeHydrostatic),
  ]);
  const [liveBopClosed, setLiveBopClosed] = useState(false);
  const [liveCementOpen, setLiveCementOpen] = useState(false);
  const [liveBleedOpen, setLiveBleedOpen] = useState(false);
  const [livePumpRunning, setLivePumpRunning] = useState(false);
  const [liveWarningKey, setLiveWarningKey] = useState<'warnBopOpen' | 'warnCementClosed' | 'warnBleedOpen' | null>(null);
  const [liveStopGradeKind, setLiveStopGradeKind] = useState<'early' | 'optimal' | 'late' | null>(null);

  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    document.title = lang === 'ar' ? 'استوديو اختبار التسرب | LOT Studio' : 'Leak-Off Test Studio';
  }, [lang]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    if (currentTimeMin > sim.totalTimeMin) setCurrentTimeMin(sim.totalTimeMin);
  }, [sim.totalTimeMin, currentTimeMin]);

  const resetLivePump = () => {
    setLivePoints([makeInitialLivePoint(inputs, sim.shoeHydrostatic)]);
    setLiveBopClosed(false);
    setLiveCementOpen(false);
    setLiveBleedOpen(false);
    setLivePumpRunning(false);
    setLiveWarningKey(null);
    setLiveStopGradeKind(null);
  };

  useEffect(() => {
    if (!isPlaying || playMode !== 'guided') return;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dtSec = Math.min(0.1, (now - last) / 1000);
      last = now;
      setCurrentTimeMin((prev) => {
        const next = prev + dtSec * 1.4 * speed;
        if (next >= sim.totalTimeMin) {
          setIsPlaying(false);
          return sim.totalTimeMin;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, speed, sim.totalTimeMin, playMode]);

  useEffect(() => {
    if (playMode !== 'live_pump') return;
    const active = livePumpRunning || liveBleedOpen || (livePoints.length > 1 && livePoints[livePoints.length - 1].surfacePressure > 1);
    if (!active) return;

    const timer = window.setInterval(() => {
      setLivePoints((prev) => {
        const last = prev[prev.length - 1];
        const dtMin = 0.25;
        const targetLop = (sim.lopPoint ?? sim.fitTargetPoint)?.surfacePressure ?? 1000;
        let nextV = last.volumePumped;
        let nextBled = last.volumeBled;
        let nextP = last.surfacePressure;
        let nextFrac = last.fractureLengthM;
        let phaseId: CurvePoint['phaseId'] = last.phaseId;

        if (livePumpRunning && liveBopClosed && liveCementOpen && !liveBleedOpen) {
          nextV += inputs.pumpRate * dtMin;
          const vToe = (targetLop / sim.linearSlope) * 0.08;
          const pRef = Math.max(0, (nextV - vToe) * sim.linearSlope);
          if (pRef <= targetLop) {
            nextP = nextV < vToe * 1.2 ? pRef * Math.pow(nextV / (vToe * 1.2), 1.6) : pRef;
            phaseId = '05_PUMP_ELASTIC';
          } else {
            const excess = (pRef - targetLop) / Math.max(100, targetLop);
            if (inputs.mode === 'FIT' && inputs.condition === 'NORMAL') {
              nextP = Math.min(targetLop * 1.02, pRef);
            } else {
              nextP = targetLop * (1 + 0.06 * (1 - Math.exp(-3.0 * excess)) - 0.03 * excess * excess);
              nextFrac = Math.min(3.5, Math.max(0.15, excess * 2.4));
            }
            phaseId = '06_LEAK_OFF_EVENT';
          }
        } else if (liveBleedOpen && last.surfacePressure > 0) {
          const drop = Math.max(targetLop * 0.09, last.surfacePressure * 0.14);
          nextP = Math.max(0, last.surfacePressure - drop);
          const bleedShare =
            inputs.condition === 'SURFACE_LEAK' ? 0.25 : inputs.condition === 'CEMENT_CHANNEL' ? 0.55 : inputs.mode === 'FIT' ? 0.98 : 0.85;
          nextBled = Math.min(nextV * bleedShare, nextBled + (drop / Math.max(50, sim.linearSlope)) * bleedShare);
          nextFrac = Math.max(0, nextFrac * 0.86);
          phaseId = '08_BLEED_OFF_OPEN';
        } else if (!livePumpRunning && !liveBleedOpen && last.surfacePressure > 0) {
          const decayFloor =
            inputs.condition === 'SURFACE_LEAK'
              ? 0.15 * last.surfacePressure
              : inputs.condition === 'CEMENT_CHANNEL'
                ? 0.6 * targetLop
                : inputs.mode === 'FIT'
                  ? last.surfacePressure * 0.999
                  : 0.92 * targetLop;
          nextP = Math.max(0, decayFloor + (last.surfacePressure - decayFloor) * 0.94);
          phaseId = '07_SHUT_IN_HOLD';
        } else {
          return prev;
        }

        const nextPt: CurvePoint = {
          tMin: last.tMin + dtMin,
          volumePumped: nextV,
          volumeBled: nextBled,
          netVolume: Math.max(0, nextV - nextBled),
          surfacePressure: nextP,
          linearRefPressure: Math.max(0, nextV * sim.linearSlope),
          bhpAtShoe: sim.shoeHydrostatic + nextP,
          emwAtShoe: emwFromPressure(nextP, inputs.mudWeight, inputs.shoeTvd, inputs.units),
          phaseId,
          fractureLengthM: nextFrac,
          bopClosed: liveBopClosed,
          pumpRunning: livePumpRunning,
          bleedValveOpen: liveBleedOpen,
          cementValveOpen: liveCementOpen,
          standpipeValveOpen: false,
          bitInsideShoe: true,
          isCementChanneling: inputs.condition === 'CEMENT_CHANNEL' && nextP > 0.25 * targetLop,
          isSurfaceLeaking: inputs.condition === 'SURFACE_LEAK' && nextP > 0.2 * targetLop,
        };
        return [...prev.slice(-220), nextPt];
      });
    }, 180);

    return () => window.clearInterval(timer);
  }, [playMode, livePumpRunning, liveBleedOpen, liveBopClosed, liveCementOpen, inputs, sim, livePoints.length]);

  const basePoint = useMemo(() => sampleSimulationAtTime(sim, currentTimeMin), [sim, currentTimeMin]);

  const current: CurvePoint = useMemo(() => {
    if (playMode === 'live_pump') {
      const last = livePoints[livePoints.length - 1];
      return {
        ...last,
        bopClosed: liveBopClosed,
        pumpRunning: livePumpRunning,
        bleedValveOpen: liveBleedOpen,
        cementValveOpen: liveCementOpen,
      };
    }
    return {
      ...basePoint,
      bopClosed: bopOverride ?? basePoint.bopClosed,
      pumpRunning: pumpOverride ?? basePoint.pumpRunning,
      bleedValveOpen: bleedOverride ?? basePoint.bleedValveOpen,
      cementValveOpen: cementValveOverride ?? basePoint.cementValveOpen,
    };
  }, [playMode, livePoints, liveBopClosed, livePumpRunning, liveBleedOpen, liveCementOpen, basePoint, bopOverride, pumpOverride, bleedOverride, cementValveOverride]);

  const activeStepIndex = useMemo(() => {
    const idx = OPERATIONAL_STEPS.findIndex((s) => s.id === current.phaseId);
    return idx >= 0 ? idx : 0;
  }, [current.phaseId]);
  const activeStep = OPERATIONAL_STEPS[activeStepIndex];
  const activeCrew = CREW_PROFILES[activeStep.activeCrew];

  // Subtle GSAP motion choreography when step changes
  useEffect(() => {
    if (!storyCardRef.current) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    gsap.fromTo(
      storyCardRef.current,
      { opacity: 0.55, y: 6 },
      { opacity: 1, y: 0, duration: 0.28, ease: 'power2.out' }
    );
  }, [activeStep.id]);

  const clearOverrides = () => {
    setBopOverride(null);
    setPumpOverride(null);
    setBleedOverride(null);
    setCementValveOverride(null);
  };

  const jumpToStep = (idx: number) => {
    const clamped = Math.max(0, Math.min(sim.phaseWindows.length - 1, idx));
    const win = sim.phaseWindows[clamped];
    clearOverrides();
    setPlayMode('guided');
    setIsPlaying(false);
    const target = clamped === 4 || clamped === 5 ? win.startMin + (win.endMin - win.startMin) * 0.72 : win.startMin + (win.endMin - win.startMin) * 0.45;
    setCurrentTimeMin(target);
    setCameraPreset(OPERATIONAL_STEPS[clamped].cameraPreset);
    setPresetVersion((v) => v + 1);
  };

  const handleToggleLivePump = () => {
    if (livePumpRunning) {
      setLivePumpRunning(false);
      setLiveWarningKey(null);
      const last = livePoints[livePoints.length - 1];
      const targetLop = (sim.lopPoint ?? sim.fitTargetPoint)?.surfacePressure ?? 1000;
      const ratio = last.surfacePressure / Math.max(1, targetLop);
      if (ratio < 0.92) setLiveStopGradeKind('early');
      else if (ratio <= 1.07 && last.fractureLengthM < 0.85) setLiveStopGradeKind('optimal');
      else setLiveStopGradeKind('late');
      return;
    }
    if (!liveBopClosed) return setLiveWarningKey('warnBopOpen');
    if (!liveCementOpen) return setLiveWarningKey('warnCementClosed');
    if (liveBleedOpen) return setLiveWarningKey('warnBleedOpen');
    setLiveWarningKey(null);
    setLiveStopGradeKind(null);
    setLivePumpRunning(true);
  };

  const handleUnitsChange = (units: UnitSystem) => {
    if (units === inputs.units) return;
    const conv = convertInputsUnits(inputs, units);
    setInputs(conv);
    setLivePoints([makeInitialLivePoint(conv, sim.shoeHydrostatic)]);
  };

  const handleReset = () => {
    clearOverrides();
    setIsPlaying(false);
    setCurrentTimeMin(0);
    setCameraPreset('overview');
    setPresetVersion((v) => v + 1);
    resetLivePump();
  };

  const handleJumpTo3D = (preset: CameraPresetId, equipId: string) => {
    setSelectedEquipmentId(equipId);
    setActiveTab('simulate');
    setStageView('3d');
    setCameraPreset(preset);
    setPresetVersion((v) => v + 1);
  };

  const updateNumField = (key: keyof WellInputs, raw: string) => {
    const val = Number(raw);
    if (!Number.isFinite(val)) return;
    setInputs((prev) => ({ ...prev, [key]: val }));
  };

  const u = sim.unitLabels;
  const hasOverrides = bopOverride !== null || pumpOverride !== null || bleedOverride !== null || cementValveOverride !== null;

  const chipClass = (on: boolean, danger?: boolean) =>
    on
      ? danger
        ? 'border-[var(--accent-signal)] bg-[var(--accent-signal-soft)] text-[var(--accent-signal)]'
        : 'border-[var(--accent-safe)] bg-[var(--accent-safe-soft)] text-[var(--accent-safe)]'
      : 'border-[var(--border-hairline)] bg-[var(--surface-inset)] text-[var(--text-muted)]';

  return (
    <div className="min-h-screen flex flex-col">
      {/* Clean Single-Row Petroleum Shell Header */}
      <header
        className="print:hidden sticky top-0 z-30 border-b shadow-sm"
        style={{
          backgroundColor: 'var(--surface-shell)',
          color: 'var(--shell-text)',
          borderColor: 'var(--shell-border)',
        }}
      >
        <div className="mx-auto max-w-[1440px] px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-[4px] border border-white/25 bg-white/10 flex items-center justify-center text-amber-300">
              <Activity className="h-4.5 w-4.5" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-extrabold leading-tight">{t.brandTitle}</h1>
              <p className="text-[11px] leading-snug hidden sm:block" style={{ color: 'var(--shell-muted)' }}>
                {t.brandSub}
              </p>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-1 rounded-[4px] border border-white/15 bg-white/5 p-0.5 text-xs">
            {(
              [
                ['simulate', t.tabs.simulate, Activity],
                ['equipment', t.tabs.equipment, Wrench],
                ['formulas', t.tabs.formulas, BookOpen],
                ['exam', t.tabs.exam, ClipboardCheck],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`lot-btn inline-flex items-center gap-1.5 rounded-[3px] px-2.5 py-1.5 font-semibold ${
                  activeTab === id ? 'bg-white text-[#0F2438]' : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="whitespace-nowrap">{label}</span>
              </button>
            ))}
          </nav>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setTheme((m) => (m === 'dark' ? 'light' : 'dark'))}
              className="lot-btn inline-flex items-center gap-1 rounded-[4px] border border-white/25 bg-white/10 px-2.5 py-1.5 font-semibold text-white hover:bg-white/20"
              aria-label={theme === 'dark' ? t.themeLight : t.themeDark}
              title={theme === 'dark' ? t.themeLight : t.themeDark}
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5 text-amber-300" /> : <Moon className="h-3.5 w-3.5 text-sky-200" />}
              <span className="hidden md:inline">{theme === 'dark' ? t.themeLight : t.themeDark}</span>
            </button>

            <button
              type="button"
              onClick={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
              className="lot-btn inline-flex items-center gap-1 rounded-[4px] border border-white/25 bg-white/10 px-2.5 py-1.5 font-bold text-white hover:bg-white/20"
            >
              <Globe className="h-3.5 w-3.5" />
              <span className="lot-mono">{lang === 'ar' ? 'EN' : 'AR'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowInputsPanel((v) => !v)}
              className={`lot-btn inline-flex items-center gap-1 rounded-[4px] border px-2.5 py-1.5 font-semibold ${
                showInputsPanel ? 'border-white bg-white text-[#0F2438]' : 'border-white/25 bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{t.paramsToggle}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="lot-btn inline-flex items-center gap-1 rounded-[4px] border border-white/25 bg-white/10 px-2.5 py-1.5 font-semibold text-white hover:bg-white/20"
            >
              <Printer className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">{t.printReport}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="print:hidden mx-auto w-full max-w-[1440px] flex-1 px-3 sm:px-5 py-3.5 flex flex-col gap-3.5">
        {simCompute.error && (
          <div className="rounded-[4px] border border-[var(--accent-signal)] bg-[var(--accent-signal-soft)] px-4 py-2 text-xs text-[var(--accent-signal)] flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span className="lot-mono">{simCompute.error}</span>
          </div>
        )}

        {/* Expandable Well Setup & Mode Drawer */}
        {showInputsPanel && (
          <section className="lot-plate p-4 flex flex-col gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border-hairline)] pb-3">
              <div className="inline-flex rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-0.5">
                {(['LOT', 'FIT', 'XLOT'] as TestMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      clearOverrides();
                      setInputs((prev) => ({ ...prev, mode: m }));
                    }}
                    className={`lot-btn rounded-[3px] px-2.5 py-1 lot-mono font-bold ${
                      inputs.mode === m ? 'bg-[var(--accent-signal)] text-white' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <div className="inline-flex rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-0.5">
                {(['API', 'SI'] as UnitSystem[]).map((unit) => (
                  <button
                    key={unit}
                    type="button"
                    onClick={() => handleUnitsChange(unit)}
                    className={`lot-btn rounded-[3px] px-2.5 py-1 lot-mono font-bold ${
                      inputs.units === unit ? 'bg-[var(--accent-cobalt)] text-white' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {unit}
                  </button>
                ))}
              </div>
              <select
                value={inputs.condition}
                onChange={(e) => {
                  clearOverrides();
                  setInputs((prev) => ({ ...prev, condition: e.target.value as TestCondition }));
                }}
                aria-label="Well and cement condition"
                className="lot-inset px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
              >
                <option value="NORMAL">{t.conditions.NORMAL}</option>
                <option value="CEMENT_CHANNEL">{t.conditions.CEMENT_CHANNEL}</option>
                <option value="SURFACE_LEAK">{t.conditions.SURFACE_LEAK}</option>
              </select>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {(
                [
                  ['shoeTvd', `Shoe TVD (${u.depth})`, 10],
                  ['shoeMd', `Shoe MD (${u.depth})`, 10],
                  ['mudWeight', `Test MW (${u.mudWeight})`, inputs.units === 'API' ? 0.1 : 0.02],
                  ['nextSectionMw', `Next MW (${u.mudWeight})`, inputs.units === 'API' ? 0.1 : 0.02],
                  ['ratHoleLength', `Rat-Hole (${u.depth})`, inputs.units === 'API' ? 1 : 0.5],
                  ['pumpRate', `Pump Rate (${u.rate})`, inputs.units === 'API' ? 0.05 : 10],
                ] as const
              ).map(([key, label, stepVal]) => (
                <label key={key} className="flex flex-col gap-1">
                  <span className="text-[var(--text-secondary)] font-semibold">{label}</span>
                  <input
                    type="number"
                    step={stepVal}
                    value={inputs[key]}
                    onChange={(e) => updateNumField(key, e.target.value)}
                    className="lot-inset lot-mono px-2.5 py-1.5 text-[var(--text-primary)]"
                  />
                </label>
              ))}
            </div>
          </section>
        )}

        {/* ================= TAB 1: FOCUSED SIMULATION STUDIO ================= */}
        {activeTab === 'simulate' && (
          <>
            {/* Compact Top Stage Controls & Live Readouts */}
            <div className="lot-plate px-3 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                {/* Mode Toggle */}
                <div className="inline-flex rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setPlayMode('guided');
                      setLivePumpRunning(false);
                    }}
                    className={`lot-btn rounded-[3px] px-2.5 py-1 font-semibold inline-flex items-center gap-1.5 ${
                      playMode === 'guided' ? 'bg-[var(--surface-shell)] text-white' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>{t.modeGuided}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setPlayMode('live_pump');
                      resetLivePump();
                    }}
                    className={`lot-btn rounded-[3px] px-2.5 py-1 font-semibold inline-flex items-center gap-1.5 ${
                      playMode === 'live_pump' ? 'bg-[var(--accent-signal)] text-white' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    <Gauge className="h-3.5 w-3.5" />
                    <span>{t.modeInteractive}</span>
                  </button>
                </div>

                {/* Stage View Switcher: 3D | 2D | Split */}
                <div className="inline-flex rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-0.5 text-xs">
                  {(
                    [
                      ['3d', t.stageViews.view3d],
                      ['2d', t.stageViews.view2d],
                      ['split', t.stageViews.viewSplit],
                    ] as const
                  ).map(([v, label]) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setStageView(v)}
                      className={`lot-btn rounded-[3px] px-2.5 py-1 font-semibold inline-flex items-center gap-1 ${
                        stageView === v ? 'bg-[var(--accent-cobalt)] text-white' : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {v === 'split' && <Layers className="h-3 w-3" />}
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Compact Instrument Telemetry Strip */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <div className="lot-inset px-2.5 py-1">
                  <span className="text-[var(--text-muted)] me-1">{t.telemetry.surfP}:</span>
                  <span className="lot-mono font-bold text-[var(--accent-signal)]">
                    {Math.round(current.surfacePressure)} {u.pressure}
                  </span>
                </div>
                <div className="lot-inset px-2.5 py-1">
                  <span className="text-[var(--text-muted)] me-1">{t.telemetry.shoeP}:</span>
                  <span className="lot-mono font-bold text-[var(--accent-cobalt)]">
                    {Math.round(current.bhpAtShoe)} {u.pressure}
                  </span>
                </div>
                <div className="lot-inset px-2.5 py-1">
                  <span className="text-[var(--text-muted)] me-1">{t.telemetry.emw}:</span>
                  <span className="lot-mono font-bold text-[var(--accent-safe)]">
                    {current.emwAtShoe.toFixed(2)} {u.mudWeight}
                  </span>
                </div>
                <div className="lot-inset px-2.5 py-1">
                  <span className="text-[var(--text-muted)] me-1">{t.telemetry.volPumped}:</span>
                  <span className="lot-mono font-bold text-[var(--text-primary)]">
                    {current.volumePumped.toFixed(2)} {u.volume}
                  </span>
                </div>
              </div>
            </div>

            {/* Primary Studio Grid: Focused Visual Stage + Right Engineering Dock */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-start">
              {/* Stage Area */}
              <div className="xl:col-span-7 flex flex-col gap-3.5">
                {(stageView === '3d' || stageView === 'split') && (
                  <Lot3DViewport
                    sim={sim}
                    current={current}
                    lang={lang}
                    theme={theme}
                    activePreset={cameraPreset}
                    presetVersion={presetVersion}
                    onSelectPreset={(p) => {
                      setCameraPreset(p);
                      setPresetVersion((v) => v + 1);
                    }}
                    onSelectEquipment={(id) => setSelectedEquipmentId(id)}
                  />
                )}
                {(stageView === '2d' || stageView === 'split') && (
                  <Lot2DSchematic
                    sim={sim}
                    current={current}
                    inputs={inputs}
                    lang={lang}
                    theme={theme}
                    selectedEquipmentId={selectedEquipmentId}
                    onSelectEquipment={(id) => setSelectedEquipmentId(id)}
                  />
                )}
              </div>

              {/* Right Dock: Composite SPE Plot + Live Step Storyboard */}
              <div className="xl:col-span-5 flex flex-col gap-3.5">
                <LotRealtimePlot
                  sim={sim}
                  current={current}
                  lang={lang}
                  theme={theme}
                  liveInteractivePoints={playMode === 'live_pump' ? livePoints : undefined}
                  onScrubTime={
                    playMode === 'guided'
                      ? (tm) => {
                          clearOverrides();
                          setIsPlaying(false);
                          setCurrentTimeMin(tm);
                        }
                      : undefined
                  }
                />

                {/* Live Storyboard Card */}
                <div ref={storyCardRef} className="lot-plate p-4 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2 border-b border-[var(--border-hairline)] pb-2.5">
                    <div>
                      <h2 className="text-sm sm:text-base font-bold text-[var(--text-primary)] inline-flex items-baseline gap-2">
                        <span className="lot-mono text-[var(--accent-signal)] text-xs shrink-0">0{activeStep.stepNum}/08</span>
                        <span>{lang === 'ar' ? activeStep.titleAr : activeStep.titleEn}</span>
                      </h2>
                    </div>
                    <span
                      className="rounded-[4px] border px-2 py-0.5 text-[11px] font-bold shrink-0"
                      style={{ borderColor: activeCrew.helmetColor, color: activeCrew.helmetColor }}
                    >
                      {lang === 'ar' ? activeCrew.nameAr : activeCrew.nameEn}
                    </span>
                  </div>

                  {/* Live Equipment Status Chips */}
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                    <span className={`rounded-[3px] border px-2 py-0.5 ${chipClass(current.bitInsideShoe)}`}>
                      {t.statusChips.bitLabel}: {current.bitInsideShoe ? t.statusChips.bitInShoe : t.statusChips.bitDrilling}
                    </span>
                    <span className={`rounded-[3px] border px-2 py-0.5 ${chipClass(current.bopClosed, true)}`}>
                      {t.statusChips.bopLabel}: {current.bopClosed ? t.statusChips.closed : t.statusChips.open}
                    </span>
                    <span className={`rounded-[3px] border px-2 py-0.5 ${chipClass(current.cementValveOpen)}`}>
                      {t.statusChips.cementLabel}: {current.cementValveOpen ? t.statusChips.open : t.statusChips.closed}
                    </span>
                    <span className={`rounded-[3px] border px-2 py-0.5 ${chipClass(current.pumpRunning)}`}>
                      {t.statusChips.pumpLabel}: {current.pumpRunning ? t.statusChips.running : t.statusChips.stopped}
                    </span>
                    <span className={`rounded-[3px] border px-2 py-0.5 ${chipClass(current.bleedValveOpen, true)}`}>
                      {t.statusChips.bleedLabel}: {current.bleedValveOpen ? t.statusChips.open : t.statusChips.closed}
                    </span>
                  </div>

                  <div className="lot-inset p-2.5 text-xs text-[var(--text-primary)] leading-relaxed font-medium">
                    «{lang === 'ar' ? activeStep.speechAr : activeStep.speechEn}»
                  </div>

                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {lang === 'ar' ? activeStep.actionSummaryAr : activeStep.actionSummaryEn}
                  </p>

                  {playMode === 'guided' && hasOverrides && (
                    <button type="button" onClick={clearOverrides} className="self-start text-[11px] font-semibold text-[var(--accent-signal)] underline">
                      {t.returnAuto}
                    </button>
                  )}

                  {playMode === 'guided' ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setBopOverride(!current.bopClosed)}
                        className={`lot-btn rounded-[4px] border px-2 py-1.5 font-semibold ${chipClass(current.bopClosed, true)}`}
                      >
                        {t.crewLabels.drillerBop}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCementValveOverride(!current.cementValveOpen)}
                        className={`lot-btn rounded-[4px] border px-2 py-1.5 font-semibold ${chipClass(current.cementValveOpen)}`}
                      >
                        {t.crewLabels.roughneckCement}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPumpOverride(!current.pumpRunning)}
                        className={`lot-btn rounded-[4px] border px-2 py-1.5 font-semibold ${chipClass(current.pumpRunning)}`}
                      >
                        {t.crewLabels.cementerPump}
                      </button>
                      <button
                        type="button"
                        onClick={() => setBleedOverride(!current.bleedValveOpen)}
                        className={`lot-btn rounded-[4px] border px-2 py-1.5 font-semibold ${chipClass(current.bleedValveOpen, true)}`}
                      >
                        {t.crewLabels.roughneckBleed}
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      <div className="flex flex-wrap gap-1.5 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            setLiveBopClosed((v) => !v);
                            setLiveWarningKey(null);
                          }}
                          className={`lot-btn rounded-[4px] border px-2.5 py-1.5 font-bold ${
                            liveBopClosed ? 'border-[var(--accent-signal)] bg-[var(--accent-signal)] text-white' : 'border-[var(--border-strong)] bg-[var(--surface-inset)]'
                          }`}
                        >
                          {liveBopClosed ? t.livePump.btnOpenBop : t.livePump.btnCloseBop}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setLiveCementOpen((v) => !v);
                            setLiveWarningKey(null);
                          }}
                          className={`lot-btn rounded-[4px] border px-2.5 py-1.5 font-bold ${
                            liveCementOpen ? 'border-[var(--accent-safe)] bg-[var(--accent-safe)] text-white' : 'border-[var(--border-strong)] bg-[var(--surface-inset)]'
                          }`}
                        >
                          {liveCementOpen ? t.livePump.btnCloseCement : t.livePump.btnOpenCement}
                        </button>
                        <button
                          type="button"
                          onClick={handleToggleLivePump}
                          className={`lot-btn inline-flex items-center gap-1 rounded-[4px] border px-3 py-1.5 font-bold text-white ${
                            livePumpRunning ? 'border-red-600 bg-red-600' : 'border-[var(--accent-cobalt)] bg-[var(--accent-cobalt)]'
                          }`}
                        >
                          {livePumpRunning ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                          <span>{livePumpRunning ? t.livePump.btnStopPump : t.livePump.btnStartPump}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (livePumpRunning) setLivePumpRunning(false);
                            setLiveBleedOpen((v) => !v);
                            setLiveWarningKey(null);
                          }}
                          className={`lot-btn rounded-[4px] border px-2.5 py-1.5 font-bold ${
                            liveBleedOpen ? 'border-[var(--accent-caution)] bg-[var(--accent-caution)] text-white' : 'border-[var(--border-strong)] bg-[var(--surface-inset)]'
                          }`}
                        >
                          {liveBleedOpen ? t.livePump.btnCloseBleed : t.livePump.btnOpenBleed}
                        </button>
                      </div>
                      {liveWarningKey && (
                        <div className="rounded-[4px] border border-[var(--accent-signal)] bg-[var(--accent-signal-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--accent-signal)]">
                          {t.livePump[liveWarningKey]}
                        </div>
                      )}
                      {liveStopGradeKind && (
                        <div
                          className={`rounded-[4px] border px-2.5 py-1.5 text-xs font-semibold ${
                            liveStopGradeKind === 'optimal'
                              ? 'border-[var(--accent-safe)] bg-[var(--accent-safe-soft)] text-[var(--accent-safe)]'
                              : 'border-[var(--accent-caution)] bg-[var(--accent-caution-soft)] text-[var(--accent-caution)]'
                          }`}
                        >
                          {liveStopGradeKind === 'optimal'
                            ? t.livePump.gradeOptimal
                            : liveStopGradeKind === 'early'
                              ? t.livePump.gradeEarly
                              : t.livePump.gradeLate}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Bottom Interactive Timeline Bar */}
            {playMode === 'guided' && (
              <section className="lot-plate p-3 flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => jumpToStep(activeStepIndex - 1)}
                      disabled={activeStepIndex === 0}
                      className="lot-btn rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-1.5 disabled:opacity-35"
                      aria-label={t.prevStep}
                    >
                      {lang === 'ar' ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        clearOverrides();
                        if (currentTimeMin >= sim.totalTimeMin - 0.05) setCurrentTimeMin(0);
                        setIsPlaying((p) => !p);
                      }}
                      className="lot-btn inline-flex items-center gap-1.5 rounded-[4px] bg-[var(--surface-shell)] px-3.5 py-1.5 text-xs font-bold text-white"
                    >
                      {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      <span>{isPlaying ? t.pause : t.playAll}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => jumpToStep(activeStepIndex + 1)}
                      disabled={activeStepIndex === OPERATIONAL_STEPS.length - 1}
                      className="lot-btn rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-1.5 disabled:opacity-35"
                      aria-label={t.nextStep}
                    >
                      {lang === 'ar' ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={handleReset}
                      className="lot-btn rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-1.5 text-[var(--text-secondary)]"
                      aria-label={t.reset}
                    >
                      <RotateCcw className="h-4 w-4" />
                    </button>
                    <select
                      value={speed}
                      onChange={(e) => setSpeed(Number(e.target.value))}
                      aria-label={t.speedLabel}
                      className="lot-mono rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] px-2 py-1 text-xs"
                    >
                      <option value={0.75}>0.75×</option>
                      <option value={1.5}>1.5×</option>
                      <option value={3}>3×</option>
                    </select>
                  </div>

                  <input
                    type="range"
                    min={0}
                    max={sim.totalTimeMin}
                    step={0.05}
                    value={currentTimeMin}
                    onChange={(e) => {
                      clearOverrides();
                      setIsPlaying(false);
                      setCurrentTimeMin(Number(e.target.value));
                    }}
                    aria-label={t.timelineLabel}
                    className="flex-1 min-w-[160px] accent-[#F97316] cursor-pointer"
                  />

                  <span className="lot-mono text-xs text-[var(--text-secondary)]">
                    {current.tMin.toFixed(1)} / {sim.totalTimeMin.toFixed(0)} min
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1.5 text-[11px]">
                  {OPERATIONAL_STEPS.map((st, idx) => {
                    const isAct = idx === activeStepIndex;
                    const done = idx < activeStepIndex;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => jumpToStep(idx)}
                        className={`lot-btn text-start rounded-[4px] border px-2 py-1.5 leading-snug ${
                          isAct
                            ? 'border-[var(--accent-signal)] bg-[var(--accent-signal-soft)] text-[var(--accent-signal)] font-bold'
                            : done
                              ? 'border-[var(--accent-safe)]/45 bg-[var(--accent-safe-soft)] text-[var(--accent-safe)]'
                              : 'border-[var(--border-hairline)] bg-[var(--surface-inset)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <span className="lot-mono text-[10px] opacity-80 block">0{st.stepNum}</span>
                        <span className="line-clamp-1">{lang === 'ar' ? st.titleAr : st.titleEn}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}
          </>
        )}

        {activeTab === 'equipment' && (
          <EquipmentInspector
            selectedId={selectedEquipmentId}
            lang={lang}
            onSelect={(id) => setSelectedEquipmentId(id)}
            onJumpTo3D={handleJumpTo3D}
          />
        )}

        {activeTab === 'formulas' && <FormulasAndSources sim={sim} inputs={inputs} lang={lang} />}

        {activeTab === 'exam' && <DiagnosticExam units={inputs.units} lang={lang} theme={theme} />}
      </main>

      <PrintableReport sim={sim} inputs={inputs} lang={lang} />
    </div>
  );
}
