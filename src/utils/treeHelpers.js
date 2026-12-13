/**
 * Utilitaires pour l'exploration de l'arbre généalogique (compatible tout GEDCOM)
 */

const RELA_LABELS_FR = {
  foster: 'Famille nourricière / d’accueil',
  adopted: 'Filiation adoptive',
  godparent: 'Parrain / Marraine',
  witness: 'Témoin',
  informant: 'Déclarant'
};

export function getImmediateFamily(personId, individuals, families) {
  if (!personId || !individuals[personId]) {
    return { person: null, parents: [], spouses: [], children: [], siblings: [], associations: [] };
  }

  const person = individuals[personId];
  const parents = [];
  const siblings = [];

  // Parents & Fratrie via FAMC
  if (person.famc && families[person.famc]) {
    const famc = families[person.famc];
    if (famc.husb && individuals[famc.husb]) parents.push(individuals[famc.husb]);
    if (famc.wife && individuals[famc.wife]) parents.push(individuals[famc.wife]);

    if (Array.isArray(famc.chil)) {
      famc.chil.forEach((cId) => {
        if (cId !== personId && individuals[cId]) {
          siblings.push(individuals[cId]);
        }
      });
    }
  }

  // Conjoints & Enfants via FAMS
  const spouses = [];
  const children = [];
  const seenSpouses = new Set();
  const seenChildren = new Set();

  if (Array.isArray(person.fams)) {
    person.fams.forEach((fId) => {
      const fam = families[fId];
      if (!fam) return;

      const spouseId = fam.husb === personId ? fam.wife : fam.husb;
      if (spouseId && individuals[spouseId] && !seenSpouses.has(spouseId)) {
        seenSpouses.add(spouseId);
        spouses.push({
          individual: individuals[spouseId],
          marriageDate: fam.marr_date_fr || '',
          marriagePlace: fam.marr_plac || fam.marr_city || '',
          isDivorced: Boolean(fam.is_divorced || fam.div_date_fr || fam.div_year),
          divorceDate: fam.div_date_fr || fam.div_year || '',
          divorcePlace: fam.div_plac || fam.div_city || ''
        });
      }

      if (Array.isArray(fam.chil)) {
        fam.chil.forEach((cId) => {
          if (individuals[cId] && !seenChildren.has(cId)) {
            seenChildren.add(cId);
            children.push(individuals[cId]);
          }
        });
      }
    });
  }

  // Liens spéciaux / Famille nourricière / Témoins via ASSO (directs et réciproques)
  const associations = [];
  const seenAsso = new Set();

  if (Array.isArray(person.asso)) {
    person.asso.forEach((a) => {
      if (a.id && individuals[a.id] && !seenAsso.has(a.id)) {
        seenAsso.add(a.id);
        associations.push({
          individual: individuals[a.id],
          rela: a.rela || '',
          roleLabel: a.note || RELA_LABELS_FR[a.rela] || a.rela || 'Lien associé'
        });
      }
    });
  }

  // Recherche réciproque des personnes associées (ASSO)
  Object.values(individuals).forEach((other) => {
    if (other.id === personId || !Array.isArray(other.asso)) return;
    other.asso.forEach((a) => {
      if (a.id === personId && !seenAsso.has(other.id)) {
        seenAsso.add(other.id);
        const reciprocalLabel =
          a.rela === 'foster'
            ? 'Enfant recueilli / Pupille'
            : a.note
            ? `Associé (${a.note})`
            : 'Personne associée';
        associations.push({
          individual: other,
          rela: a.rela || '',
          roleLabel: reciprocalLabel
        });
      }
    });
  });

  return { person, parents, spouses, children, siblings, associations };
}

/**
 * Construit l'arbre récursif des ascendants (parents -> grands-parents)
 */
