import React from 'react';
import type { LotSimulationResult, WellInputs } from '../engine/lotPhysics';
import { UI_COPY, type Lang } from '../data/i18n';
import { LotRealtimePlot } from './LotRealtimePlot';

interface PrintableReportProps {
  sim: LotSimulationResult;
  inputs: WellInputs;
  lang: Lang;
}

export const PrintableReport: React.FC<PrintableReportProps> = ({ sim, inputs, lang }) => {
  const t = UI_COPY[lang].print;
  const u = sim.unitLabels;
  const lopP = (sim.lopPoint ?? sim.fitTargetPoint)?.surfacePressure ?? 0;
  const lastPt = sim.points[sim.points.length - 1];
  const dateStr = new Date().toISOString().slice(0, 10);

  return (
    <div className="print-report-sheet hidden print:block bg-white text-black p-2">
      <div className="border-b-2 border-[#0F2740] pb-3 mb-4 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#0F2740]">{t.docTitle}</h1>
          <div className="text-xs text-slate-600 mt-1 lot-mono">
            Mode: {inputs.mode} • Condition: {inputs.condition} • Units: {inputs.units}
          </div>
        </div>
        <div className="text-xs text-slate-700 lot-mono">
          {t.dateLabel}: {dateStr}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4 text-xs">
        <div className="border border-slate-400 p-3">
          <h2 className="font-bold text-[#0F2740] mb-2 border-b border-slate-300 pb-1">{t.wellSummary}</h2>
          <table className="w-full lot-mono text-[11px]">
            <tbody>
              <tr><td className="py-0.5 text-slate-600">Shoe TVD</td><td className="py-0.5 font-bold text-end">{inputs.shoeTvd} {u.depth}</td></tr>
              <tr><td className="py-0.5 text-slate-600">Shoe MD</td><td className="py-0.5 font-bold text-end">{inputs.shoeMd} {u.depth}</td></tr>
              <tr><td className="py-0.5 text-slate-600">Test MW</td><td className="py-0.5 font-bold text-end">{inputs.mudWeight} {u.mudWeight}</td></tr>
              <tr><td className="py-0.5 text-slate-600">Next Section MW</td><td className="py-0.5 font-bold text-end">{inputs.nextSectionMw} {u.mudWeight}</td></tr>
              <tr><td className="py-0.5 text-slate-600">Open-Hole Rat-Hole</td><td className="py-0.5 font-bold text-end">{inputs.ratHoleLength} {u.depth}</td></tr>
              <tr><td className="py-0.5 text-slate-600">Pump Rate</td><td className="py-0.5 font-bold text-end">{inputs.pumpRate} {u.rate}</td></tr>
            </tbody>
          </table>
        </div>

        <div className="border border-slate-400 p-3">
          <h2 className="font-bold text-[#0F2740] mb-2 border-b border-slate-300 pb-1">{t.resultsSummary}</h2>
          <table className="w-full lot-mono text-[11px]">
            <tbody>
              <tr><td className="py-0.5 text-slate-600">Shoe Hydrostatic (P_h)</td><td className="py-0.5 font-bold text-end">{sim.shoeHydrostatic.toFixed(1)} {u.pressure}</td></tr>
              <tr><td className="py-0.5 text-slate-600">Surface Event P (LOP/FIT)</td><td className="py-0.5 font-bold text-end">{lopP.toFixed(1)} {u.pressure}</td></tr>
              <tr><td className="py-0.5 text-slate-600">EMW at Shoe</td><td className="py-0.5 font-bold text-end">{sim.emwLot.toFixed(3)} {u.mudWeight}</td></tr>
              <tr><td className="py-0.5 text-slate-600">Initial MAASP</td><td className="py-0.5 font-bold text-end">{sim.initialMaasp.toFixed(0)} {u.pressure}</td></tr>
              <tr><td className="py-0.5 text-slate-600">Next Section MAASP</td><td className="py-0.5 font-bold text-end">{sim.nextSectionMaasp.toFixed(0)} {u.pressure}</td></tr>
              <tr><td className="py-0.5 text-slate-600">Vol. Lost (V_p − V_bled)</td><td className="py-0.5 font-bold text-end">{sim.volumeLost.toFixed(2)} {u.volume}</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="border border-slate-400 p-3 mb-5">
        <h2 className="font-bold text-[#0F2740] text-xs mb-2">{t.plotTitle}</h2>
        <LotRealtimePlot sim={sim} current={lastPt} lang={lang} theme="light" showFullCurve compact />
      </div>

      <div className="grid grid-cols-2 gap-10 mt-10 text-xs">
        <div className="border-t border-black pt-2 font-semibold">{t.drillerSig}</div>
        <div className="border-t border-black pt-2 font-semibold">{t.companySig}</div>
      </div>
    </div>
  );
};
