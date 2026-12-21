import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, ZoomIn } from 'lucide-react';
import type { CurvePoint, LotSimulationResult, WellInputs } from '../engine/lotPhysics';
import { CREW_PROFILES, OPERATIONAL_STEPS } from '../data/lotKnowledge';
import type { Lang } from '../data/i18n';
import type { ThemeMode } from '../scene/Lot3DStage';

type ZoomZone = 'full' | 'pump' | 'bop' | 'shoe';

const ZOOM_VIEWBOX: Record<ZoomZone, { vb: [number, number, number, number]; labelAr: string; labelEn: string }> = {
  full: { vb: [0, 0, 1200, 680], labelAr: 'الموقع الكامل', labelEn: 'Full Wellsite' },
  pump: { vb: [12, 76, 336, 224], labelAr: 'تشريح المضخة الثلاثية', labelEn: 'Zoom: Triplex Pump' },
  bop: { vb: [420, 125, 340, 210], labelAr: 'تشريح BOP وبراغي API 6B', labelEn: 'Zoom: BOP & Bolts' },
  shoe: { vb: [396, 392, 530, 268], labelAr: 'الحذاء والشق 3–5 م', labelEn: 'Zoom: Shoe & Fracture' },
};

interface Lot2DLabProps {
  sim: LotSimulationResult;
  current: CurvePoint;
  inputs: WellInputs;
  lang: Lang;
  theme: ThemeMode;
  isPlaying: boolean;
  speed: number;
  onTogglePlay: () => void;
  onChangeSpeed: (s: number) => void;
  onJumpStep: (idx: number) => void;
  onScrubTime: (tMin: number) => void;
  onReset: () => void;
  onSelectEquipment: (id: string) => void;
}

