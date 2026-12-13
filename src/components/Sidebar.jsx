import React, { useMemo, useRef } from 'react';
import {
  Network,
  Workflow,
  Users,
  MapPin,
  Search,
  X,
  Compass,
  BookOpen,
  Upload,
  RotateCcw,
  FolderOpen,
  ArrowLeft,
  Type
} from 'lucide-react';
import { isTauri } from '@tauri-apps/api/core';
import { getProminentRoots } from '../utils/treeHelpers';

export default function Sidebar({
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
  totalFams,
  totalActs,
  treeDirection = 'ascendants',
  setTreeDirection,
  onOpenHistory,
  familyTitle = 'GedAtlas',
  sourceFile = '',
  isDefaultTree = false,
  onImportGedcomFile,
  onResetDefaultTree,
  mediaIndex,
  onPickTauriMediaFolder,
  onBrowserMediaFiles,
  largeText = false,
  onToggleLargeText,
  previousRootName = '',
  onGoBackRoot
}) {
  const fileInputRef = useRef(null);
  const mediaFolderInputRef = useRef(null);

  const prominentRoots = useMemo(() => {
    return getProminentRoots(individuals, families, rootPersonId);
  }, [individuals, families, rootPersonId]);

  const brandInitial = (familyTitle || 'G').trim().charAt(0).toUpperCase();

  const navItems = [
    {
      id: 'htree',
      label: 'Arbre Horizontal',
      description: 'Lignée de gauche à droite',
      icon: Network
    },
    {
      id: 'vtree',
      label: 'Arbre Vertical',
      description: 'Ascendance verticale',
      icon: Workflow
    },
    {
      id: 'grid',
      label: 'Trombinoscope',
      description: 'Fiches et portraits',
      icon: Users
    },
    {
      id: 'map',
      label: 'Carte des Terroirs',
      description: isDefaultTree ? 'Gers, Gironde, Lot-et-Gne...' : 'Lieux & trajectoires GEDCOM',
      icon: MapPin
    }
  ];

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file && onImportGedcomFile) {
      onImportGedcomFile(file);
    }
    e.target.value = '';
  };

  return (
    <aside className="hidden md:flex flex-col w-64 lg:w-72 bg-slate-900 text-slate-200 h-full shrink-0 select-none z-20 border-r border-slate-950 shadow-2xl">
      
      {/* Brand Header */}
      <div className="p-4 border-b border-slate-800/80 bg-slate-950/40 flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          {/* High-visibility Brand Icon */}
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-500 via-indigo-600 to-indigo-700 text-white flex items-center justify-center font-bold text-lg shadow-md shadow-brand-500/30 ring-2 ring-white/10 shrink-0">
            <span className="font-serif tracking-tight drop-shadow-sm">{brandInitial}</span>
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="font-bold text-sm text-white leading-tight truncate">
              {familyTitle}
            </h1>
            <p className="text-[11px] text-slate-400 truncate">
              {isDefaultTree ? 'Généalogie familiale' : `Fichier : ${sourceFile}`}
            </p>
          </div>
        </div>
        {onToggleLargeText && (
          <button
            onClick={onToggleLargeText}
            className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition shrink-0 flex items-center gap-1 ${
              largeText
                ? 'bg-brand-600 border-brand-500 text-white'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white hover:bg-slate-700'
            }`}
            title={largeText ? 'Revenir à la taille normale' : 'Agrandir le texte pour plus de confort'}
          >
            <Type className="w-3.5 h-3.5" />
            <span>A+</span>
          </button>
        )}
      </div>

      {/* Quick Search */}
      <div className="p-3 border-b border-slate-800/60">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Rechercher (nom, ville, métier)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-7 py-1.5 text-xs bg-slate-800/90 border border-slate-700/80 rounded-lg text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500 transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-white rounded"
              title="Effacer la recherche"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Views Navigation */}
      <div className="p-3 space-y-1.5 overflow-y-auto">
        <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Vues &amp; Navigation
        </p>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = viewMode === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setViewMode(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-xs font-semibold transition-all group ${
                isActive
                  ? 'bg-brand-600 text-white shadow-md shadow-brand-600/30'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
              }`}
            >
              <div
                className={`p-1.5 rounded-lg transition-colors ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-800 text-slate-400 group-hover:bg-slate-700 group-hover:text-slate-200'
                }`}
              >
                <Icon className={`w-4 h-4 ${item.iconClass || ''}`} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-xs leading-none">
                  {item.label}
                </div>
                <div
                  className={`text-[10px] mt-1 font-normal truncate ${
                    isActive ? 'text-white/80' : 'text-slate-400'
                  }`}
                >
                  {item.description}
                </div>
              </div>
            </button>
          );
        })}

      </div>

      {/* Tree Controls (Root Person & Depth) - Only relevant for tree views */}
      {(viewMode === 'htree' || viewMode === 'vtree') && (
        <div className="p-3 mx-3 mt-1 rounded-xl bg-slate-800/80 border border-slate-700/80 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-200 flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-brand-400" />
              Personne centrale
            </span>
          </div>

          {previousRootName && onGoBackRoot && (
            <button
              onClick={onGoBackRoot}
              className="w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-700 border border-slate-700 text-brand-300 text-[11px] font-semibold transition text-left"
              title={`Revenir à ${previousRootName}`}
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Revenir à {previousRootName}</span>
            </button>
          )}

          <select
            value={rootPersonId || ''}
            onChange={(e) => setRootPersonId(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 font-medium focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500 transition"
          >
            {prominentRoots.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>

          {/* Direction : Ancêtres vs Descendants */}
          <div className="pt-1">
            <span className="text-[11px] font-medium text-slate-300 block mb-1.5">
              Afficher :
            </span>
            <div className="grid grid-cols-2 gap-1 bg-slate-900 p-1 rounded-lg border border-slate-700/80">
              <button
                onClick={() => setTreeDirection && setTreeDirection('ascendants')}
                className={`py-1.5 text-[11px] font-bold rounded transition text-center ${
                  treeDirection === 'ascendants'
                    ? 'bg-brand-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                Ancêtres
              </button>
              <button
                onClick={() => setTreeDirection && setTreeDirection('descendants')}
                className={`py-1.5 text-[11px] font-bold rounded transition text-center ${
                  treeDirection === 'descendants'
                    ? 'bg-brand-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                Descendants
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-medium text-slate-300">
                Profondeur d'affichage
              </span>
              <span className="text-[11px] font-bold text-brand-400">
                {depth} gén.
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1 bg-slate-900 p-1 rounded-lg border border-slate-700/80">
              {[3, 4, 5, 6, 7].map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => setDepth(lvl)}
                  className={`py-1 text-[11px] font-bold rounded transition text-center ${
                    depth === lvl
                      ? 'bg-brand-600 text-white shadow-xs'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Footer Stats */}
      <div className="mt-auto p-3 border-t border-slate-800/80 bg-slate-950/50 space-y-2.5">

        <div className="grid grid-cols-3 gap-1.5 text-center">
          <div className="p-1.5 bg-slate-800/80 rounded-lg border border-slate-700/60">
            <div className="text-xs font-bold text-white">{totalIndis}</div>
            <div className="text-[9px] text-slate-400">Individus</div>
          </div>
          <div className="p-1.5 bg-slate-800/80 rounded-lg border border-slate-700/60">
            <div className="text-xs font-bold text-white">{totalFams}</div>
            <div className="text-[9px] text-slate-400">Unions</div>
          </div>
          <div className="p-1.5 bg-slate-800/80 rounded-lg border border-slate-700/60">
            <div className="text-xs font-bold text-brand-400">{totalActs}</div>
            <div className="text-[9px] text-slate-400">Photos &amp; Actes</div>
          </div>
        </div>

        {/* Local GEDCOM & Media Folder Actions */}
        <div className="space-y-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".ged,.gedcom"
            onChange={handleFileChange}
            className="hidden"
          />
          <input
            ref={mediaFolderInputRef}
            type="file"
            webkitdirectory=""
            directory=""
            multiple
            onChange={(e) => {
              if (e.target.files?.length && onBrowserMediaFiles) {
                onBrowserMediaFiles(e.target.files);
              }
              e.target.value = '';
            }}
            className="hidden"
          />

          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-medium transition"
              title="Charger un autre fichier .ged"
            >
              <Upload className="w-3.5 h-3.5 text-brand-400 shrink-0" />
              <span className="truncate">Ouvrir .ged</span>
            </button>

            <button
              onClick={() => {
                if (isTauri() && onPickTauriMediaFolder) {
                  onPickTauriMediaFolder();
                } else {
                  mediaFolderInputRef.current?.click();
                }
              }}
              className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition ${
                mediaIndex
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
              }`}
              title={
                mediaIndex
                  ? `Dossier lié : ${mediaIndex.folderName} (${mediaIndex.count} fichiers)`
                  : 'Associer un dossier local de photos et actes'
              }
            >
              <FolderOpen className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {mediaIndex ? `${mediaIndex.count} médias` : 'Médias'}
              </span>
            </button>
          </div>

          {onResetDefaultTree && (
            <button
              onClick={onResetDefaultTree}
              className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] text-slate-400 hover:text-white hover:bg-slate-800/80 transition"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Revenir à l’écran d’accueil</span>
            </button>
          )}
        </div>

        {/* Creator & Source Attribution */}
        <div className="pt-2 border-t border-slate-800/60 text-[10px] text-slate-400 leading-tight space-y-1">
          <div className="flex items-center justify-between">
            <span className="truncate max-w-[165px]" title={sourceFile}>
              Source : <strong className="text-slate-200 font-semibold">{sourceFile}</strong>
            </span>
            <span className="px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 font-mono text-[9px] border border-slate-700">
              GEDCOM 5.5.1
            </span>
          </div>
        </div>
      </div>

    </aside>
  );
}
