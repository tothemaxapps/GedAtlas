import { describe, it, expect } from 'vitest';
import {
  formatSingleDateFr,
  formatDateFr,
  parseGedcomString
} from './gedcomParser';
import { DEMO_GEDCOM_STRING } from '../data/demoGedcom';

describe('gedcomParser — formatage des dates', () => {
  it('formate une date GEDCOM complète en français', () => {
    expect(formatSingleDateFr('14 MAY 1982')).toBe('14 mai 1982');
    expect(formatSingleDateFr('03 NOV 1954')).toBe('03 nov. 1954');
  });

  it('gère les préfixes ABT, BEF, AFT et les intervalles BET/FROM', () => {
    expect(formatDateFr('ABT 1890')).toBe('v. 1890');
    expect(formatDateFr('BEF 12 JAN 1920')).toBe('av. 12 janv. 1920');
    expect(formatDateFr('AFT 1900')).toBe('ap. 1900');
    expect(formatDateFr('BET 1914 AND 1918')).toBe('entre 1914 et 1918');
    expect(formatDateFr('FROM 1950 TO 1960')).toBe('du 1950 au 1960');
  });
});

describe('gedcomParser — parseGedcomString', () => {
  it('parse correctement le GEDCOM de démonstration', () => {
    const parsed = parseGedcomString(DEMO_GEDCOM_STRING, 'demo.ged');
    expect(parsed.metadata.totalIndividuals).toBe(7);
    expect(parsed.metadata.totalFamilies).toBe(3);
    expect(parsed.metadata.bestRootId).toBe('@I1@');
    expect(parsed.individuals['@I1@'].name).toBe('Camille Moreau');
    expect(parsed.individuals['@I1@'].birt_city).toBe('Lyon');
    expect(parsed.individuals['@I4@'].note).toContain('chantiers navals');
  });

  it('extrait les objets médias OBJE et les coordonnées MAP', () => {
    const sample = `0 HEAD
1 CHAR UTF-8
0 @I1@ INDI
1 NAME Jean /Dupont/
1 SEX M
1 BIRT
2 DATE 10 MAR 1901
2 PLAC Toulouse, Haute-Garonne, France
3 MAP
4 LATI N43.6047
4 LONG E1.4442
1 OBJE
2 FILE actes/naissance_1901.jpg
2 TITL Acte de naissance
0 TRLR`;
    const parsed = parseGedcomString(sample, 'sample.ged');
    expect(parsed.acts).toHaveLength(1);
    expect(parsed.acts[0].file).toBe('actes/naissance_1901.jpg');
    expect(parsed.acts[0].title).toBe('Acte de naissance');
    expect(parsed.places['Toulouse']).toBeDefined();
    expect(parsed.places['Toulouse'].lat).toBeCloseTo(43.6047, 3);
    expect(parsed.places['Toulouse'].lon).toBeCloseTo(1.4442, 3);
  });

  it('retourne une structure vide sans planter sur une entrée vide', () => {
    const parsed = parseGedcomString('', 'empty.ged');
    expect(parsed.metadata.totalIndividuals).toBe(0);
    expect(parsed.metadata.totalFamilies).toBe(0);
    expect(parsed.metadata.bestRootId).toBeNull();
  });
});
