import {
  computeMaasp,
  defaultInputs,
  simulateTestCurve,
  type LotSimulationResult,
  type TestCondition,
  type TestMode,
  type UnitSystem,
  type WellInputs,
} from './lotPhysics';

export type ExamDiagnosisOption = 'NORMAL_LOT' | 'VALID_FIT' | 'CEMENT_CHANNEL' | 'SURFACE_LEAK';

export interface ExamCase {
  id: number;
  correctDiagnosis: ExamDiagnosisOption;
  inputs: WellInputs;
  sim: LotSimulationResult;
  /** Surface event pressure read directly from the plot (LOP or FIT target). */
  eventSurfaceP: number;
  expectedEmw: number;
  expectedMaaspNext: number;
}

export interface ExamGradeResult {
  diagnosisCorrect: boolean;
  emwCorrect: boolean;
  maaspCorrect: boolean;
  maaspErrorPropagationCredit: boolean;
  totalPoints: number;
  maxPoints: number;
}

/** Generates a realistic randomized LOT/FIT/Channel/Leak exam scenario. */
export function generateExamCase(seed: number, units: UnitSystem): ExamCase {
  // Deterministic linear-congruential pseudo-RNG so tests are reproducible
  let state = (seed * 1664525 + 1013904223) >>> 0;
  const rand = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };

  const options: ExamDiagnosisOption[] = ['NORMAL_LOT', 'VALID_FIT', 'CEMENT_CHANNEL', 'SURFACE_LEAK'];
  const correctDiagnosis = options[Math.floor(rand() * options.length)];

  const mode: TestMode = correctDiagnosis === 'VALID_FIT' ? 'FIT' : 'LOT';
  const condition: TestCondition =
    correctDiagnosis === 'CEMENT_CHANNEL'
      ? 'CEMENT_CHANNEL'
      : correctDiagnosis === 'SURFACE_LEAK'
        ? 'SURFACE_LEAK'
        : 'NORMAL';

  const base = defaultInputs(units, mode);
  if (units === 'API') {
    const shoeTvd = 6200 + Math.round(rand() * 4800);
    const shoeMd = shoeTvd + Math.round(rand() * 1400);
    const mudWeight = Number((9.2 + rand() * 3.0).toFixed(1));
    const nextSectionMw = Number((mudWeight + 0.6 + rand() * 1.1).toFixed(1));
    const trueLotEmw = Number((mudWeight + 2.6 + rand() * 1.6).toFixed(2));
    const fitTargetEmw = Number((mudWeight + 1.8 + rand() * 0.9).toFixed(2));
    const inputs: WellInputs = {
      ...base,
      mode,
      condition,
      shoeTvd,
      shoeMd,
      mudWeight,
      nextSectionMw,
      trueLotEmw,
      fitTargetEmw,
    };
    const sim = simulateTestCurve(inputs);
    const eventSurfaceP = (sim.lopPoint ?? sim.fitTargetPoint)?.surfacePressure ?? 0;
    return {
      id: seed,
      correctDiagnosis,
      inputs,
      sim,
      eventSurfaceP,
      expectedEmw: sim.emwLot,
      expectedMaaspNext: sim.nextSectionMaasp,
    };
  }

  const shoeTvd = 1900 + Math.round(rand() * 1400);
  const shoeMd = shoeTvd + Math.round(rand() * 450);
  const mudWeight = Number((1.1 + rand() * 0.36).toFixed(2));
  const nextSectionMw = Number((mudWeight + 0.08 + rand() * 0.12).toFixed(2));
  const trueLotEmw = Number((mudWeight + 0.32 + rand() * 0.2).toFixed(2));
  const fitTargetEmw = Number((mudWeight + 0.22 + rand() * 0.1).toFixed(2));
  const inputs: WellInputs = {
    ...base,
    mode,
    condition,
    shoeTvd,
    shoeMd,
    mudWeight,
    nextSectionMw,
    trueLotEmw,
    fitTargetEmw,
  };
  const sim = simulateTestCurve(inputs);
  const eventSurfaceP = (sim.lopPoint ?? sim.fitTargetPoint)?.surfacePressure ?? 0;
  return {
    id: seed,
    correctDiagnosis,
    inputs,
    sim,
    eventSurfaceP,
    expectedEmw: sim.emwLot,
    expectedMaaspNext: sim.nextSectionMaasp,
  };
}

/**
 * Grades diagnosis, EMW, and next-section MAASP with tolerance and
 * PrairieLearn-style error-propagation credit for consistent downstream MAASP math.
 */
export function gradeExamSubmission(
  examCase: ExamCase,
  diagnosis: ExamDiagnosisOption | null,
  enteredEmw: number,
  enteredMaasp: number
): ExamGradeResult {
  const units = examCase.inputs.units;
  const emwTol = units === 'API' ? 0.08 : 0.015;
  const maaspTol = units === 'API' ? 35 : 2.5;

  const diagnosisCorrect = diagnosis === examCase.correctDiagnosis;
  const emwCorrect = Number.isFinite(enteredEmw) && Math.abs(enteredEmw - examCase.expectedEmw) <= emwTol;
  const maaspCorrect =
    Number.isFinite(enteredMaasp) && Math.abs(enteredMaasp - examCase.expectedMaaspNext) <= maaspTol;

  // Error-propagation check: if EMW was slightly off, still give partial credit if MAASP uses entered EMW correctly
  let maaspErrorPropagationCredit = false;
  if (!maaspCorrect && Number.isFinite(enteredEmw) && Number.isFinite(enteredMaasp)) {
    const propagated = computeMaasp(
      enteredEmw,
      examCase.inputs.nextSectionMw,
      examCase.inputs.shoeTvd,
      units
    );
    if (Math.abs(enteredMaasp - propagated) <= maaspTol) {
      maaspErrorPropagationCredit = true;
    }
  }

  const totalPoints =
    (diagnosisCorrect ? 40 : 0) +
    (emwCorrect ? 30 : 0) +
    (maaspCorrect ? 30 : maaspErrorPropagationCredit ? 18 : 0);

  return {
    diagnosisCorrect,
    emwCorrect,
    maaspCorrect,
    maaspErrorPropagationCredit,
    totalPoints,
    maxPoints: 100,
  };
}
