import { describe, it, expect } from 'vitest';
import {
  defaultInputs,
  shoeHydrostaticPressure,
  emwFromPressure,
  computeMaasp,
  simulateTestCurve,
  validateWellInputs,
  convertInputsUnits,
} from '../lotPhysics';

describe('Leak-Off Test Physics Engine', () => {
  it('computes worked API Field benchmark accurately (TVD=8500 ft, MW=10.5 ppg, LOP=1420 psi)', () => {
    const pHyd = shoeHydrostaticPressure(10.5, 8500, 'API');
    expect(pHyd).toBeCloseTo(4641, 1);

    const emw = emwFromPressure(1420, 10.5, 8500, 'API');
    expect(emw).toBeCloseTo(13.713, 3);

    const maaspNext = computeMaasp(emw, 11.5, 8500, 'API');
    expect(maaspNext).toBeCloseTo(978.0, 0);
  });

  it('computes worked Metric SI benchmark accurately (TVD=2500 m, MW=1.25 g/cm³, LOP=95 bar)', () => {
    const pHyd = shoeHydrostaticPressure(1.25, 2500, 'SI');
    expect(pHyd).toBeCloseTo(306.56, 1);

    const emw = emwFromPressure(95, 1.25, 2500, 'SI');
    expect(emw).toBeCloseTo(1.637, 3);
  });

  it('enforces TVD vs MD separation (MD changes slope/volume, TVD governs P_h and EMW)', () => {
    const vertical = defaultInputs('API', 'LOT');
    vertical.shoeTvd = 8500;
    vertical.shoeMd = 8500;

    const deviated = { ...vertical, shoeMd: 11200 };

    const resVert = simulateTestCurve(vertical);
    const resDev = simulateTestCurve(deviated);

    expect(resDev.shoeHydrostatic).toBeCloseTo(resVert.shoeHydrostatic, 4);
    expect(resDev.emwLot).toBeCloseTo(resVert.emwLot, 4);
    expect(resDev.initialMaasp).toBeCloseTo(resVert.initialMaasp, 4);
    expect(resDev.wellboreFluidVolume).toBeGreaterThan(resVert.wellboreFluidVolume);
    expect(resDev.linearSlope).toBeLessThan(resVert.linearSlope);
  });

  it('simulates LOT, FIT, and XLOT with expected physical milestones', () => {
    const lot = simulateTestCurve(defaultInputs('API', 'LOT'));
    expect(lot.lopPoint).not.toBeNull();
    expect(lot.fbpPoint).toBeNull();
    expect(lot.volumeLost).toBeGreaterThan(0);

    const fit = simulateTestCurve(defaultInputs('API', 'FIT'));
    expect(fit.fitTargetPoint).not.toBeNull();
    expect(fit.lopPoint).toBeNull();
    expect(fit.volumeLost / fit.totalVolumePumped).toBeLessThan(0.03);

    const xlot = simulateTestCurve(defaultInputs('API', 'XLOT'));
    expect(xlot.lopPoint).not.toBeNull();
    expect(xlot.fbpPoint).not.toBeNull();
    expect(xlot.fppPoint).not.toBeNull();
    expect(xlot.isipPoint).not.toBeNull();
    expect(xlot.fcpPoint).not.toBeNull();
    expect(xlot.fbpPoint!.surfacePressure).toBeGreaterThan(xlot.lopPoint!.surfacePressure);
    expect(xlot.fppPoint!.surfacePressure).toBeLessThan(xlot.fbpPoint!.surfacePressure);
  });

  it('models cement channel and surface leak anomalies with lower event pressure and rapid shut-in decay', () => {
    const normal = simulateTestCurve(defaultInputs('API', 'LOT'));
    const channel = simulateTestCurve({ ...defaultInputs('API', 'LOT'), condition: 'CEMENT_CHANNEL' });
    const leak = simulateTestCurve({ ...defaultInputs('API', 'LOT'), condition: 'SURFACE_LEAK' });

    expect(channel.lopPoint!.surfacePressure).toBeLessThan(normal.lopPoint!.surfacePressure * 0.7);
    expect(leak.lopPoint!.surfacePressure).toBeLessThan(normal.lopPoint!.surfacePressure * 0.55);

    const leakEndHold = leak.points.filter((p) => p.phaseId === '07_SHUT_IN_HOLD').at(-1)!;
    expect(leakEndHold.surfacePressure).toBeLessThan(leak.lopPoint!.surfacePressure * 0.35);
  });

  it('converts API <-> SI inputs consistently without mixing constants', () => {
    const api = defaultInputs('API', 'LOT');
    const si = convertInputsUnits(api, 'SI');
    const back = convertInputsUnits(si, 'API');
    expect(back.shoeTvd).toBeCloseTo(api.shoeTvd, -1);
    expect(back.mudWeight).toBeCloseTo(api.mudWeight, 1);
  });

  it('fails loudly on invalid physical inputs (negative-path tests)', () => {
    const base = defaultInputs('API', 'LOT');
    expect(() => validateWellInputs({ ...base, shoeTvd: 9500, shoeMd: 9000 })).toThrow();
    expect(() => validateWellInputs({ ...base, mudWeight: 0 })).toThrow();
    expect(() => validateWellInputs({ ...base, drillpipeOd: 9.0, casingId: 8.681 })).toThrow();
    expect(() => validateWellInputs({ ...base, pumpRate: -0.5 })).toThrow();
    expect(() => validateWellInputs({ ...base, ratHoleLength: 0 })).toThrow();
  });
});