export function getAncestorsTree(personId, individuals, families, currentDepth = 0, maxDepth = 4) {
  if (!personId || !individuals[personId] || currentDepth > maxDepth) {
    return null;
  }

  const person = individuals[personId];
  let father = null;
  let mother = null;

  if (person.famc && families[person.famc] && currentDepth < maxDepth) {
    const fam = families[person.famc];
    if (fam.husb && individuals[fam.husb]) {
      father = getAncestorsTree(fam.husb, individuals, families, currentDepth + 1, maxDepth);
    }
    if (fam.wife && individuals[fam.wife]) {
      mother = getAncestorsTree(fam.wife, individuals, families, currentDepth + 1, maxDepth);
    }
  }

  return {
    ...person,
    depth: currentDepth,
    father,
    mother
  };
}

/**
 * Construit l'arbre récursif des descendants (enfants -> petits-enfants)
 */
export function getDescendantsTree(personId, individuals, families, currentDepth = 0, maxDepth = 4) {
  if (!personId || !individuals[personId] || currentDepth > maxDepth) {
    return null;
  }

  const person = individuals[personId];
  const children = [];
  const seenChildren = new Set();

  if (Array.isArray(person.fams) && currentDepth < maxDepth) {
    person.fams.forEach((fId) => {
      const fam = families[fId];
      if (fam && Array.isArray(fam.chil)) {
        fam.chil.forEach((cId) => {
          if (individuals[cId] && !seenChildren.has(cId)) {
            seenChildren.add(cId);
            const childNode = getDescendantsTree(cId, individuals, families, currentDepth + 1, maxDepth);
            if (childNode) {
              children.push(childNode);
            }
          }
        });
      }
    });
  }

  return {
    ...person,
    depth: currentDepth,
    children
  };
}

/**
 * Génère dynamiquement la liste des personnes racines suggérées pour n'importe quel GEDCOM
 */
export function getProminentRoots(individuals, families, currentRootId) {
  if (!individuals || Object.keys(individuals).length === 0) return [];

  const result = [];
  const seen = new Set();

  const addPerson = (id) => {
    if (!id || !individuals[id] || seen.has(id)) return;
    seen.add(id);
    const p = individuals[id];
    const yr = p.birt_year ? ` (${p.birt_year})` : '';
    result.push({ id: p.id, label: `${p.name}${yr}` });
  };

  if (currentRootId) {
    addPerson(currentRootId);
    const root = individuals[currentRootId];
    if (root && root.famc && families[root.famc]) {
      const fam = families[root.famc];
      addPerson(fam.husb);
      addPerson(fam.wife);
      if (fam.husb && individuals[fam.husb]?.famc && families[individuals[fam.husb].famc]) {
        addPerson(families[individuals[fam.husb].famc].husb);
        addPerson(families[individuals[fam.husb].famc].wife);
      }
      if (fam.wife && individuals[fam.wife]?.famc && families[individuals[fam.wife].famc]) {
        addPerson(families[individuals[fam.wife].famc].husb);
        addPerson(families[individuals[fam.wife].famc].wife);
      }
    }
  }

  // Ajouter les autres individus triés par nom pour permettre de choisir n'importe qui
  Object.values(individuals)
    .filter((p) => p.name && !p.name.toLowerCase().includes('inconnu'))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
    .forEach((p) => addPerson(p.id));

  return result;
}

/**
 * Calcule dynamiquement la répartition Branche Paternelle / Branche Maternelle
 * à partir de la personne racine (sans liste de noms codée en dur).
 */
