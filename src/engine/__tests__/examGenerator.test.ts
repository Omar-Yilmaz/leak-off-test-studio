import { describe, it, expect } from 'vitest';
import { generateExamCase, gradeExamSubmission } from '../examGenerator';

describe('Diagnostic Exam Generator & Error-Propagation Grader', () => {
  it('generates deterministic valid API and SI exam cases with MD >= TVD', () => {
    const cApi = generateExamCase(42, 'API');
    expect(cApi.inputs.shoeMd).toBeGreaterThanOrEqual(cApi.inputs.shoeTvd);
    expect(cApi.expectedEmw).toBeGreaterThan(cApi.inputs.mudWeight);

    const cSi = generateExamCase(99, 'SI');
    expect(cSi.inputs.shoeMd).toBeGreaterThanOrEqual(cSi.inputs.shoeTvd);
    expect(cSi.expectedEmw).toBeGreaterThan(cSi.inputs.mudWeight);
  });

  it('awards 100/100 on accurate answers and partial credit on error-propagated MAASP', () => {
    const c = generateExamCase(7, 'API');
    const perfect = gradeExamSubmission(c, c.correctDiagnosis, c.expectedEmw, c.expectedMaaspNext);
    expect(perfect.totalPoints).toBe(100);
    expect(perfect.maaspCorrect).toBe(true);

    // Wrong EMW (+0.4 ppg), but MAASP computed consistently from that wrong EMW
    const wrongEmw = c.expectedEmw + 0.4;
    const propagatedMaasp = 0.052 * (wrongEmw - c.inputs.nextSectionMw) * c.inputs.shoeTvd;
    const partial = gradeExamSubmission(c, c.correctDiagnosis, wrongEmw, propagatedMaasp);
    expect(partial.emwCorrect).toBe(false);
    expect(partial.maaspCorrect).toBe(false);
    expect(partial.maaspErrorPropagationCredit).toBe(true);
    expect(partial.totalPoints).toBe(58);
  });
});
