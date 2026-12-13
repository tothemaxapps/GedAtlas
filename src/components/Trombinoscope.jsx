import React, { useState, useMemo } from 'react';
import PersonCard from './PersonCard';
import { Camera, FileText, ArrowDownAZ, Calendar } from 'lucide-react';

export default function Trombinoscope({
  individuals,
  searchQuery,
  selectedPersonId,
  onSelectPerson,
  onSetRoot,
  photosData,
  actsCatalog
}) {
  const [filterType, setFilterType] = useState('all'); // 'all', 'photos', 'acts'
  const [sortBy, setSortBy] = useState('year-asc'); // 'year-asc', 'year-desc', 'name'

  const actsMap = useMemo(() => {
    const map = {};
    actsCatalog.forEach((act) => {
      if (Array.isArray(act.personIds)) {
        act.personIds.forEach((pId) => {
          map[pId] = (map[pId] || 0) + 1;
        });
      }
    });
    return map;
  }, [actsCatalog]);

  const filteredList = useMemo(() => {
    let list = Object.values(individuals);

    // Filter by search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((ind) => {
        return (
          (ind.name && ind.name.toLowerCase().includes(q)) ||
          (ind.birt_city && ind.birt_city.toLowerCase().includes(q)) ||
          (ind.deat_city && ind.deat_city.toLowerCase().includes(q)) ||
          (ind.occu && ind.occu.toLowerCase().includes(q)) ||
          (ind.birt_year && ind.birt_year.includes(q))
        );
      });
    }

    // Filter by type
    if (filterType === 'photos') {
      list = list.filter((ind) => !!photosData[ind.id]);
    } else if (filterType === 'acts') {
      list = list.filter((ind) => !!actsMap[ind.id]);
    }

    // Sort
    list.sort((a, b) => {
      if (sortBy === 'name') {
        return (a.surname || a.name || '').localeCompare(b.surname || b.name || '');
      }
      const yA = parseInt(a.birt_year, 10) || 9999;
      const yB = parseInt(b.birt_year, 10) || 9999;
      if (sortBy === 'year-desc') {
        return yB - yA;
      }
      return yA - yB;
    });

    return list;
  }, [individuals, searchQuery, filterType, sortBy, photosData, actsMap]);

  return (
    <div className="w-full h-full flex flex-col bg-slate-50/50 overflow-hidden">
      
      {/* Sub-header Filter Toolbar */}
      <div className="p-3 sm:px-6 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
          <button
            onClick={() => setFilterType('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              filterType === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Tous ({Object.keys(individuals).length})
          </button>

          <button
            onClick={() => setFilterType('photos')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              filterType === 'photos'
                ? 'bg-white text-brand-600 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Portraits ({Object.keys(photosData).length})</span>
          </button>

          <button
            onClick={() => setFilterType('acts')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              filterType === 'acts'
                ? 'bg-white text-indigo-600 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Avec Actes ({Object.keys(actsMap).length})</span>
          </button>
        </div>

        {/* Sort selector */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400 font-medium hidden sm:inline">Trier par :</span>
          <div className="flex items-center bg-slate-100 p-1 rounded-xl">
            <button
              onClick={() => setSortBy('year-asc')}
              className={`p-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1 ${
                sortBy === 'year-asc'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
              title="Plus anciens en premier"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span className="text-[11px]">Chronologique</span>
            </button>
            <button
              onClick={() => setSortBy('name')}
              className={`p-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1 ${
                sortBy === 'name'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
              title="Alphabétique par patronyme"
            >
              <ArrowDownAZ className="w-3.5 h-3.5" />
              <span className="text-[11px]">Nom</span>
            </button>
          </div>
        </div>
      </div>

      {/* Grid Content */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-7xl mx-auto">
          {filteredList.length === 0 ? (
            <div className="text-center py-16">
              <p className="text-sm text-slate-400">Aucun ancêtre ne correspond à vos filtres.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
              {filteredList.map((person) => (
                <PersonCard
                  key={person.id}
                  person={person}
                  isSelected={selectedPersonId === person.id}
                  onSelect={onSelectPerson}
                  onSetRoot={onSetRoot}
                  photo={photosData[person.id]}
                  actsCount={actsMap[person.id] || 0}
                />
              ))}
            </div>
          )}
        </div>
      </div>

    </div>
  );
}
