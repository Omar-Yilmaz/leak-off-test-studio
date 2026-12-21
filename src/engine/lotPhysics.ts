export type UnitSystem = 'API' | 'SI';
export type TestMode = 'LOT' | 'FIT' | 'XLOT';
export type TestCondition = 'NORMAL' | 'CEMENT_CHANNEL' | 'SURFACE_LEAK';
export type MudType = 'WBM' | 'OBM';

export type PhaseId =
  | '01_DRILL_OUT'
  | '02_PULL_BIT'
  | '03_LINE_UP'
  | '04_CLOSE_BOP'
  | '05_PUMP_ELASTIC'
  | '06_LEAK_OFF_EVENT'
  | '07_SHUT_IN_HOLD'
  | '08_BLEED_OFF_OPEN';

export interface WellInputs {
  units: UnitSystem;
  mode: TestMode;
  condition: TestCondition;
  mudType: MudType;
  /** Casing shoe True Vertical Depth (ft in API, m in SI). Used strictly for P_h, EMW, MAASP. */
  shoeTvd: number;
  /** Casing shoe Measured Depth (ft in API, m in SI). Used strictly for volume & slope. */
  shoeMd: number;
  /** Mud weight (ppg in API, g/cm³ in SI). */
  mudWeight: number;
  /** Next section planned mud weight for MAASP calculation (ppg in API, g/cm³ in SI). */
  nextSectionMw: number;
  /** Casing inner diameter (in in API, mm in SI). */
  casingId: number;
  /** Open-hole rat-hole diameter (in in API, mm in SI). */
  holeDiameter: number;
  /** Drillpipe outer diameter (in in API, mm in SI). */
  drillpipeOd: number;
  /** Freshly drilled open-hole rat-hole below casing shoe (ft in API, m in SI). */
  ratHoleLength: number;
  /** Constant cementing pump rate (bpm in API, L/min in SI). */
  pumpRate: number;
  /** Target Equivalent Mud Weight for FIT mode (ppg in API, g/cm³ in SI). */
  fitTargetEmw: number;
  /** True formation Leak-Off Equivalent Mud Weight (ppg in API, g/cm³ in SI). */
  trueLotEmw: number;
  /** Surface lines volume between pump and wellhead (bbl in API, L in SI). */
  surfaceLinesVol: number;
  /** Borehole pore pressure gradient (ppg in API, g/cm³ in SI) for mud window display. */
  porePressureEmw: number;
}

export interface UnitLabels {
  depth: string;
  pressure: string;
  mudWeight: string;
  diameter: string;
  volume: string;
  rate: string;
  slope: string;
  hydrostaticK: number;
}

export interface CurvePoint {
  tMin: number;
  volumePumped: number;
  volumeBled: number;
  netVolume: number;
  surfacePressure: number;
  linearRefPressure: number;
  bhpAtShoe: number;
  emwAtShoe: number;
  phaseId: PhaseId;
  fractureLengthM: number;
  bopClosed: boolean;
  pumpRunning: boolean;
  bleedValveOpen: boolean;
  cementValveOpen: boolean;
  standpipeValveOpen: boolean;
  bitInsideShoe: boolean;
  isCementChanneling: boolean;
  isSurfaceLeaking: boolean;
}

export interface PhaseWindow {
  id: PhaseId;
  index: number;
  startMin: number;
  endMin: number;
}

export interface LotSimulationResult {
  inputs: WellInputs;
  unitLabels: UnitLabels;
  shoeHydrostatic: number;
  casingCapacityPerLen: number;
  openHoleCapacityPerLen: number;
  drillpipeDispPerLen: number;
  wellboreFluidVolume: number;
  effectiveCompressibility: number;
  /** Theoretical linear elastic slope dP/dV (psi/bbl or bar/L). */
  linearSlope: number;
  /** Actual departure/event pressure points (null when not applicable in mode). */
  lopPoint: CurvePoint | null;
  fbpPoint: CurvePoint | null;
  fppPoint: CurvePoint | null;
  isipPoint: CurvePoint | null;
  fcpPoint: CurvePoint | null;
  fitTargetPoint: CurvePoint | null;
  /** Derived engineering outputs. */
  emwLot: number;
  initialMaasp: number;
  nextSectionMaasp: number;
  fractureGradientPsiPerFt: number;
  tensileStrengthEst: number;
  totalVolumePumped: number;
  totalVolumeBled: number;
  volumeLost: number;
  maxSurfacePressure: number;
  maxVolumePumped: number;
  totalTimeMin: number;
  phaseWindows: PhaseWindow[];
  points: CurvePoint[];
}

export const API_CONSTANTS = {
  hydrostaticK: 0.052, // psi / (ppg * ft)
  capacityDivisor: 1029.4, // in² -> bbl/ft
  psiToBar: 1 / 14.5037738,
  barToPsi: 14.5037738,
  bblToL: 158.987294928,
  lToBbl: 1 / 158.987294928,
  ftToM: 0.3048,
  mToFt: 1 / 0.3048,
  ppgToSg: 1 / 8.345404452,
  sgToPpg: 8.345404452,
  inToMm: 25.4,
  mmToIn: 1 / 25.4,
} as const;

