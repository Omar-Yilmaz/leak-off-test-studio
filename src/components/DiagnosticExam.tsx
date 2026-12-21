import React, { useMemo, useState } from 'react';
import katex from 'katex';
import { Award, CheckCircle2, RefreshCw, XCircle } from 'lucide-react';
import type { UnitSystem } from '../engine/lotPhysics';
import {
  generateExamCase,
  gradeExamSubmission,
  type ExamDiagnosisOption,
  type ExamGradeResult,
} from '../engine/examGenerator';
import { UI_COPY, type Lang } from '../data/i18n';
import { LotRealtimePlot } from './LotRealtimePlot';
import type { ThemeMode } from '../scene/Lot3DViewport';

interface DiagnosticExamProps {
  units: UnitSystem;
  lang: Lang;
  theme: ThemeMode;
}

const MathBlock: React.FC<{ tex: string }> = ({ tex }) => (
  <div dangerouslySetInnerHTML={{ __html: katex.renderToString(tex, { displayMode: true, throwOnError: false }) }} />
);

export const DiagnosticExam: React.FC<DiagnosticExamProps> = ({ units, lang, theme }) => {
  const t = UI_COPY[lang].exam;
  const [seed, setSeed] = useState<number>(101);
  const [selectedDiag, setSelectedDiag] = useState<ExamDiagnosisOption | null>(null);
  const [emwInput, setEmwInput] = useState<string>('');
  const [maaspInput, setMaaspInput] = useState<string>('');
  const [grade, setGrade] = useState<ExamGradeResult | null>(null);
  const [streak, setStreak] = useState<number>(0);

  const examCase = useMemo(() => generateExamCase(seed, units), [seed, units]);
  const u = examCase.sim.unitLabels;
  const kStr = units === 'API' ? '0.052' : '0.0981';

  const handleNewCase = () => {
    setSeed((s) => s + 17);
    setSelectedDiag(null);
    setEmwInput('');
    setMaaspInput('');
    setGrade(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = gradeExamSubmission(examCase, selectedDiag, Number(emwInput), Number(maaspInput));
    setGrade(res);
    setStreak((prev) => (res.totalPoints === 100 ? prev + 1 : 0));
  };

  const diagOptions: Array<[ExamDiagnosisOption, string]> = [
    ['NORMAL_LOT', t.optNormal],
    ['VALID_FIT', t.optFit],
    ['CEMENT_CHANNEL', t.optChannel],
    ['SURFACE_LEAK', t.optLeak],
  ];

  const lastPt = examCase.sim.points[examCase.sim.points.length - 1];

  return (
    <div className="flex flex-col gap-4">
      {/* Header Plate */}
      <div className="lot-plate p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[var(--text-primary)]">{t.title}</h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-0.5">{t.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="lot-inset px-3 py-1.5 inline-flex items-center gap-1.5">
            <Award className="h-4 w-4 text-[var(--accent-caution)]" />
            <span className="text-[var(--text-secondary)]">{t.streak}:</span>
            <span className="lot-mono font-bold text-[var(--text-primary)]">{streak}</span>
          </div>
          {grade && (
            <div className="lot-inset px-3 py-1.5 inline-flex items-center gap-1.5">
              <span className="text-[var(--text-secondary)]">{t.scoreLabel}:</span>
              <span
                className={`lot-mono font-bold ${
                  grade.totalPoints >= 85
                    ? 'text-[var(--accent-safe)]'
                    : grade.totalPoints >= 50
                      ? 'text-[var(--accent-caution)]'
                      : 'text-[var(--accent-signal)]'
                }`}
              >
                {grade.totalPoints}/{grade.maxPoints}
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={handleNewCase}
            className="lot-btn inline-flex items-center gap-1.5 rounded-[2px] bg-[var(--surface-shell)] px-3 py-1.5 font-semibold text-white hover:bg-[var(--surface-shell-hover)]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{t.newCase}</span>
          </button>
        </div>
      </div>

      {/* Main Split: Unlabeled Curve + Grading Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-7 flex flex-col gap-4">
          <div className="lot-plate p-4">
            <LotRealtimePlot
              sim={examCase.sim}
              current={lastPt}
              lang={lang}
              theme={theme}
              hideMilestones={grade === null}
              showFullCurve
              compact
            />
          </div>

          <div className="lot-plate p-4">
            <h3 className="text-sm font-bold mb-2.5">{t.wellTableTitle}</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              <div className="lot-inset p-2.5">
                <div className="text-[var(--text-muted)]">Casing Shoe TVD</div>
                <div className="lot-mono font-bold text-sm">
                  {examCase.inputs.shoeTvd.toLocaleString()} {u.depth}
                </div>
              </div>
              <div className="lot-inset p-2.5">
                <div className="text-[var(--text-muted)]">Casing Shoe MD</div>
                <div className="lot-mono font-bold text-sm">
                  {examCase.inputs.shoeMd.toLocaleString()} {u.depth}
                </div>
              </div>
              <div className="lot-inset p-2.5">
                <div className="text-[var(--text-muted)]">Test MW</div>
                <div className="lot-mono font-bold text-sm">
                  {examCase.inputs.mudWeight} {u.mudWeight}
                </div>
              </div>
              <div className="lot-inset p-2.5">
                <div className="text-[var(--text-muted)]">Next Section MW</div>
                <div className="lot-mono font-bold text-sm">
                  {examCase.inputs.nextSectionMw} {u.mudWeight}
                </div>
              </div>
              <div className="lot-inset p-2.5">
                <div className="text-[var(--text-muted)]">Event Surface P</div>
                <div className="lot-mono font-bold text-sm text-[var(--accent-signal)]">
                  {Math.round(examCase.eventSurfaceP)} {u.pressure}
                </div>
              </div>
              <div className="lot-inset p-2.5">
                <div className="text-[var(--text-muted)]">Pump Rate</div>
                <div className="lot-mono font-bold text-sm">
                  {examCase.inputs.pumpRate} {u.rate}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Grading Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-5 lot-plate p-4 sm:p-5 flex flex-col gap-4">
          {/* Q1 Diagnosis */}
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-bold text-[var(--text-primary)] mb-1">{t.q1Title}</legend>
            {diagOptions.map(([val, label]) => (
              <label
                key={val}
                className={`lot-btn flex items-start gap-2.5 rounded-[2px] border p-2.5 text-xs cursor-pointer ${
                  selectedDiag === val
                    ? 'border-[var(--accent-signal)] bg-[var(--accent-signal-soft)] font-semibold'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-inset)] hover:border-[var(--border-strong)]'
                }`}
              >
                <input
                  type="radio"
                  name="exam-diag"
                  checked={selectedDiag === val}
                  onChange={() => setSelectedDiag(val)}
                  className="mt-0.5 accent-[#D64218]"
                />
                <span>{label}</span>
              </label>
            ))}
            {grade && (
              <div
                className={`flex items-center gap-1.5 text-xs font-semibold ${
                  grade.diagnosisCorrect ? 'text-[var(--accent-safe)]' : 'text-[var(--accent-signal)]'
                }`}
              >
                {grade.diagnosisCorrect ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                <span>
                  {grade.diagnosisCorrect
                    ? t.correct
                    : `${t.wrong} — ${diagOptions.find(([k]) => k === examCase.correctDiagnosis)?.[1]}`}
                </span>
              </div>
            )}
          </fieldset>

          {/* Q2 EMW */}
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-bold text-[var(--text-primary)]">
              {t.q2Title} (<bdi dir="ltr">{u.mudWeight}</bdi>)
            </span>
            <input
              type="number"
              step="0.001"
              value={emwInput}
              onChange={(e) => setEmwInput(e.target.value)}
              placeholder={units === 'API' ? 'e.g. 13.71' : 'e.g. 1.64'}
              className="lot-inset lot-mono px-3 py-2 text-sm text-[var(--text-primary)]"
              required
            />
            {grade && (
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  grade.emwCorrect ? 'text-[var(--accent-safe)]' : 'text-[var(--accent-signal)]'
                }`}
              >
                {grade.emwCorrect ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                <span className="lot-mono">
                  {grade.emwCorrect ? t.correct : `${t.wrong}: ${examCase.expectedEmw.toFixed(3)} ${u.mudWeight}`}
                </span>
              </span>
            )}
          </label>

          {/* Q3 Next MAASP */}
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-bold text-[var(--text-primary)]">
              {t.q3Title} (<bdi dir="ltr">{u.pressure}</bdi>)
            </span>
            <input
              type="number"
              step="1"
              value={maaspInput}
              onChange={(e) => setMaaspInput(e.target.value)}
              placeholder={units === 'API' ? 'e.g. 978' : 'e.g. 63'}
              className="lot-inset lot-mono px-3 py-2 text-sm text-[var(--text-primary)]"
              required
            />
            {grade && (
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  grade.maaspCorrect
                    ? 'text-[var(--accent-safe)]'
                    : grade.maaspErrorPropagationCredit
                      ? 'text-[var(--accent-caution)]'
                      : 'text-[var(--accent-signal)]'
                }`}
              >
                {grade.maaspCorrect ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                <span>
                  {grade.maaspCorrect
                    ? t.correct
                    : grade.maaspErrorPropagationCredit
                      ? `${t.propCredit} (${examCase.expectedMaaspNext.toFixed(0)} ${u.pressure})`
                      : `${t.wrong}: ${examCase.expectedMaaspNext.toFixed(0)} ${u.pressure}`}
                </span>
              </span>
            )}
          </label>

          <button
            type="submit"
            className="lot-btn rounded-[2px] bg-[var(--accent-signal)] py-2.5 text-sm font-bold text-white hover:bg-[#be3610]"
          >
            {t.submit}
          </button>

          {/* Worked KaTeX Derivation */}
          {grade && (
            <div className="lot-inset p-3.5 text-xs">
              <h4 className="font-bold text-[var(--surface-shell)] mb-1">{t.derivationTitle}</h4>
              <MathBlock
                tex={`\\text{EMW} = ${examCase.inputs.mudWeight} + \\frac{${Math.round(examCase.eventSurfaceP)}}{${kStr} \\times ${examCase.inputs.shoeTvd}} = ${examCase.expectedEmw.toFixed(3)}`}
              />
              <MathBlock
                tex={`\\text{MAASP}_{\\text{next}} = ${kStr} \\times (${examCase.expectedEmw.toFixed(3)} - ${examCase.inputs.nextSectionMw}) \\times ${examCase.inputs.shoeTvd} = ${examCase.expectedMaaspNext.toFixed(0)}`}
              />
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
