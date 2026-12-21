import React, { useMemo, useState } from 'react';
import type { CurvePoint, LotSimulationResult } from '../engine/lotPhysics';
import { UI_COPY, type Lang } from '../data/i18n';
import type { ThemeMode } from '../scene/Lot3DViewport';

interface LotRealtimePlotProps {
  sim: LotSimulationResult;
  current: CurvePoint;
  lang: Lang;
  theme: ThemeMode;
  onScrubTime?: (tMin: number) => void;
  liveInteractivePoints?: CurvePoint[];
  hideMilestones?: boolean;
  showFullCurve?: boolean;
  compact?: boolean;
}

type PlotMode = 'composite' | 'volume' | 'time';

export const LotRealtimePlot: React.FC<LotRealtimePlotProps> = ({
  sim,
  current,
  lang,
  theme,
  onScrubTime,
  liveInteractivePoints,
  hideMilestones = false,
  showFullCurve = false,
  compact = false,
}) => {
  const [plotMode, setPlotMode] = useState<PlotMode>('composite');
  const t = UI_COPY[lang].plot;
  const dark = theme === 'dark';

  const W = 700;
  const H = 310;
  const pad = { top: 28, right: 24, bottom: 48, left: 66 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;
  const u = sim.unitLabels;
  const sourcePoints = liveInteractivePoints ?? sim.points;

  // Color palette synchronized cleanly with Day / Night theme
  const colors = {
    bg: dark ? '#0E141E' : '#FFFFFF',
    grid: dark ? '#1E293B' : '#E3DFD6',
    axis: dark ? '#CBD5E1' : '#14181F',
    tick: dark ? '#94A3B8' : '#4A525E',
    linear: dark ? '#38BDF8' : '#125EA8',
    curve: dark ? '#F97316' : '#D64218',
    bleed: dark ? '#34D399' : '#0F7A4D',
    shutInTint: dark ? 'rgba(56,189,248,0.06)' : 'rgba(18,94,168,0.045)',
    labelBg: dark ? '#121824' : '#FFFFFF',
  };

  // In Composite SPE/IWCF mode: left 64% = pumping volume, right 36% = shut-in + bleed time
  const splitX = pad.left + innerW * 0.64;
  const pumpEndTime = useMemo(() => {
    const win = sim.phaseWindows.find((w) => w.id === '06_LEAK_OFF_EVENT');
    return win ? win.endMin : sim.totalTimeMin * 0.55;
  }, [sim.phaseWindows, sim.totalTimeMin]);

  const { maxV, maxT, maxShutT, maxY } = useMemo(() => {
    const mv = Math.max(0.5, sourcePoints.reduce((m, p) => Math.max(m, p.volumePumped), sim.maxVolumePumped) * 1.12);
    const mt = Math.max(5, sourcePoints.reduce((m, p) => Math.max(m, p.tMin), sim.totalTimeMin) * 1.04);
    const lastPumpT = Math.max(0.5, pumpEndTime);
    const mShut = Math.max(4, mt - lastPumpT);
    const my = Math.max(100, sourcePoints.reduce((m, p) => Math.max(m, p.surfacePressure), sim.maxSurfacePressure) * 1.24);
    return { maxV: mv, maxT: mt, maxShutT: mShut, maxY: my };
  }, [sim, sourcePoints, pumpEndTime]);

  const mapX = (pt: CurvePoint) => {
    if (plotMode === 'time') return pad.left + (pt.tMin / maxT) * innerW;
    if (plotMode === 'volume') {
      const v = pt.phaseId === '08_BLEED_OFF_OPEN' ? Math.max(0, pt.volumePumped - pt.volumeBled) : pt.volumePumped;
      return pad.left + (v / maxV) * innerW;
    }
    // Composite SPE/IWCF mapping: pumping -> left, shut-in & bleed -> right!
    if (pt.phaseId === '07_SHUT_IN_HOLD' || pt.phaseId === '08_BLEED_OFF_OPEN') {
      const frac = Math.max(0, Math.min(1, (pt.tMin - pumpEndTime) / maxShutT));
      return splitX + frac * (pad.left + innerW - splitX);
    }
    return pad.left + (pt.volumePumped / maxV) * (splitX - pad.left);
  };

  const mapY = (p: number) => pad.top + innerH - (p / maxY) * innerH;

  const activePts = useMemo(() => {
    if (liveInteractivePoints || showFullCurve) return sourcePoints;
    return sourcePoints.filter((pt) => pt.tMin <= current.tMin + 1e-6);
  }, [sourcePoints, current.tMin, liveInteractivePoints, showFullCurve]);

  const buildPath = (pts: CurvePoint[], useLinearRef = false) =>
    pts
      .map((pt, i) => `${i === 0 ? 'M' : 'L'}${mapX(pt).toFixed(1)},${mapY(useLinearRef ? pt.linearRefPressure : pt.surfacePressure).toFixed(1)}`)
      .join(' ');

  const pumpActivePts = activePts.filter((p) => p.phaseId !== '08_BLEED_OFF_OPEN');
  const bleedActivePts = activePts.filter((p) => p.phaseId === '08_BLEED_OFF_OPEN');
  const ghostPts = sim.points.filter((p) => p.phaseId !== '08_BLEED_OFF_OPEN');
  const linearPts = sim.points.filter(
    (p) => p.linearRefPressure > 0 && p.linearRefPressure <= maxY * 1.02 && p.phaseId !== '07_SHUT_IN_HOLD' && p.phaseId !== '08_BLEED_OFF_OPEN'
  );

  const curX = mapX(current);
  const curY = mapY(current.surfacePressure);
  const isPrepPhase = current.surfacePressure < 1 && !current.pumpRunning && current.volumePumped < 0.05 && !showFullCurve && !hideMilestones;

  const yTicks = Array.from({ length: 6 }, (_, i) => (maxY * i) / 5);

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!onScrubTime || liveInteractivePoints) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xSvg = ((e.clientX - rect.left) / rect.width) * W;
    let best = sim.points[0];
    let bestDist = Infinity;
    for (const pt of sim.points) {
      const d = Math.abs(mapX(pt) - xSvg);
      if (d < bestDist) {
        bestDist = d;
        best = pt;
      }
    }
    onScrubTime(best.tMin);
  };

  const markers: Array<{ label: string; pt: CurvePoint | null; color: string; dy: number }> = [
    { label: 'LOP', pt: sim.lopPoint, color: colors.curve, dy: -16 },
    { label: 'FIT Target', pt: sim.fitTargetPoint, color: colors.bleed, dy: -16 },
    { label: 'FBP', pt: sim.fbpPoint, color: '#EF4444', dy: -16 },
    { label: 'FPP', pt: sim.fppPoint, color: '#D97706', dy: 18 },
    { label: 'ISIP', pt: sim.isipPoint, color: colors.linear, dy: -16 },
    { label: 'FCP', pt: sim.fcpPoint, color: '#A855F7', dy: 18 },
  ];

  return (
    <div className={compact ? 'flex flex-col gap-2' : 'lot-plate p-3 sm:p-4 flex flex-col gap-2'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-[var(--text-primary)]">
            {plotMode === 'composite' ? t.titleComposite : plotMode === 'volume' ? t.titleVol : t.titleTime}
          </h3>
          {!compact && <p className="text-[11px] text-[var(--text-secondary)]">{t.subtitle}</p>}
        </div>

        <div className="inline-flex rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] p-0.5 text-[11px]">
          {(
            [
              ['composite', t.btnComposite],
              ['volume', t.btnVol],
              ['time', t.btnTime],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              onClick={() => setPlotMode(m)}
              className={`lot-btn rounded-[3px] px-2 py-1 font-semibold ${
                plotMode === m ? 'bg-[var(--surface-shell)] text-white' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="border border-[var(--border-strong)] p-1.5 overflow-hidden rounded-[4px]" style={{ backgroundColor: colors.bg }}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className={`w-full h-auto block select-none ${onScrubTime && !liveInteractivePoints ? 'cursor-crosshair' : ''}`}
          style={{ direction: 'ltr' }}
          onClick={handleSvgClick}
          role="img"
          aria-label="Composite SPE/IWCF Leak-Off Test plot"
        >
          {/* Shut-in shaded zone in Composite SPE mode */}
          {plotMode === 'composite' && (
            <>
              <rect x={splitX} y={pad.top} width={pad.left + innerW - splitX} height={innerH} fill={colors.shutInTint} />
              <line x1={splitX} y1={pad.top} x2={splitX} y2={pad.top + innerH} stroke={colors.linear} strokeWidth="1.2" strokeDasharray="4 4" />
              <text x={(splitX + pad.left + innerW) / 2} y={pad.top + 13} textAnchor="middle" fill={colors.linear} fontSize="8.5" fontWeight="700">
                SHUT-IN &amp; BLEED (MIN)
              </text>
            </>
          )}

          {/* Horizontal Y grid & ticks */}
          {yTicks.map((tv, i) => {
            const y = mapY(tv);
            return (
              <g key={`y-${i}`}>
                <line x1={pad.left} y1={y} x2={pad.left + innerW} y2={y} stroke={colors.grid} strokeWidth="1" className="print-grid-minor" />
                <text x={pad.left - 8} y={y} textAnchor="end" dominantBaseline="middle" fill={colors.tick} fontSize="9.5" fontFamily="monospace">
                  {Math.round(tv)}
                </text>
              </g>
            );
          })}

          {/* Vertical X grid & ticks */}
          {plotMode === 'composite' ? (
            <>
              {[0, 0.25, 0.5, 0.75, 1].map((f) => {
                const x = pad.left + f * (splitX - pad.left);
                return (
                  <g key={`cv-${f}`}>
                    <line x1={x} y1={pad.top} x2={x} y2={pad.top + innerH} stroke={colors.grid} strokeWidth="1" />
                    <text x={x} y={pad.top + innerH + 15} textAnchor="middle" fill={colors.tick} fontSize="9" fontFamily="monospace">
                      {(f * maxV).toFixed(1)}
                    </text>
                  </g>
                );
              })}
              {[0.5, 1].map((f) => {
                const x = splitX + f * (pad.left + innerW - splitX);
                return (
                  <g key={`ct-${f}`}>
                    <line x1={x} y1={pad.top} x2={x} y2={pad.top + innerH} stroke={colors.grid} strokeWidth="1" />
                    <text x={x} y={pad.top + innerH + 15} textAnchor="middle" fill={colors.tick} fontSize="9" fontFamily="monospace">
                      +{Math.round(f * maxShutT)}m
                    </text>
                  </g>
                );
              })}
            </>
          ) : (
            [0, 0.2, 0.4, 0.6, 0.8, 1].map((f) => {
              const x = pad.left + f * innerW;
              return (
                <g key={`x-${f}`}>
                  <line x1={x} y1={pad.top} x2={x} y2={pad.top + innerH} stroke={colors.grid} strokeWidth="1" />
                  <text x={x} y={pad.top + innerH + 15} textAnchor="middle" fill={colors.tick} fontSize="9.5" fontFamily="monospace">
                    {plotMode === 'volume' ? (f * maxV).toFixed(1) : Math.round(f * maxT)}
                  </text>
                </g>
              );
            })
          )}

          <rect x={pad.left} y={pad.top} width={innerW} height={innerH} fill="none" stroke={colors.axis} strokeWidth="1.3" className="print-grid-major" />

          <text x={pad.left + innerW / 2} y={H - 10} textAnchor="middle" fill={colors.axis} fontSize="10.5" fontWeight="700">
            {plotMode === 'composite'
              ? `Pumping Volume (${u.volume})   |   Shut-In & Bleed-Off Time (min)`
              : plotMode === 'volume'
                ? `Cumulative Volume Pumped (${u.volume})`
                : 'Elapsed Time (min)'}
          </text>
          <text
            x={17}
            y={pad.top + innerH / 2}
            textAnchor="middle"
            fill={colors.axis}
            fontSize="10.5"
            fontWeight="700"
            transform={`rotate(-90 17 ${pad.top + innerH / 2})`}
          >
            Surface Pressure ({u.pressure})
          </text>

          {/* Linear elastic dashed slope */}
          {!hideMilestones && linearPts.length > 1 && (
            <path d={buildPath(linearPts, true)} fill="none" stroke={colors.linear} strokeOpacity="0.65" strokeWidth="1.5" strokeDasharray="6 4" />
          )}

          {/* Faint ghost guide curve */}
          {!liveInteractivePoints && !hideMilestones && !showFullCurve && (
            <path d={buildPath(ghostPts)} fill="none" stroke={colors.axis} strokeOpacity="0.14" strokeWidth="2" />
          )}

          {/* Actual pumping + shut-in curve */}
          <path d={buildPath(pumpActivePts)} fill="none" stroke={colors.curve} strokeWidth="2.8" strokeLinejoin="round" className="print-curve" />

          {/* Bleed-off return curve */}
          {bleedActivePts.length > 0 && (
            <path d={buildPath(bleedActivePts)} fill="none" stroke={colors.bleed} strokeWidth="2.5" strokeDasharray="5 3" className="print-curve" />
          )}

          {/* Milestone callout badges */}
          {!hideMilestones &&
            markers.map((m) => {
              if (!m.pt) return null;
              if (plotMode === 'volume' && (m.label === 'ISIP' || m.label === 'FCP')) return null;
              const mx = mapX(m.pt);
              const my = mapY(m.pt.surfacePressure);
              const reached = showFullCurve || current.tMin >= m.pt.tMin - 0.05;
              return (
                <g key={m.label} opacity={reached ? 1 : 0.34}>
                  <circle cx={mx} cy={my} r={reached ? 5 : 3.5} fill={m.color} stroke={colors.bg} strokeWidth="1.5" />
                  <line x1={mx} y1={my} x2={mx} y2={my + m.dy} stroke={m.color} strokeWidth="1.1" />
                  <rect x={mx - 30} y={my + m.dy - (m.dy < 0 ? 15 : 0)} width="60" height="15" rx="2" fill={colors.labelBg} stroke={m.color} strokeWidth="1.1" />
                  <text x={mx} y={my + m.dy - (m.dy < 0 ? 7.5 : -7.5)} textAnchor="middle" dominantBaseline="middle" fill={m.color} fontSize="8.5" fontWeight="700" fontFamily="monospace">
                    {m.label}
                  </text>
                </g>
              );
            })}

          {/* Prep phase friendly overlay */}
          {isPrepPhase && (
            <g>
              <rect x={pad.left + innerW * 0.14} y={pad.top + innerH * 0.38} width={innerW * 0.72} height="34" rx="4" fill={colors.labelBg} stroke={colors.linear} strokeWidth="1.1" strokeOpacity="0.65" />
              <text x={pad.left + innerW * 0.5} y={pad.top + innerH * 0.38 + 17} textAnchor="middle" dominantBaseline="middle" fill={colors.linear} fontSize="10.5" fontWeight="700">
                {t.prepOverlay}
              </text>
            </g>
          )}

          {/* Live crosshair dot */}
          {!showFullCurve && (
            <>
              <line x1={curX} y1={pad.top} x2={curX} y2={pad.top + innerH} stroke={colors.axis} strokeOpacity="0.24" strokeDasharray="3 3" />
              <circle cx={curX} cy={curY} r="7" fill={colors.curve} fillOpacity="0.22" />
              <circle cx={curX} cy={curY} r="4" fill={colors.labelBg} stroke={colors.curve} strokeWidth="2.2" />
            </>
          )}
        </svg>
      </div>

      {!compact && !hideMilestones && (
        <div className="grid grid-cols-3 gap-2 text-xs">
          <div className="lot-inset px-2.5 py-1.5">
            <div className="text-[11px] text-[var(--text-muted)]">{t.slope}</div>
            <div className="lot-mono font-bold text-[var(--accent-cobalt)]">
              {sim.linearSlope.toFixed(0)} {u.slope}
            </div>
          </div>
          <div className="lot-inset px-2.5 py-1.5">
            <div className="text-[11px] text-[var(--text-muted)]">{t.emwLot}</div>
            <div className="lot-mono font-bold text-[var(--accent-safe)]">
              {sim.emwLot.toFixed(2)} {u.mudWeight}
            </div>
          </div>
          <div className="lot-inset px-2.5 py-1.5">
            <div className="text-[11px] text-[var(--text-muted)]">{t.lostVol}</div>
            <div className="lot-mono font-bold text-[var(--accent-signal)]">
              {sim.volumeLost.toFixed(2)} {u.volume}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