export const SI_CONSTANTS = {
  hydrostaticK: 0.0981, // bar / ((g/cm³) * m)
  // For diameter in mm: Area(m²) = pi/4 * (d/1000)²; 1 m³ = 1000 L -> (pi/4) * d² / 1000 L/m
  capacityFactorMm2ToLPerM: Math.PI / 4000,
} as const;

export function getUnitLabels(units: UnitSystem): UnitLabels {
  if (units === 'API') {
    return {
      depth: 'ft',
      pressure: 'psi',
      mudWeight: 'ppg',
      diameter: 'in',
      volume: 'bbl',
      rate: 'bpm',
      slope: 'psi/bbl',
      hydrostaticK: API_CONSTANTS.hydrostaticK,
    };
  }
  return {
    depth: 'm',
    pressure: 'bar',
    mudWeight: 'g/cm³',
    diameter: 'mm',
    volume: 'L',
    rate: 'L/min',
    slope: 'bar/L',
    hydrostaticK: SI_CONSTANTS.hydrostaticK,
  };
}

export function defaultInputs(units: UnitSystem = 'API', mode: TestMode = 'LOT'): WellInputs {
  if (units === 'API') {
    return {
      units: 'API',
      mode,
      condition: 'NORMAL',
      mudType: 'WBM',
      shoeTvd: 8500,
      shoeMd: 9200,
      mudWeight: 10.5,
      nextSectionMw: 11.5,
      casingId: 8.681, // 9-5/8" 47 lb/ft casing ID
      holeDiameter: 8.5,
      drillpipeOd: 5.0,
      ratHoleLength: 15, // ~4.5 m fresh open hole
      pumpRate: 0.5, // bpm
      fitTargetEmw: 13.0,
      trueLotEmw: 13.713, // yields ~1,420 psi surface LOP at 8,500 ft TVD, 10.5 ppg
      surfaceLinesVol: 4.5,
      porePressureEmw: 9.2,
    };
  }
  return {
    units: 'SI',
    mode,
    condition: 'NORMAL',
    mudType: 'WBM',
    shoeTvd: 2500,
    shoeMd: 2650,
    mudWeight: 1.25,
    nextSectionMw: 1.38,
    casingId: 220.5, // 9-5/8" ID in mm
    holeDiameter: 215.9, // 8.5" in mm
    drillpipeOd: 127.0, // 5" in mm
    ratHoleLength: 4.5, // 3–5 m freshly drilled open-hole
    pumpRate: 80, // L/min (~0.5 bpm)
    fitTargetEmw: 1.56,
    trueLotEmw: 1.637, // yields ~95 bar surface LOP at 2,500 m TVD, 1.25 g/cm³
    surfaceLinesVol: 700,
    porePressureEmw: 1.1,
  };
}

export function convertInputsUnits(prev: WellInputs, targetUnits: UnitSystem): WellInputs {
  if (prev.units === targetUnits) return prev;
  if (targetUnits === 'SI') {
    return {
      ...prev,
      units: 'SI',
      shoeTvd: Math.round(prev.shoeTvd * API_CONSTANTS.ftToM),
      shoeMd: Math.round(prev.shoeMd * API_CONSTANTS.ftToM),
      mudWeight: Number((prev.mudWeight * API_CONSTANTS.ppgToSg).toFixed(3)),
      nextSectionMw: Number((prev.nextSectionMw * API_CONSTANTS.ppgToSg).toFixed(3)),
      casingId: Number((prev.casingId * API_CONSTANTS.inToMm).toFixed(1)),
      holeDiameter: Number((prev.holeDiameter * API_CONSTANTS.inToMm).toFixed(1)),
      drillpipeOd: Number((prev.drillpipeOd * API_CONSTANTS.inToMm).toFixed(1)),
      ratHoleLength: Number((prev.ratHoleLength * API_CONSTANTS.ftToM).toFixed(1)),
      pumpRate: Math.round(prev.pumpRate * API_CONSTANTS.bblToL),
      fitTargetEmw: Number((prev.fitTargetEmw * API_CONSTANTS.ppgToSg).toFixed(3)),
      trueLotEmw: Number((prev.trueLotEmw * API_CONSTANTS.ppgToSg).toFixed(3)),
      surfaceLinesVol: Math.round(prev.surfaceLinesVol * API_CONSTANTS.bblToL),
      porePressureEmw: Number((prev.porePressureEmw * API_CONSTANTS.ppgToSg).toFixed(3)),
    };
  }
  return {
    ...prev,
    units: 'API',
    shoeTvd: Math.round(prev.shoeTvd * API_CONSTANTS.mToFt),
    shoeMd: Math.round(prev.shoeMd * API_CONSTANTS.mToFt),
    mudWeight: Number((prev.mudWeight * API_CONSTANTS.sgToPpg).toFixed(2)),
    nextSectionMw: Number((prev.nextSectionMw * API_CONSTANTS.sgToPpg).toFixed(2)),
    casingId: Number((prev.casingId * API_CONSTANTS.mmToIn).toFixed(3)),
    holeDiameter: Number((prev.holeDiameter * API_CONSTANTS.mmToIn).toFixed(2)),
    drillpipeOd: Number((prev.drillpipeOd * API_CONSTANTS.mmToIn).toFixed(2)),
    ratHoleLength: Math.round(prev.ratHoleLength * API_CONSTANTS.mToFt),
    pumpRate: Number((prev.pumpRate * API_CONSTANTS.lToBbl).toFixed(2)),
    fitTargetEmw: Number((prev.fitTargetEmw * API_CONSTANTS.sgToPpg).toFixed(2)),
    trueLotEmw: Number((prev.trueLotEmw * API_CONSTANTS.sgToPpg).toFixed(2)),
    surfaceLinesVol: Number((prev.surfaceLinesVol * API_CONSTANTS.lToBbl).toFixed(1)),
    porePressureEmw: Number((prev.porePressureEmw * API_CONSTANTS.sgToPpg).toFixed(2)),
  };
}

