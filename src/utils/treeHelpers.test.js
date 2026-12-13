import { describe, it, expect } from 'vitest';
import { parseGedcomString } from './gedcomParser';
import { DEMO_GEDCOM_STRING } from '../data/demoGedcom';
import {
  getImmediateFamily,
  getAncestorsTree,
  getDescendantsTree,
  getProminentRoots,
  computePersonBranchMap,
  searchIndividuals
} from './treeHelpers';

const demo = parseGedcomString(DEMO_GEDCOM_STRING, 'demo.ged');

describe('treeHelpers', () => {
  it('construit l’arbre d’ascendance et de descendance', () => {
    const anc = getAncestorsTree('@I1@', demo.individuals, demo.families, 0, 5);
    expect(anc.name).toBe('Camille Moreau');
    expect(anc.father.name).toBe('Henri Moreau');
    expect(anc.mother.name).toBe('Claire Delacroix');
    expect(anc.father.father.name).toBe('Louis Moreau');

    const desc = getDescendantsTree('@I4@', demo.individuals, demo.families, 0, 5);
    expect(desc.name).toBe('Louis Moreau');
    expect(desc.children).toHaveLength(1);
    expect(desc.children[0].name).toBe('Henri Moreau');
  });

  it('calcule la famille immédiate et les branches paternelle/maternelle', () => {
    const fam = getImmediateFamily('@I1@', demo.individuals, demo.families);
    expect(fam.parents).toHaveLength(2);

    const { branchMap } = computePersonBranchMap('@I1@', demo.individuals, demo.families);
    expect(branchMap['@I2@']).toBe('paternal');
    expect(branchMap['@I4@']).toBe('paternal');
    expect(branchMap['@I3@']).toBe('maternal');
    expect(branchMap['@I6@']).toBe('maternal');
  });

  it('suggère les racines principales et filtre par recherche', () => {
    const roots = getProminentRoots(demo.individuals, demo.families, '@I1@');
    expect(roots.length).toBeGreaterThan(0);
    expect(roots[0].id).toBe('@I1@');

    const hits = searchIndividuals('Horloger', demo.individuals);
    expect(hits).toHaveLength(1);
    expect(hits[0].name).toBe('Jean Delacroix');
  });
});
