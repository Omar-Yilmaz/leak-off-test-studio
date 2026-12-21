import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BookOpen,
  Box,
  ClipboardCheck,
  Layers,
  Moon,
  Printer,
  SlidersHorizontal,
  Sun,
  TrendingUp,
  Wrench,
  X,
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
import type { CameraPresetId } from './data/lotKnowledge';
import { UI_COPY, type Lang } from './data/i18n';
import { Lot3DStage, type ThemeMode } from './scene/Lot3DStage';
import { PrintableReport } from './components/PrintableReport';

const Lot2DLab = lazy(() => import('./components/Lot2DLab').then((m) => ({ default: m.Lot2DLab })));
const LotPlotLab = lazy(() => import('./components/LotPlotLab').then((m) => ({ default: m.LotPlotLab })));
const EquipmentInspector = lazy(() =>
  import('./components/EquipmentInspector').then((m) => ({ default: m.EquipmentInspector }))
);
const FormulasAndSources = lazy(() =>
  import('./components/FormulasAndSources').then((m) => ({ default: m.FormulasAndSources }))
);
const DiagnosticExam = lazy(() => import('./components/DiagnosticExam').then((m) => ({ default: m.DiagnosticExam })));

type WorkspaceId = 'stage3d' | 'lab2d' | 'plot' | 'equipment' | 'study';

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
  const [workspace, setWorkspace] = useState<WorkspaceId>('stage3d');
  const [studyTab, setStudyTab] = useState<'formulas' | 'exam'>('formulas');
  const [inputs, setInputs] = useState<WellInputs>(() => defaultInputs('API', 'LOT'));
  const [showSetup, setShowSetup] = useState(false);
  const [selectedEquipmentId, setSelectedEquipmentId] = useState<string | null>('open_hole_rathole');

  // Independent playback states per visual lab (each has its own timeline, play, and 0.25x..2x speed)
  const [t3d, setT3d] = useState(0);
  const [play3d, setPlay3d] = useState(false);
  const [speed3d, setSpeed3d] = useState(0.5);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('overview');
  const [presetVersion, setPresetVersion] = useState(0);

  const [t2d, setT2d] = useState(0);
  const [play2d, setPlay2d] = useState(false);
  const [speed2d, setSpeed2d] = useState(0.5);

  const [tPlot, setTPlot] = useState(0);
  const [playPlot, setPlayPlot] = useState(false);
  const [speedPlot, setSpeedPlot] = useState(0.5);
  const [livePumpMode, setLivePumpMode] = useState(false);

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

  const [livePoints, setLivePoints] = useState<CurvePoint[]>(() => [makeInitialLivePoint(inputs, sim.shoeHydrostatic)]);
  const [liveBopClosed, setLiveBopClosed] = useState(false);
  const [liveCementOpen, setLiveCementOpen] = useState(false);
  const [liveBleedOpen, setLiveBleedOpen] = useState(false);
  const [livePumpRunning, setLivePumpRunning] = useState(false);
  const [liveWarningKey, setLiveWarningKey] = useState<'warnBopOpen' | 'warnCementClosed' | 'warnBleedOpen' | null>(null);
  const [liveGradeKind, setLiveGradeKind] = useState<'early' | 'optimal' | 'late' | null>(null);
  const [swUpdateFn, setSwUpdateFn] = useState<((reloadPage?: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    const onSwUpdate = (ev: Event) => {
      const fn = (ev as CustomEvent<{ updateSW?: (reloadPage?: boolean) => Promise<void> }>).detail?.updateSW;
      if (fn) setSwUpdateFn(() => fn);
    };
    window.addEventListener('lot-sw-update', onSwUpdate);
    return () => window.removeEventListener('lot-sw-update', onSwUpdate);
  }, []);

  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    document.title = lang === 'ar' ? 'استوديو اختبار التسرب | LOT Studio' : 'Leak-Off Test Studio';
  }, [lang]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const useIndependentTimer = (
    active: boolean,
    spd: number,
    setTime: React.Dispatch<React.SetStateAction<number>>,
    setPlay: React.Dispatch<React.SetStateAction<boolean>>
  ) => {
    useEffect(() => {
      if (!active) return;
      let last = performance.now();
      let raf = 0;
      const tick = (now: number) => {
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        setTime((prev) => {
          const next = prev + dt * 1.45 * spd;
          if (next >= sim.totalTimeMin) {
            setPlay(false);
            return sim.totalTimeMin;
          }
          return next;
        });
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(raf);
    }, [active, spd, sim.totalTimeMin, setTime, setPlay]);
  };

  useIndependentTimer(play3d && workspace === 'stage3d', speed3d, setT3d, setPlay3d);
  useIndependentTimer(play2d && workspace === 'lab2d', speed2d, setT2d, setPlay2d);
  useIndependentTimer(playPlot && workspace === 'plot' && !livePumpMode, speedPlot, setTPlot, setPlayPlot);

  // Live Pump-It-Yourself physics ticker inside Plot Lab
  useEffect(() => {
    if (!livePumpMode || workspace !== 'plot') return;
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
            if (inputs.mode === 'FIT' && inputs.condition === 'NORMAL') nextP = Math.min(targetLop * 1.02, pRef);
            else {
              nextP = targetLop * (1 + 0.06 * (1 - Math.exp(-3.0 * excess)) - 0.03 * excess * excess);
              nextFrac = Math.min(3.5, Math.max(0.15, excess * 2.4));
            }
            phaseId = '06_LEAK_OFF_EVENT';
          }
        } else if (liveBleedOpen && last.surfacePressure > 0) {
          const drop = Math.max(targetLop * 0.09, last.surfacePressure * 0.14);
          nextP = Math.max(0, last.surfacePressure - drop);
          const bleedShare = inputs.condition === 'SURFACE_LEAK' ? 0.25 : inputs.condition === 'CEMENT_CHANNEL' ? 0.55 : inputs.mode === 'FIT' ? 0.98 : 0.85;
          nextBled = Math.min(nextV * bleedShare, nextBled + (drop / Math.max(50, sim.linearSlope)) * bleedShare);
          phaseId = '08_BLEED_OFF_OPEN';
        } else if (!livePumpRunning && !liveBleedOpen && last.surfacePressure > 0) {
          // Physical invariant: during shut-in, pressure can ONLY hold steady or decay — NEVER rise above last reading!
          const rawFloor =
            inputs.condition === 'SURFACE_LEAK'
              ? 0.15 * last.surfacePressure
              : inputs.condition === 'CEMENT_CHANNEL'
                ? Math.min(last.surfacePressure * 0.72, 0.6 * targetLop)
                : inputs.mode === 'FIT'
                  ? last.surfacePressure * 0.999
                  : last.surfacePressure * 0.93;
          const floor = Math.min(last.surfacePressure, rawFloor);
          nextP = Math.max(0, floor + (last.surfacePressure - floor) * 0.94);
          phaseId = '07_SHUT_IN_HOLD';
        } else return prev;

        return [
          ...prev.slice(-220),
          {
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
          },
        ];
      });
    }, 180);
    return () => window.clearInterval(timer);
  }, [livePumpMode, workspace, livePumpRunning, liveBleedOpen, liveBopClosed, liveCementOpen, inputs, sim, livePoints.length]);

  const cur3d = useMemo(() => sampleSimulationAtTime(sim, Math.min(sim.totalTimeMin, t3d)), [sim, t3d]);
  const cur2d = useMemo(() => sampleSimulationAtTime(sim, Math.min(sim.totalTimeMin, t2d)), [sim, t2d]);
  const curPlot = useMemo(() => (livePumpMode ? livePoints[livePoints.length - 1] : sampleSimulationAtTime(sim, Math.min(sim.totalTimeMin, tPlot))), [livePumpMode, livePoints, sim, tPlot]);

  const resetLive = () => {
    setLivePoints([makeInitialLivePoint(inputs, sim.shoeHydrostatic)]);
    setLiveBopClosed(false);
    setLiveCementOpen(false);
    setLiveBleedOpen(false);
    setLivePumpRunning(false);
    setLiveWarningKey(null);
    setLiveGradeKind(null);
  };

  const handleLivePumpToggle = () => {
    if (livePumpRunning) {
      setLivePumpRunning(false);
      setLiveWarningKey(null);
      const last = livePoints[livePoints.length - 1];
      const targetLop = (sim.lopPoint ?? sim.fitTargetPoint)?.surfacePressure ?? 1000;
      const ratio = last.surfacePressure / Math.max(1, targetLop);
      if (ratio < 0.92) setLiveGradeKind('early');
      else if (ratio <= 1.07 && last.fractureLengthM < 0.85) setLiveGradeKind('optimal');
      else setLiveGradeKind('late');
      return;
    }
    if (!liveBopClosed) return setLiveWarningKey('warnBopOpen');
    if (!liveCementOpen) return setLiveWarningKey('warnCementClosed');
    if (liveBleedOpen) return setLiveWarningKey('warnBleedOpen');
    setLiveWarningKey(null);
    setLiveGradeKind(null);
    setLivePumpRunning(true);
  };

  const navItems: Array<{ id: WorkspaceId; labelAr: string; labelEn: string; Icon: React.ElementType }> = [
    { id: 'stage3d', labelAr: 'المسرح 3D', labelEn: '3D Stage', Icon: Box },
    { id: 'lab2d', labelAr: 'المقطع 2D', labelEn: '2D Lab', Icon: Layers },
    { id: 'plot', labelAr: 'المنحنى', labelEn: 'Plot Lab', Icon: TrendingUp },
    { id: 'equipment', labelAr: 'المعدات', labelEn: 'Hardware', Icon: Wrench },
    { id: 'study', labelAr: 'المعادلات', labelEn: 'Study & Exam', Icon: BookOpen },
  ];

  const activeNavTitle = navItems.find((n) => n.id === workspace)!;
  const u = sim.unitLabels;

  const updateNumField = (key: keyof WellInputs, raw: string) => {
    const val = Number(raw);
    if (!Number.isFinite(val)) return;
    setInputs((prev) => ({ ...prev, [key]: val }));
  };

  const jumpStep = (idx: number, setT: React.Dispatch<React.SetStateAction<number>>, setP: React.Dispatch<React.SetStateAction<boolean>>) => {
    const clamped = Math.max(0, Math.min(sim.phaseWindows.length - 1, idx));
    const win = sim.phaseWindows[clamped];
    setP(false);
    setT(clamped === 4 || clamped === 5 ? win.startMin + (win.endMin - win.startMin) * 0.72 : win.startMin + (win.endMin - win.startMin) * 0.45);
  };

  return (
    <div className="min-h-screen md:h-screen md:overflow-hidden flex flex-col bg-[var(--surface-canvas)] text-[var(--text-primary)]">
      {/* Stitch v4.0 Top Precision Command Ribbon (52px) */}
      <header className="print:hidden min-h-[52px] pt-[env(safe-area-inset-top)] shrink-0 px-3 sm:px-4 border-b border-[var(--border-hairline)] bg-[var(--surface-shell)] flex items-center justify-between gap-2 z-30">
        {/* Start: Brand Mark + Compact Well Tag */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-7 w-7 rounded-[5px] bg-[var(--accent-teal-soft)] border border-[var(--accent-teal)]/40 flex items-center justify-center text-[var(--accent-teal)] shrink-0">
            <Activity className="h-4 w-4" />
          </div>
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="text-[13px] font-semibold tracking-tight text-[var(--text-primary)] truncate">
              <span className="hidden sm:inline">{t.brandTitle}</span>
              <span className="sm:hidden text-[var(--accent-teal)]">{lang === 'ar' ? activeNavTitle.labelAr : activeNavTitle.labelEn}</span>
            </h1>
            <span className="hidden xl:inline-flex font-mono-num text-[11px] rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] px-2 py-0.5 text-[var(--text-muted)] whitespace-nowrap">
              {inputs.mode} · {inputs.shoeTvd.toLocaleString()} {u.depth}
            </span>
          </div>
        </div>

        {/* Center: Desktop Segmented 5-Lab Switcher (shows at md: >= 768px so medium windows never wrap into mobile dock) */}
        <nav
          aria-label="Primary workspaces"
          className="hidden md:inline-flex items-center rounded-[6px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-0.5 gap-0.5"
        >
          {navItems.map(({ id, labelAr, labelEn, Icon }) => {
            const active = workspace === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setWorkspace(id)}
                className={`lot-btn inline-flex items-center gap-1.5 rounded-[5px] px-3 py-1.5 text-[12px] font-semibold whitespace-nowrap ${
                  active
                    ? 'bg-[var(--accent-teal)] text-[var(--accent-teal-contrast)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-plate)]/60'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{lang === 'ar' ? labelAr : labelEn}</span>
              </button>
            );
          })}
        </nav>

        {/* End: Compact Utilities (Theme, Language, Well Setup, A4 Print) */}
        <div className="flex items-center gap-1.5 text-[12px] shrink-0">
          <button
            type="button"
            onClick={() => setTheme((m) => (m === 'dark' ? 'light' : 'dark'))}
            className="lot-btn h-8 w-8 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            aria-label="Toggle day or night theme"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5 text-[#F59E0B]" /> : <Moon className="h-3.5 w-3.5 text-[#0D7377]" />}
          </button>
          <button
            type="button"
            onClick={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
            className="lot-btn h-8 px-2 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] font-mono-num text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            aria-label="Toggle Arabic or English"
          >
            {lang === 'ar' ? 'EN' : 'AR'}
          </button>
          <button
            type="button"
            onClick={() => setShowSetup((v) => !v)}
            className={`lot-btn h-8 inline-flex items-center gap-1.5 rounded-[5px] border px-2.5 font-semibold ${
              showSetup
                ? 'border-[var(--accent-teal)] bg-[var(--accent-teal)] text-[var(--accent-teal-contrast)]'
                : 'border-[var(--border-hairline)] bg-[var(--surface-inset)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t.paramsToggle}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="lot-btn h-8 hidden sm:inline-flex items-center gap-1.5 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] px-2.5 font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <Printer className="h-3.5 w-3.5" />
            <span className="hidden md:inline">{t.printReport}</span>
          </button>
        </div>
      </header>

      {/* Slide-Over Well Setup Drawer (Overlay, doesn't crush viewport) */}
      {showSetup && (
        <div className="print:hidden fixed inset-0 z-40 flex justify-end bg-black/40 backdrop-blur-[2px]" onClick={() => setShowSetup(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="h-full w-full max-w-sm border-s border-[var(--border-strong)] bg-[var(--surface-plate)] p-4 flex flex-col gap-4 overflow-y-auto text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
              <span className="text-sm font-semibold text-[var(--text-primary)]">{t.paramsToggle}</span>
              <button
                type="button"
                onClick={() => setShowSetup(false)}
                className="rounded-[5px] border border-[var(--border-hairline)] p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                aria-label="Close setup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">{lang === 'ar' ? 'نوع الاختبار' : 'Test Mode'}</span>
              <div className="grid grid-cols-3 gap-1 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-1">
                {(['LOT', 'FIT', 'XLOT'] as TestMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setInputs((p) => ({ ...p, mode: m }))}
                    className={`lot-btn rounded-[4px] py-1.5 font-mono-num font-semibold ${
                      inputs.mode === m ? 'bg-[var(--accent-teal)] text-[var(--accent-teal-contrast)]' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">{lang === 'ar' ? 'نظام الوحدات' : 'Unit System'}</span>
              <div className="grid grid-cols-2 gap-1 rounded-[5px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-1">
                {(['API', 'SI'] as UnitSystem[]).map((unit) => (
                  <button
                    key={unit}
                    type="button"
                    onClick={() => {
                      if (unit !== inputs.units) setInputs((p) => convertInputsUnits(p, unit));
                    }}
                    className={`lot-btn rounded-[4px] py-1.5 font-mono-num font-semibold ${
                      inputs.units === unit ? 'bg-[var(--accent-teal)] text-[var(--accent-teal-contrast)]' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {unit}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">{lang === 'ar' ? 'حالة البئر والإسمنت' : 'Well Condition'}</span>
              <select
                value={inputs.condition}
                onChange={(e) => setInputs((p) => ({ ...p, condition: e.target.value as TestCondition }))}
                className="lot-inset px-3 py-2 text-xs text-[var(--text-primary)]"
              >
                <option value="NORMAL">{t.conditions.NORMAL}</option>
                <option value="CEMENT_CHANNEL">{t.conditions.CEMENT_CHANNEL}</option>
                <option value="SURFACE_LEAK">{t.conditions.SURFACE_LEAK}</option>
              </select>
            </label>

            <div className="grid grid-cols-2 gap-3">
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
                  <span className="text-[var(--text-secondary)] font-medium">{label}</span>
                  <input
                    type="number"
                    step={stepVal}
                    value={inputs[key]}
                    onChange={(e) => updateNumField(key, e.target.value)}
                    className="lot-inset font-mono-num px-2.5 py-1.5 text-[var(--text-primary)]"
                  />
                </label>
              ))}
            </div>

            {simCompute.error && <div className="rounded-[5px] border border-[var(--accent-alarm)] bg-[var(--accent-alarm-soft)] p-2 text-[var(--accent-alarm)] font-mono-num">{simCompute.error}</div>}
          </div>
        </div>
      )}

      {/* Unobstructed Full-Viewport Active Lab */}
      <main className="print:hidden flex-1 min-h-0 relative pb-16 md:pb-0">
        {workspace === 'stage3d' && (
          <div className="h-[calc(100dvh-110px)] md:h-full w-full">
            <Lot3DStage
              sim={sim}
              current={cur3d}
              lang={lang}
              theme={theme}
              activePreset={cameraPreset}
              presetVersion={presetVersion}
              isPlaying={play3d}
              speed={speed3d}
              onTogglePlay={() => {
                if (t3d >= sim.totalTimeMin - 0.05) setT3d(0);
                setPlay3d((p) => !p);
              }}
              onChangeSpeed={setSpeed3d}
              onJumpStep={(i) => jumpStep(i, setT3d, setPlay3d)}
              onScrubTime={(tm) => {
                setPlay3d(false);
                setT3d(tm);
              }}
              onReset={() => {
                setPlay3d(false);
                setT3d(0);
                setCameraPreset('overview');
                setPresetVersion((v) => v + 1);
              }}
              onSelectPreset={(p) => {
                setCameraPreset(p);
                setPresetVersion((v) => v + 1);
              }}
              onSelectEquipment={(id) => setSelectedEquipmentId(id)}
            />
          </div>
        )}

        {workspace === 'lab2d' && (
          <div className="h-[calc(100dvh-110px)] md:h-full w-full">
            <Suspense
              fallback={
                <div className="flex h-full items-center justify-center text-xs font-semibold text-[var(--text-muted)]">
                  {lang === 'ar' ? 'جاري فتح المقطع ثنائي الأبعاد...' : 'Loading 2D Lab...'}
                </div>
              }
            >
              <Lot2DLab
              sim={sim}
              current={cur2d}
              inputs={inputs}
              lang={lang}
              theme={theme}
              isPlaying={play2d}
              speed={speed2d}
              onTogglePlay={() => {
                if (t2d >= sim.totalTimeMin - 0.05) setT2d(0);
                setPlay2d((p) => !p);
              }}
              onChangeSpeed={setSpeed2d}
              onJumpStep={(i) => jumpStep(i, setT2d, setPlay2d)}
              onScrubTime={(tm) => {
                setPlay2d(false);
                setT2d(tm);
              }}
              onReset={() => {
                setPlay2d(false);
                setT2d(0);
              }}
              onSelectEquipment={(id) => setSelectedEquipmentId(id)}
            />
            </Suspense>
          </div>
        )}

        {workspace === 'plot' && (
          <div className="h-[calc(100dvh-110px)] md:h-full w-full">
            <Suspense
              fallback={
                <div className="flex h-full items-center justify-center text-xs font-semibold text-[var(--text-muted)]">
                  {lang === 'ar' ? 'جاري فتح مختبر المنحنى...' : 'Loading Plot Lab...'}
                </div>
              }
            >
              <LotPlotLab
              sim={sim}
              current={curPlot}
              inputs={inputs}
              lang={lang}
              theme={theme}
              isPlaying={playPlot}
              speed={speedPlot}
              liveMode={livePumpMode}
              livePoints={livePoints}
              liveBopClosed={liveBopClosed}
              liveCementOpen={liveCementOpen}
              livePumpRunning={livePumpRunning}
              liveBleedOpen={liveBleedOpen}
              liveWarning={liveWarningKey ? t.livePump[liveWarningKey] : null}
              liveGrade={
                liveGradeKind
                  ? {
                      kind: liveGradeKind,
                      text: liveGradeKind === 'optimal' ? t.livePump.gradeOptimal : liveGradeKind === 'early' ? t.livePump.gradeEarly : t.livePump.gradeLate,
                    }
                  : null
              }
              onToggleMode={(live) => {
                setPlayPlot(false);
                setLivePumpMode(live);
                if (live) resetLive();
              }}
              onTogglePlay={() => {
                if (tPlot >= sim.totalTimeMin - 0.05) setTPlot(0);
                setPlayPlot((p) => !p);
              }}
              onChangeSpeed={setSpeedPlot}
              onScrubTime={(tm) => {
                setPlayPlot(false);
                setTPlot(tm);
              }}
              onReset={() => {
                if (livePumpMode) resetLive();
                else {
                  setPlayPlot(false);
                  setTPlot(0);
                }
              }}
              onLiveBop={() => {
                setLiveBopClosed((v) => !v);
                setLiveWarningKey(null);
              }}
              onLiveCement={() => {
                setLiveCementOpen((v) => !v);
                setLiveWarningKey(null);
              }}
              onLivePump={handleLivePumpToggle}
              onLiveBleed={() => {
                if (livePumpRunning) setLivePumpRunning(false);
                setLiveBleedOpen((v) => !v);
                setLiveWarningKey(null);
              }}
            />
            </Suspense>
          </div>
        )}

        {workspace === 'equipment' && (
          <div className="h-full overflow-y-auto p-3 sm:p-5">
            <div className="mx-auto max-w-[1360px]">
              <Suspense
                fallback={
                  <div className="flex h-48 items-center justify-center text-xs font-semibold text-[var(--text-muted)]">
                    {lang === 'ar' ? 'جاري تحميل المعدات...' : 'Loading Hardware Inspector...'}
                  </div>
                }
              >
                <EquipmentInspector
                selectedId={selectedEquipmentId}
                lang={lang}
                onSelect={(id) => setSelectedEquipmentId(id)}
                onJumpTo3D={(preset, equipId) => {
                  setSelectedEquipmentId(equipId);
                  setWorkspace('stage3d');
                  setCameraPreset(preset);
                  setPresetVersion((v) => v + 1);
                }}
              />
              </Suspense>
            </div>
          </div>
        )}

        {workspace === 'study' && (
          <div className="h-full overflow-y-auto p-3 sm:p-5">
            <div className="mx-auto max-w-[1360px] flex flex-col gap-4">
              <div className="inline-flex self-start rounded-[6px] border border-[var(--border-hairline)] bg-[var(--surface-plate)] p-1 text-xs gap-1">
                <button
                  type="button"
                  onClick={() => setStudyTab('formulas')}
                  className={`lot-btn inline-flex items-center gap-1.5 rounded-[5px] px-3 py-1.5 font-semibold ${
                    studyTab === 'formulas' ? 'bg-[var(--accent-teal)] text-[var(--accent-teal-contrast)]' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>{t.tabs.formulas}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStudyTab('exam')}
                  className={`lot-btn inline-flex items-center gap-1.5 rounded-[5px] px-3 py-1.5 font-semibold ${
                    studyTab === 'exam' ? 'bg-[var(--accent-teal)] text-[var(--accent-teal-contrast)]' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  <span>{t.tabs.exam}</span>
                </button>
              </div>

              <Suspense
                fallback={
                  <div className="flex h-48 items-center justify-center text-xs font-semibold text-[var(--text-muted)]">
                    {lang === 'ar' ? 'جاري تحميل المحتوى...' : 'Loading Study Lab...'}
                  </div>
                }
              >
                {studyTab === 'formulas' ? (
                  <FormulasAndSources sim={sim} inputs={inputs} lang={lang} />
                ) : (
                  <DiagnosticExam units={inputs.units} lang={lang} theme={theme} />
                )}
              </Suspense>
            </div>
          </div>
        )}
      </main>

      {/* Mobile Sticky Bottom 5-Tab Dock */}
      <nav className="print:hidden md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--border-hairline)] bg-[var(--surface-shell)] grid grid-cols-5 px-1 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]">
        {navItems.map(({ id, labelAr, labelEn, Icon }) => {
          const active = workspace === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setWorkspace(id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-[5px] text-[10px] font-semibold min-h-[44px] ${
                active ? 'bg-[var(--accent-teal)] text-[var(--accent-teal-contrast)]' : 'text-[var(--text-secondary)]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate max-w-full">{lang === 'ar' ? labelAr : labelEn}</span>
            </button>
          );
        })}
      </nav>

      {swUpdateFn && (
        <div className="print:hidden fixed bottom-20 md:bottom-4 end-3 z-50 glass-hud rounded-[8px] px-3 py-2 flex items-center gap-3 text-xs border border-[var(--accent-teal)]/60">
          <span className="font-medium text-[var(--text-primary)]">
            {lang === 'ar' ? 'يتوفر تحديث جديد للتطبيق' : 'App update available'}
          </span>
          <button
            type="button"
            onClick={() => swUpdateFn(true)}
            className="rounded-[4px] bg-[var(--accent-teal)] px-2.5 py-1 font-semibold text-[var(--accent-teal-contrast)]"
          >
            {lang === 'ar' ? 'تحديث' : 'Reload'}
          </button>
        </div>
      )}

      <PrintableReport sim={sim} inputs={inputs} lang={lang} />
    </div>
  );
}