/** Fail-fast physical invariant validator. Never silently clamps invalid wellbore inputs. */
export function validateWellInputs(inputs: WellInputs): void {
  if (!Number.isFinite(inputs.shoeTvd) || inputs.shoeTvd <= 0) {
    throw new Error(`Invalid shoeTvd (${inputs.shoeTvd}): must be a finite number > 0.`);
  }
  if (!Number.isFinite(inputs.shoeMd) || inputs.shoeMd <= 0) {
    throw new Error(`Invalid shoeMd (${inputs.shoeMd}): must be a finite number > 0.`);
  }
  if (inputs.shoeTvd > inputs.shoeMd) {
    throw new Error(
      `Physical invariant violated: shoeTvd (${inputs.shoeTvd}) cannot exceed shoeMd (${inputs.shoeMd}).`
    );
  }
  if (!Number.isFinite(inputs.mudWeight) || inputs.mudWeight <= 0) {
    throw new Error(`Invalid mudWeight (${inputs.mudWeight}): must be > 0.`);
  }
  if (!Number.isFinite(inputs.nextSectionMw) || inputs.nextSectionMw <= 0) {
    throw new Error(`Invalid nextSectionMw (${inputs.nextSectionMw}): must be > 0.`);
  }
  if (!Number.isFinite(inputs.casingId) || inputs.casingId <= 0) {
    throw new Error(`Invalid casingId (${inputs.casingId}): must be > 0.`);
  }
  if (!Number.isFinite(inputs.holeDiameter) || inputs.holeDiameter <= 0) {
    throw new Error(`Invalid holeDiameter (${inputs.holeDiameter}): must be > 0.`);
  }
  if (!Number.isFinite(inputs.drillpipeOd) || inputs.drillpipeOd <= 0) {
    throw new Error(`Invalid drillpipeOd (${inputs.drillpipeOd}): must be > 0.`);
  }
  if (inputs.drillpipeOd >= inputs.casingId) {
    throw new Error(
      `Physical invariant violated: drillpipeOd (${inputs.drillpipeOd}) must be smaller than casingId (${inputs.casingId}).`
    );
  }
  if (!Number.isFinite(inputs.pumpRate) || inputs.pumpRate <= 0) {
    throw new Error(`Invalid pumpRate (${inputs.pumpRate}): must be > 0.`);
  }
  if (!Number.isFinite(inputs.ratHoleLength) || inputs.ratHoleLength <= 0) {
    throw new Error(`Invalid ratHoleLength (${inputs.ratHoleLength}): must be > 0.`);
  }
  if (!Number.isFinite(inputs.surfaceLinesVol) || inputs.surfaceLinesVol < 0) {
    throw new Error(`Invalid surfaceLinesVol (${inputs.surfaceLinesVol}): must be >= 0.`);
  }
  if (!Number.isFinite(inputs.trueLotEmw) || inputs.trueLotEmw <= inputs.mudWeight) {
    throw new Error(
      `Invalid trueLotEmw (${inputs.trueLotEmw}): formation leak-off EMW must exceed current mudWeight (${inputs.mudWeight}).`
    );
  }
  if (inputs.mode === 'FIT' && inputs.fitTargetEmw <= inputs.mudWeight) {
    throw new Error(
      `Invalid fitTargetEmw (${inputs.fitTargetEmw}): FIT target EMW must exceed current mudWeight (${inputs.mudWeight}).`
    );
  }
}

/** Hydrostatic pressure strictly using True Vertical Depth (TVD). */
export function shoeHydrostaticPressure(mudWeight: number, shoeTvd: number, units: UnitSystem): number {
  const k = units === 'API' ? API_CONSTANTS.hydrostaticK : SI_CONSTANTS.hydrostaticK;
  return k * mudWeight * shoeTvd;
}

/** Equivalent Mud Weight (EMW) strictly using TVD. */
export function emwFromPressure(
  surfacePressure: number,
  mudWeight: number,
  shoeTvd: number,
  units: UnitSystem
): number {
  const k = units === 'API' ? API_CONSTANTS.hydrostaticK : SI_CONSTANTS.hydrostaticK;
  return mudWeight + surfacePressure / (k * shoeTvd);
}

