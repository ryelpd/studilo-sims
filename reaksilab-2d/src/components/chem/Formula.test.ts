import { describe, expect, it } from 'vitest';
import { countAtoms, parseFormula } from './Formula';

describe('chemical formula parsing', () => {
  it('counts atoms with groups', () => {
    expect(countAtoms('Pb(NO3)2')).toEqual({ Pb: 1, N: 2, O: 6 });
    expect(countAtoms('CaMg(CO3)2')).toEqual({ Ca: 1, Mg: 1, C: 2, O: 6 });
    expect(countAtoms('MgCl2')).toEqual({ Mg: 1, Cl: 2 });
    expect(countAtoms('H2O')).toEqual({ H: 2, O: 1 });
  });
  it('marks indices as subscripts and charges as superscripts', () => {
    expect(parseFormula('H2O').map((t) => t.t)).toEqual(['el', 'sub', 'el']);
    expect(parseFormula('OH-').pop()).toEqual({ t: 'sup', v: '−' });
    expect(parseFormula('Ca2+').pop()).toEqual({ t: 'sup', v: '2+' });
    expect(parseFormula('H+').pop()).toEqual({ t: 'sup', v: '+' });
  });
});
