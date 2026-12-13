import React, { useState, useMemo, useRef, useEffect } from 'react';
import { CITY_COORDS, FRANCE_DEPTS_SVG, projectCoord, MAP_PRESETS } from '../data/geoData';
import { computePersonBranchMap } from '../utils/treeHelpers';
import { MapPin, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';

const GEOCACHE_KEY = 'genealogy_geocache_v1';

let offlineCommunesPromise = null;
function getOfflineCommunes() {
  if (!offlineCommunesPromise) {
    offlineCommunesPromise = fetch('./data/communesFr.json')
      .then((res) => (res.ok ? res.json() : {}))
      .catch(() => ({}));
  }
  return offlineCommunesPromise;
}

function lookupOfflineCommune(index, cityName, deptHint = '') {
  if (!index || !cityName) return null;
  const entry = index[cityName.trim().toLowerCase()];
  if (!entry) return null;
  const candidates = Array.isArray(entry[0]) ? entry : [entry];
  let match = candidates[0];
  if (deptHint && candidates.length > 1) {
    const cleanDept = deptHint.trim().toUpperCase();
    const byDept = candidates.find((c) => String(c[2] || '').toUpperCase() === cleanDept);
    if (byDept) match = byDept;
  }
  if (!match) return null;
  return {
    lat: match[0],
    lon: match[1],
    dept: match[2] || deptHint || '',
    region: 'France'
  };
}

// Map of department code/name -> department SVG centroid for instant offline fallback
const DEPT_BY_CODE = {};
const DEPT_BY_NAME = {};
FRANCE_DEPTS_SVG.forEach((d) => {
  DEPT_BY_CODE[d.c.toUpperCase()] = d;
  DEPT_BY_NAME[d.n.toLowerCase()] = d;
});

export default function GenealogyMap({
  individuals,
  families,
  gedcomPlaces = {},
  rootPersonId,
  isDefaultTree = false,
  selectedPersonId,
  onSelectPerson
}) {
  const [selectedCityName, setSelectedCityName] = useState(null);
  const [viewBox, setViewBox] = useState(isDefaultTree ? MAP_PRESETS.sudouest : MAP_PRESETS.france);
  const [mapFilterType, setMapFilterType] = useState('all'); // 'all', 'birt', 'marr', 'deat'
  const [mapFilterBranch, setMapFilterBranch] = useState('all'); // 'all', 'paternal', 'maternal'
  const [showArcs, setShowArcs] = useState(true);

  const [dynamicCoords, setDynamicCoords] = useState(() => {
    try {
      const saved = localStorage.getItem(GEOCACHE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0, vx: 0, vy: 0 });
  const svgRef = useRef(null);

  // Switch default preset when changing between default tree and an imported GEDCOM
  useEffect(() => {
    setViewBox(isDefaultTree ? MAP_PRESETS.sudouest : MAP_PRESETS.france);
  }, [isDefaultTree]);

  // Combined coordinates dictionary: static CITY_COORDS + GEDCOM MAP tags + dynamically geocoded communes
  const allCoords = useMemo(() => {
    const merged = { ...CITY_COORDS, ...dynamicCoords };
    Object.entries(gedcomPlaces || {}).forEach(([cName, info]) => {
      if (info && typeof info.lat === 'number' && typeof info.lon === 'number') {
        merged[cName] = {
          ...(merged[cName] || {}),
          lat: info.lat,
          lon: info.lon,
          dept: info.dept || merged[cName]?.dept || '',
          region: info.region || merged[cName]?.region || ''
        };
      }
    });
    return merged;
  }, [gedcomPlaces, dynamicCoords]);

  // Automatically geocode any commune in the GEDCOM that has no coordinates yet
  useEffect(() => {
    const missingCities = new Map();

    const checkCity = (cName, deptHint = '') => {
      if (!cName) return;
      const clean = cName.trim();
      if (!clean || allCoords[clean]) return;
      if (!missingCities.has(clean)) {
        missingCities.set(clean, deptHint || gedcomPlaces?.[clean]?.dept || '');
      }
    };

    Object.values(individuals || {}).forEach((p) => {
      checkCity(p.birt_city, p.birt_dept);
      checkCity(p.deat_city);
    });
    Object.values(families || {}).forEach((f) => {
      const mCity = f.marr_city || (f.marr_plac ? f.marr_plac.split(',')[0].trim() : '');
      checkCity(mCity);
    });

    if (missingCities.size === 0) return;

    let cancelled = false;
    (async () => {
      const offlineIndex = await getOfflineCommunes();
      const newlyFound = {};
      for (const [city, deptHint] of missingCities.entries()) {
        if (cancelled) break;

        // 1. Instant offline lookup across 32,700+ French communes
        const offlineMatch = lookupOfflineCommune(offlineIndex, city, deptHint);
        if (offlineMatch) {
          newlyFound[city] = offlineMatch;
          continue;
        }

        // 2. Optional online fallback for merged/alias communes
        try {
          const url = new URL('https://geo.api.gouv.fr/communes');
          url.searchParams.set('nom', city);
          if (/^\d{2,3}[AB]?$/i.test(deptHint)) {
            url.searchParams.set('codeDepartement', deptHint.toUpperCase());
          }
          url.searchParams.set('fields', 'nom,centre,departement,region');
          url.searchParams.set('boost', 'population');
          url.searchParams.set('limit', '1');

          const res = await fetch(url.toString());
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data) && data.length > 0 && data[0].centre?.coordinates) {
              const [lon, lat] = data[0].centre.coordinates;
              newlyFound[city] = {
                lat,
                lon,
                dept: data[0].departement?.code || deptHint || '',
                region: data[0].departement?.nom || data[0].region?.nom || 'France'
              };
            }
          }
        } catch {
          // Offline or blocked: ignore, department fallback will handle if needed
        }
      }

      if (!cancelled && Object.keys(newlyFound).length > 0) {
        setDynamicCoords((prev) => {
          const next = { ...prev, ...newlyFound };
          try {
            localStorage.setItem(GEOCACHE_KEY, JSON.stringify(next));
          } catch {
            // Ignore storage quota errors
          }
          return next;
        });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [individuals, families, gedcomPlaces, allCoords]);

  // Dynamically compute branch classification ('paternal', 'maternal', 'both') from the root person
  const { branchMap: personBranchMap, paternalLabel, maternalLabel } = useMemo(() => {
    return computePersonBranchMap(rootPersonId, individuals, families);
  }, [rootPersonId, individuals, families]);

  // Build map statistics, city locations, active departments, and trajectory arcs
  const { cities, activeDepts, arcs, cityList } = useMemo(() => {
    const citiesObj = {};
    const activeDeptsObj = {};
    const arcsArr = [];

    const resolveCityInfo = (cName, deptHint = '') => {
      if (!cName) return null;
      if (allCoords[cName]) return allCoords[cName];
      // Department centroid fallback if city hasn't been geocoded yet
      const dHint = (deptHint || gedcomPlaces?.[cName]?.dept || '').toString().trim();
      const deptSvg =
        DEPT_BY_CODE[dHint.toUpperCase()] || DEPT_BY_NAME[dHint.toLowerCase()];
      if (deptSvg) {
        return {
          svgX: deptSvg.cx,
          svgY: deptSvg.cy,
          dept: deptSvg.c,
          region: deptSvg.n
        };
      }
      return null;
    };

    const ensureCity = (cName, deptHint = '') => {
      if (!cName) return null;
      const cInfo = resolveCityInfo(cName, deptHint);
      if (!cInfo) return null;

      if (!citiesObj[cName]) {
        const proj =
          cInfo.inset === 'IT'
            ? { x: 965, y: 745 }
            : cInfo.inset === 'DZ'
            ? { x: 965, y: 895 }
            : cInfo.inset === 'DOM'
            ? { x: 965, y: 595 }
            : cInfo.svgX !== undefined
            ? { x: cInfo.svgX, y: cInfo.svgY }
            : projectCoord(cInfo.lon, cInfo.lat);

        citiesObj[cName] = {
          name: cName,
          dept: cInfo.dept,
          region: cInfo.region,
          inset: cInfo.inset || null,
          lat: cInfo.lat,
          lon: cInfo.lon,
          x: proj.x,
          y: proj.y,
          birt: [],
          marr: [],
          deat: [],
          paternalCount: 0,
          maternalCount: 0
        };
      }
      return citiesObj[cName];
    };

    const matchesBranch = (pid) => {
      if (mapFilterBranch === 'all') return true;
      const b = personBranchMap[pid] || 'both';
      return b === mapFilterBranch || b === 'both';
    };

    // 1. Births & Deaths
    Object.values(individuals).forEach((p) => {
      if (!matchesBranch(p.id)) return;
      const b = personBranchMap[p.id] || 'both';

      if (mapFilterType === 'all' || mapFilterType === 'birt') {
        const c = ensureCity(p.birt_city, p.birt_dept);
        if (c) {
          c.birt.push(p);
          if (b === 'paternal') c.paternalCount++;
          else if (b === 'maternal') c.maternalCount++;
          if (c.dept) activeDeptsObj[c.dept] = (activeDeptsObj[c.dept] || 0) + 1;
        }
      }

      if (mapFilterType === 'all' || mapFilterType === 'deat') {
        const c = ensureCity(p.deat_city);
        if (c) {
          c.deat.push(p);
          if (b === 'paternal') c.paternalCount++;
          else if (b === 'maternal') c.maternalCount++;
          if (c.dept) activeDeptsObj[c.dept] = (activeDeptsObj[c.dept] || 0) + 1;
        }
      }
    });

    // 2. Marriages
    if (mapFilterType === 'all' || mapFilterType === 'marr') {
      Object.values(families).forEach((f) => {
        const mCity = f.marr_city || (f.marr_plac ? f.marr_plac.split(',')[0].trim() : '');
        if (!mCity) return;
        const husb = f.husb ? individuals[f.husb] : null;
        const wife = f.wife ? individuals[f.wife] : null;
        if (!husb && !wife) return;

        const hMatch = husb && matchesBranch(husb.id);
        const wMatch = wife && matchesBranch(wife.id);
        if (!hMatch && !wMatch) return;

        const c = ensureCity(mCity);
        if (!c) return;
        c.marr.push({ fam: f, husb, wife });
        const b =
          (husb && personBranchMap[husb.id]) ||
          (wife && personBranchMap[wife.id]) ||
          'both';
        if (b === 'paternal') c.paternalCount++;
        else if (b === 'maternal') c.maternalCount++;
        if (c.dept) activeDeptsObj[c.dept] = (activeDeptsObj[c.dept] || 0) + 1;
      });
    }

    // 3. Trajectory Arcs
    Object.values(individuals).forEach((p) => {
      if (!matchesBranch(p.id)) return;
      const bCity = p.birt_city ? ensureCity(p.birt_city, p.birt_dept) : null;
      let mCity = null;
      (p.fams || []).forEach((fid) => {
        const f = families[fid];
        if (f && f.marr_city) {
          mCity = ensureCity(f.marr_city);
        }
      });
      const dCity = p.deat_city ? ensureCity(p.deat_city) : null;

      const isFocused = selectedPersonId === p.id;
      const branch = personBranchMap[p.id] || 'both';

      if (bCity && mCity && bCity.name !== mCity.name) {
        arcsArr.push({
          from: bCity,
          to: mCity,
          person: p,
          type: 'birt-marr',
          label: 'Naissance → Mariage',
          isFocused,
          branch
        });
      }
      if (mCity && dCity && mCity.name !== dCity.name) {
        arcsArr.push({
          from: mCity,
          to: dCity,
          person: p,
          type: 'marr-deat',
          label: 'Mariage → Décès',
          isFocused,
          branch
        });
      } else if (!mCity && bCity && dCity && bCity.name !== dCity.name) {
        arcsArr.push({
          from: bCity,
          to: dCity,
          person: p,
          type: 'birt-deat',
          label: 'Naissance → Décès',
          isFocused,
          branch
        });
      }
    });

    const list = Object.values(citiesObj)
      .map((c) => ({
        ...c,
        total: c.birt.length + c.marr.length + c.deat.length
      }))
      .filter((c) => c.total > 0)
      .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));

    return {
      cities: citiesObj,
      activeDepts: activeDeptsObj,
      arcs: arcsArr,
      cityList: list
    };
  }, [
    individuals,
    families,
    allCoords,
    gedcomPlaces,
    mapFilterType,
    mapFilterBranch,
    personBranchMap,
    selectedPersonId
  ]);

  // Inverse scale factor so pins and text stay crisp and well-proportioned when zooming in
  const invScale = Math.max(0.12, Math.min(1.0, viewBox.w / 950));

  // Zoom with Wheel
  const handleWheel = (e) => {
    e.preventDefault();
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const mx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const my = (e.clientY - rect.top) / Math.max(1, rect.height);
    const factor = e.deltaY < 0 ? 0.8 : 1.25;

    const newW = Math.max(45, Math.min(1300, viewBox.w * factor));
    const newH = Math.max(42, Math.min(1230, viewBox.h * factor));

    setViewBox({
      x: +(viewBox.x + (viewBox.w - newW) * mx).toFixed(1),
      y: +(viewBox.y + (viewBox.h - newH) * my).toFixed(1),
      w: +newW.toFixed(1),
      h: +newH.toFixed(1)
    });
  };

  // Pan handlers
  const handleMouseDown = (e) => {
    if (e.target.closest('circle') || e.target.closest('text') || e.target.closest('button')) return;
    setIsPanning(true);
    setPanStart({ x: e.clientX, y: e.clientY, vx: viewBox.x, vy: viewBox.y });
  };

  const handleMouseMove = (e) => {
    if (!isPanning) return;
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const dx = (e.clientX - panStart.x) * (viewBox.w / Math.max(1, rect.width));
    const dy = (e.clientY - panStart.y) * (viewBox.h / Math.max(1, rect.height));

    setViewBox((prev) => ({
      ...prev,
      x: +(panStart.vx - dx).toFixed(1),
      y: +(panStart.vy - dy).toFixed(1)
    }));
  };

  const handleMouseUp = () => setIsPanning(false);

  // Zoom directly into a city on click or double-click
  const zoomToCity = (cityName) => {
    const cData = cities[cityName];
    if (!cData) return;
    setSelectedCityName(cityName);
    if (cData.inset) {
      setViewBox(MAP_PRESETS.france);
    } else {
      setViewBox({ x: cData.x - 45, y: cData.y - 42, w: 90, h: 84 });
    }
  };

  const activeCityData = cities[selectedCityName] || (cityList.length > 0 ? cityList[0] : null);
  const hasInsetEvents = cityList.some((c) => Boolean(c.inset));

  return (
    <div className="w-full h-full flex flex-col lg:flex-row bg-slate-50/50 overflow-hidden select-none">
      
      {/* Map Canvas (Left / Main) */}
      <div className="flex-1 relative flex flex-col border-b lg:border-b-0 lg:border-r border-slate-200 bg-white">
        
        {/* Floating Controls Bar */}
        <div className="absolute top-4 left-4 z-10 flex flex-wrap items-center gap-2 bg-white/95 backdrop-blur-md p-1.5 rounded-2xl border border-slate-200 shadow-sm max-w-[95%]">
          
          {/* Region Presets */}
          <div className="flex items-center bg-slate-100 rounded-xl p-0.5">
            {Object.entries(MAP_PRESETS).map(([key, preset]) => (
              <button
                key={key}
                onClick={() => setViewBox(preset)}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg transition ${
                  viewBox === preset
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Filter Branch (Dynamic based on Root Person) */}
          <div className="flex items-center bg-slate-100 rounded-xl p-0.5 text-xs font-semibold">
            <button
              onClick={() => setMapFilterBranch('all')}
              className={`px-2 py-1 rounded-lg transition ${
                mapFilterBranch === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Tous
            </button>
            <button
              onClick={() => setMapFilterBranch('paternal')}
              className={`px-2 py-1 rounded-lg transition flex items-center gap-1.5 ${
                mapFilterBranch === 'paternal'
                  ? 'bg-brand-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-brand-400"></span>
              <span>{paternalLabel}</span>
            </button>
            <button
              onClick={() => setMapFilterBranch('maternal')}
              className={`px-2 py-1 rounded-lg transition flex items-center gap-1.5 ${
                mapFilterBranch === 'maternal'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-rose-400"></span>
              <span>{maternalLabel}</span>
            </button>
          </div>

          {/* Trajectory Arcs Toggle */}
          <button
            onClick={() => setShowArcs(!showArcs)}
            className={`px-2.5 py-1 text-xs font-bold rounded-xl border transition ${
              showArcs
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
            }`}
          >
            {showArcs ? '✓ Trajectoires' : 'Trajectoires masquées'}
          </button>
        </div>

        {/* Floating Zoom Buttons (Bottom Left) */}
        <div className="absolute bottom-12 left-4 z-10 flex flex-col gap-1.5 bg-white/95 backdrop-blur-md p-1 rounded-xl border border-slate-200 shadow-sm">
          <button
            onClick={() =>
              setViewBox((v) => ({
                ...v,
                x: v.x + v.w * 0.1,
                y: v.y + v.h * 0.1,
                w: v.w * 0.8,
                h: v.h * 0.8
              }))
            }
            className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-700 transition"
            title="Zoom avant"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={() =>
              setViewBox((v) => ({
                ...v,
                x: v.x - v.w * 0.125,
                y: v.y - v.h * 0.125,
                w: v.w * 1.25,
                h: v.h * 1.25
              }))
            }
            className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-700 transition"
            title="Zoom arrière"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            onClick={() => setViewBox(isDefaultTree ? MAP_PRESETS.sudouest : MAP_PRESETS.france)}
            className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-700 transition"
            title="Réinitialiser la vue"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        {/* SVG Interactive Map */}
        <div
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          className={`flex-1 w-full h-full ${isPanning ? 'cursor-grabbing' : 'cursor-grab'} select-none`}
        >
          <svg
            ref={svgRef}
            viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`}
            className="w-full h-full"
          >
            {/* 1. Departments polygons */}
            <g id="map-depts-layer">
              {FRANCE_DEPTS_SVG.map((d) => {
                const count = activeDepts[d.c] || 0;
                const isFamilyDept = count > 0;
                return (
                  <g key={d.c}>
                    <path
                      d={d.d}
                      className={`${
                        isFamilyDept
                          ? count >= 10
                            ? 'fill-brand-100 stroke-brand-400'
                            : 'fill-slate-100 stroke-slate-300'
                          : 'fill-slate-50 stroke-slate-200'
                      } transition-colors hover:fill-brand-50/60`}
                      strokeWidth="1"
                      vectorEffect="non-scaling-stroke"
                    >
                      <title>{`${d.n} (${d.c})${count ? ` — ${count} événement(s)` : ''}`}</title>
                    </path>
                    {isFamilyDept && (
                      <text
                        x={d.cx}
                        y={d.cy}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        transform={`translate(${d.cx}, ${d.cy}) scale(${invScale}) translate(-${d.cx}, -${d.cy})`}
                        className="fill-slate-400 font-bold pointer-events-none"
                        style={{ fontSize: '11px' }}
                      >
                        {d.c}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>

            {/* 2. Insets for Martinique, Italy and Algeria (shown when tree has events there) */}
            {hasInsetEvents && (
              <g id="map-insets-layer">
                <rect
                  x="870"
                  y="545"
                  width="190"
                  height="95"
                  rx="10"
                  fill="#ffffff"
                  stroke="#cead76"
                  strokeWidth="1"
                  vectorEffect="non-scaling-stroke"
                />
                <text
                  x="882"
                  y="565"
                  fill="#6f4a32"
                  fontWeight="bold"
                  style={{ fontSize: '12px' }}
                >
                  🌴 Martinique (Fort-de-France)
                </text>

                <rect
                  x="870"
                  y="695"
                  width="190"
                  height="95"
                  rx="10"
                  fill="#ffffff"
                  stroke="#cead76"
                  strokeWidth="1"
                  vectorEffect="non-scaling-stroke"
                />
                <text
                  x="882"
                  y="715"
                  fill="#6f4a32"
                  fontWeight="bold"
                  style={{ fontSize: '12px' }}
                >
                  🇮🇹 Frioul, Italie (Udine)
                </text>

                <rect
                  x="870"
                  y="845"
                  width="190"
                  height="95"
                  rx="10"
                  fill="#ffffff"
                  stroke="#cead76"
                  strokeWidth="1"
                  vectorEffect="non-scaling-stroke"
                />
                <text
                  x="882"
                  y="865"
                  fill="#6f4a32"
                  fontWeight="bold"
                  style={{ fontSize: '12px' }}
                >
                  🇩🇿 Oran, Algérie
                </text>
              </g>
            )}

            {/* 3. Life Trajectory Arcs */}
            <g id="map-arcs-layer">
              {showArcs &&
                arcs.map((arc, idx) => {
                  const dx = arc.to.x - arc.from.x;
                  const dy = arc.to.y - arc.from.y;
                  const dist = Math.hypot(dx, dy);
                  if (dist < 0.5) return null;

                  const mx = (arc.from.x + arc.to.x) / 2 - dy * 0.18;
                  const my = (arc.from.y + arc.to.y) / 2 + dx * 0.18;
                  const strokeColor = arc.isFocused
                    ? '#f59e0b'
                    : arc.branch === 'paternal'
                    ? '#2563eb'
                    : '#db2777';
                  const opacity = arc.isFocused
                    ? 0.95
                    : selectedPersonId
                    ? 0.15
                    : 0.45;
                  const width = arc.isFocused ? 2.8 : 1.4;

                  return (
                    <path
                      key={idx}
                      d={`M ${arc.from.x},${arc.from.y} Q ${mx.toFixed(1)},${my.toFixed(1)} ${arc.to.x},${arc.to.y}`}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={width}
                      strokeOpacity={opacity}
                      strokeDasharray={arc.isFocused ? '5,3' : 'none'}
                      vectorEffect="non-scaling-stroke"
                    >
                      <title>{`${arc.person.name} : ${arc.from.name} → ${arc.to.name} (${arc.label})`}</title>
                    </path>
                  );
                })}
            </g>

            {/* 4. Pins Layer */}
            <g id="map-pins-layer">
              {cityList.map((c) => {
                const isSelected = c.name === (activeCityData?.name || selectedCityName);
                const hasFocusedPerson =
                  selectedPersonId &&
                  (c.birt.some((p) => p.id === selectedPersonId) ||
                    c.deat.some((p) => p.id === selectedPersonId) ||
                    c.marr.some(
                      (m) =>
                        (m.husb && m.husb.id === selectedPersonId) ||
                        (m.wife && m.wife.id === selectedPersonId)
                    ));

                const r = Math.min(20, 8 + Math.sqrt(c.total) * 2.8);
                const pinColor =
                  isSelected || hasFocusedPerson
                    ? '#ba9052'
                    : c.paternalCount > c.maternalCount
                    ? '#2563eb'
                    : c.maternalCount > c.paternalCount
                    ? '#db2777'
                    : '#10b981';

                const showLabel =
                  isSelected || hasFocusedPerson || c.total >= 3 || viewBox.w < 350;

                return (
                  <g
                    key={c.name}
                    transform={`translate(${c.x}, ${c.y}) scale(${invScale})`}
                    onClick={() => setSelectedCityName(c.name)}
                    onDoubleClick={() => zoomToCity(c.name)}
                    className="cursor-pointer group"
                  >
                    {/* Ring highlight when selected */}
                    {(isSelected || hasFocusedPerson) && (
                      <circle
                        cx="0"
                        cy="0"
                        r={r + 6}
                        fill="none"
                        stroke="#ba9052"
                        strokeWidth="3"
                        strokeOpacity="0.8"
                      />
                    )}

                    {/* Main Pin Circle */}
                    <circle
                      cx="0"
                      cy="0"
                      r={r}
                      fill={pinColor}
                      fillOpacity="0.95"
                      stroke="#ffffff"
                      strokeWidth="2"
                      className="transition-transform group-hover:scale-110"
                    />

                    {/* Event count */}
                    <text
                      x="0"
                      y="0.5"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="#ffffff"
                      fontWeight="bold"
                      style={{ fontSize: '11px' }}
                    >
                      {c.total}
                    </text>

                    {/* City Name Label Pill */}
                    {showLabel && (
                      <g transform={`translate(0, ${-(r + 10)})`}>
                        <rect
                          x={-Math.max(30, c.name.length * 3.8 + 8)}
                          y="-10"
                          width={Math.max(60, c.name.length * 7.6 + 16)}
                          height="20"
                          rx="5"
                          fill="#ffffff"
                          stroke="#e5dec9"
                          strokeWidth="1"
                          className="shadow-sm"
                        />
                        <text
                          x="0"
                          y="1"
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fill="#342017"
                          fontWeight="bold"
                          style={{ fontSize: '11px' }}
                        >
                          {c.name}
                        </text>
                      </g>
                    )}

                    <title>{`${c.name} (${c.region || 'France'}) — ${c.birt.length} naissance(s), ${c.marr.length} mariage(s), ${c.deat.length} décès`}</title>
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        {/* Legend Footer */}
        <div className="bg-white/95 border-t border-slate-200 px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1.5 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-brand-600 inline-block shrink-0"></span>
              Branche {paternalLabel}
            </span>
            <span className="flex items-center gap-1.5 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block shrink-0"></span>
              Branche {maternalLabel}
            </span>
            <span className="flex items-center gap-1.5 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block shrink-0"></span>
              Commune sélectionnée
            </span>
          </div>
          <span className="text-[11px] text-slate-400">
            Index communes France hors-ligne + balises GEDCOM (MAP)
          </span>
        </div>
      </div>

      {/* Right Commune Details Panel */}
      <div className="w-full lg:w-96 bg-white overflow-y-auto p-4 sm:p-5 flex flex-col gap-4 shadow-sm border-t lg:border-t-0 border-slate-200">
        {activeCityData ? (
          <div>
            <div className="border-b border-slate-100 pb-3 mb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-brand-600 uppercase tracking-wider">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{activeCityData.region || 'France'}</span>
                </div>
                <button
                  onClick={() => zoomToCity(activeCityData.name)}
                  className="px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-brand-600 text-slate-700 hover:text-white text-[10px] font-bold transition"
                >
                  Centrer
                </button>
              </div>

              <h2 className="font-bold text-lg text-slate-900 mt-1">
                {activeCityData.name}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {activeCityData.birt.length} naissance(s) • {activeCityData.marr.length} mariage(s) • {activeCityData.deat.length} décès
              </p>
            </div>

            {/* Births */}
            {activeCityData.birt.length > 0 && (
              <div className="mb-4">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  Naissances ({activeCityData.birt.length})
                </h3>
                <div className="space-y-1.5">
                  {activeCityData.birt.map((ind) => (
                    <div
                      key={ind.id}
                      onClick={() => onSelectPerson(ind.id)}
                      className={`p-2.5 rounded-xl border text-xs cursor-pointer transition ${
                        selectedPersonId === ind.id
                          ? 'bg-brand-50 border-brand-300 ring-1 ring-brand-500'
                          : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="font-semibold text-slate-900">{ind.name}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {ind.birt_date_fr || ind.birt_year || 'Date inconnue'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Marriages */}
            {activeCityData.marr.length > 0 && (
              <div className="mb-4">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                  Mariages ({activeCityData.marr.length})
                </h3>
                <div className="space-y-1.5">
                  {activeCityData.marr.map((item, idx) => {
                    const husb = item.husb;
                    const wife = item.wife;
                    const fam = item.fam;
                    return (
                      <div
                        key={fam.id || idx}
                        className="p-2.5 rounded-xl bg-white border border-slate-200 text-xs"
                      >
                        <div className="font-semibold text-slate-900">
                          {husb?.name || '?'} × {wife?.name || '?'}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {fam.marr_date_fr || fam.marr_year || 'Date inconnue'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Deaths */}
            {activeCityData.deat.length > 0 && (
              <div>
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                  Décès ({activeCityData.deat.length})
                </h3>
                <div className="space-y-1.5">
                  {activeCityData.deat.map((ind) => (
                    <div
                      key={ind.id}
                      onClick={() => onSelectPerson(ind.id)}
                      className={`p-2.5 rounded-xl border text-xs cursor-pointer transition ${
                        selectedPersonId === ind.id
                          ? 'bg-brand-50 border-brand-300 ring-1 ring-brand-500'
                          : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="font-semibold text-slate-900">{ind.name}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {ind.deat_date_fr || ind.deat_year || 'Date inconnue'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-slate-400">Sélectionnez une commune sur la carte.</p>
        )}
      </div>
    </div>
  );
}