/** Maximum Allowable Annular Surface Pressure (MAASP) strictly using TVD. */
export function computeMaasp(
  emwLot: number,
  currentMw: number,
  shoeTvd: number,
  units: UnitSystem
): number {
  const k = units === 'API' ? API_CONSTANTS.hydrostaticK : SI_CONSTANTS.hydrostaticK;
  return k * (emwLot - currentMw) * shoeTvd;
}

/** Target surface test pressure for FIT strictly using TVD. */
export function computeFitTargetPressure(
  targetEmw: number,
  currentMw: number,
  shoeTvd: number,
  units: UnitSystem
): number {
  const k = units === 'API' ? API_CONSTANTS.hydrostaticK : SI_CONSTANTS.hydrostaticK;
  return k * (targetEmw - currentMw) * shoeTvd;
}

/** Effective compressibility in psi⁻¹ (WBM vs OBM + casing steel expansion). */
export function effectiveCompressibilityPsiInv(mudType: MudType): number {
  const mudComp = mudType === 'WBM' ? 3.5e-6 : 5.8e-6; // psi⁻¹
  const steelExpansion = 0.5e-6; // psi⁻¹
  return mudComp + steelExpansion;
}

/** Capacity helper strictly using Measured Depth (MD) dimensions. */
export function computeCapacities(inputs: WellInputs): {
  casingCapacityPerLen: number;
  openHoleCapacityPerLen: number;
  drillpipeDispPerLen: number;
  wellboreFluidVolume: number;
} {
  if (inputs.units === 'API') {
    const casingCapacityPerLen = (inputs.casingId * inputs.casingId) / API_CONSTANTS.capacityDivisor;
    const openHoleCapacityPerLen = (inputs.holeDiameter * inputs.holeDiameter) / API_CONSTANTS.capacityDivisor;
    // Steel displacement factor approximation based on OD/ID ratio (~0.75 * OD wall)
    const assumedDpId = inputs.drillpipeOd * 0.855;
    const drillpipeDispPerLen =
      (inputs.drillpipeOd * inputs.drillpipeOd - assumedDpId * assumedDpId) /
      API_CONSTANTS.capacityDivisor;
    const wellboreFluidVolume =
      casingCapacityPerLen * inputs.shoeMd +
      openHoleCapacityPerLen * inputs.ratHoleLength -
      drillpipeDispPerLen * Math.max(0, inputs.shoeMd - 50) +
      inputs.surfaceLinesVol;
    return {
      casingCapacityPerLen,
      openHoleCapacityPerLen,
      drillpipeDispPerLen,
      wellboreFluidVolume,
    };
  }
  const casingCapacityPerLen = inputs.casingId * inputs.casingId * SI_CONSTANTS.capacityFactorMm2ToLPerM;
  const openHoleCapacityPerLen =
    inputs.holeDiameter * inputs.holeDiameter * SI_CONSTANTS.capacityFactorMm2ToLPerM;
  const assumedDpId = inputs.drillpipeOd * 0.855;
  const drillpipeDispPerLen =
    (inputs.drillpipeOd * inputs.drillpipeOd - assumedDpId * assumedDpId) *
    SI_CONSTANTS.capacityFactorMm2ToLPerM;
  const wellboreFluidVolume =
    casingCapacityPerLen * inputs.shoeMd +
    openHoleCapacityPerLen * inputs.ratHoleLength -
    drillpipeDispPerLen * Math.max(0, inputs.shoeMd - 15) +
    inputs.surfaceLinesVol;
  return {
    casingCapacityPerLen,
    openHoleCapacityPerLen,
    drillpipeDispPerLen,
    wellboreFluidVolume,
  };
}

/**
 * Simulates the full 8-phase Leak-Off / FIT / XLOT curve with realistic
 * gel-break toe, linear elastic slope, departure/breakdown/propagation,
 * 10-min shut-in decay, and bleed-off return volume tracking.
 */
