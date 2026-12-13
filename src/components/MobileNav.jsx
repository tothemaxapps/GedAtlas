import React, { useState, useMemo, useRef } from 'react';
import {
  Network,
  Workflow,
  Users,
  MapPin,
  Search,
  X,
  SlidersHorizontal,
  ChevronDown,
  BookOpen,
  Upload,
  RotateCcw
} from 'lucide-react';
import { getProminentRoots } from '../utils/treeHelpers';

export default function MobileNav({
  viewMode,
  setViewMode,
  searchQuery,
  setSearchQuery,
  rootPersonId,
  setRootPersonId,
  depth,
  setDepth,
  individuals,
  families,
  totalIndis,
  totalActs,
  treeDirection = 'ascendants',
  setTreeDirection,
  onOpenHistory,
  familyTitle = 'GedAtlas',
  isDefaultTree = false,
  onImportGedcomFile,
  onResetDefaultTree
}) {
  const [showConfigSheet, setShowConfigSheet] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const fileInputRef = useRef(null);

  const prominentRoots = useMemo(() => {
    return getProminentRoots(individuals, families, rootPersonId);
  }, [individuals, families, rootPersonId]);

  const currentRootLabel =
    prominentRoots.find((r) => r.id === rootPersonId)?.label || 'Racine personnalisée';
  const brandInitial = (familyTitle || 'G').trim().charAt(0).toUpperCase();

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file && onImportGedcomFile) {
      onImportGedcomFile(file);
      setShowConfigSheet(false);
    }
    e.target.value = '';
  };

  return (
    <>
      {/* Mobile Top Header (Ultra compact, 48px height) */}
      <header className="md:hidden bg-white/95 backdrop-blur-md border-b border-slate-200 px-3 py-2 flex items-center justify-between shrink-0 z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-600 to-indigo-700 text-white flex items-center justify-center font-bold font-serif text-sm shadow-sm ring-1 ring-brand-400/30 shrink-0">
            {brandInitial}
          </div>
          <div className="min-w-0">
            <h1 className="font-bold text-xs text-slate-900 leading-none truncate">
              {familyTitle}
            </h1>
            <span className="text-[10px] text-slate-500">
              {totalIndis} pers. • {totalActs} actes
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {/* History Button */}
          {onOpenHistory && isDefaultTree && (
            <button
              onClick={onOpenHistory}
              className="p-1.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100 transition shadow-xs"
              title="Histoire : Marie Légas"
            >
              <BookOpen className="w-4 h-4" />
            </button>
          )}

          {/* Quick Search Toggle */}
          <button
            onClick={() => setShowSearch(!showSearch)}
            className={`p-1.5 rounded-lg border transition ${
              showSearch || searchQuery
                ? 'bg-brand-50 border-brand-200 text-brand-600'
                : 'bg-slate-50 border-slate-200 text-slate-600'
            }`}
            title="Rechercher"
          >
            <Search className="w-4 h-4" />
          </button>

          {/* Tree Configuration & GEDCOM Upload Trigger */}
          <button
            onClick={() => setShowConfigSheet(true)}
            className="flex items-center gap-1 px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 transition"
          >
            <span className="max-w-[90px] truncate text-[11px]">
              {currentRootLabel.split(' ')[0]}
            </span>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>
        </div>
      </header>

      {/* Expandable Search Input on Mobile */}
      {showSearch && (
        <div className="md:hidden bg-slate-50 border-b border-slate-200 px-3 py-2 z-20 flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              autoFocus
              placeholder="Rechercher ancêtre, lieu, métier..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-7 py-1 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            onClick={() => {
              setShowSearch(false);
              setSearchQuery('');
            }}
            className="text-xs text-slate-500 font-medium px-1"
          >
            Fermer
          </button>
        </div>
      )}

      {/* Bottom Navigation Bar for Mobile */}
      <nav className="md:hidden bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 py-1.5 flex items-center justify-around shrink-0 z-20 shadow-lg">
        <button
          onClick={() => setViewMode('htree')}
          className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition ${
            viewMode === 'htree'
              ? 'text-brand-600 font-bold'
              : 'text-slate-500 hover:text-slate-900 font-medium'
          }`}
        >
          <Network className="w-4 h-4" />
          <span className="text-[10px]">Arbre H</span>
        </button>

        <button
          onClick={() => setViewMode('vtree')}
          className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition ${
            viewMode === 'vtree'
              ? 'text-brand-600 font-bold'
              : 'text-slate-500 hover:text-slate-900 font-medium'
          }`}
        >
          <Workflow className="w-4 h-4" />
          <span className="text-[10px]">Arbre V</span>
        </button>

        <button
          onClick={() => setViewMode('grid')}
          className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition ${
            viewMode === 'grid'
              ? 'text-brand-600 font-bold'
              : 'text-slate-500 hover:text-slate-900 font-medium'
          }`}
        >
          <Users className="w-4 h-4" />
          <span className="text-[10px]">Trombi</span>
        </button>

        <button
          onClick={() => setViewMode('map')}
          className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl transition ${
            viewMode === 'map'
              ? 'text-brand-600 font-bold'
              : 'text-slate-500 hover:text-slate-900 font-medium'
          }`}
        >
          <MapPin className="w-4 h-4" />
          <span className="text-[10px]">Carte</span>
        </button>
      </nav>

      {/* Mobile Configuration Bottom Sheet */}
      {showConfigSheet && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex flex-col justify-end">
          <div
            className="fixed inset-0"
            onClick={() => setShowConfigSheet(false)}
          ></div>
          <div className="relative bg-white rounded-t-2xl p-4 space-y-4 max-h-[80vh] overflow-y-auto shadow-2xl animate-slide-up border-t border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-brand-600" />
                <h3 className="font-bold text-sm text-slate-900">
                  Paramètres de l'arbre
                </h3>
              </div>
              <button
                onClick={() => setShowConfigSheet(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Root Selection */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Choisir la personne racine :
              </label>
              <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
                {prominentRoots.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => {
                      setRootPersonId(r.id);
                      setShowConfigSheet(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold transition flex items-center justify-between ${
                      rootPersonId === r.id
                        ? 'bg-brand-50 text-brand-700 border border-brand-200'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    <span>{r.label}</span>
                    {rootPersonId === r.id && (
                      <span className="w-2 h-2 rounded-full bg-brand-600"></span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Tree Direction Selection */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Direction généalogique :
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => setTreeDirection && setTreeDirection('ascendants')}
                  className={`py-2 text-xs font-bold rounded-xl transition text-center ${
                    treeDirection === 'ascendants'
                      ? 'bg-brand-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Ascendants (Parents)
                </button>
                <button
                  onClick={() => setTreeDirection && setTreeDirection('descendants')}
                  className={`py-2 text-xs font-bold rounded-xl transition text-center ${
                    treeDirection === 'descendants'
                      ? 'bg-brand-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Descendants (Enfants)
                </button>
              </div>
            </div>

            {/* Depth Selection */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Profondeur généalogique :
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {[3, 4, 5, 6, 7].map((lvl) => (
                  <button
                    key={lvl}
                    onClick={() => setDepth(lvl)}
                    className={`py-2 text-xs font-bold rounded-xl transition text-center ${
                      depth === lvl
                        ? 'bg-brand-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {lvl} gén.
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={() => setShowConfigSheet(false)}
              className="w-full py-2.5 bg-brand-600 text-white font-bold text-xs rounded-xl shadow-xs mt-2"
            >
              Appliquer et fermer
            </button>
          </div>
        </div>
      )}
    </>
  );
}
