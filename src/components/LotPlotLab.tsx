import React, { useMemo, useState } from 'react';
import { Gauge, Pause, Play, RotateCcw, Square } from 'lucide-react';
import {
  simulateTestCurve,
  type CurvePoint,
  type LotSimulationResult,
  type WellInputs,
} from '../engine/lotPhysics';
import type { Lang } from '../data/i18n';
import type { ThemeMode } from '../scene/Lot3DStage';

interface LotPlotLabProps {
  sim: LotSimulationResult;
  current: CurvePoint;
  inputs: WellInputs;
  lang: Lang;
  theme: ThemeMode;
  isPlaying: boolean;
  speed: number;
  liveMode: boolean;
  livePoints: CurvePoint[];
  liveBopClosed: boolean;
  liveCementOpen: boolean;
  livePumpRunning: boolean;
  liveBleedOpen: boolean;
  liveWarning: string | null;
  liveGrade: { kind: 'early' | 'optimal' | 'late'; text: string } | null;
  onToggleMode: (live: boolean) => void;
  onTogglePlay: () => void;
  onChangeSpeed: (s: number) => void;
  onScrubTime: (tMin: number) => void;
  onReset: () => void;
  onLiveBop: () => void;
  onLiveCement: () => void;
  onLivePump: () => void;
  onLiveBleed: () => void;
}

type OverlayId = 'FIT' | 'XLOT' | 'CEMENT_CHANNEL' | 'SURFACE_LEAK';