export function simulateTestCurve(inputs: WellInputs): LotSimulationResult {
  validateWellInputs(inputs);

  const unitLabels = getUnitLabels(inputs.units);
  const { hydrostaticK } = unitLabels;
  const shoeHydrostatic = shoeHydrostaticPressure(inputs.mudWeight, inputs.shoeTvd, inputs.units);
  const caps = computeCapacities(inputs);
  const cEffPsiInv = effectiveCompressibilityPsiInv(inputs.mudType);

  // Theoretical elastic slope dP/dV = 1 / (c_eff * V_well)
  const volBbl =
    inputs.units === 'API' ? caps.wellboreFluidVolume : caps.wellboreFluidVolume * API_CONSTANTS.lToBbl;
  const slopePsiPerBbl = 1 / (cEffPsiInv * volBbl);
  const linearSlope =
    inputs.units === 'API'
      ? slopePsiPerBbl
      : (slopePsiPerBbl * API_CONSTANTS.psiToBar) / API_CONSTANTS.bblToL;

  const expectedTrueLopP = hydrostaticK * (inputs.trueLotEmw - inputs.mudWeight) * inputs.shoeTvd;
  const fitTargetP =
    inputs.mode === 'FIT'
      ? computeFitTargetPressure(inputs.fitTargetEmw, inputs.mudWeight, inputs.shoeTvd, inputs.units)
      : expectedTrueLopP;

  // Anomaly pressure modifiers
  const eventLopP =
    inputs.condition === 'CEMENT_CHANNEL'
      ? expectedTrueLopP * 0.56
      : inputs.condition === 'SURFACE_LEAK'
        ? expectedTrueLopP * 0.42
        : inputs.mode === 'FIT'
          ? fitTargetP
          : expectedTrueLopP;

  // XLOT breakdown and propagation pressures (typical tensile strength ~10–15% of LOP delta)
  const tensileEst =
    inputs.mode === 'XLOT' && inputs.condition === 'NORMAL' ? eventLopP * 0.14 : 0;
  const fbpP =
    inputs.mode === 'XLOT' && inputs.condition === 'NORMAL' ? eventLopP + tensileEst : eventLopP;
  const fppP =
    inputs.mode === 'XLOT' && inputs.condition === 'NORMAL' ? eventLopP * 0.87 : eventLopP * 0.96;

  // Volume required to reach target elastic pressure (including slight gel-break/air toe volume)
  const toeFrac = 0.08;
  const vElastic = eventLopP / linearSlope;
  const vToe = vElastic * toeFrac;
  const elasticPumpDuration = (vElastic + vToe) / inputs.pumpRate;

  // Phase durations (in minutes) for smooth interactive scrubbing
  const d01 = 2.0; // Drill out shoe track + 3-5 m rat-hole
  const d02 = 2.0; // Pull bit inside casing shoe
  const d03 = 2.0; // Line up cement unit & bleed air
  const d04 = 1.5; // Close Annular BOP
  const d05 = Math.max(3.5, Math.min(18, elasticPumpDuration)); // Scale visual pace safely
  const d06 =
    inputs.mode === 'XLOT'
      ? 6.5
      : inputs.mode === 'LOT'
        ? 3.8
        : 2.0; // FIT stops promptly on reaching target
  const d07 = 10.0; // Standard 10-minute shut-in observation
  const d08 = 4.0; // Controlled bleed-off back to tank & reopen BOP

  const durations: Array<[PhaseId, number]> = [
    ['01_DRILL_OUT', d01],
    ['02_PULL_BIT', d02],
    ['03_LINE_UP', d03],
    ['04_CLOSE_BOP', d04],
    ['05_PUMP_ELASTIC', d05],
    ['06_LEAK_OFF_EVENT', d06],
    ['07_SHUT_IN_HOLD', d07],
    ['08_BLEED_OFF_OPEN', d08],
  ];

  const phaseWindows: PhaseWindow[] = [];
  let cursor = 0;
  durations.forEach(([id, dur], i) => {
    phaseWindows.push({ id, index: i + 1, startMin: cursor, endMin: cursor + dur });
    cursor += dur;
  });
  const totalTimeMin = cursor;

  const w05 = phaseWindows[4];
  const w06 = phaseWindows[5];
  const w07 = phaseWindows[6];
  const w08 = phaseWindows[7];

  const makePoint = (
    tMin: number,
    volumePumped: number,
    volumeBled: number,
    surfacePressure: number,
    linearRefPressure: number,
    phaseId: PhaseId,
    fractureLengthM: number,
    flags: {
      bopClosed: boolean;
      pumpRunning: boolean;
      bleedValveOpen: boolean;
      cementValveOpen: boolean;
      standpipeValveOpen: boolean;
      bitInsideShoe: boolean;
    }
  ): CurvePoint => {
    const pSafe = Math.max(0, surfacePressure);
    const bhpAtShoe = shoeHydrostatic + pSafe;
    const emwAtShoe = emwFromPressure(pSafe, inputs.mudWeight, inputs.shoeTvd, inputs.units);
    return {
      tMin,
      volumePumped,
      volumeBled,
      netVolume: Math.max(0, volumePumped - volumeBled),
      surfacePressure: pSafe,
      linearRefPressure: Math.max(0, linearRefPressure),
      bhpAtShoe,
      emwAtShoe,
      phaseId,
      fractureLengthM: Math.max(0, fractureLengthM),
      isCementChanneling: inputs.condition === 'CEMENT_CHANNEL' && pSafe > 0.25 * eventLopP,
      isSurfaceLeaking: inputs.condition === 'SURFACE_LEAK' && pSafe > 0.2 * eventLopP,
      ...flags,
    };
  };

  const points: CurvePoint[] = [];

  // Phases 01–04 (Zero surface pressure preparation)
  const addPrepSamples = (win: PhaseWindow, n: number, flags: Omit<Parameters<typeof makePoint>[7], never>) => {
    for (let i = 0; i < n; i++) {
      const f = i / Math.max(1, n - 1);
      const t = win.startMin + (win.endMin - win.startMin) * f;
      points.push(makePoint(t, 0, 0, 0, 0, win.id, 0, flags));
    }
  };

  addPrepSamples(phaseWindows[0], 6, {
    bopClosed: false,
    pumpRunning: false,
    bleedValveOpen: false,
    cementValveOpen: false,
    standpipeValveOpen: true,
    bitInsideShoe: false,
  });
  addPrepSamples(phaseWindows[1], 6, {
    bopClosed: false,
    pumpRunning: false,
    bleedValveOpen: false,
    cementValveOpen: false,
    standpipeValveOpen: true,
    bitInsideShoe: true,
  });
  addPrepSamples(phaseWindows[2], 6, {
    bopClosed: false,
    pumpRunning: false,
    bleedValveOpen: false,
    cementValveOpen: true,
    standpipeValveOpen: false,
    bitInsideShoe: true,
  });
  addPrepSamples(phaseWindows[3], 6, {
    bopClosed: true,
    pumpRunning: false,
    bleedValveOpen: false,
    cementValveOpen: true,
    standpipeValveOpen: false,
    bitInsideShoe: true,
  });

  // Phase 05: Linear Elastic Pumping with initial gel-break / micro-air toe
  const n05 = 36;
  const vEnd05 = vToe + vElastic;
  for (let i = 1; i <= n05; i++) {
    const f = i / n05;
    const t = w05.startMin + (w05.endMin - w05.startMin) * f;
    const v = vEnd05 * f;
    // Reference dashed straight line anchored at (vToe, 0)
    const pRef = Math.max(0, (v - vToe) * linearSlope);

    let p = 0;
    if (v <= vToe * 1.4) {
      // Smooth concave-up gel break / micro-air toe transitioning smoothly to linear slope
      const u = v / (vToe * 1.4);
      const targetAtU = Math.max(0, (vToe * 1.4 - vToe) * linearSlope);
      p = targetAtU * Math.pow(u, 2.2);
    } else {
      p = pRef;
    }

    // Cement channel curves gently downward slightly before LOP
    if (inputs.condition === 'CEMENT_CHANNEL' && f > 0.72) {
      const over = (f - 0.72) / 0.28;
      p *= 1 - 0.045 * over * over;
    }
    if (inputs.condition === 'SURFACE_LEAK' && f > 0.55) {
      const over = (f - 0.55) / 0.45;
      p *= 1 - 0.07 * over * over;
    }

    points.push(
      makePoint(t, v, 0, p, pRef, '05_PUMP_ELASTIC', 0, {
        bopClosed: true,
        pumpRunning: true,
        bleedValveOpen: false,
        cementValveOpen: true,
        standpipeValveOpen: false,
        bitInsideShoe: true,
      })
    );
  }

  const lopPoint = points[points.length - 1];
  const vExtra06 =
    inputs.mode === 'XLOT'
      ? vElastic * 0.75
      : inputs.mode === 'LOT'
        ? vElastic * 0.28
        : vElastic * 0.06;

  // Phase 06: Event (LOT rollover / FIT hold-check / XLOT breakdown & propagation)
  const n06 = 34;
  let endP06 = lopPoint.surfacePressure;
  let endFracM = 0;
  let fbpPoint: CurvePoint | null = null;
  let fppPoint: CurvePoint | null = null;
  let peakP06 = -Infinity;
  let peakPtCandidate: CurvePoint | null = null;

  for (let i = 1; i <= n06; i++) {
    const f = i / n06;
    const t = w06.startMin + (w06.endMin - w06.startMin) * f;
    const v = vEnd05 + vExtra06 * f;
    const pRef = (v - vToe) * linearSlope;
    let p = lopPoint.surfacePressure;
    let fracM = 0;

    if (inputs.condition === 'SURFACE_LEAK') {
      // Plateaus low due to escaping fluid at surface valve/union
      p = eventLopP * (1 + 0.03 * Math.sin(f * Math.PI) - 0.08 * f);
      fracM = 0;
    } else if (inputs.condition === 'CEMENT_CHANNEL') {
      // Sluggish nonlinear climb then weak rollover
      p = eventLopP * (1 + 0.065 * Math.pow(f, 0.55) - 0.02 * f * f);
      fracM = 0.25 + 1.15 * f;
    } else if (inputs.mode === 'FIT') {
      // Holds cleanly on linear elastic line and confirms no departure
      p = fitTargetP + Math.sin(f * Math.PI) * fitTargetP * 0.002;
      fracM = 0;
    } else if (inputs.mode === 'LOT') {
      // Classic API departure from linear slope -> gentle rollover -> stop pump
      const rise = 0.055 * (1 - Math.exp(-3.2 * f));
      const rollover = 0.035 * Math.pow(f, 2.0);
      p = eventLopP * (1 + rise - rollover);
      fracM = 0.08 + 0.95 * Math.pow(f, 0.9);
    } else {
      // XLOT: climb to FBP (~0.32), drop to FPP (~0.58), propagate flat (~1.0)
      if (f <= 0.30) {
        const u = f / 0.30;
        p = eventLopP + (fbpP - eventLopP) * Math.sin(u * Math.PI * 0.5);
        fracM = 0.1 + 0.55 * u;
      } else if (f <= 0.60) {
        const u = (f - 0.30) / 0.30;
        // Rapid breakdown drop down to stable fracture propagation pressure
        p = fbpP - (fbpP - fppP) * (1 - Math.pow(1 - u, 2.4));
        fracM = 0.65 + 1.35 * u;
      } else {
        const u = (f - 0.60) / 0.40;
        p = fppP * (1 - 0.015 * u + 0.006 * Math.sin(u * Math.PI * 4));
        fracM = 2.0 + 1.65 * u;
      }
    }

    const pt = makePoint(t, v, 0, p, pRef, '06_LEAK_OFF_EVENT', fracM, {
      bopClosed: true,
      pumpRunning: inputs.mode !== 'FIT' || f < 0.25,
      bleedValveOpen: false,
      cementValveOpen: true,
      standpipeValveOpen: false,
      bitInsideShoe: true,
    });
    points.push(pt);
    endP06 = p;
    endFracM = fracM;

    if (p > peakP06) {
      peakP06 = p;
      peakPtCandidate = pt;
    }
    if (inputs.mode === 'XLOT' && inputs.condition === 'NORMAL' && i === Math.round(n06 * 0.85)) {
      fppPoint = pt;
    }
  }

  if (inputs.mode === 'XLOT' && inputs.condition === 'NORMAL') {
    fbpPoint = peakPtCandidate;
  }

  const totalVolumePumped = vEnd05 + vExtra06;

  // Phase 07: 10-minute Shut-In Observation (ISIP -> decay toward FCP)
  const n07 = 30;
  const isipP =
    inputs.mode === 'XLOT' && inputs.condition === 'NORMAL'
      ? endP06 * 0.94
      : endP06;
  const shutInEndP =
    inputs.condition === 'SURFACE_LEAK'
      ? endP06 * 0.16 // Severe drop reveals surface leak immediately!
      : inputs.condition === 'CEMENT_CHANNEL'
        ? endP06 * 0.58 // Moderate bleed-off behind casing
        : inputs.mode === 'FIT'
          ? endP06 * 0.992 // Virtually zero pressure loss!
          : inputs.mode === 'LOT'
            ? endP06 * 0.91 // Slight decline then stabilizes
            : endP06 * 0.77; // XLOT decays through Fracture Closure Pressure (FCP)

  let isipPoint: CurvePoint | null = null;
  let fcpPoint: CurvePoint | null = null;
  let endP07 = shutInEndP;

  for (let i = 1; i <= n07; i++) {
    const f = i / n07;
    const t = w07.startMin + (w07.endMin - w07.startMin) * f;
    let p = isipP;
    if (inputs.condition === 'SURFACE_LEAK') {
      p = endP06 * Math.exp(-1.83 * f);
    } else if (inputs.condition === 'CEMENT_CHANNEL') {
      p = shutInEndP + (endP06 - shutInEndP) * Math.exp(-2.6 * f);
    } else if (inputs.mode === 'FIT') {
      p = shutInEndP + (endP06 - shutInEndP) * Math.exp(-2.2 * f);
    } else if (inputs.mode === 'LOT') {
      p = shutInEndP + (endP06 - shutInEndP) * Math.exp(-3.1 * f);
    } else {
      // Classic XLOT decline: immediate friction drop to ISIP, then exponential decay crossing FCP
      const decayTarget = shutInEndP;
      p = decayTarget + (isipP - decayTarget) * Math.exp(-2.9 * f);
    }
    const fracDecay =
      inputs.mode === 'XLOT' && inputs.condition === 'NORMAL'
        ? Math.max(0.35, endFracM * (1 - 0.58 * f))
        : endFracM * (1 - 0.15 * f);

    const pt = makePoint(t, totalVolumePumped, 0, p, (totalVolumePumped - vToe) * linearSlope, '07_SHUT_IN_HOLD', fracDecay, {
      bopClosed: true,
      pumpRunning: false,
      bleedValveOpen: false,
      cementValveOpen: false,
      standpipeValveOpen: false,
      bitInsideShoe: true,
    });
    points.push(pt);
    endP07 = p;
    if (i === 1 && inputs.mode === 'XLOT' && inputs.condition === 'NORMAL') {
      isipPoint = pt;
    }
    if (i === Math.round(n07 * 0.58) && inputs.mode === 'XLOT' && inputs.condition === 'NORMAL') {
      fcpPoint = pt;
    }
  }

  // Phase 08: Bleed-Off to return tank & reopen Annular BOP
  const lostFraction =
    inputs.condition === 'SURFACE_LEAK'
      ? 0.72
      : inputs.condition === 'CEMENT_CHANNEL'
        ? 0.44
        : inputs.mode === 'FIT'
          ? 0.015
          : inputs.mode === 'LOT'
            ? 0.14
            : 0.32;
  const totalVolumeBled = totalVolumePumped * (1 - lostFraction);
  const n08 = 20;

  for (let i = 1; i <= n08; i++) {
    const f = i / n08;
    const t = w08.startMin + (w08.endMin - w08.startMin) * f;
    const p = endP07 * (1 - f);
    const vBled = totalVolumeBled * f;
    const bopStillClosed = f < 0.85;
    points.push(
      makePoint(
        t,
        totalVolumePumped,
        vBled,
        p,
        Math.max(0, endP07 * (1 - f)),
        '08_BLEED_OFF_OPEN',
        Math.max(0, endFracM * 0.2 * (1 - f)),
        {
          bopClosed: bopStillClosed,
          pumpRunning: false,
          bleedValveOpen: true,
          cementValveOpen: false,
          standpipeValveOpen: !bopStillClosed,
          bitInsideShoe: true,
        }
      )
    );
  }

  const effectiveEmw =
    inputs.mode === 'FIT' && inputs.condition === 'NORMAL'
      ? emwFromPressure(fitTargetP, inputs.mudWeight, inputs.shoeTvd, inputs.units)
      : emwFromPressure(lopPoint.surfacePressure, inputs.mudWeight, inputs.shoeTvd, inputs.units);

  const initialMaasp = computeMaasp(effectiveEmw, inputs.mudWeight, inputs.shoeTvd, inputs.units);
  const nextSectionMaasp = computeMaasp(effectiveEmw, inputs.nextSectionMw, inputs.shoeTvd, inputs.units);
  const emwPpg = inputs.units === 'API' ? effectiveEmw : effectiveEmw * API_CONSTANTS.sgToPpg;
  const fractureGradientPsiPerFt = API_CONSTANTS.hydrostaticK * emwPpg;

  const maxSurfacePressure = points.reduce((m, pt) => Math.max(m, pt.surfacePressure), 0);

  return {
    inputs,
    unitLabels,
    shoeHydrostatic,
    casingCapacityPerLen: caps.casingCapacityPerLen,
    openHoleCapacityPerLen: caps.openHoleCapacityPerLen,
    drillpipeDispPerLen: caps.drillpipeDispPerLen,
    wellboreFluidVolume: caps.wellboreFluidVolume,
    effectiveCompressibility: cEffPsiInv,
    linearSlope,
    lopPoint: inputs.mode === 'FIT' && inputs.condition === 'NORMAL' ? null : lopPoint,
    fbpPoint,
    fppPoint,
    isipPoint,
    fcpPoint,
    fitTargetPoint: inputs.mode === 'FIT' ? lopPoint : null,
    emwLot: effectiveEmw,
    initialMaasp,
    nextSectionMaasp,
    fractureGradientPsiPerFt,
    tensileStrengthEst: tensileEst,
    totalVolumePumped,
    totalVolumeBled,
    volumeLost: totalVolumePumped - totalVolumeBled,
    maxSurfacePressure,
    maxVolumePumped: totalVolumePumped,
    totalTimeMin,
    phaseWindows,
    points,
  };
}

