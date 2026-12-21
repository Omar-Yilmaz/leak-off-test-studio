import React from 'react';
import katex from 'katex';
import { BookOpen, Calculator } from 'lucide-react';
import type { LotSimulationResult, WellInputs } from '../engine/lotPhysics';
import { AUTHORITATIVE_SOURCES } from '../data/lotKnowledge';
import { UI_COPY, type Lang } from '../data/i18n';

interface FormulasAndSourcesProps {
  sim: LotSimulationResult;
  inputs: WellInputs;
  lang: Lang;
}

const MathBlock: React.FC<{ tex: string }> = ({ tex }) => {
  const html = katex.renderToString(tex, {
    displayMode: true,
    throwOnError: false,
    strict: false,
  });
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
};

export const FormulasAndSources: React.FC<FormulasAndSourcesProps> = ({ sim, inputs, lang }) => {
  const t = UI_COPY[lang].formulas;
  const u = sim.unitLabels;
  const kStr = inputs.units === 'API' ? '0.052' : '0.0981';
  const lopP = (sim.lopPoint ?? sim.fitTargetPoint)?.surfacePressure ?? 0;

  const minW = inputs.porePressureEmw * 0.88;
  const maxW = Math.max(sim.emwLot * 1.1, inputs.nextSectionMw * 1.15);
  const pct = (val: number) => Math.max(0, Math.min(100, ((val - minW) / (maxW - minW)) * 100));

  return (
    <div className="flex flex-col gap-5">
      <section className="lot-plate p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Calculator className="h-4 w-4 text-[var(--accent-signal)]" />
            <span>{t.iwcfTitle}</span>
          </h2>
          <span className="text-xs lot-mono rounded-[4px] border border-[var(--border-hairline)] bg-[var(--surface-inset)] px-2.5 py-1 text-[var(--accent-cobalt)] font-semibold">
            TVD = {inputs.shoeTvd.toLocaleString()} {u.depth} | MD = {inputs.shoeMd.toLocaleString()} {u.depth}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-5 text-sm">
          <div className="lot-inset p-3">
            <div className="text-xs text-[var(--text-muted)]">{t.cardA}</div>
            <div className="lot-mono text-lg font-bold text-[var(--accent-signal)] mt-0.5">
              {lopP.toFixed(1)} {u.pressure}
            </div>
          </div>
          <div className="lot-inset p-3">
            <div className="text-xs text-[var(--text-muted)]">{t.cardB}</div>
            <div className="lot-mono text-lg font-bold text-[var(--accent-cobalt)] mt-0.5">
              {inputs.mudWeight.toFixed(3)} {u.mudWeight}
            </div>
          </div>
          <div className="lot-inset p-3">
            <div className="text-xs text-[var(--text-muted)]">{t.cardC}</div>
            <div className="lot-mono text-lg font-bold text-[var(--accent-safe)] mt-0.5">
              {sim.emwLot.toFixed(3)} {u.mudWeight}
            </div>
          </div>
          <div className="lot-inset p-3">
            <div className="text-xs text-[var(--text-muted)]">{t.cardD}</div>
            <div className="lot-mono text-lg font-bold text-[var(--text-primary)] mt-0.5">
              {sim.nextSectionMaasp.toFixed(0)} {u.pressure}
            </div>
          </div>
        </div>

        {/* SVG Safe Mud Window Range Chart */}
        <div className="lot-inset p-4">
          <div className="flex flex-wrap justify-between text-xs text-[var(--text-secondary)] mb-2 gap-2">
            <span className="font-semibold text-[var(--text-primary)]">{t.mudWindowTitle}</span>
            <span className="lot-mono text-[var(--accent-safe)] font-bold">
              {inputs.porePressureEmw.toFixed(2)} → {sim.emwLot.toFixed(2)} {u.mudWeight}
            </span>
          </div>
          <svg viewBox="0 0 600 44" className="w-full h-11 block" style={{ direction: 'ltr' }} role="img" aria-label="Safe Mud Window Range Bar">
            <rect x="0" y="12" width="600" height="22" fill="var(--surface-inset)" stroke="var(--border-strong)" strokeWidth="1" />
            <rect x="0" y="12" width={(pct(inputs.porePressureEmw) / 100) * 600} height="22" fill="#D64218" fillOpacity="0.28" />
            <rect
              x={(pct(inputs.porePressureEmw) / 100) * 600}
              y="12"
              width={Math.max(8, ((pct(sim.emwLot) - pct(inputs.porePressureEmw)) / 100) * 600)}
              height="22"
              fill="#127347"
              fillOpacity="0.26"
              stroke="#127347"
              strokeWidth="1"
            />
            <rect
              x={(pct(sim.emwLot) / 100) * 600}
              y="12"
              width={((100 - pct(sim.emwLot)) / 100) * 600}
              height="22"
              fill="#B4690E"
              fillOpacity="0.25"
            />
            {/* Test MW marker triangle */}
            <polygon
              points={`${(pct(inputs.mudWeight) / 100) * 600},11 ${(pct(inputs.mudWeight) / 100) * 600 - 5},3 ${(pct(inputs.mudWeight) / 100) * 600 + 5},3`}
              fill="#155E9E"
            />
            <line
              x1={(pct(inputs.mudWeight) / 100) * 600}
              y1="11"
              x2={(pct(inputs.mudWeight) / 100) * 600}
              y2="34"
              stroke="#155E9E"
              strokeWidth="2"
            />
            {/* Next MW marker triangle */}
            <polygon
              points={`${(pct(inputs.nextSectionMw) / 100) * 600},35 ${(pct(inputs.nextSectionMw) / 100) * 600 - 5},43 ${(pct(inputs.nextSectionMw) / 100) * 600 + 5},43`}
              fill="#B4690E"
            />
            <line
              x1={(pct(inputs.nextSectionMw) / 100) * 600}
              y1="12"
              x2={(pct(inputs.nextSectionMw) / 100) * 600}
              y2="35"
              stroke="#B4690E"
              strokeWidth="2"
              strokeDasharray="3 2"
            />
          </svg>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] mt-2 text-[var(--text-secondary)]">
            <div><span className="inline-block h-2 w-2 rounded-full bg-[#D64218] me-1" />{t.poreLabel} (<bdi dir="ltr">{inputs.porePressureEmw.toFixed(2)}</bdi>)</div>
            <div><span className="inline-block h-2 w-2 rounded-full bg-[#155E9E] me-1" />{t.testMwLabel} (<bdi dir="ltr">{inputs.mudWeight.toFixed(2)}</bdi>)</div>
            <div><span className="inline-block h-2 w-2 rounded-full bg-[#B4690E] me-1" />{t.nextMwLabel} (<bdi dir="ltr">{inputs.nextSectionMw.toFixed(2)}</bdi>)</div>
            <div><span className="inline-block h-2 w-2 rounded-full bg-[#127347] me-1" />{t.lotLimitLabel} (<bdi dir="ltr">{sim.emwLot.toFixed(2)}</bdi>)</div>
          </div>
        </div>
      </section>

      {/* Core Equations */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="lot-plate p-4">
          <h3 className="text-sm font-bold mb-1">{t.eq1Title}</h3>
          <MathBlock tex={`P_h = ${kStr} \\times \\text{MW} \\times \\text{TVD}_{\\text{shoe}}`} />
          <p className="text-xs text-[var(--text-secondary)]">
            <bdi dir="ltr" className="lot-mono font-bold text-[var(--accent-cobalt)]">{sim.shoeHydrostatic.toFixed(1)} {u.pressure}</bdi> — {t.eq1Note}
          </p>
        </div>

        <div className="lot-plate p-4">
          <h3 className="text-sm font-bold mb-1">{t.eq2Title}</h3>
          <MathBlock tex={`\\text{EMW}_{\\text{LOT}} = \\text{MW}_{\\text{test}} + \\frac{P_{\\text{LOP}}}{${kStr} \\times \\text{TVD}_{\\text{shoe}}}`} />
          <p className="text-xs text-[var(--text-secondary)]">
            {t.eq2Note} <bdi dir="ltr" className="lot-mono font-bold text-[var(--accent-safe)]">{sim.fractureGradientPsiPerFt.toFixed(3)} psi/ft</bdi>
          </p>
        </div>

        <div className="lot-plate p-4">
          <h3 className="text-sm font-bold mb-1">{t.eq3Title}</h3>
          <MathBlock tex={`\\text{MAASP} = ${kStr} \\times (\\text{EMW}_{\\text{LOT}} - \\text{MW}_{\\text{curr}}) \\times \\text{TVD}_{\\text{shoe}}`} />
          <p className="text-xs text-[var(--text-secondary)]">
            <bdi dir="ltr" className="lot-mono font-semibold text-[var(--text-primary)]">{sim.initialMaasp.toFixed(0)} → {sim.nextSectionMaasp.toFixed(0)} {u.pressure}</bdi>
          </p>
        </div>

        <div className="lot-plate p-4">
          <h3 className="text-sm font-bold mb-1">{t.eq4Title}</h3>
          <MathBlock tex={`\\frac{dP}{dV} = \\frac{1}{c_{\\text{eff}} \\cdot V_{\\text{well}}(MD)}, \\quad V_{\\text{lost}} = V_{\\text{pumped}} - V_{\\text{bled}}`} />
          <p className="text-xs text-[var(--text-secondary)]">
            <bdi dir="ltr" className="lot-mono text-[var(--accent-cobalt)] font-semibold">{sim.wellboreFluidVolume.toFixed(1)} {u.volume}</bdi> • <bdi dir="ltr" className="lot-mono text-[var(--accent-signal)] font-semibold">{sim.linearSlope.toFixed(1)} {u.slope}</bdi>
          </p>
        </div>
      </section>

      {/* Worked Examples */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="lot-plate p-4 text-sm">
          <h3 className="font-bold text-[var(--accent-signal)] mb-2">{t.ex1Title}</h3>
          <ul className="space-y-1 text-xs lot-mono text-[var(--text-primary)]">
            <li>TVD = 8,500 ft | MD = 9,200 ft | MW = 10.5 ppg | LOP = 1,420 psi</li>
            <li>P_h = 0.052 × 10.5 × 8500 = 4,641 psi</li>
            <li>EMW = 10.5 + 1420 / (0.052 × 8500) = 13.713 ppg</li>
            <li>MAASP (@11.5 ppg) = 0.052 × (13.713 − 11.5) × 8500 = 978 psi</li>
          </ul>
        </div>
        <div className="lot-plate p-4 text-sm">
          <h3 className="font-bold text-[var(--accent-cobalt)] mb-2">{t.ex2Title}</h3>
          <ul className="space-y-1 text-xs lot-mono text-[var(--text-primary)]">
            <li>TVD = 2,500 m | MD = 2,650 m | MW = 1.25 g/cm³ | LOP = 95 bar</li>
            <li>P_h = 0.0981 × 1.25 × 2500 = 306.6 bar</li>
            <li>EMW = 1.25 + 95 / (0.0981 × 2500) = 1.637 g/cm³</li>
            <li>MAASP (@1.38 g/cm³) = 0.0981 × (1.637 − 1.38) × 2500 = 63.1 bar</li>
          </ul>
        </div>
      </section>

      {/* Authoritative Sources */}
      <section className="lot-plate p-5">
        <h2 className="text-base font-bold flex items-center gap-2 mb-3">
          <BookOpen className="h-4 w-4 text-[var(--accent-signal)]" />
          <span>{t.sourcesTitle}</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {AUTHORITATIVE_SOURCES.map((src) => (
            <div key={src.id} className="lot-inset p-3.5">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="lot-mono text-xs font-bold text-[var(--accent-signal)]">{src.code}</span>
                <span className="lot-mono text-[11px] text-[var(--text-muted)]">{src.year}</span>
              </div>
              <div className="text-xs font-semibold text-[var(--text-primary)] mb-1">
                <bdi dir="ltr">{src.title}</bdi>
              </div>
              <div className="text-[11px] text-[var(--accent-cobalt)] font-medium mb-1.5">
                <bdi dir="ltr">{src.authors}</bdi>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {lang === 'ar' ? src.scopeAr : src.scopeEn}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
