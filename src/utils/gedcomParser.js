/**
 * Parseur universel GEDCOM (5.5 / 5.5.1 / 7.0) côté navigateur
 * Permet de charger n'importe quel fichier .ged à la volée dans la WebApp.
 */

const MONTHS_FR = {
  JAN: 'janv.',
  FEB: 'févr.',
  MAR: 'mars',
  APR: 'avr.',
  MAY: 'mai',
  JUN: 'juin',
  JUL: 'juil.',
  AUG: 'août',
  SEP: 'sept.',
  OCT: 'oct.',
  NOV: 'nov.',
  DEC: 'déc.'
};

export function formatSingleDateFr(dStr) {
  if (!dStr) return '';
  let s = dStr.trim();
  let prefix = '';
  const up = s.toUpperCase();
  if (up.startsWith('ABT ') || up.startsWith('EST ') || up.startsWith('CAL ')) {
    prefix = 'v. ';
    s = s.slice(4).trim();
  } else if (up.startsWith('AFT ')) {
    prefix = 'ap. ';
    s = s.slice(4).trim();
  } else if (up.startsWith('BEF ')) {
    prefix = 'av. ';
    s = s.slice(4).trim();
  }
  const parts = s.split(/\s+/);
  if (parts.length === 3) {
    const [day, mon, yr] = parts;
    return `${prefix}${day} ${MONTHS_FR[mon.toUpperCase()] || mon} ${yr}`;
  }
  if (parts.length === 2) {
    const [mon, yr] = parts;
    return `${prefix}${MONTHS_FR[mon.toUpperCase()] || mon} ${yr}`;
  }
  return `${prefix}${s}`;
}

export function formatDateFr(dStr) {
  if (!dStr) return '';
  const s = dStr.trim();
  const mFrom = s.match(/^FROM\s+(.*?)\s+TO\s+(.*)$/i);
  if (mFrom) {
    return `du ${formatSingleDateFr(mFrom[1])} au ${formatSingleDateFr(mFrom[2])}`;
  }
  const mBet = s.match(/^BET\s+(.*?)\s+AND\s+(.*)$/i);
  if (mBet) {
    return `entre ${formatSingleDateFr(mBet[1])} et ${formatSingleDateFr(mBet[2])}`;
  }
  return formatSingleDateFr(s);
}

export function extractYear(dStr) {
  if (!dStr) return '';
  const m = String(dStr).match(/\b(\d{4})\b/);
  return m ? m[1] : '';
}

export function extractDeathYear(dStr) {
  if (!dStr) return '';
  const up = dStr.trim().toUpperCase();
  if (up.startsWith('AFT ') || up.startsWith('BEF ')) return '';
  const m = dStr.match(/\b(\d{4})\b/);
  return m ? m[1] : '';
}

export function parsePlace(plac) {
  if (!plac) return { city: '', dept: '', region: '', insee: '' };
  const parts = plac.split(',').map((p) => p.trim());
  const rawCity = parts[0] || '';
  const city = rawCity.replace(/\s*\([^)]*\)\s*$/, '').trim();
  const inseeOrDept = parts[1] || '';
  const deptName = parts[2] || '';
  const regionName = parts[3] || deptName;

  let deptCode = '';
  let insee = '';
  if (/^\d{5}$/.test(inseeOrDept) || /^2[AB]\d{3}$/i.test(inseeOrDept)) {
    insee = inseeOrDept;
    deptCode = inseeOrDept.startsWith('97') ? inseeOrDept.slice(0, 3) : inseeOrDept.slice(0, 2);
  } else if (/^\d{2,3}[AB]?$/i.test(inseeOrDept)) {
    deptCode = inseeOrDept.startsWith('97') ? inseeOrDept.slice(0, 3) : inseeOrDept.slice(0, 2);
  } else {
    const mPar = plac.match(/\((\d{2,3}|2A|2B)\)/i);
    if (mPar) deptCode = mPar[1].toUpperCase();
  }

  return {
    city,
    dept: deptCode || deptName,
    region: regionName || deptName,
    insee
  };
}

export function parseCoord(val) {
  if (!val) return null;
  const s = String(val).trim().toUpperCase();
  const sign = /^[SW-]/.test(s) ? -1 : 1;
  const numStr = s.replace(/^[NSEW+-]+/, '').trim();
  const num = parseFloat(numStr);
  return Number.isFinite(num) ? Math.round(sign * num * 100000) / 100000 : null;
}