/** Linearly interpolates the simulation state at an exact timestamp `tMin`. */
export function sampleSimulationAtTime(result: LotSimulationResult, tMin: number): CurvePoint {
  const { points } = result;
  if (points.length === 0) {
    throw new Error('Cannot sample an empty simulation curve.');
  }
  const t = Math.max(0, Math.min(result.totalTimeMin, tMin));
  if (t <= points[0].tMin) return points[0];
  if (t >= points[points.length - 1].tMin) return points[points.length - 1];

  let lo = 0;
  let hi = points.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (points[mid].tMin <= t) lo = mid;
    else hi = mid;
  }
  const a = points[lo];
  const b = points[hi];
  const span = Math.max(1e-9, b.tMin - a.tMin);
  const f = (t - a.tMin) / span;
  return {
    tMin: t,
    volumePumped: a.volumePumped + (b.volumePumped - a.volumePumped) * f,
    volumeBled: a.volumeBled + (b.volumeBled - a.volumeBled) * f,
    netVolume: a.netVolume + (b.netVolume - a.netVolume) * f,
    surfacePressure: a.surfacePressure + (b.surfacePressure - a.surfacePressure) * f,
    linearRefPressure: a.linearRefPressure + (b.linearRefPressure - a.linearRefPressure) * f,
    bhpAtShoe: a.bhpAtShoe + (b.bhpAtShoe - a.bhpAtShoe) * f,
    emwAtShoe: a.emwAtShoe + (b.emwAtShoe - a.emwAtShoe) * f,
    phaseId: a.phaseId,
    fractureLengthM: a.fractureLengthM + (b.fractureLengthM - a.fractureLengthM) * f,
    bopClosed: a.bopClosed,
    pumpRunning: a.pumpRunning,
    bleedValveOpen: a.bleedValveOpen,
    cementValveOpen: a.cementValveOpen,
    standpipeValveOpen: a.standpipeValveOpen,
    bitInsideShoe: a.bitInsideShoe,
    isCementChanneling: a.isCementChanneling,
    isSurfaceLeaking: a.isSurfaceLeaking,
  };
}
