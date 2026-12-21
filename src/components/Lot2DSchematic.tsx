import React from 'react';
import type { CurvePoint, LotSimulationResult, WellInputs } from '../engine/lotPhysics';
import { CREW_PROFILES, OPERATIONAL_STEPS } from '../data/lotKnowledge';
import { UI_COPY, type Lang } from '../data/i18n';
import type { ThemeMode } from '../scene/Lot3DViewport';

interface Lot2DSchematicProps {
  sim: LotSimulationResult;
  current: CurvePoint;
  inputs: WellInputs;
  lang: Lang;
  theme: ThemeMode;
  selectedEquipmentId: string | null;
  onSelectEquipment: (id: string) => void;
}

export const Lot2DSchematic: React.FC<Lot2DSchematicProps> = ({
  sim,
  current,
  inputs,
  lang,
  theme,
  selectedEquipmentId,
  onSelectEquipment,
}) => {
  const t = UI_COPY[lang].view2d;
  const dark = theme === 'dark';
  const step = OPERATIONAL_STEPS.find((s) => s.id === current.phaseId) ?? OPERATIONAL_STEPS[0];
  const u = sim.unitLabels;
  const maxP = Math.max(100, sim.maxSurfacePressure * 1.15);
  const pFrac = Math.min(1, current.surfacePressure / maxP);
  const needleDeg = -135 + pFrac * 270;
  const tankRemainingFrac = Math.max(
    0.15,
    1 - (current.volumePumped - current.volumeBled) / Math.max(0.1, sim.maxVolumePumped * 1.25)
  );
  const fracScale = Math.min(1, current.fractureLengthM / 3.2);

  const ink = dark ? '#E2E8F0' : '#14181F';
  const mutedInk = dark ? '#94A3B8' : '#4A525E';
  const plateBg = dark ? '#121824' : '#FFFFFF';
  const deckFill = dark ? '#1E293B' : '#0F2438';
  const skyTop = dark ? '#0B1220' : '#EBF2F8';
  const skyBot = dark ? '#141F32' : '#FAF8F4';
  const cobalt = dark ? '#38BDF8' : '#125EA8';
  const vermilion = dark ? '#F97316' : '#D64218';
  const emerald = dark ? '#34D399' : '#0F7A4D';

  const isSelected = (id: string) => selectedEquipmentId === id;
  const hiStroke = (id: string, fallback = ink) => (isSelected(id) ? vermilion : fallback);
  const hiWidth = (id: string, fallback = 1.3) => (isSelected(id) ? 2.8 : fallback);
  const isCrewActive = (role: string) => step.activeCrew === role;

  const bitY = current.bitInsideShoe ? 416 : 466;
  const annulusColor = current.bopClosed && current.surfacePressure > 5 ? vermilion : cobalt;
  const valveColor = (open: boolean) => (open ? emerald : vermilion);

  const CrewFigure: React.FC<{
    x: number;
    y: number;
    role: 'DRILLER' | 'ROUGHNECK' | 'CEMENTER' | 'COMPANY_MAN';
    armRaise?: boolean;
    armReach?: boolean;
  }> = ({ x, y, role, armRaise, armReach }) => {
    const profile = CREW_PROFILES[role];
    const active = isCrewActive(role);
    const label = lang === 'ar' ? profile.nameAr : profile.nameEn;
    return (
      <g
        transform={`translate(${x},${y})`}
        className="cursor-pointer"
        onClick={() =>
          onSelectEquipment(
            role === 'DRILLER'
              ? 'koomey_panel'
              : role === 'CEMENTER'
                ? 'triplex_pump'
                : role === 'ROUGHNECK'
                  ? 'choke_kill_manifold'
                  : 'pressure_gauges'
          )
        }
      >
        {active && (
          <circle cx="0" cy="-27" r="29" fill={profile.helmetColor} fillOpacity="0.14" stroke={profile.helmetColor} strokeWidth="1.5" strokeDasharray="4 3" className="lot-pulse-slow" />
        )}
        {/* Legs & boots */}
        <path d="M-5,-13 L-7,0 M5,-13 L7,0" stroke={dark ? '#334155' : '#1E293B'} strokeWidth="4.5" strokeLinecap="round" />
        <ellipse cx="-8" cy="1" rx="4.2" ry="2.2" fill="#291D14" />
        <ellipse cx="8" cy="1" rx="4.2" ry="2.2" fill="#291D14" />
        {/* Tapered torso & reflective vest */}
        <path d="M-11,-34 Q0,-37 11,-34 L9,-13 Q0,-11 -9,-13 Z" fill={role === 'COMPANY_MAN' ? '#D64218' : role === 'CEMENTER' ? '#125EA8' : role === 'ROUGHNECK' ? '#0F7A4D' : '#1E3A5F'} stroke={ink} strokeWidth="0.8" />
        <line x1="-9.5" y1="-25" x2="9.5" y2="-25" stroke="#FDE047" strokeWidth="2.3" />
        <line x1="-9" y1="-19" x2="9" y2="-19" stroke="#FDE047" strokeWidth="1.7" />
        {/* Arms */}
        <line x1="-10" y1="-31" x2={armReach ? -24 : -17} y2={armReach ? -22 : -15} stroke={dark ? '#64748B' : '#334155'} strokeWidth="3.8" strokeLinecap="round" />
        <line x1="10" y1="-31" x2={armRaise ? 22 : armReach ? 24 : 17} y2={armRaise ? -50 : armReach ? -20 : -15} stroke={dark ? '#64748B' : '#334155'} strokeWidth="3.8" strokeLinecap="round" />
        {/* Head + hard hat */}
        <circle cx="0" cy="-43" r="7.2" fill="#E6BE98" stroke={ink} strokeWidth="0.7" />
        <path d="M-9,-44 A9,8.5 0 0,1 9,-44 Z" fill={profile.helmetColor} stroke={ink} strokeWidth="0.8" />
        <rect x="-11" y="-45" width="22" height="2.4" rx="1" fill={profile.helmetColor} />
        <rect x="-34" y="5" width="68" height="15" rx="3" fill={plateBg} stroke={active ? profile.helmetColor : mutedInk} strokeWidth={active ? '1.5' : '0.9'} />
        <text x="0" y="13" textAnchor="middle" dominantBaseline="middle" fill={active ? profile.helmetColor : ink} fontSize="8.5" fontWeight="700">
          {label}
        </text>
      </g>
    );
  };

  const pLabel = `${Math.round(current.surfacePressure)} ${u.pressure}`;
  const bhpLabel = `${Math.round(current.bhpAtShoe)} ${u.pressure}`;
  const emwLabel = `${current.emwAtShoe.toFixed(2)} ${u.mudWeight}`;

  return (
    <div className="lot-plate p-3 sm:p-4 flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-[var(--text-primary)]">{t.title}</h3>
          <p className="text-xs text-[var(--text-secondary)]">{t.subtitle}</p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-[var(--text-secondary)] font-medium">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: emerald }} /> {t.openValve}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: vermilion }} /> {t.closedValve}
          </span>
        </div>
      </div>

      <div className="border border-[var(--border-strong)] overflow-hidden p-1 rounded-[4px]" style={{ backgroundColor: skyBot }}>
        <svg
          viewBox="0 0 820 560"
          className="w-full h-auto block select-none"
          style={{ direction: 'ltr' }}
          role="img"
          aria-label="Realistic 2D Leak-Off Test cross-section"
        >
          <defs>
            <linearGradient id="lotSky2d" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={skyTop} />
              <stop offset="100%" stopColor={skyBot} />
            </linearGradient>
            <pattern id="shalePat2d" width="16" height="8" patternUnits="userSpaceOnUse">
              <rect width="16" height="8" fill={dark ? '#232428' : '#DBD8D0'} />
              <line x1="0" y1="4" x2="10" y2="4" stroke={dark ? '#475569' : '#9B9890'} strokeWidth="0.9" />
            </pattern>
            <pattern id="sandPat2d" width="12" height="12" patternUnits="userSpaceOnUse">
              <rect width="12" height="12" fill={dark ? '#3B3022' : '#EEE2C9'} />
              <circle cx="3" cy="3" r="0.9" fill={dark ? '#8B6F47' : '#A98A54'} />
              <circle cx="9" cy="8" r="0.9" fill={dark ? '#8B6F47' : '#A98A54'} />
            </pattern>
            <pattern id="limePat2d" width="18" height="12" patternUnits="userSpaceOnUse">
              <rect width="18" height="12" fill={dark ? '#222B33' : '#DAE0E6'} />
              <line x1="0" y1="12" x2="18" y2="12" stroke={dark ? '#475569' : '#95A3AF'} strokeWidth="0.8" />
              <line x1="9" y1="0" x2="9" y2="12" stroke={dark ? '#475569' : '#95A3AF'} strokeWidth="0.8" />
            </pattern>
            <pattern id="cementHatch2d" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="8" height="8" fill={dark ? '#475569' : '#C9C6BC'} />
              <line x1="0" y1="0" x2="0" y2="8" stroke={dark ? '#94A3B8' : '#6E6B64'} strokeWidth="1.2" />
            </pattern>
            <radialGradient id="fracGlow2d" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={vermilion} stopOpacity="0.72" />
              <stop offset="100%" stopColor={vermilion} stopOpacity="0" />
            </radialGradient>
          </defs>

          <rect x="0" y="0" width="820" height="224" fill="url(#lotSky2d)" />

          {/* Subtle Rig Derrick Lattice Frame in Background */}
          <g stroke={dark ? '#334155' : '#CBD5E1'} strokeWidth="2" opacity="0.65">
            <line x1="342" y1="218" x2="368" y2="10" />
            <line x1="422" y1="218" x2="396" y2="10" />
            <line x1="348" y1="168" x2="416" y2="168" />
            <line x1="355" y1="115" x2="409" y2="115" />
            <line x1="362" y1="62" x2="402" y2="62" />
          </g>

          <rect x="0" y="218" width="820" height="16" fill={deckFill} />
          <line x1="0" y1="226" x2="820" y2="226" stroke="#FFFFFF" strokeOpacity="0.3" strokeWidth="1" strokeDasharray="12 10" />

          {/* Subsurface Lithology Strata */}
          <rect x="0" y="234" width="820" height="96" fill="url(#shalePat2d)" />
          <rect x="0" y="330" width="820" height="96" fill="url(#sandPat2d)" />
          <rect x="0" y="426" width="820" height="134" fill="url(#limePat2d)" />

          <text x="804" y="284" textAnchor="end" fill={mutedInk} fontSize="10" fontWeight="600">
            {lang === 'ar' ? 'Shale / صخر غطائي' : 'Shale Caprock'}
          </text>
          <text x="804" y="378" textAnchor="end" fill={dark ? '#D6B384' : '#6E5329'} fontSize="10" fontWeight="600">
            {lang === 'ar' ? 'Sandstone / حجر رملي' : 'Sandstone Strata'}
          </text>
          <text x="804" y="492" textAnchor="end" fill={ink} fontSize="10" fontWeight="700">
            {lang === 'ar' ? 'Limestone / طبقة الفحص' : 'Limestone (Test Zone)'}
          </text>

          {/* Treating Iron Flowline */}
          <path d="M 192 174 L 252 174 L 252 114 L 382 114 L 382 135" fill="none" stroke="#334155" strokeWidth="10" strokeLinejoin="round" onClick={() => onSelectEquipment('treating_iron')} className="cursor-pointer" />
          <path
            d="M 192 174 L 252 174 L 252 114 L 382 114 L 382 135"
            fill="none"
            stroke={current.cementValveOpen ? cobalt : '#94A3B8'}
            strokeWidth="4.5"
            strokeLinejoin="round"
            strokeDasharray={current.pumpRunning ? '10 8' : undefined}
            className={current.pumpRunning ? 'lot-flow-fwd cursor-pointer' : 'cursor-pointer'}
            onClick={() => onSelectEquipment('treating_iron')}
          />

          {current.isSurfaceLeaking && (
            <g transform="translate(252,114)">
              <circle cx="0" cy="0" r="14" fill={vermilion} fillOpacity="0.25" className="lot-pulse-slow" />
              <path d="M-4,-6 L-14,-24 M2,-6 L6,-28 M6,-4 L18,-20" stroke={cobalt} strokeWidth="2.4" strokeDasharray="3 3" className="lot-flow-fwd" />
              <rect x="-54" y="-44" width="108" height="17" rx="3" fill={vermilion} />
              <text x="0" y="-35" textAnchor="middle" dominantBaseline="middle" fill="#FFFFFF" fontSize="9" fontWeight="700">
                SURFACE LEAK!
              </text>
            </g>
          )}

          {/* Hammer unions */}
          <rect x="245" y="138" width="14" height="8" rx="1" fill="#D97706" stroke={ink} strokeWidth="0.6" />
          <rect x="308" y="107" width="8" height="14" rx="1" fill="#D97706" stroke={ink} strokeWidth="0.6" />

          {/* Cement Valve */}
          <g transform="translate(290,114)" className="cursor-pointer" onClick={() => onSelectEquipment('standpipe_manifold')}>
            <circle cx="0" cy="0" r="11" fill={plateBg} stroke={valveColor(current.cementValveOpen)} strokeWidth="2.6" />
            <path d="M-6,-5 L6,5 M-6,5 L6,-5" stroke={valveColor(current.cementValveOpen)} strokeWidth="2" />
            <text x="0" y="-17" textAnchor="middle" fill={ink} fontSize="8.5" fontWeight="700">
              {lang === 'ar' ? 'صمام التسميت' : 'Cement Valve'}
            </text>
          </g>

          {/* Rig Pump Isolation */}
          <path d="M 332 114 L 332 62 L 296 62" fill="none" stroke="#64748B" strokeWidth="6" />
          <g transform="translate(332,86)" className="cursor-pointer" onClick={() => onSelectEquipment('standpipe_manifold')}>
            <circle cx="0" cy="0" r="9.5" fill={plateBg} stroke={valveColor(current.standpipeValveOpen)} strokeWidth="2.2" />
            <path d="M-5,-4 L5,4 M-5,4 L5,-4" stroke={valveColor(current.standpipeValveOpen)} strokeWidth="1.8" />
            <text x="14" y="3" textAnchor="start" fill={mutedInk} fontSize="8" fontWeight="600">
              {lang === 'ar' ? 'عزل الحفارة' : 'Rig Pump Iso'}
            </text>
          </g>

          {/* Choke & Bleed Line */}
          <path d="M 432 198 L 538 198 L 538 176 L 598 176" fill="none" stroke="#334155" strokeWidth="9" strokeLinejoin="round" onClick={() => onSelectEquipment('choke_kill_manifold')} className="cursor-pointer" />
          <path
            d="M 432 198 L 538 198 L 538 176 L 598 176"
            fill="none"
            stroke={current.bleedValveOpen ? emerald : current.surfacePressure > 5 ? vermilion : '#94A3B8'}
            strokeWidth="4"
            strokeDasharray={current.bleedValveOpen ? '9 7' : undefined}
            className={current.bleedValveOpen ? 'lot-flow-fwd' : ''}
          />
          <g transform="translate(495,198)" className="cursor-pointer" onClick={() => onSelectEquipment('choke_kill_manifold')}>
            <circle cx="0" cy="0" r="11" fill={plateBg} stroke={valveColor(current.bleedValveOpen)} strokeWidth="2.5" />
            <polygon points="-5,-5 5,0 -5,5" fill={valveColor(current.bleedValveOpen)} />
            <text x="0" y="-17" textAnchor="middle" fill={ink} fontSize="8.5" fontWeight="700">
              {lang === 'ar' ? 'التفريغ / Choke' : 'Choke / Bleed'}
            </text>
          </g>

          {/* Return Tank */}
          <g transform="translate(596,144)" className="cursor-pointer" onClick={() => onSelectEquipment('displacement_tank')}>
            <rect x="0" y="0" width="54" height="72" rx="3" fill={plateBg} stroke={hiStroke('displacement_tank')} strokeWidth="1.5" />
            <rect x="4" y={66 - Math.min(54, (current.volumeBled / Math.max(0.1, sim.maxVolumePumped)) * 50)} width="46" height={Math.min(54, (current.volumeBled / Math.max(0.1, sim.maxVolumePumped)) * 50)} fill={emerald} fillOpacity="0.45" />
            <text x="27" y="13" textAnchor="middle" fill={mutedInk} fontSize="7.5" fontWeight="700">RETURN</text>
            <text x="27" y="24" textAnchor="middle" fill={emerald} fontSize="8" fontFamily="monospace" fontWeight="700">
              {current.volumeBled.toFixed(1)} {u.volume}
            </text>
          </g>

          {/* Displacement Tank */}
          <g transform="translate(36,120)" className="cursor-pointer" onClick={() => onSelectEquipment('displacement_tank')}>
            <rect x="0" y="0" width="56" height="96" rx="3" fill={plateBg} stroke={hiStroke('displacement_tank', cobalt)} strokeWidth={hiWidth('displacement_tank')} />
            <rect x="4" y={92 - 84 * tankRemainingFrac} width="48" height={84 * tankRemainingFrac} fill={cobalt} fillOpacity="0.42" />
            {[20, 38, 56, 74].map((ty) => (
              <line key={ty} x1="4" y1={ty} x2="18" y2={ty} stroke={ink} strokeWidth="1.1" />
            ))}
            <text x="28" y="-8" textAnchor="middle" fill={cobalt} fontSize="8.5" fontWeight="700">
              {lang === 'ar' ? 'خزان القياس' : 'Disp. Tank'}
            </text>
          </g>

          {/* Triplex Cementing Pump */}
          <g transform="translate(104,142)" className="cursor-pointer" onClick={() => onSelectEquipment('triplex_pump')}>
            <rect x="0" y="0" width="88" height="72" rx="3" fill="#0F2438" stroke={hiStroke('triplex_pump', '#0F2438')} strokeWidth={hiWidth('triplex_pump')} />
            <rect x="6" y="10" width="32" height="52" rx="2" fill="#475569" stroke="#CBD5E1" strokeWidth="1" />
            {[22, 36, 50].map((py, idx) => (
              <rect key={idx} x={38 + (current.pumpRunning ? Math.sin(current.tMin * 16 + idx * 2.1) * 5 : 0)} y={py - 4} width="20" height="8" rx="1" fill="#F8FAFC" />
            ))}
            <text x="44" y="-8" textAnchor="middle" fill={ink} fontSize="8.5" fontWeight="700">
              {lang === 'ar' ? 'مضخة التسميت' : 'Triplex Pump'}
            </text>
            <text x="44" y="64" textAnchor="middle" fill={current.pumpRunning ? '#4ADE80' : '#CBD5E1'} fontSize="8" fontFamily="monospace" fontWeight="700">
              {current.pumpRunning ? `${inputs.pumpRate} ${u.rate}` : 'STOPPED'}
            </text>
          </g>

          {/* Analog Gauge */}
          <g transform="translate(472,72)" className="cursor-pointer" onClick={() => onSelectEquipment('pressure_gauges')}>
            <circle cx="0" cy="0" r="34" fill="#0F2438" stroke={hiStroke('pressure_gauges', '#0F2438')} strokeWidth={hiWidth('pressure_gauges', 2)} />
            <circle cx="0" cy="0" r="29" fill={plateBg} stroke="#94A3B8" strokeWidth="0.9" />
            <path d="M 16 -22 A 27 27 0 0 1 25 11" fill="none" stroke={vermilion} strokeWidth="3" strokeLinecap="round" />
            <path d="M -22 14 A 27 27 0 0 1 16 -22" fill="none" stroke={emerald} strokeWidth="2.4" strokeLinecap="round" />
            <g transform={`rotate(${needleDeg})`}>
              <line x1="0" y1="4" x2="0" y2="-21" stroke={vermilion} strokeWidth="2.2" strokeLinecap="round" />
            </g>
            <circle cx="0" cy="0" r="3" fill={ink} />
            <text x="0" y="20" textAnchor="middle" fill={ink} fontSize="8" fontFamily="monospace" fontWeight="700">
              {pLabel}
            </text>
            <text x="0" y="-41" textAnchor="middle" fill={ink} fontSize="8.5" fontWeight="700">
              SPP / Annulus
            </text>
          </g>

          {/* Koomey Panel */}
          <g transform="translate(668,128)" className="cursor-pointer" onClick={() => onSelectEquipment('koomey_panel')}>
            <rect x="0" y="0" width="66" height="86" rx="3" fill="#0F2438" stroke={hiStroke('koomey_panel', '#0F2438')} strokeWidth={hiWidth('koomey_panel')} />
            <circle cx="20" cy="20" r="5" fill={current.bopClosed ? '#475569' : '#22C55E'} />
            <circle cx="46" cy="20" r="5" fill={current.bopClosed ? '#EF4444' : '#475569'} />
            <line x1="33" y1="56" x2={current.bopClosed ? 48 : 18} y2="36" stroke="#FBBF24" strokeWidth="4" strokeLinecap="round" />
            <circle cx={current.bopClosed ? 48 : 18} cy="36" r="4.5" fill="#F59E0B" />
            <text x="33" y="75" textAnchor="middle" fill="#FFFFFF" fontSize="7.5" fontWeight="700">
              {current.bopClosed ? 'BOP CLOSED' : 'BOP OPEN'}
            </text>
            <text x="33" y="-8" textAnchor="middle" fill={ink} fontSize="8.5" fontWeight="700">Koomey Panel</text>
          </g>

          {/* Wellhead & BOP Stack */}
          <g transform="translate(382,135)">
            <rect x="-8" y="-12" width="16" height={bitY - 123} fill="#94A3B8" stroke={ink} strokeWidth="0.9" />
            {current.pumpRunning && (
              <line x1="0" y1="0" x2="0" y2={bitY - 140} stroke={cobalt} strokeWidth="3.5" strokeDasharray="8 10" className="lot-flow-fwd" />
            )}

            <g className="cursor-pointer" onClick={() => onSelectEquipment('annular_bop')}>
              <path d="M-36,0 L36,0 L42,18 L34,36 L-34,36 L-42,18 Z" fill="#D97706" stroke={hiStroke('annular_bop')} strokeWidth={hiWidth('annular_bop', 1.3)} />
              <rect x={current.bopClosed ? -24 : -32} y="11" width={current.bopClosed ? 16 : 12} height="14" rx="2" fill="#14181F" />
              <rect x={current.bopClosed ? 8 : 20} y="11" width={current.bopClosed ? 16 : 12} height="14" rx="2" fill="#14181F" />
              <text x="-48" y="21" textAnchor="end" fill={ink} fontSize="8.5" fontWeight="700">Annular BOP</text>
            </g>

            <g className="cursor-pointer" onClick={() => onSelectEquipment('api_flange_bolts')}>
              <rect x="-46" y="36" width="92" height="9" rx="1" fill="#475569" stroke={hiStroke('api_flange_bolts')} strokeWidth={hiWidth('api_flange_bolts', 1)} />
              {[-38, -24, 24, 38].map((bx) => (
                <circle key={bx} cx={bx} cy="40.5" r="2.2" fill="#FFFFFF" stroke="#14181F" strokeWidth="0.5" />
              ))}
              <text x="-52" y="43" textAnchor="end" fill={mutedInk} fontSize="7.5" fontWeight="600">API 6B + RX</text>
            </g>

            <g className="cursor-pointer" onClick={() => onSelectEquipment('pipe_ram_bop')}>
              <rect x="-40" y="45" width="80" height="32" rx="2" fill="#B91C1C" stroke={hiStroke('pipe_ram_bop')} strokeWidth={hiWidth('pipe_ram_bop', 1.2)} />
              <line x1="-54" y1="61" x2="-40" y2="61" stroke="#64748B" strokeWidth="4" />
              <line x1="40" y1="61" x2="54" y2="61" stroke="#64748B" strokeWidth="4" />
              <text x="-58" y="64" textAnchor="end" fill={dark ? '#FCA5A5' : '#991B1B'} fontSize="8.5" fontWeight="700">Pipe Ram BOP</text>
            </g>

            <rect x="-46" y="77" width="92" height="9" rx="1" fill="#475569" stroke={ink} strokeWidth="0.8" />
          </g>

          {/* Subsurface Wellbore, Cement, Float Collar, Shoe & Rat-Hole */}
          <g className="cursor-pointer" onClick={() => onSelectEquipment('cement_sheath')}>
            <rect x="330" y="234" width="22" height="202" fill="url(#cementHatch2d)" stroke={hiStroke('cement_sheath', mutedInk)} strokeWidth={hiWidth('cement_sheath', 1)} />
            <rect x="412" y="234" width="22" height="202" fill="url(#cementHatch2d)" stroke={hiStroke('cement_sheath', mutedInk)} strokeWidth={hiWidth('cement_sheath', 1)} />
            {inputs.condition === 'CEMENT_CHANNEL' && (
              <path d="M 418 434 L 426 392 L 420 356 L 429 318" fill="none" stroke={vermilion} strokeWidth="3.5" strokeDasharray="6 4" className="lot-flow-fwd" />
            )}
          </g>

          <rect x="358" y="234" width="48" height="202" fill={annulusColor} fillOpacity="0.18" />
          <g className="cursor-pointer" onClick={() => onSelectEquipment('casing_string')}>
            <rect x="351" y="234" width="7" height="202" fill="#475569" stroke={hiStroke('casing_string')} strokeWidth={hiWidth('casing_string', 0.8)} />
            <rect x="406" y="234" width="7" height="202" fill="#475569" stroke={hiStroke('casing_string')} strokeWidth={hiWidth('casing_string', 0.8)} />
          </g>

          <g className="cursor-pointer" onClick={() => onSelectEquipment('float_collar')}>
            <rect x="358" y="376" width="48" height="10" fill="#B4690E" fillOpacity="0.72" stroke={hiStroke('float_collar')} strokeWidth="0.9" />
            <text x="322" y="384" textAnchor="end" fill={ink} fontSize="8.5" fontWeight="700">Float Collar</text>
          </g>

          <g transform={`translate(382,${bitY})`} className="cursor-pointer" onClick={() => onSelectEquipment('drillstring_bit')}>
            <polygon points="-11,-10 11,-10 15,6 -15,6" fill="#334155" stroke={hiStroke('drillstring_bit')} strokeWidth={hiWidth('drillstring_bit', 1.2)} />
            <line x1="-10" y1="6" x2="10" y2="6" stroke="#D97706" strokeWidth="2.5" />
            <rect x="-182" y="-12" width="124" height="17" rx="3" fill={plateBg} stroke={mutedInk} strokeWidth="0.9" />
            <text x="-120" y="-3.5" textAnchor="middle" dominantBaseline="middle" fill={ink} fontSize="8" fontWeight="700">
              {current.bitInsideShoe ? 'Bit parked in shoe ✓' : 'Bit drilling rat-hole'}
            </text>
          </g>

          <g className="cursor-pointer" onClick={() => onSelectEquipment('casing_shoe')}>
            <polygon points="351,436 334,436 351,416" fill="#D97706" stroke={ink} strokeWidth="0.9" />
            <polygon points="413,436 430,436 413,416" fill="#D97706" stroke={ink} strokeWidth="0.9" />
            <text x="324" y="432" textAnchor="end" fill={dark ? '#FBBF24' : '#9A3412'} fontSize="9.5" fontWeight="700">
              Casing Shoe ({inputs.shoeTvd.toLocaleString()} {u.depth} TVD)
            </text>
          </g>

          <g className="cursor-pointer" onClick={() => onSelectEquipment('open_hole_rathole')}>
            <rect
              x="358"
              y="436"
              width="48"
              height="68"
              rx="2"
              fill={current.surfacePressure > 5 ? vermilion : cobalt}
              fillOpacity={0.20 + 0.25 * pFrac}
              stroke={hiStroke('open_hole_rathole', cobalt)}
              strokeWidth={hiWidth('open_hole_rathole', 2)}
              strokeDasharray="5 3"
            />
            {current.surfacePressure > 20 && (
              <g stroke={vermilion} strokeWidth="2">
                <line x1="366" y1="454" x2="346" y2="454" />
                <line x1="366" y1="478" x2="346" y2="478" />
                <line x1="398" y1="454" x2="418" y2="454" />
                <line x1="398" y1="478" x2="418" y2="478" />
              </g>
            )}
            <path d="M 442 438 L 456 438 L 456 502 L 442 502" fill="none" stroke={vermilion} strokeWidth="2" />
            <rect x="464" y="446" width="194" height="48" rx="3" fill={plateBg} stroke={vermilion} strokeWidth="1.3" />
            <text x="561" y="463" textAnchor="middle" fill={vermilion} fontSize="9.5" fontWeight="700">
              TEST ZONE: {inputs.ratHoleLength} {u.depth} Open Hole
            </text>
            <text x="561" y="479" textAnchor="middle" fill={ink} fontSize="8.5" fontFamily="monospace" fontWeight="700">
              BHP: {bhpLabel} | EMW: {emwLabel}
            </text>
          </g>

          {fracScale > 0.02 && (
            <g>
              <ellipse cx="358" cy="470" rx={22 + fracScale * 95} ry={14 + fracScale * 22} fill="url(#fracGlow2d)" />
              <ellipse cx="406" cy="470" rx={22 + fracScale * 95} ry={14 + fracScale * 22} fill="url(#fracGlow2d)" />
              <path d={`M 358 470 L ${358 - 22 - fracScale * 88} ${468 - fracScale * 10} L ${358 - 35 - fracScale * 110} ${474 + fracScale * 8}`} fill="none" stroke={dark ? '#FFEDD5' : '#7C2D12'} strokeWidth={2 + fracScale * 1.8} strokeLinecap="round" />
              <path d={`M 406 470 L ${406 + 22 + fracScale * 88} ${466 + fracScale * 9} L ${406 + 38 + fracScale * 112} ${472 - fracScale * 11}`} fill="none" stroke={dark ? '#FFEDD5' : '#7C2D12'} strokeWidth={2 + fracScale * 1.8} strokeLinecap="round" />
              <text x="382" y="532" textAnchor="middle" fill={dark ? '#FDBA74' : '#9A3412'} fontSize="9.5" fontWeight="700">
                Fracture Initiated ({current.fractureLengthM.toFixed(2)} m)
              </text>
            </g>
          )}

          <CrewFigure x={764} y={208} role="DRILLER" armReach={current.phaseId === '04_CLOSE_BOP' || current.phaseId === '08_BLEED_OFF_OPEN'} />
          <CrewFigure x={542} y={208} role="ROUGHNECK" armReach={current.phaseId === '03_LINE_UP' || current.phaseId === '08_BLEED_OFF_OPEN'} />
          <CrewFigure x={228} y={208} role="CEMENTER" armReach={current.pumpRunning} />
          <CrewFigure x={590} y={114} role="COMPANY_MAN" armRaise={current.phaseId === '06_LEAK_OFF_EVENT'} />

          <rect x="16" y="514" width="276" height="30" rx="3" fill={plateBg} stroke={mutedInk} strokeWidth="1" />
          <text x="154" y="529" textAnchor="middle" dominantBaseline="middle" fill={ink} fontSize="9.5" fontFamily="monospace" fontWeight="700">
            P_surf: {pLabel}  •  V_p: {current.volumePumped.toFixed(2)} {u.volume}
          </text>
        </svg>
      </div>
    </div>
  );
};