/**
 * Choisit automatiquement la meilleure personne "racine" d'un GEDCOM
 */
export function detectBestRootPerson(individuals, families) {
  const ids = Object.keys(individuals);
  if (ids.length === 0) return null;

  // Score each individual by how many ancestor generations they have
  const memoDepth = {};
  const getAncestorScore = (id, visited = new Set()) => {
    if (!id || !individuals[id] || visited.has(id)) return 0;
    if (memoDepth[id] !== undefined) return memoDepth[id];
    visited.add(id);
    const ind = individuals[id];
    const fam = ind.famc ? families[ind.famc] : null;
    if (!fam) return 0;
    let score = 1;
    if (fam.husb && individuals[fam.husb]) {
      score += 1 + getAncestorScore(fam.husb, new Set(visited));
    }
    if (fam.wife && individuals[fam.wife]) {
      score += 1 + getAncestorScore(fam.wife, new Set(visited));
    }
    memoDepth[id] = score;
    return score;
  };

  let bestId = ids[0];
  let bestScore = -1;
  for (const id of ids) {
    // Prefer someone who has parents and children, or deepest ancestor tree
    const ancScore = getAncestorScore(id);
    const hasSpouseOrChild = (individuals[id].fams || []).length > 0 ? 1.5 : 0;
    const total = ancScore + hasSpouseOrChild;
    if (total > bestScore) {
      bestScore = total;
      bestId = id;
    }
  }
  return bestId;
}

/**
 * Détermine le titre de la famille à partir de la racine ou des patronymes principaux
 */
export function detectFamilyTitle(individuals, families, rootPersonId) {
  const root = rootPersonId ? individuals[rootPersonId] : null;
  if (root && root.famc && families[root.famc]) {
    const fam = families[root.famc];
    const father = fam.husb ? individuals[fam.husb] : null;
    const mother = fam.wife ? individuals[fam.wife] : null;
    const fSur = father?.surname || root.surname;
    const mSur = mother?.surname;
    if (fSur && mSur && fSur.toLowerCase() !== mSur.toLowerCase()) {
      return `${fSur} & ${mSur}`;
    }
    if (fSur) return `Famille ${fSur}`;
  }

  // Fallback: top 2 most frequent surnames
  const counts = {};
  Object.values(individuals).forEach((p) => {
    const s = (p.surname || '').trim();
    if (s && !s.toLowerCase().includes('inconnu')) {
      counts[s] = (counts[s] || 0) + 1;
    }
  });
  const top = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map((e) => e[0]);
  if (top.length >= 2) return `${top[0]} & ${top[1]}`;
  if (top.length === 1) return `Famille ${top[0]}`;
  return 'Arbre Généalogique';
}