export const Lot2DLab: React.FC<Lot2DLabProps> = ({
  sim,
  current,
  inputs,
  lang,
  theme,
  isPlaying,
  speed,
  onTogglePlay,
  onChangeSpeed,
  onJumpStep,
  onScrubTime,
  onReset,
  onSelectEquipment,
}) => {
  const [zone, setZone] = useState<ZoomZone>('full');
  const [pumpPhase, setPumpPhase] = useState(0);
  const svgRef = useRef<SVGSVGElement>(null);
  const vbRef = useRef({ x: 0, y: 0, w: 1200, h: 680 });

  const dark = theme === 'dark';
  const u = sim.unitLabels;
  const maxP = Math.max(100, sim.maxSurfacePressure * 1.15);
  const pFrac = Math.min(1, current.surfacePressure / maxP);
  const needleDeg = -135 + pFrac * 270;
  const fracScale = Math.min(1, current.fractureLengthM / 3.2);
  const bitY = current.bitInsideShoe ? 482 : 550;

  const ink = dark ? '#F1F0F3' : '#1A1C1E';
  const muted = dark ? '#AAABAE' : '#5D5E61';
  const plateBg = dark ? '#1A1D21' : '#FFFFFF';
  const skyTop = dark ? '#0F1216' : '#E7ECEE';
  const skyBot = dark ? '#171B20' : '#F4F3EE';
  const cobalt = dark ? '#14B8A6' : '#0D7377';
  const vermilion = dark ? '#F59E0B' : '#C27803';
  const emerald = dark ? '#10B981' : '#0E8A5F';

  // Smooth GSAP viewBox zoom animation
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const [tx, ty, tw, th] = ZOOM_VIEWBOX[zone].vb;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    gsap.killTweensOf(vbRef.current);
    const apply = () => {
      svg.setAttribute('viewBox', `${vbRef.current.x.toFixed(1)} ${vbRef.current.y.toFixed(1)} ${vbRef.current.w.toFixed(1)} ${vbRef.current.h.toFixed(1)}`);
    };
    if (reduced) {
      vbRef.current = { x: tx, y: ty, w: tw, h: th };
      apply();
      return;
    }
    gsap.to(vbRef.current, {
      x: tx,
      y: ty,
      w: tw,
      h: th,
      duration: 0.78,
      ease: 'power3.inOut',
      onUpdate: apply,
    });
  }, [zone]);

  // Smooth mechanical crankshaft + spring check-valve loop scaled by slow-mo speed!
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (current.pumpRunning || current.phaseId === '01_DRILL_OUT') {
        setPumpPhase((p) => (p + dt * 5.2 * Math.max(0.2, speed)) % (Math.PI * 2));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [current.pumpRunning, current.phaseId, speed]);

  const stepIdx = Math.max(0, OPERATIONAL_STEPS.findIndex((s) => s.id === current.phaseId));
  const step = OPERATIONAL_STEPS[stepIdx];
  const crew = CREW_PROFILES[step.activeCrew];
  const tankRem = Math.max(0.15, 1 - (current.volumePumped - current.volumeBled) / Math.max(0.1, sim.maxVolumePumped * 1.25));

  const valveColor = (open: boolean) => (open ? emerald : vermilion);

  return (
    <div className="relative h-full w-full flex flex-col overflow-hidden" style={{ backgroundColor: skyBot }}>
      {/* Floating Zoom Zone Controls */}
      <div className="absolute top-2 sm:top-3 start-2 sm:start-3 end-2 sm:end-3 z-10 flex flex-nowrap sm:flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex flex-nowrap sm:flex-wrap overflow-x-auto no-scrollbar max-w-full gap-1 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-plate)]/92 backdrop-blur-md p-1 shadow-sm text-[11px]">
          {(Object.keys(ZOOM_VIEWBOX) as ZoomZone[]).map((z) => (
            <button
              key={z}
              type="button"
              onClick={() => setZone(z)}
              className={`lot-btn inline-flex items-center gap-1 rounded-[3px] px-2.5 py-1 font-semibold whitespace-nowrap shrink-0 ${
                zone === z ? 'bg-[var(--accent-cobalt)] text-white' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {z !== 'full' && <ZoomIn className="h-3 w-3" />}
              <span>{lang === 'ar' ? ZOOM_VIEWBOX[z].labelAr : ZOOM_VIEWBOX[z].labelEn}</span>
            </button>
          ))}
        </div>

        <div className="hidden sm:flex pointer-events-auto rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-plate)]/92 backdrop-blur-md px-3 py-1.5 shadow-sm lot-mono text-[11px] items-center gap-3">
          <span><b className="text-[var(--accent-signal)]">{Math.round(current.surfacePressure)}</b> {u.pressure}</span>
          <span><b className="text-[var(--accent-cobalt)]">{Math.round(current.bhpAtShoe)}</b> BHP</span>
          <span><b className="text-[var(--accent-safe)]">{current.emwAtShoe.toFixed(2)}</b> {u.mudWeight}</span>
        </div>
      </div>

      {/* Main Full-Bleed Animated SVG Mechanical Cutaway */}
      <div className={`flex-1 min-h-0 flex items-center ${zone === 'full' ? 'justify-start sm:justify-center overflow-x-auto no-scrollbar touch-pan-x' : 'justify-center overflow-hidden'} p-2 pt-12 pb-24 sm:pt-14 sm:pb-28`}>
        <svg
          ref={svgRef}
          viewBox="0 0 1200 680"
          className={`${zone === 'full' ? 'min-w-[600px] sm:min-w-0' : ''} h-full w-full max-h-full select-none`}
          style={{ direction: 'ltr' }}
          role="img"
          aria-label="Full-screen 2D Leak-Off Test mechanical cutaway lab"
        >
          <defs>
            <linearGradient id="labSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={skyTop} />
              <stop offset="100%" stopColor={skyBot} />
            </linearGradient>
            <pattern id="labShale" width="18" height="9" patternUnits="userSpaceOnUse">
              <rect width="18" height="9" fill={dark ? '#23252a' : '#d8d5cc'} />
              <line x1="0" y1="4.5" x2="11" y2="4.5" stroke={dark ? '#475569' : '#96938a'} strokeWidth="1" />
            </pattern>
            <pattern id="labSand" width="12" height="12" patternUnits="userSpaceOnUse">
              <rect width="12" height="12" fill={dark ? '#3a2f20' : '#eee2c8'} />
              <circle cx="3" cy="3" r="1" fill={dark ? '#8b6f47' : '#a98a54'} />
              <circle cx="9" cy="8" r="1" fill={dark ? '#8b6f47' : '#a98a54'} />
            </pattern>
            <pattern id="labLime" width="20" height="14" patternUnits="userSpaceOnUse">
              <rect width="20" height="14" fill={dark ? '#202933' : '#d9dfe5'} />
              <line x1="0" y1="14" x2="20" y2="14" stroke={dark ? '#475569' : '#95a3af'} strokeWidth="0.9" />
              <line x1="10" y1="0" x2="10" y2="14" stroke={dark ? '#475569' : '#95a3af'} strokeWidth="0.9" />
            </pattern>
            <pattern id="labCement" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="9" height="9" fill={dark ? '#475569' : '#c7c4bb'} />
              <line x1="0" y1="0" x2="0" y2="9" stroke={dark ? '#94a3b8' : '#6e6b64'} strokeWidth="1.4" />
            </pattern>
            <radialGradient id="labFracGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={vermilion} stopOpacity="0.82" />
              <stop offset="100%" stopColor={vermilion} stopOpacity="0" />
            </radialGradient>
          </defs>

          <rect x="0" y="0" width="1200" height="296" fill="url(#labSky)" />

          {/* Derrick Mast Silhouette */}
          <g stroke={dark ? '#2e3c52' : '#cbd5e1'} strokeWidth="2.5" opacity="0.72">
            <line x1="538" y1="296" x2="574" y2="18" />
            <line x1="652" y1="296" x2="616" y2="18" />
            <line x1="546" y1="226" x2="644" y2="226" />
            <line x1="556" y1="154" x2="634" y2="154" />
            <line x1="565" y1="84" x2="625" y2="84" />
          </g>

          {/* Rig Floor Deck */}
          <rect x="0" y="290" width="1200" height="16" fill={dark ? '#1e293b' : '#0f2438'} />

          {/* Subsurface Lithology */}
          <rect x="0" y="306" width="1200" height="104" fill="url(#labShale)" />
          <rect x="0" y="410" width="1200" height="104" fill="url(#labSand)" />
          <rect x="0" y="514" width="1200" height="166" fill="url(#labLime)" />
          <text x="1176" y="362" textAnchor="end" fill={muted} fontSize="13" fontWeight="700">Shale Caprock</text>
          <text x="1176" y="466" textAnchor="end" fill={dark ? '#d6b384' : '#6e5329'} fontSize="13" fontWeight="700">Sandstone</text>
          <text x="1176" y="596" textAnchor="end" fill={ink} fontSize="13" fontWeight="700">Limestone (Test Zone)</text>

          {/* ========== ANIMATED CUTAWAY TRIPLEX CEMENTING PUMP (Left) ========== */}
          <g transform="translate(56,118)" className="cursor-pointer" onClick={() => { setZone('pump'); onSelectEquipment('triplex_pump'); }}>
            {/* Displacement tank */}
            <rect x="0" y="0" width="66" height="168" rx="4" fill={plateBg} stroke={cobalt} strokeWidth="2" />
            <rect x="5" y={163 - 148 * tankRem} width="56" height={148 * tankRem} fill={cobalt} fillOpacity="0.45" />
            {[30, 62, 94, 126].map((ty) => <line key={ty} x1="5" y1={ty} x2="22" y2={ty} stroke={ink} strokeWidth="1.4" />)}
            <text x="33" y="-10" textAnchor="middle" fill={cobalt} fontSize="11" fontWeight="700">Disp. Tank</text>

            {/* Pump Cutaway Housing */}
            <rect x="82" y="28" width="206" height="140" rx="5" fill="#0F2438" stroke={ink} strokeWidth="1.8" />
            <text x="185" y="16" textAnchor="middle" fill={ink} fontSize="10.5" fontWeight="700">Triplex Pump (Crankshaft + Valves)</text>

            {/* 3 Animated Crank Throws + Connecting Rods + Chrome Plungers + Check Valves */}
            {[0, 1, 2].map((i) => {
              const py = 58 + i * 38;
              const ang = pumpPhase + (i * Math.PI * 2) / 3;
              const cx = 236 + Math.cos(ang) * 14;
              const cy = py + Math.sin(ang) * 10;
              const px = 148 + Math.cos(ang) * 16;
              const suctionOpen = Math.sin(ang) > 0 && current.pumpRunning;
              const dischargeOpen = Math.sin(ang) <= 0 && current.pumpRunning;
              return (
                <g key={i}>
                  {/* Cylinder sleeve */}
                  <rect x="104" y={py - 11} width="84" height="22" rx="2" fill="#1e293b" stroke="#64748b" strokeWidth="1.2" />
                  {/* Fluid inside cylinder */}
                  <rect x="106" y={py - 9} width={Math.max(6, px - 106)} height="18" fill={cobalt} fillOpacity="0.65" />
                  {/* Reciprocating chrome plunger */}
                  <rect x={px} y={py - 7} width="32" height="14" rx="2" fill="#f1f5f9" stroke="#334155" strokeWidth="1" />
                  {/* Connecting rod */}
                  <line x1={px + 30} y1={py} x2={cx} y2={cy} stroke="#fbbf24" strokeWidth="4" strokeLinecap="round" />
                  {/* Crankpin */}
                  <circle cx={cx} cy={cy} r="4.5" fill="#f97316" stroke="#fff" strokeWidth="1" />
                  {/* Suction check valve (bottom left of chamber) */}
                  <circle cx="114" cy={py + 12} r="4" fill={suctionOpen ? emerald : '#475569'} stroke="#fff" strokeWidth="0.7" />
                  {/* Discharge check valve (top left of chamber) */}
                  <circle cx="114" cy={py - 12} r="4" fill={dischargeOpen ? cobalt : '#475569'} stroke="#fff" strokeWidth="0.7" />
                </g>
              );
            })}
            {/* Crankshaft center ring */}
            <circle cx="236" cy="96" r="22" fill="none" stroke="#94a3b8" strokeWidth="1.4" strokeDasharray="4 3" />
          </g>

          {/* ========== HIGH-PRESSURE TREATING IRON TO STANDPIPE ========== */}
          <path d="M 344 196 L 408 196 L 408 158 L 595 158 L 595 186" fill="none" stroke="#334155" strokeWidth="12" strokeLinejoin="round" />
          <path
            d="M 344 196 L 408 196 L 408 158 L 595 158 L 595 186"
            fill="none"
            stroke={current.cementValveOpen ? cobalt : '#94a3b8'}
            strokeWidth="5"
            strokeDasharray={current.pumpRunning ? '12 9' : undefined}
            className={current.pumpRunning ? 'lot-flow-fwd' : ''}
            style={{ animationDuration: `${Math.max(0.35, 0.85 / Math.max(0.25, speed))}s` }}
          />

          {/* Surface Leak Indicator */}
          {current.isSurfaceLeaking && (
            <g transform="translate(408,158)">
              <circle cx="0" cy="0" r="18" fill={vermilion} fillOpacity="0.28" className="lot-pulse-slow" />
              <rect x="-56" y="-38" width="112" height="19" rx="3" fill={vermilion} />
              <text x="0" y="-28" textAnchor="middle" dominantBaseline="middle" fill="#fff" fontSize="10" fontWeight="700">
                SURFACE LEAK!
              </text>
            </g>
          )}

          {/* Cement Line Gate Valve */}
          <g transform="translate(458,158)" className="cursor-pointer" onClick={() => onSelectEquipment('standpipe_manifold')}>
            <circle cx="0" cy="0" r="13" fill={plateBg} stroke={valveColor(current.cementValveOpen)} strokeWidth="3" />
            <path d="M-7,-6 L7,6 M-7,6 L7,-6" stroke={valveColor(current.cementValveOpen)} strokeWidth="2.2" />
            <text x="0" y="-20" textAnchor="middle" fill={ink} fontSize="10.5" fontWeight="700">
              {lang === 'ar' ? 'صمام التسميت' : 'Cement Valve'}
            </text>
          </g>

          {/* ========== CHOKE & BLEED RETURN LINE -> TANK ========== */}
          <path d="M 642 260 L 820 260 L 820 232 L 900 232" fill="none" stroke="#334155" strokeWidth="10" strokeLinejoin="round" />
          <path
            d="M 642 260 L 820 260 L 820 232 L 900 232"
            fill="none"
            stroke={current.bleedValveOpen ? emerald : current.surfacePressure > 5 ? vermilion : '#94a3b8'}
            strokeWidth="4.5"
            strokeDasharray={current.bleedValveOpen ? '10 8' : undefined}
            className={current.bleedValveOpen ? 'lot-flow-fwd' : ''}
          />
          <g transform="translate(744,260)" className="cursor-pointer" onClick={() => onSelectEquipment('choke_kill_manifold')}>
            <circle cx="0" cy="0" r="13" fill={plateBg} stroke={valveColor(current.bleedValveOpen)} strokeWidth="3" />
            <polygon points="-6,-6 6,0 -6,6" fill={valveColor(current.bleedValveOpen)} />
            <text x="0" y="-20" textAnchor="middle" fill={ink} fontSize="10.5" fontWeight="700">
              {lang === 'ar' ? 'صمام التفريغ' : 'Bleed Choke'}
            </text>
          </g>

          {/* Return Tank */}
          <g transform="translate(900,192)">
            <rect x="0" y="0" width="76" height="96" rx="4" fill={plateBg} stroke={ink} strokeWidth="1.6" />
            <rect x="5" y={91 - Math.min(72, (current.volumeBled / Math.max(0.1, sim.maxVolumePumped)) * 68)} width="66" height={Math.min(72, (current.volumeBled / Math.max(0.1, sim.maxVolumePumped)) * 68)} fill={emerald} fillOpacity="0.48" />
            <text x="38" y="16" textAnchor="middle" fill={muted} fontSize="9" fontWeight="700">RETURN</text>
            <text x="38" y="30" textAnchor="middle" fill={emerald} fontSize="10" fontFamily="monospace" fontWeight="700">
              {current.volumeBled.toFixed(1)} {u.volume}
            </text>
          </g>

          {/* Analog SPP Gauge */}
          <g transform="translate(756,96)" className="cursor-pointer" onClick={() => onSelectEquipment('pressure_gauges')}>
            <circle cx="0" cy="0" r="40" fill="#0F2438" stroke={ink} strokeWidth="1.8" />
            <circle cx="0" cy="0" r="34" fill={plateBg} />
            <path d="M 19 -26 A 32 32 0 0 1 29 13" fill="none" stroke={vermilion} strokeWidth="3.5" strokeLinecap="round" />
            <path d="M -26 16 A 32 32 0 0 1 19 -26" fill="none" stroke={emerald} strokeWidth="2.8" strokeLinecap="round" />
            <g transform={`rotate(${needleDeg})`}>
              <line x1="0" y1="5" x2="0" y2="-24" stroke={vermilion} strokeWidth="2.6" strokeLinecap="round" />
            </g>
            <circle cx="0" cy="0" r="3.5" fill={ink} />
            <text x="0" y="22" textAnchor="middle" fill={ink} fontSize="9.5" fontFamily="monospace" fontWeight="700">
              {Math.round(current.surfacePressure)} {u.pressure}
            </text>
          </g>

          {/* ========== WELLHEAD, API 6B BOLTS & CUTAWAY BOP STACK ========== */}
          <g transform="translate(595,186)" className="cursor-pointer" onClick={() => { setZone('bop'); onSelectEquipment('annular_bop'); }}>
            {/* Drillpipe */}
            <rect x="-10" y="-12" width="20" height={bitY - 174} fill="#94A3B8" stroke={ink} strokeWidth="1" />
            {current.pumpRunning && (
              <line x1="0" y1="0" x2="0" y2={bitY - 190} stroke={cobalt} strokeWidth="4" strokeDasharray="10 10" className="lot-flow-fwd" style={{ animationDuration: `${Math.max(0.35, 0.85 / Math.max(0.25, speed))}s` }} />
            )}

            {/* Annular BOP Cutaway */}
            <path d="M-48,0 L48,0 L56,24 L46,48 L-46,48 L-56,24 Z" fill="#D97706" stroke={ink} strokeWidth="1.6" />
            <rect x={current.bopClosed ? -32 : -44} y="14" width={current.bopClosed ? 22 : 16} height="20" rx="3" fill="#14181F" />
            <rect x={current.bopClosed ? 10 : 28} y="14" width={current.bopClosed ? 22 : 16} height="20" rx="3" fill="#14181F" />
            <text x="-64" y="28" textAnchor="end" fill={ink} fontSize="11" fontWeight="700">Annular BOP</text>

            {/* Detailed API 6B Bolted Flange + RX Gasket */}
            <rect x="-60" y="48" width="120" height="12" rx="1" fill="#475569" stroke={ink} strokeWidth="1.2" />
            {[-50, -34, -18, 18, 34, 50].map((bx) => (
              <g key={bx}>
                <rect x={bx - 3.5} y="44" width="7" height="20" rx="1" fill="#CBD5E1" stroke="#14181F" strokeWidth="0.6" />
                <circle cx={bx} cy="54" r="2.2" fill="#0F2438" />
              </g>
            ))}
            <text x="-68" y="57" textAnchor="end" fill={vermilion} fontSize="9.5" fontWeight="700">API 6B + A193 B7 Bolts</text>

            {/* Double Pipe Ram BOP */}
            <rect x="-52" y="60" width="104" height="42" rx="3" fill="#B91C1C" stroke={ink} strokeWidth="1.5" />
            <rect x="-32" y="72" width="18" height="18" rx="1" fill="#64748B" stroke="#14181F" strokeWidth="0.8" />
            <rect x="14" y="72" width="18" height="18" rx="1" fill="#64748B" stroke="#14181F" strokeWidth="0.8" />
            <line x1="-70" y1="81" x2="-52" y2="81" stroke="#94A3B8" strokeWidth="5" />
            <line x1="52" y1="81" x2="70" y2="81" stroke="#94A3B8" strokeWidth="5" />
            <text x="-76" y="85" textAnchor="end" fill={dark ? '#FCA5A5' : '#991B1B'} fontSize="10.5" fontWeight="700">Pipe Ram BOP</text>
          </g>

          {/* ========== SUBSURFACE CASING, CEMENT, SHOE & 3–5 m RAT-HOLE ========== */}
          <g className="cursor-pointer" onClick={() => { setZone('shoe'); onSelectEquipment('open_hole_rathole'); }}>
            {/* Cement sheath */}
            <rect x="530" y="306" width="28" height="208" fill="url(#labCement)" stroke={muted} strokeWidth="1.2" />
            <rect x="632" y="306" width="28" height="208" fill="url(#labCement)" stroke={muted} strokeWidth="1.2" />
            {inputs.condition === 'CEMENT_CHANNEL' && (
              <path d="M 642 512 L 652 465 L 642 418 L 654 370" fill="none" stroke={vermilion} strokeWidth="4" strokeDasharray="7 4" className="lot-flow-fwd" />
            )}

            {/* Fluid column inside casing */}
            <rect x="567" y="306" width="56" height="208" fill={current.bopClosed && current.surfacePressure > 5 ? vermilion : cobalt} fillOpacity="0.2" />
            {/* Casing steel walls */}
            <rect x="558" y="306" width="9" height="208" fill="#475569" stroke={ink} strokeWidth="1" />
            <rect x="623" y="306" width="9" height="208" fill="#475569" stroke={ink} strokeWidth="1" />

            {/* Float Collar */}
            <rect x="567" y="446" width="56" height="12" fill="#B4690E" stroke={ink} strokeWidth="1" />
            <text x="520" y="456" textAnchor="end" fill={ink} fontSize="10.5" fontWeight="700">Float Collar</text>

            {/* Casing Shoe Triangles */}
            <polygon points="558,514 536,514 558,490" fill="#D97706" stroke={ink} strokeWidth="1.1" />
            <polygon points="632,514 654,514 632,490" fill="#D97706" stroke={ink} strokeWidth="1.1" />
            <text x="522" y="510" textAnchor="end" fill={dark ? '#FBBF24' : '#9A3412'} fontSize="11.5" fontWeight="700">
              Casing Shoe ({inputs.shoeTvd.toLocaleString()} {u.depth} TVD)
            </text>

            {/* PDC Drill Bit (rotates visually during Step 01) */}
            <g transform={`translate(595,${bitY})`}>
              <polygon points="-14,-12 14,-12 18,8 -18,8" fill="#334155" stroke={ink} strokeWidth="1.2" />
              <line x1="-13" y1="8" x2="13" y2="8" stroke="#D97706" strokeWidth="3.2" />
              <rect x="-152" y="-13" width="102" height="20" rx="3" fill={plateBg} stroke={muted} strokeWidth="0.9" />
              <text x="-101" y="-3" textAnchor="middle" dominantBaseline="middle" fill={ink} fontSize="9.5" fontWeight="700">
                {current.bitInsideShoe ? 'Bit in Shoe ✓' : 'Drilling...'}
              </text>
            </g>

            {/* Highlighted 3–5 m Open-Hole Rat-Hole */}
            <rect
              x="567"
              y="514"
              width="56"
              height="82"
              rx="3"
              fill={current.surfacePressure > 5 ? vermilion : cobalt}
              fillOpacity={0.22 + 0.25 * pFrac}
              stroke={current.surfacePressure > 5 ? vermilion : cobalt}
              strokeWidth="2.4"
              strokeDasharray="6 4"
            />
            {current.surfacePressure > 20 && (
              <g stroke={vermilion} strokeWidth="2.4">
                <line x1="576" y1="538" x2="548" y2="538" />
                <line x1="576" y1="568" x2="548" y2="568" />
                <line x1="614" y1="538" x2="642" y2="538" />
                <line x1="614" y1="568" x2="642" y2="568" />
              </g>
            )}

            {/* Right Callout Bracket */}
            <path d="M 666 516 L 682 516 L 682 594 L 666 594" fill="none" stroke={vermilion} strokeWidth="2.2" />
            <rect x="692" y="528" width="212" height="54" rx="4" fill={plateBg} stroke={vermilion} strokeWidth="1.5" />
            <text x="798" y="547" textAnchor="middle" fill={vermilion} fontSize="11" fontWeight="700">
              TEST ZONE: {inputs.ratHoleLength} {u.depth} Open Hole
            </text>
            <text x="798" y="566" textAnchor="middle" fill={ink} fontSize="10" fontFamily="monospace" fontWeight="700">
              BHP: {Math.round(current.bhpAtShoe)} {u.pressure} | EMW: {current.emwAtShoe.toFixed(2)}
            </text>

            {/* Propagating Hydraulic Fracture Wings */}
            {fracScale > 0.02 && (
              <g>
                <ellipse cx="567" cy="555" rx={24 + fracScale * 115} ry={16 + fracScale * 26} fill="url(#labFracGlow)" />
                <ellipse cx="623" cy="555" rx={24 + fracScale * 115} ry={16 + fracScale * 26} fill="url(#labFracGlow)" />
                <path d={`M 567 555 L ${567 - 28 - fracScale * 105} ${552 - fracScale * 14} L ${567 - 44 - fracScale * 130} ${560 + fracScale * 10}`} fill="none" stroke={dark ? '#ffedd5' : '#7c2d12'} strokeWidth={2.5 + fracScale * 2} strokeLinecap="round" />
                <path d={`M 623 555 L ${623 + 28 + fracScale * 105} ${550 + fracScale * 12} L ${623 + 46 + fracScale * 134} ${558 - fracScale * 14}`} fill="none" stroke={dark ? '#ffedd5' : '#7c2d12'} strokeWidth={2.5 + fracScale * 2} strokeLinecap="round" />
                <text x="595" y="628" textAnchor="middle" fill={vermilion} fontSize="11.5" fontWeight="700">
                  Fracture Initiated ({current.fractureLengthM.toFixed(2)} m)
                </text>
              </g>
            )}
          </g>
        </svg>
      </div>

      {/* Dedicated Bottom Playback & Slow-Mo Dock */}
      <div className="absolute inset-x-2.5 sm:inset-x-3 bottom-2 sm:bottom-3 z-10 max-w-[860px] mx-auto glass-hud rounded-[8px] px-2.5 py-2 sm:px-3.5 sm:py-2.5 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: crew.helmetColor }} />
            <span className="font-mono-num text-[11px] font-semibold text-[var(--accent-teal)]">0{step.stepNum}/08</span>
            <span className="font-semibold text-[var(--text-primary)] truncate">{lang === 'ar' ? step.titleAr : step.titleEn}</span>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: crew.helmetColor }} />
            {lang === 'ar' ? crew.nameAr : crew.nameEn}
          </span>
        </div>

        <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 sm:gap-2">
          <button type="button" onClick={() => onJumpStep(stepIdx - 1)} disabled={stepIdx === 0} className="lot-btn rounded-[4px] border border-[var(--border-hairline)] p-1.5 disabled:opacity-35 shrink-0">
            {lang === 'ar' ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
          </button>
          <button type="button" onClick={onTogglePlay} className="lot-btn inline-flex items-center gap-1.5 rounded-[4px] bg-[var(--accent-teal)] px-2.5 sm:px-3 py-1.5 text-[11px] font-semibold text-[var(--accent-teal-contrast)] shrink-0">
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{isPlaying ? (lang === 'ar' ? 'إيقاف' : 'Pause') : (lang === 'ar' ? 'تشغيل' : 'Play')}</span>
          </button>
          <button type="button" onClick={() => onJumpStep(stepIdx + 1)} disabled={stepIdx === 7} className="lot-btn rounded-[4px] border border-[var(--border-hairline)] p-1.5 disabled:opacity-35 shrink-0">
            {lang === 'ar' ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
          <button type="button" onClick={onReset} className="lot-btn rounded-[4px] border border-[var(--border-hairline)] p-1.5 text-[var(--text-secondary)] shrink-0">
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <input
            type="range"
            min={0}
            max={sim.totalTimeMin}
            step={0.05}
            value={current.tMin}
            onChange={(e) => onScrubTime(Number(e.target.value))}
            aria-label="2D Timeline"
            className="telemetry-slider flex-1 min-w-[70px]"
          />
          <button
            type="button"
            onClick={() => {
              const steps = [0.25, 0.5, 1, 2];
              onChangeSpeed(steps[(steps.indexOf(speed) + 1) % steps.length]);
            }}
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
                className={`lot-btn rounded-[3px] px-1.5 py-0.5 font-semibold ${
                  speed === sp ? 'bg-[var(--accent-teal)] text-[var(--accent-teal-contrast)]' : 'text-[var(--text-muted)]'
                }`}
              >
                {sp}×
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