export function computePersonBranchMap(rootPersonId, individuals, families) {
  const map = {};
  if (!individuals || Object.keys(individuals).length === 0) {
    return { branchMap: map, paternalLabel: 'Paternel', maternalLabel: 'Maternel' };
  }

  // Choisir la personne de référence pour séparer branche paternelle et maternelle
  let refPerson = individuals[rootPersonId];
  // Si la personne sélectionnée n'a pas de parents, utiliser @I3@ (si présent) ou le premier individu ayant 2 parents
  if (!refPerson || !refPerson.famc || !families[refPerson.famc]) {
    if (individuals['@I3@'] && individuals['@I3@'].famc) {
      refPerson = individuals['@I3@'];
    } else {
      refPerson =
        Object.values(individuals).find(
          (p) => p.famc && families[p.famc] && families[p.famc].husb && families[p.famc].wife
        ) || refPerson;
    }
  }

  const famc = refPerson?.famc ? families[refPerson.famc] : null;
  const fatherId = famc?.husb;
  const motherId = famc?.wife;

  const fatherSurname = (fatherId && individuals[fatherId]?.surname) || refPerson?.surname || 'Paternel';
  const motherSurname = (motherId && individuals[motherId]?.surname) || 'Maternel';

  const paternalIds = new Set();
  const maternalIds = new Set();
  const paternalSurnames = new Set();
  const maternalSurnames = new Set();

  const collectAncestorsAndDescendants = (startId, targetSet, surnameSet) => {
    const queue = [startId];
    const visited = new Set();
    while (queue.length > 0) {
      const curr = queue.shift();
      if (!curr || !individuals[curr] || visited.has(curr)) continue;
      visited.add(curr);
      targetSet.add(curr);
      const ind = individuals[curr];
      if (ind.surname && !ind.surname.toLowerCase().includes('inconnu')) {
        surnameSet.add(ind.surname.toLowerCase());
      }
      // Remonter aux parents
      if (ind.famc && families[ind.famc]) {
        const f = families[ind.famc];
        if (f.husb) queue.push(f.husb);
        if (f.wife) queue.push(f.wife);
        // Fratrie des ancêtres (oncles, tantes, grands-oncles)
        (f.chil || []).forEach((sibId) => {
          if (individuals[sibId]) targetSet.add(sibId);
        });
      }
    }
  };

  if (fatherId) collectAncestorsAndDescendants(fatherId, paternalIds, paternalSurnames);
  if (motherId) collectAncestorsAndDescendants(motherId, maternalIds, maternalSurnames);

  Object.values(individuals).forEach((p) => {
    const inPat = paternalIds.has(p.id);
    const inMat = maternalIds.has(p.id);
    if (inPat && !inMat) {
      map[p.id] = 'paternal';
    } else if (inMat && !inPat) {
      map[p.id] = 'maternal';
    } else if (inPat && inMat) {
      map[p.id] = 'both';
    } else {
      const sn = (p.surname || '').toLowerCase();
      if (sn && paternalSurnames.has(sn) && !maternalSurnames.has(sn)) {
        map[p.id] = 'paternal';
      } else if (sn && maternalSurnames.has(sn) && !paternalSurnames.has(sn)) {
        map[p.id] = 'maternal';
      } else {
        map[p.id] = 'both';
      }
    }
  });

  if (refPerson) {
    map[refPerson.id] = 'both';
  }

  return {
    branchMap: map,
    paternalLabel: fatherSurname ? `${fatherSurname} (Paternel)` : 'Branche Paternelle',
    maternalLabel: motherSurname ? `${motherSurname} (Maternel)` : 'Branche Maternelle'
  };
}

export function searchIndividuals(query, individuals) {
  if (!query || !query.trim()) {
    return Object.values(individuals);
  }

  const q = query.trim().toLowerCase();
  return Object.values(individuals).filter((ind) => {
    const nameMatch = ind.name && ind.name.toLowerCase().includes(q);
    const birtCity = ind.birt_city && ind.birt_city.toLowerCase().includes(q);
    const deatCity = ind.deat_city && ind.deat_city.toLowerCase().includes(q);
    const occu = ind.occu && ind.occu.toLowerCase().includes(q);
    const dscr = ind.dscr && ind.dscr.toLowerCase().includes(q);
    const note = ind.note && ind.note.toLowerCase().includes(q);
    const years =
      (ind.birt_year && ind.birt_year.includes(q)) ||
      (ind.deat_year && ind.deat_year.includes(q));

    return nameMatch || birtCity || deatCity || occu || dscr || note || years;
  });
}