export function parseGedcomString(gedText, fileName = 'arbre.ged') {
  const individuals = {};
  const families = {};
  const places = {};
  const sharedNotes = {};
  const sharedSources = {};
  const sharedMedia = {};
  const actsByFile = {};
  const photos = {};

  const lines = gedText.split(/\r?\n/);

  let curType = null;
  let curId = null;
  let curSub = null;
  let curItem = null;
  let lastTextTarget = null; // For CONC / CONT support

  for (const rawLine of lines) {
    if (!rawLine.trim()) continue;
    const m = rawLine.match(/^(\d+)\s+(@[^@]+@|\S+)(?:\s+(.*))?$/);
    if (!m) continue;

    const level = parseInt(m[1], 10);
    const tag = m[2];
    const val = (m[3] || '').trim();

    if (level === 0) {
      curSub = null;
      curItem = null;
      lastTextTarget = null;

      if (val === 'INDI') {
        curType = 'INDI';
        curId = tag;
        individuals[curId] = {
          id: curId,
          name: '',
          given: '',
          surname: '',
          sex: 'M',
          birt_date: '',
          birt_plac: '',
          birt_coords: null,
          deat_date: '',
          deat_plac: '',
          deat_coords: null,
          is_dead: false,
          occu: '',
          _occus: [],
          dscr: '',
          resi: [],
          events: [],
          asso: [],
          obje: [],
          note: '',
          _notes: [],
          famc: null,
          fams: []
        };
      } else if (val === 'FAM') {
        curType = 'FAM';
        curId = tag;
        families[curId] = {
          id: curId,
          husb: null,
          wife: null,
          chil: [],
          marr_date: '',
          marr_plac: '',
          marr_coords: null,
          is_divorced: false,
          div_date: '',
          div_plac: '',
          div_coords: null,
          _notes: []
        };
      } else if (val === 'NOTE' || val.startsWith('NOTE ')) {
        curType = 'SHARED_NOTE';
        curId = tag;
        sharedNotes[curId] = val === 'NOTE' ? '' : val.slice(5).trim();
      } else if (val === 'SOUR') {
        curType = 'SHARED_SOUR';
        curId = tag;
        sharedSources[curId] = { title: '', text: '' };
      } else if (val === 'OBJE') {
        curType = 'SHARED_OBJE';
        curId = tag;
        sharedMedia[curId] = { file: '', fileP2: '', title: '', type: '', date: '', place: '', source: '' };
      } else {
        curType = null;
        curId = null;
      }
      continue;
    }

    // Handle CONC / CONT on shared notes
    if (curType === 'SHARED_NOTE' && (tag === 'CONT' || tag === 'CONC')) {
      const sep = tag === 'CONT' ? '\n' : '';
      sharedNotes[curId] = (sharedNotes[curId] || '') + sep + val;
      continue;
    }

    if (curType === 'SHARED_SOUR') {
      if (tag === 'TITL' || tag === 'ABBR') {
        sharedSources[curId].title = val;
      } else if (tag === 'TEXT' && val) {
        sharedSources[curId].text = val;
      }
      continue;
    }

    if (curType === 'SHARED_OBJE') {
      const mo = sharedMedia[curId];
      if (tag === 'FILE') mo.file = val;
      else if (tag === 'TITL') mo.title = val;
      else if (tag === '_TYPE' || tag === 'TYPE' || tag === 'MEDI') mo.type = val;
      continue;
    }

    // Handle CONC / CONT on INDI or FAM notes
    if ((tag === 'CONT' || tag === 'CONC') && lastTextTarget) {
      const sep = tag === 'CONT' ? '\n' : '';
      const { obj, prop, arrIdx } = lastTextTarget;
      if (Array.isArray(obj[prop]) && arrIdx !== undefined) {
        obj[prop][arrIdx] = (obj[prop][arrIdx] || '') + sep + val;
      } else if (typeof obj[prop] === 'string') {
        obj[prop] = obj[prop] + sep + val;
      }
      continue;
    }

    if (level === 1) {
      curSub = tag;
      curItem = null;
      lastTextTarget = null;

      if (curType === 'INDI') {
        const ind = individuals[curId];
        if (tag === 'NAME') {
          const nm = val.match(/^(.*?)\s*\/(.*?)\//);
          if (nm) {
            ind.given = nm[1].trim();
            ind.surname = nm[2].trim();
            ind.name = `${ind.given} ${ind.surname}`.trim();
          } else {
            ind.name = val.replace(/\//g, '').trim();
          }
        } else if (tag === 'GIVN' && val && !ind.given) {
          ind.given = val;
        } else if (tag === 'SURN' && val && !ind.surname) {
          ind.surname = val;
        } else if (tag === 'SEX') {
          ind.sex = val || 'M';
        } else if (tag === 'DEAT') {
          ind.is_dead = true;
        } else if (tag === 'OCCU' && val) {
          ind._occus.push(val);
        } else if (tag === 'DSCR' && val) {
          ind.dscr = ind.dscr ? `${ind.dscr} ; ${val}` : val;
          lastTextTarget = { obj: ind, prop: 'dscr' };
        } else if (tag === 'RESI') {
          curItem = { date: '', plac: '', note: '', coords: null };
          ind.resi.push(curItem);
        } else if (tag === 'EVEN' || tag === 'MILI' || tag === 'CENS' || tag === 'BAPM' || tag === 'CHR') {
          const defaultType =
            tag === 'MILI'
              ? 'Service militaire'
              : tag === 'CENS'
              ? 'Recensement'
              : tag === 'BAPM' || tag === 'CHR'
              ? 'Baptême'
              : val || 'Événement';
          curItem = { type: defaultType, date: '', plac: '', sour: '', note: '', coords: null };
          ind.events.push(curItem);
          curSub = 'EVEN';
        } else if (tag === 'ASSO' && val) {
          curItem = { id: val, rela: '', note: '' };
          ind.asso.push(curItem);
        } else if (tag === 'OBJE') {
          if (val && /^@[^@]+@$/.test(val)) {
            curItem = { ref: val, file: '', fileP2: '', title: '', type: '', date: '', place: '', source: '' };
          } else {
            curItem = { file: '', fileP2: '', title: '', type: '', date: '', place: '', source: '' };
          }
          ind.obje.push(curItem);
        } else if (tag === 'FAMC' && !ind.famc) {
          ind.famc = val;
        } else if (tag === 'FAMS') {
          ind.fams.push(val);
        } else if (tag === 'NOTE' && val) {
          ind._notes.push(val);
          lastTextTarget = { obj: ind, prop: '_notes', arrIdx: ind._notes.length - 1 };
        } else if (tag === 'SOUR' && val && val !== 'Geneanet') {
          ind._notes.push(`Source : ${val}`);
        }
      } else if (curType === 'FAM') {
        const fam = families[curId];
        if (tag === 'HUSB') fam.husb = val;
        else if (tag === 'WIFE') fam.wife = val;
        else if (tag === 'CHIL') fam.chil.push(val);
        else if (tag === 'DIV') fam.is_divorced = true;
        else if (tag === 'PLAC' && val && !fam.marr_plac) fam.marr_plac = val;
        else if (tag === 'NOTE' && val) {
          fam._notes.push(val);
          lastTextTarget = { obj: fam, prop: '_notes', arrIdx: fam._notes.length - 1 };
        } else if (tag === 'SOUR' && val && val !== 'Geneanet') {
          fam._notes.push(`Source : ${val}`);
        }
      }
    } else if (level === 2) {
      if (curType === 'INDI') {
        const ind = individuals[curId];
        if (curSub === 'BIRT') {
          if (tag === 'DATE') ind.birt_date = val;
          else if (tag === 'PLAC') ind.birt_plac = val;
          else if (tag === 'NOTE' && val) {
            ind._notes.push(val);
            lastTextTarget = { obj: ind, prop: '_notes', arrIdx: ind._notes.length - 1 };
          } else if (tag === 'SOUR' && val) {
            ind._notes.push(`Source naissance : ${val}`);
          }
        } else if (curSub === 'DEAT') {
          if (tag === 'DATE') ind.deat_date = val;
          else if (tag === 'PLAC') ind.deat_plac = val;
          else if (tag === 'NOTE' && val) {
            ind._notes.push(val);
            lastTextTarget = { obj: ind, prop: '_notes', arrIdx: ind._notes.length - 1 };
          } else if (tag === 'SOUR' && val) {
            ind._notes.push(`Source décès : ${val}`);
          }
        } else if (curSub === 'OCCU' && tag === 'PLAC' && val && ind._occus.length > 0) {
          const lastIdx = ind._occus.length - 1;
          ind._occus[lastIdx] = `${ind._occus[lastIdx]} (${val.split(',')[0].trim()})`;
        } else if (curSub === 'RESI' && curItem) {
          if (tag === 'DATE') curItem.date = val;
          else if (tag === 'PLAC') curItem.plac = val;
          else if (tag === 'NOTE' && val) {
            curItem.note = curItem.note ? `${curItem.note} ${val}` : val;
            lastTextTarget = { obj: curItem, prop: 'note' };
          }
        } else if (curSub === 'EVEN' && curItem) {
          if (tag === 'TYPE' && val) curItem.type = val;
          else if (tag === 'DATE') curItem.date = val;
          else if (tag === 'PLAC') curItem.plac = val;
          else if (tag === 'SOUR' && val) curItem.sour = val;
          else if (tag === 'NOTE' && val) {
            curItem.note = curItem.note ? `${curItem.note} ${val}` : val;
            lastTextTarget = { obj: curItem, prop: 'note' };
          }
        } else if (curSub === 'ASSO' && curItem) {
          if (tag === 'RELA' || tag === 'TYPE') curItem.rela = val;
          else if (tag === 'NOTE' && val) curItem.note = val;
        } else if (curSub === 'OBJE' && curItem) {
          if (tag === 'FILE') curItem.file = val;
          else if (tag === '_FILE2') curItem.fileP2 = val;
          else if (tag === 'TITL') curItem.title = val;
          else if (tag === '_TYPE' || tag === 'TYPE' || tag === 'MEDI') curItem.type = val;
          else if (tag === 'DATE') curItem.date = val;
          else if (tag === 'PLAC') curItem.place = val;
          else if (tag === 'SOUR') curItem.source = val;
        } else if (tag === 'NOTE' && val) {
          ind._notes.push(val);
          lastTextTarget = { obj: ind, prop: '_notes', arrIdx: ind._notes.length - 1 };
        }
      } else if (curType === 'FAM') {
        const fam = families[curId];
        if (curSub === 'MARR') {
          if (tag === 'DATE') fam.marr_date = val;
          else if (tag === 'PLAC') fam.marr_plac = val;
          else if (tag === 'NOTE' && val) {
            fam._notes.push(val);
            lastTextTarget = { obj: fam, prop: '_notes', arrIdx: fam._notes.length - 1 };
          } else if (tag === 'SOUR' && val) {
            fam._notes.push(`Source mariage : ${val}`);
          }
        } else if (curSub === 'DIV') {
          if (tag === 'DATE') fam.div_date = val;
          else if (tag === 'PLAC') fam.div_plac = val;
          else if (tag === 'NOTE' && val) {
            fam._notes.push(val);
            lastTextTarget = { obj: fam, prop: '_notes', arrIdx: fam._notes.length - 1 };
          }
        }
      }
    } else if (level === 3 || level === 4) {
      if (tag === 'LATI' || tag === 'LONG') {
        const coordVal = parseCoord(val);
        if (coordVal !== null) {
          const key = tag === 'LATI' ? 'lat' : 'lon';
          if (curType === 'INDI') {
            const ind = individuals[curId];
            if (curSub === 'BIRT') {
              ind.birt_coords = ind.birt_coords || {};
              ind.birt_coords[key] = coordVal;
            } else if (curSub === 'DEAT') {
              ind.deat_coords = ind.deat_coords || {};
              ind.deat_coords[key] = coordVal;
            } else if ((curSub === 'RESI' || curSub === 'EVEN') && curItem) {
              curItem.coords = curItem.coords || {};
              curItem.coords[key] = coordVal;
            }
          } else if (curType === 'FAM') {
            const fam = families[curId];
            if (curSub === 'MARR' || curSub === 'PLAC') {
              fam.marr_coords = fam.marr_coords || {};
              fam.marr_coords[key] = coordVal;
            } else if (curSub === 'DIV') {
              fam.div_coords = fam.div_coords || {};
              fam.div_coords[key] = coordVal;
            }
          }
        }
      }
    }
  }

  const registerPlace = (placStr, coords) => {
    if (!placStr) return;
    const { city, dept, region, insee } = parsePlace(placStr);
    if (!city) return;
    if (!places[city]) {
      places[city] = {
        dept,
        region,
        insee,
        ...(coords && coords.lat !== undefined && coords.lon !== undefined
          ? { lat: coords.lat, lon: coords.lon }
          : {})
      };
    } else if (coords && coords.lat !== undefined && coords.lon !== undefined && places[city].lat === undefined) {
      places[city].lat = coords.lat;
      places[city].lon = coords.lon;
    }
  };

  const resolveNoteOrSource = (text) => {
    if (!text) return '';
    // Replace @N...@ or Source : @S...@ references
    const mNote = text.match(/^(@[^@]+@)$/);
    if (mNote && sharedNotes[mNote[1]]) {
      return sharedNotes[mNote[1]];
    }
    const mSour = text.match(/^(Source(?:\s+\w+)?\s*:\s*)(@[^@]+@)$/);
    if (mSour && sharedSources[mSour[2]]) {
      const sObj = sharedSources[mSour[2]];
      return `${mSour[1]}${sObj.title || sObj.text || mSour[2]}`;
    }
    return text;
  };

  for (const ind of Object.values(individuals)) {
    if (!ind.name) {
      ind.name = `${ind.given || ''} ${ind.surname || ''}`.trim() || ind.id;
    }
    const bYr = extractYear(ind.birt_date);
    const dRaw = ind.deat_date;
    ind.birt_year = bYr;
    ind.deat_year = extractDeathYear(dRaw);
    ind.birt_date_fr = formatDateFr(ind.birt_date);
    ind.deat_date_fr = formatDateFr(ind.deat_date);

    const bP = parsePlace(ind.birt_plac);
    const dP = parsePlace(ind.deat_plac);
    ind.birt_city = bP.city;
    ind.birt_dept = bP.dept;
    ind.deat_city = dP.city;

    registerPlace(ind.birt_plac, ind.birt_coords);
    registerPlace(ind.deat_plac, ind.deat_coords);

    delete ind.birt_date;
    delete ind.deat_date;

    ind.occu = [...new Set(ind._occus)].join(' • ');
    delete ind._occus;

    for (const r of ind.resi) {
      r.date_fr = formatDateFr(r.date);
      r.year = extractYear(r.date);
      r.city = parsePlace(r.plac).city;
      registerPlace(r.plac, r.coords);
      delete r.date;
    }

    for (const ev of ind.events) {
      ev.date_fr = formatDateFr(ev.date);
      ev.year = extractYear(ev.date);
      ev.city = parsePlace(ev.plac).city;
      registerPlace(ev.plac, ev.coords);
      delete ev.date;
    }

    for (const ob of ind.obje) {
      if (ob.ref && sharedMedia[ob.ref]) {
        Object.assign(ob, sharedMedia[ob.ref]);
      }
      const fPath = ob.file || '';
      if (!fPath) continue;
      if (fPath.startsWith('http') || fPath.startsWith('data:image')) {
        if (!photos[ind.id]) {
          photos[ind.id] = fPath;
        }
      } else {
        if (!actsByFile[fPath]) {
          const actId = `act-${Object.keys(actsByFile).length + 1}`;
          const yr = extractYear(ob.date || ob.title || '');
          actsByFile[fPath] = {
            id: actId,
            title: ob.title || fPath.split('/').pop(),
            type: ob.type || 'Archive',
            date: ob.date || '',
            year: yr ? parseInt(yr, 10) : null,
            place: ob.place || '',
            file: fPath,
            ...(ob.fileP2 ? { fileP2: ob.fileP2 } : {}),
            source: ob.source || '',
            personIds: [ind.id],
            personNames: [ind.name]
          };
        } else {
          if (!actsByFile[fPath].personIds.includes(ind.id)) {
            actsByFile[fPath].personIds.push(ind.id);
          }
          if (!actsByFile[fPath].personNames.includes(ind.name)) {
            actsByFile[fPath].personNames.push(ind.name);
          }
        }
      }
    }

    let isDead = ind.is_dead || Boolean(dRaw) || Boolean(ind.deat_plac);
    if (!isDead && bYr && /^\d{4}$/.test(bYr) && parseInt(bYr, 10) < 1921) {
      isDead = true;
    }
    ind.is_dead = isDead;

    for (const fId of ind.fams) {
      const f = families[fId];
      if (f && f._notes) {
        for (const fn of f._notes) {
          ind._notes.push(fn);
        }
      }
    }

    const cleanNotes = [...new Set(ind._notes.map(resolveNoteOrSource).filter(Boolean))];
    ind.note = cleanNotes.join('\n\n');
    delete ind._notes;
  }

  for (const fam of Object.values(families)) {
    fam.marr_date_fr = formatDateFr(fam.marr_date);
    fam.marr_year = extractYear(fam.marr_date);
    fam.marr_city = parsePlace(fam.marr_plac).city;
    registerPlace(fam.marr_plac, fam.marr_coords);
    delete fam.marr_date;

    fam.div_date_fr = formatDateFr(fam.div_date);
    fam.div_year = extractYear(fam.div_date);
    fam.div_city = parsePlace(fam.div_plac).city;
    registerPlace(fam.div_plac, fam.div_coords);
    delete fam.div_date;

    if (fam._notes) {
      fam.note = [...new Set(fam._notes.map(resolveNoteOrSource).filter(Boolean))].join('\n\n');
      delete fam._notes;
    }
  }

  const acts = Object.values(actsByFile);
  const bestRootId = detectBestRootPerson(individuals, families);
  const familyTitle = detectFamilyTitle(individuals, families, bestRootId);
  const isDefaultTree = false;

  return {
    individuals,
    families,
    places,
    acts,
    photos,
    metadata: {
      totalIndividuals: Object.keys(individuals).length,
      totalFamilies: Object.keys(families).length,
      totalActs: acts.length,
      totalPlaces: Object.keys(places).length,
      sourceFile: fileName,
      bestRootId,
      familyTitle,
      isDefaultTree
    }
  };
}