export const LotPlotLab: React.FC<LotPlotLabProps> = ({
  sim,
  current,
  inputs,
  lang,
  theme,
  isPlaying,
  speed,
  liveMode,
  livePoints,
  liveBopClosed,
  liveCementOpen,
  livePumpRunning,
  liveBleedOpen,
  liveWarning,
  liveGrade,
  onToggleMode,
  onTogglePlay,
  onChangeSpeed,
  onScrubTime,
  onReset,
  onLiveBop,
  onLiveCement,
  onLivePump,
  onLiveBleed,
}) => {
  const [overlays, setOverlays] = useState<Record<OverlayId, boolean>>({
    FIT: false,
    XLOT: false,
    CEMENT_CHANNEL: false,
    SURFACE_LEAK: false,
  });
  const [hoverPt, setHoverPt] = useState<CurvePoint | null>(null);

  const dark = theme === 'dark';
  const u = sim.unitLabels;
  const activePoints = liveMode ? livePoints : sim.points;

  // Compute comparison overlay curves on demand
  const overlaySims = useMemo(() => {
    const map: Array<{ id: OverlayId; label: string; color: string; res: LotSimulationResult }> = [];
    if (overlays.FIT) {
      map.push({
        id: 'FIT',
        label: 'FIT (Proof)',
        color: dark ? '#34D399' : '#0F7A4D',
        res: simulateTestCurve({ ...inputs, mode: 'FIT', condition: 'NORMAL' }),
      });
    }
    if (overlays.XLOT) {
      map.push({
        id: 'XLOT',
        label: 'XLOT (Breakdown)',
        color: '#A855F7',
        res: simulateTestCurve({ ...inputs, mode: 'XLOT', condition: 'NORMAL' }),
      });
    }
    if (overlays.CEMENT_CHANNEL) {
      map.push({
        id: 'CEMENT_CHANNEL',
        label: lang === 'ar' ? 'قناة إسمنت' : 'Cement Channel',
        color: '#EAB308',
        res: simulateTestCurve({ ...inputs, mode: 'LOT', condition: 'CEMENT_CHANNEL' }),
      });
    }
    if (overlays.SURFACE_LEAK) {
      map.push({
        id: 'SURFACE_LEAK',
        label: lang === 'ar' ? 'تسرب سطحي' : 'Surface Leak',
        color: '#EF4444',
        res: simulateTestCurve({ ...inputs, mode: 'LOT', condition: 'SURFACE_LEAK' }),
      });
    }
    return map;
  }, [overlays, inputs, dark, lang]);

  const W = 1120;
  const H = 500;
  const pad = { top: 36, right: 32, bottom: 58, left: 78 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;
  const splitX = pad.left + innerW * 0.64;

  const pumpEndTime = useMemo(() => {
    const win = sim.phaseWindows.find((w) => w.id === '06_LEAK_OFF_EVENT');
    return win ? win.endMin : sim.totalTimeMin * 0.55;
  }, [sim.phaseWindows, sim.totalTimeMin]);

  const liveShutStart = useMemo(() => {
    if (!liveMode) return pumpEndTime;
    const lastPump = [...livePoints].reverse().find((p) => p.phaseId !== '07_SHUT_IN_HOLD' && p.phaseId !== '08_BLEED_OFF_OPEN');
    return lastPump ? lastPump.tMin : pumpEndTime;
  }, [liveMode, livePoints, pumpEndTime]);

  const { maxV, maxShutT, maxY } = useMemo(() => {
    const allSims = [sim, ...overlaySims.map((o) => o.res)];
    const liveVolMax = livePoints.reduce((m, p) => Math.max(m, p.volumePumped), 0);
    const liveShutSpan = liveMode
      ? Math.max(4, (livePoints[livePoints.length - 1]?.tMin ?? 0) - liveShutStart)
      : Math.max(6, sim.totalTimeMin - pumpEndTime);
    const mv = liveMode
      ? Math.max(0.6, liveVolMax > 0.1 ? liveVolMax * 1.04 : sim.maxVolumePumped * 1.12)
      : Math.max(
          0.6,
          ...allSims.map((s) => s.maxVolumePumped * 1.12),
          activePoints.reduce((m, p) => Math.max(m, p.volumePumped), 0) * 1.1
        );
    const my = Math.max(
      150,
      ...allSims.map((s) => s.maxSurfacePressure * 1.2),
      activePoints.reduce((m, p) => Math.max(m, p.surfacePressure), 0) * 1.18
    );
    return { maxV: mv, maxShutT: liveShutSpan, maxY: my };
  }, [sim, overlaySims, activePoints, pumpEndTime, liveMode, livePoints, liveShutStart]);

  const mapX = (pt: CurvePoint, refPumpEnd = liveMode ? liveShutStart : pumpEndTime, refMaxShut = maxShutT) => {
    if (pt.phaseId === '07_SHUT_IN_HOLD' || pt.phaseId === '08_BLEED_OFF_OPEN') {
      const f = Math.max(0, Math.min(1, (pt.tMin - refPumpEnd) / Math.max(1, refMaxShut)));
      return splitX + f * (pad.left + innerW - splitX);
    }
    return pad.left + (pt.volumePumped / maxV) * (splitX - pad.left);
  };
  const mapY = (p: number) => pad.top + innerH - (p / maxY) * innerH;

  const buildPath = (pts: CurvePoint[], refPumpEnd = pumpEndTime, refMaxShut = maxShutT, linear = false) =>
    pts
      .map((pt, i) => `${i === 0 ? 'M' : 'L'}${mapX(pt, refPumpEnd, refMaxShut).toFixed(1)},${mapY(linear ? pt.linearRefPressure : pt.surfacePressure).toFixed(1)}`)
      .join(' ');

  const shownPts = liveMode ? livePoints : sim.points.filter((p) => p.tMin <= current.tMin + 1e-6);
  const pumpPts = shownPts.filter((p) => p.phaseId !== '08_BLEED_OFF_OPEN');
  const bleedPts = shownPts.filter((p) => p.phaseId === '08_BLEED_OFF_OPEN');
  const linearPts = sim.points.filter((p) => p.linearRefPressure > 0 && p.linearRefPressure <= maxY && p.phaseId !== '07_SHUT_IN_HOLD' && p.phaseId !== '08_BLEED_OFF_OPEN');

  const colors = {
    bg: dark ? '#16181C' : '#FFFFFF',
    grid: dark ? '#2B3036' : '#E4E1D9',
    axis: dark ? '#D4D6DA' : '#1A1C1E',
    tick: dark ? '#AAABAE' : '#5D5E61',
    linear: dark ? '#14B8A6' : '#0D7377',
    curve: dark ? '#F59E0B' : '#C27803',
    bleed: dark ? '#10B981' : '#0E8A5F',
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xSvg = ((e.clientX - rect.left) / rect.width) * W;
    let best = activePoints[0];
    let bestDist = Infinity;
    for (const pt of activePoints) {
      const d = Math.abs(mapX(pt) - xSvg);
      if (d < bestDist) {
        bestDist = d;
        best = pt;
      }
    }
    setHoverPt(best);
  };

  const handleSvgClick = () => {
    if (!liveMode && hoverPt) onScrubTime(hoverPt.tMin);
  };

  const inspectPt = hoverPt ?? current;
  const curX = mapX(current);
  const curY = mapY(current.surfacePressure);

  const toggleOverlay = (id: OverlayId) => setOverlays((prev) => ({ ...prev, [id]: !prev[id] }));
  const cycleSpeed = () => {
    const steps = [0.25, 0.5, 1, 2];
    const idx = steps.indexOf(speed);
    onChangeSpeed(steps[(idx + 1) % steps.length]);
  };

  return (
    <div className="h-full w-full flex flex-col gap-2 p-2 sm:p-3 overflow-y-auto md:overflow-hidden">
      {/* Top Toolbar: Mode Switch + Multi-Curve Overlay Toggles */}
      <div className="lot-plate px-2.5 sm:px-3 py-2 flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2 text-xs shrink-0">
        <div className="inline-flex self-start rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-0.5">
          <button
            type="button"
            onClick={() => onToggleMode(false)}
            className={`lot-btn rounded-[3px] px-3 py-1 font-semibold inline-flex items-center gap-1.5 ${
              !liveMode ? 'bg-[var(--surface-shell)] text-white' : 'text-[var(--text-secondary)]'
            }`}
          >
            <Play className="h-3.5 w-3.5" />
            <span>{lang === 'ar' ? 'راسم المنحنى البطيء' : 'Slow-Mo Pen Plotter'}</span>
          </button>
          <button
            type="button"
            onClick={() => onToggleMode(true)}
            className={`lot-btn rounded-[3px] px-3 py-1 font-semibold inline-flex items-center gap-1.5 ${
              liveMode ? 'bg-[var(--accent-signal)] text-white' : 'text-[var(--text-secondary)]'
            }`}
          >
            <Gauge className="h-3.5 w-3.5" />
            <span>{lang === 'ar' ? 'ضخ بنفسك (مباشر)' : 'Pump It Yourself'}</span>
          </button>
        </div>

        {/* Multi-curve comparison overlays */}
        <div className="flex flex-nowrap sm:flex-wrap overflow-x-auto no-scrollbar items-center gap-1.5">
          <span className="text-[11px] font-semibold text-[var(--text-muted)] me-1">
            {lang === 'ar' ? 'مقارنة:' : 'Compare:'}
          </span>
          {(
            [
              ['FIT', 'FIT', dark ? '#34D399' : '#0F7A4D'],
              ['XLOT', 'XLOT', '#A855F7'],
              ['CEMENT_CHANNEL', lang === 'ar' ? 'قناة إسمنت' : 'Channel', '#EAB308'],
              ['SURFACE_LEAK', lang === 'ar' ? 'تسرب سطحي' : 'Leak', '#EF4444'],
            ] as const
          ).map(([id, label, color]) => (
            <button
              key={id}
              type="button"
              onClick={() => toggleOverlay(id)}
              className={`lot-btn inline-flex items-center gap-1.5 rounded-[3px] border px-2 py-1 text-[11px] font-semibold ${
                overlays[id] ? 'border-current bg-[var(--surface-inset)]' : 'border-[var(--border-hairline)] opacity-60 hover:opacity-100'
              }`}
              style={{ color: overlays[id] ? color : undefined }}
            >
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Massive Full-Viewport Composite SPE/IWCF Plot */}
      <div className="flex-1 min-h-[290px] sm:min-h-0 lot-plate p-2 sm:p-2.5 flex flex-col gap-2 overflow-hidden">
        <div className="flex-1 min-h-[245px] sm:min-h-0 flex items-center justify-center rounded-[4px] border border-[var(--border-strong)] p-1 sm:p-1.5 overflow-hidden" style={{ backgroundColor: colors.bg }}>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="h-full w-full max-w-full max-h-full select-none cursor-crosshair"
            style={{ direction: 'ltr' }}
            onMouseMove={handleMouseMove}
            onPointerMove={(e) => handleMouseMove(e as unknown as React.MouseEvent<SVGSVGElement>)}
            onMouseLeave={() => setHoverPt(null)}
            onClick={handleSvgClick}
            role="img"
            aria-label="Full-screen composite SPE/IWCF Leak-Off Test plot lab"
          >
            {/* Shut-In shaded region */}
            <rect x={splitX} y={pad.top} width={pad.left + innerW - splitX} height={innerH} fill={dark ? 'rgba(56,189,248,0.06)' : 'rgba(18,94,168,0.045)'} />
            <line x1={splitX} y1={pad.top} x2={splitX} y2={pad.top + innerH} stroke={colors.linear} strokeWidth="1.4" strokeDasharray="5 4" />
            <text x={(splitX + pad.left + innerW) / 2} y={pad.top + 18} textAnchor="middle" fill={colors.linear} fontSize="11" fontWeight="700">
              PUMP STOPPED — 10 MIN SHUT-IN &amp; BLEED-OFF
            </text>

            {/* Grid */}
            {Array.from({ length: 7 }, (_, i) => {
              const tv = (maxY * i) / 6;
              const y = mapY(tv);
              return (
                <g key={`y-${i}`}>
                  <line x1={pad.left} y1={y} x2={pad.left + innerW} y2={y} stroke={colors.grid} strokeWidth="1" />
                  <text x={pad.left - 10} y={y} textAnchor="end" dominantBaseline="middle" fill={colors.tick} fontSize="12" fontFamily="monospace">
                    {Math.round(tv)}
                  </text>
                </g>
              );
            })}
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const x = pad.left + f * (splitX - pad.left);
              return (
                <g key={`v-${f}`}>
                  <line x1={x} y1={pad.top} x2={x} y2={pad.top + innerH} stroke={colors.grid} strokeWidth="1" />
                  <text x={x} y={pad.top + innerH + 22} textAnchor="middle" fill={colors.tick} fontSize="11.5" fontFamily="monospace">
                    {(f * maxV).toFixed(1)}
                  </text>
                </g>
              );
            })}
            {[0.5, 1].map((f) => {
              const x = splitX + f * (pad.left + innerW - splitX);
              return (
                <g key={`t-${f}`}>
                  <line x1={x} y1={pad.top} x2={x} y2={pad.top + innerH} stroke={colors.grid} strokeWidth="1" />
                  <text x={x} y={pad.top + innerH + 22} textAnchor="middle" fill={colors.tick} fontSize="11.5" fontFamily="monospace">
                    +{Math.round(f * maxShutT)}m
                  </text>
                </g>
              );
            })}

            <rect x={pad.left} y={pad.top} width={innerW} height={innerH} fill="none" stroke={colors.axis} strokeWidth="1.6" />

            <text x={pad.left + innerW / 2} y={H - 12} textAnchor="middle" fill={colors.axis} fontSize="13" fontWeight="700">
              Cumulative Volume Pumped ({u.volume})   |   Shut-In Observation &amp; Bleed-Off Time (min)
            </text>
            <text x={22} y={pad.top + innerH / 2} textAnchor="middle" fill={colors.axis} fontSize="13" fontWeight="700" transform={`rotate(-90 22 ${pad.top + innerH / 2})`}>
              Surface Pressure ({u.pressure})
            </text>

            {/* Linear elastic slope reference */}
            <path d={buildPath(linearPts, pumpEndTime, maxShutT, true)} fill="none" stroke={colors.linear} strokeOpacity="0.65" strokeWidth="1.8" strokeDasharray="7 5" />

            {/* Comparison Overlay Curves */}
            {overlaySims.map((ov) => {
              const ovWin = ov.res.phaseWindows.find((w) => w.id === '06_LEAK_OFF_EVENT');
              const ovEnd = ovWin ? ovWin.endMin : ov.res.totalTimeMin * 0.55;
              const ovShut = Math.max(4, ov.res.totalTimeMin - ovEnd);
              return (
                <path
                  key={ov.id}
                  d={buildPath(ov.res.points.filter((p) => p.phaseId !== '08_BLEED_OFF_OPEN'), ovEnd, ovShut)}
                  fill="none"
                  stroke={ov.color}
                  strokeWidth="2.2"
                  strokeDasharray="6 4"
                  opacity="0.88"
                />
              );
            })}

            {/* Ghost primary curve */}
            {!liveMode && (
              <path d={buildPath(sim.points.filter((p) => p.phaseId !== '08_BLEED_OFF_OPEN'))} fill="none" stroke={colors.axis} strokeOpacity="0.14" strokeWidth="2.5" />
            )}

            {/* Primary active curve */}
            <path d={buildPath(pumpPts)} fill="none" stroke={colors.curve} strokeWidth="3.4" strokeLinejoin="round" />
            {bleedPts.length > 0 && (
              <path d={buildPath(bleedPts)} fill="none" stroke={colors.bleed} strokeWidth="3" strokeDasharray="7 4" />
            )}

            {/* Key Milestone Tags */}
            {[
              { label: 'LOP', pt: sim.lopPoint, color: colors.curve, dy: -22 },
              { label: 'FIT Target', pt: sim.fitTargetPoint, color: colors.bleed, dy: -22 },
              { label: 'FBP', pt: sim.fbpPoint, color: '#EF4444', dy: -22 },
              { label: 'FPP', pt: sim.fppPoint, color: '#D97706', dy: 24 },
              { label: 'ISIP', pt: sim.isipPoint, color: colors.linear, dy: -22 },
              { label: 'FCP', pt: sim.fcpPoint, color: '#A855F7', dy: 24 },
            ].map((m) => {
              if (!m.pt) return null;
              const mx = mapX(m.pt);
              const my = mapY(m.pt.surfacePressure);
              return (
                <g key={m.label}>
                  <circle cx={mx} cy={my} r="6" fill={m.color} stroke={colors.bg} strokeWidth="1.8" />
                  <line x1={mx} y1={my} x2={mx} y2={my + m.dy} stroke={m.color} strokeWidth="1.4" />
                  <rect x={mx - 36} y={my + m.dy - (m.dy < 0 ? 19 : 0)} width="72" height="19" rx="3" fill={colors.bg} stroke={m.color} strokeWidth="1.3" />
                  <text x={mx} y={my + m.dy - (m.dy < 0 ? 9.5 : -9.5)} textAnchor="middle" dominantBaseline="middle" fill={m.color} fontSize="11" fontWeight="700" fontFamily="monospace">
                    {m.label}
                  </text>
                </g>
              );
            })}

            {/* Live crosshair pen */}
            <circle cx={curX} cy={curY} r="9" fill={colors.curve} fillOpacity="0.22" />
            <circle cx={curX} cy={curY} r="5" fill={colors.bg} stroke={colors.curve} strokeWidth="2.6" />
          </svg>
        </div>

        {/* Live Hover / Cursor Tangent Readout Strip */}
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 sm:gap-2 text-[11px] sm:text-xs shrink-0">
          <div className="lot-inset px-2 sm:px-2.5 py-1 sm:py-1.5">
            <span className="text-[10px] text-[var(--text-muted)] block">P_surf</span>
            <span className="lot-mono font-bold text-[var(--accent-signal)]">{Math.round(inspectPt.surfacePressure)} <span className="hidden sm:inline">{u.pressure}</span></span>
          </div>
          <div className="lot-inset px-2 sm:px-2.5 py-1 sm:py-1.5">
            <span className="text-[10px] text-[var(--text-muted)] block">BHP</span>
            <span className="lot-mono font-bold text-[var(--accent-cobalt)]">{Math.round(inspectPt.bhpAtShoe)} <span className="hidden sm:inline">{u.pressure}</span></span>
          </div>
          <div className="lot-inset px-2 sm:px-2.5 py-1 sm:py-1.5">
            <span className="text-[10px] text-[var(--text-muted)] block">EMW</span>
            <span className="lot-mono font-bold text-[var(--accent-safe)]">{inspectPt.emwAtShoe.toFixed(2)} <span className="hidden sm:inline">{u.mudWeight}</span></span>
          </div>
          <div className="lot-inset px-2.5 py-1.5 hidden sm:block">
            <span className="text-[10px] text-[var(--text-muted)] block">Vol Pumped</span>
            <span className="lot-mono font-bold">{inspectPt.volumePumped.toFixed(2)} {u.volume}</span>
          </div>
          <div className="lot-inset px-2.5 py-1.5 hidden sm:block">
            <span className="text-[10px] text-[var(--text-muted)] block">Linear Slope</span>
            <span className="lot-mono font-bold">{sim.linearSlope.toFixed(0)} {u.slope}</span>
          </div>
        </div>
      </div>

      {/* Bottom Dedicated Pen-Plotter OR Live Pump Control Bar */}
      <div className="lot-plate px-2.5 sm:px-3 py-2 shrink-0 flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs">
        {!liveMode ? (
          <>
            <button type="button" onClick={onTogglePlay} className="lot-btn inline-flex items-center gap-1.5 rounded-[4px] bg-[var(--accent-teal)] px-2.5 sm:px-3 py-1.5 font-semibold text-[var(--accent-teal-contrast)]">
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{isPlaying ? (lang === 'ar' ? 'إيقاف' : 'Pause') : (lang === 'ar' ? 'تشغيل الراسم' : 'Run Plotter')}</span>
            </button>
            <button type="button" onClick={onReset} className="lot-btn rounded-[4px] border border-[var(--border-hairline)] p-1.5 text-[var(--text-secondary)]">
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <input
              type="range"
              min={0}
              max={sim.totalTimeMin}
              step={0.05}
              value={current.tMin}
              onChange={(e) => onScrubTime(Number(e.target.value))}
              aria-label="Plot Pen Timeline"
              className="telemetry-slider flex-1 min-w-[80px]"
            />
            <button
              type="button"
              onClick={cycleSpeed}
              className="sm:hidden lot-btn rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] px-2 py-1 text-[11px] font-mono-num font-semibold text-[var(--accent-teal)] shrink-0"
            >
              {speed}×
            </button>
            <div className="hidden sm:inline-flex rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-0.5 text-[11px] font-mono-num">
              {[0.25, 0.5, 1, 2].map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => onChangeSpeed(sp)}
                  className={`lot-btn rounded-[3px] px-2 py-0.5 font-semibold ${speed === sp ? 'bg-[var(--accent-teal)] text-[var(--accent-teal-contrast)]' : 'text-[var(--text-muted)]'}`}
                >
                  {sp}×
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 sm:gap-2 w-full">
            <button
              type="button"
              onClick={onLiveBop}
              className={`lot-btn min-h-[38px] rounded-[4px] border px-3 py-1.5 font-semibold ${liveBopClosed ? 'border-[var(--accent-safe)] bg-[var(--accent-safe)] text-white' : 'border-[var(--border-strong)] bg-[var(--surface-inset)]'}`}
            >
              {liveBopClosed ? (lang === 'ar' ? 'فتح BOP' : 'Open BOP') : (lang === 'ar' ? 'إغلاق BOP' : 'Close BOP')}
            </button>
            <button
              type="button"
              onClick={onLiveCement}
              className={`lot-btn min-h-[38px] rounded-[4px] border px-3 py-1.5 font-semibold ${liveCementOpen ? 'border-[var(--accent-teal)] bg-[var(--accent-teal)] text-[var(--accent-teal-contrast)]' : 'border-[var(--border-strong)] bg-[var(--surface-inset)]'}`}
            >
              {liveCementOpen ? (lang === 'ar' ? 'إغلاق خط التسميت' : 'Close Cement') : (lang === 'ar' ? 'فتح خط التسميت' : 'Open Cement')}
            </button>
            <button
              type="button"
              onClick={onLivePump}
              className={`lot-btn min-h-[38px] inline-flex items-center justify-center gap-1 rounded-[4px] px-4 py-1.5 font-semibold text-white ${livePumpRunning ? 'bg-[var(--accent-alarm)]' : 'bg-[var(--accent-teal)] text-[var(--accent-teal-contrast)]'}`}
            >
              {livePumpRunning ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{livePumpRunning ? (lang === 'ar' ? 'أوقف المضخة' : 'STOP PUMP') : (lang === 'ar' ? 'بدء الضخ' : 'Start Pump')}</span>
            </button>
            <button
              type="button"
              onClick={onLiveBleed}
              className={`lot-btn min-h-[38px] rounded-[4px] border px-3 py-1.5 font-semibold ${liveBleedOpen ? 'border-[var(--accent-caution)] bg-[var(--accent-caution)] text-white' : 'border-[var(--border-strong)] bg-[var(--surface-inset)]'}`}
            >
              {liveBleedOpen ? (lang === 'ar' ? 'إغلاق التفريغ' : 'Close Bleed') : (lang === 'ar' ? 'فتح التفريغ' : 'Open Bleed')}
            </button>
            <button type="button" onClick={onReset} className="lot-btn col-span-2 sm:col-span-1 justify-center inline-flex items-center gap-1 rounded-[4px] border border-[var(--border-hairline)] p-1.5 text-[var(--text-secondary)]">
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            {liveWarning && <span className="col-span-2 text-[var(--accent-alarm)] font-semibold">{liveWarning}</span>}
            {liveGrade && (
              <span className={`col-span-2 font-semibold ${liveGrade.kind === 'optimal' ? 'text-[var(--accent-safe)]' : 'text-[var(--accent-caution)]'}`}>
                {liveGrade.text}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
