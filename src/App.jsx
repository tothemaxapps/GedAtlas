import React, { useState, useMemo, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import MobileNav from './components/MobileNav';
import HorizontalTree from './components/HorizontalTree';
import VerticalTree from './components/VerticalTree';
import Trombinoscope from './components/Trombinoscope';
import GenealogyMap from './components/GenealogyMap';
import PersonInspector from './components/PersonInspector';
import ActModal from './components/ActModal';
import WelcomeScreen from './components/WelcomeScreen';

import { getAncestorsTree, getDescendantsTree } from './utils/treeHelpers';
import { parseGedcomString } from './utils/gedcomParser';
import { DEMO_GEDCOM_STRING } from './data/demoGedcom';
import {
  pickTauriMediaFolder,
  indexBrowserMediaFiles,
  resolveMediaUrl
} from './utils/mediaResolver';

const LAST_GED_KEY = 'gedatlas_last_ged_v1';
const LARGE_TEXT_KEY = 'gedatlas_large_text_v1';

export default function App() {
  const [gedcomData, setGedcomData] = useState(() => {
    try {
      const saved = localStorage.getItem(LAST_GED_KEY);
      if (saved) {
        const { name, text } = JSON.parse(saved);
        if (text) {
          const parsed = parseGedcomString(text, name || 'arbre.ged');
          if (Object.keys(parsed.individuals).length > 0) return parsed;
        }
      }
    } catch {
      // Ignore invalid or missing cache
    }
    return null;
  });
  const [mediaIndex, setMediaIndex] = useState(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [largeText, setLargeText] = useState(() => {
    try {
      return localStorage.getItem(LARGE_TEXT_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [viewMode, setViewMode] = useState('vtree'); // 'htree', 'vtree', 'grid', 'map'
  const [selectedPersonId, setSelectedPersonId] = useState(null);
  const [rootPersonId, setRootPersonId] = useState(() => gedcomData?.metadata?.bestRootId || null);
  const [rootHistory, setRootHistory] = useState([]);
  const [depth, setDepth] = useState(5);
  const [treeDirection, setTreeDirection] = useState('ascendants'); // 'ascendants' | 'descendants'
  const [zoomLevel, setZoomLevel] = useState(1.0);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeActModal, setActiveActModal] = useState(null);

  const individuals = gedcomData?.individuals || {};
  const families = gedcomData?.families || {};
  const gedcomPlaces = gedcomData?.places || {};

  const actsCatalog = useMemo(() => {
    const rawActs = gedcomData?.acts || [];
    if (!mediaIndex) return rawActs;
    return rawActs.map((act) => ({
      ...act,
      rawFile: act.file,
      rawFileP2: act.fileP2,
      file: resolveMediaUrl(act.file, mediaIndex),
      fileP2: act.fileP2 ? resolveMediaUrl(act.fileP2, mediaIndex) : ''
    }));
  }, [gedcomData, mediaIndex]);

  const photosData = useMemo(() => {
    const rawPhotos = gedcomData?.photos || {};
    if (!mediaIndex) return rawPhotos;
    const resolved = {};
    Object.entries(rawPhotos).forEach(([id, val]) => {
      if (typeof val === 'string') {
        resolved[id] = resolveMediaUrl(val, mediaIndex);
      } else if (val && typeof val === 'object') {
        resolved[id] = {
          ...val,
          url: val.url ? resolveMediaUrl(val.url, mediaIndex) : val.url,
          file: val.file ? resolveMediaUrl(val.file, mediaIndex) : val.file
        };
      } else {
        resolved[id] = val;
      }
    });
    return resolved;
  }, [gedcomData, mediaIndex]);

  const replaceMediaIndex = (nextIndex) => {
    setMediaIndex((prev) => {
      if (prev?.objectUrls?.length) {
        prev.objectUrls.forEach((u) => URL.revokeObjectURL(u));
      }
      return nextIndex;
    });
  };

  const handlePickTauriMediaFolder = async () => {
    try {
      const idx = await pickTauriMediaFolder();
      if (idx) replaceMediaIndex(idx);
    } catch (err) {
      console.error('Erreur de lecture du dossier médias :', err);
      alert('Impossible de lire ce dossier de médias.');
    }
  };

  const handleBrowserMediaFiles = (fileList) => {
    const idx = indexBrowserMediaFiles(fileList);
    if (idx) replaceMediaIndex(idx);
  };

  const familyTitle = gedcomData?.metadata?.familyTitle || 'GedAtlas';
  const sourceFile = gedcomData?.metadata?.sourceFile || '';

  useEffect(() => {
    document.documentElement.classList.toggle('large-text', largeText);
    try {
      localStorage.setItem(LARGE_TEXT_KEY, String(largeText));
    } catch {
      // Ignore
    }
  }, [largeText]);

  const loadParsedGedcom = (parsed) => {
    setGedcomData(parsed);
    setRootPersonId(parsed.metadata.bestRootId);
    setRootHistory([]);
    setSelectedPersonId(null);
    setSearchQuery('');
    setZoomLevel(1.0);
  };

  // Import a .ged file on the fly
  const handleImportGedcomFile = async (file) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseGedcomString(text, file.name);
      if (Object.keys(parsed.individuals).length === 0) {
        alert("Aucun individu (INDI) n'a été trouvé dans ce fichier GEDCOM.");
        return;
      }
      if (text.length < 4 * 1024 * 1024) {
        try {
          localStorage.setItem(LAST_GED_KEY, JSON.stringify({ name: file.name, text }));
        } catch {
          // Ignore quota errors on large files
        }
      }
      loadParsedGedcom(parsed);
    } catch (err) {
      console.error('Erreur de lecture GEDCOM :', err);
      alert('Impossible de lire ce fichier GEDCOM.');
    }
  };

  const handleLoadDemo = () => {
    const parsed = parseGedcomString(DEMO_GEDCOM_STRING, 'exemple_moreau_delacroix.ged');
    parsed.metadata.familyTitle = 'Famille Moreau & Delacroix (Démo)';
    loadParsedGedcom(parsed);
  };

  const handleCloseTree = () => {
    try {
      localStorage.removeItem(LAST_GED_KEY);
    } catch {
      // Ignore
    }
    setGedcomData(null);
    setRootPersonId(null);
    setRootHistory([]);
    setSelectedPersonId(null);
    setSearchQuery('');
    replaceMediaIndex(null);
  };

  // Cleanup browser object URLs on unmount
  useEffect(() => {
    return () => {
      if (mediaIndex?.objectUrls?.length) {
        mediaIndex.objectUrls.forEach((u) => URL.revokeObjectURL(u));
      }
    };
  }, [mediaIndex]);

  // Build recursive tree for the selected root, direction and depth
  const currentTreeData = useMemo(() => {
    if (!gedcomData || !rootPersonId) return null;
    if (treeDirection === 'descendants') {
      return getDescendantsTree(rootPersonId, individuals, families, 0, depth);
    }
    return getAncestorsTree(rootPersonId, individuals, families, 0, depth);
  }, [gedcomData, rootPersonId, treeDirection, individuals, families, depth]);

  // Escape key handler to close modals and inspector
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (activeActModal) {
          setActiveActModal(null);
        } else if (selectedPersonId) {
          setSelectedPersonId(null);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedPersonId, activeActModal]);

  const handleSelectPerson = (id) => {
    setSelectedPersonId(id);
  };

  const handleSetRoot = (id) => {
    if (id && id !== rootPersonId && rootPersonId) {
      setRootHistory((prev) => [...prev.slice(-14), rootPersonId]);
    }
    setRootPersonId(id);
    setSelectedPersonId(id);
  };

  const handleGoBackRoot = () => {
    if (rootHistory.length === 0) return;
    const prevId = rootHistory[rootHistory.length - 1];
    setRootHistory((prev) => prev.slice(0, -1));
    setRootPersonId(prevId);
    setSelectedPersonId(prevId);
  };

  const previousRootName =
    rootHistory.length > 0 ? individuals[rootHistory[rootHistory.length - 1]]?.name || '' : '';

  // Drag & Drop a .ged file anywhere on the window
  const handleDragOver = (e) => {
    e.preventDefault();
    if (e.dataTransfer?.types?.includes('Files')) {
      setIsDraggingFile(true);
    }
  };

  const handleDragLeave = (e) => {
    if (e.currentTarget === e.target) {
      setIsDraggingFile(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer?.files?.[0];
    if (file && (file.name.toLowerCase().endsWith('.ged') || file.name.toLowerCase().endsWith('.gedcom'))) {
      handleImportGedcomFile(file);
    }
  };

  if (!gedcomData) {
    return (
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className="h-screen w-screen overflow-hidden"
      >
        <WelcomeScreen
          onImportGedcomFile={handleImportGedcomFile}
          onLoadDemo={handleLoadDemo}
          isDraggingFile={isDraggingFile}
        />
      </div>
    );
  }

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="flex flex-col md:flex-row h-screen w-screen overflow-hidden bg-white text-slate-900 relative"
    >
      {/* Mobile Top and Bottom Navigation */}
      <MobileNav
        viewMode={viewMode}
        setViewMode={setViewMode}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        rootPersonId={rootPersonId}
        setRootPersonId={handleSetRoot}
        depth={depth}
        setDepth={setDepth}
        individuals={individuals}
        families={families}
        totalIndis={gedcomData.metadata.totalIndividuals}
        totalActs={actsCatalog.length}
        treeDirection={treeDirection}
        setTreeDirection={setTreeDirection}
        familyTitle={familyTitle}
        isDefaultTree={false}
        onImportGedcomFile={handleImportGedcomFile}
        onResetDefaultTree={handleCloseTree}
        mediaIndex={mediaIndex}
        onPickTauriMediaFolder={handlePickTauriMediaFolder}
        onBrowserMediaFiles={handleBrowserMediaFiles}
        largeText={largeText}
        onToggleLargeText={() => setLargeText((v) => !v)}
        previousRootName={previousRootName}
        onGoBackRoot={handleGoBackRoot}
      />

      {/* Desktop Left Sidebar */}
      <Sidebar
        viewMode={viewMode}
        setViewMode={setViewMode}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        rootPersonId={rootPersonId}
        setRootPersonId={handleSetRoot}
        depth={depth}
        setDepth={setDepth}
        individuals={individuals}
        families={families}
        totalIndis={gedcomData.metadata.totalIndividuals}
        totalFams={gedcomData.metadata.totalFamilies}
        totalActs={actsCatalog.length}
        treeDirection={treeDirection}
        setTreeDirection={setTreeDirection}
        familyTitle={familyTitle}
        sourceFile={sourceFile}
        isDefaultTree={false}
        onImportGedcomFile={handleImportGedcomFile}
        onResetDefaultTree={handleCloseTree}
        mediaIndex={mediaIndex}
        onPickTauriMediaFolder={handlePickTauriMediaFolder}
        onBrowserMediaFiles={handleBrowserMediaFiles}
        largeText={largeText}
        onToggleLargeText={() => setLargeText((v) => !v)}
        previousRootName={previousRootName}
        onGoBackRoot={handleGoBackRoot}
      />

      {/* Main Interactive Stage */}
      <div className="flex-1 flex min-h-0 relative overflow-hidden">
        <main className="flex-1 h-full min-w-0 relative">
          {viewMode === 'htree' && (
            <HorizontalTree
              treeData={currentTreeData}
              selectedPersonId={selectedPersonId}
              onSelectPerson={handleSelectPerson}
              onSetRoot={handleSetRoot}
              photosData={photosData}
              actsCatalog={actsCatalog}
              zoomLevel={zoomLevel}
              setZoomLevel={setZoomLevel}
              individuals={individuals}
              families={families}
              treeDirection={treeDirection}
              previousRootName={previousRootName}
              onGoBackRoot={handleGoBackRoot}
            />
          )}

          {viewMode === 'vtree' && (
            <VerticalTree
              treeData={currentTreeData}
              selectedPersonId={selectedPersonId}
              onSelectPerson={handleSelectPerson}
              onSetRoot={handleSetRoot}
              photosData={photosData}
              actsCatalog={actsCatalog}
              zoomLevel={zoomLevel}
              setZoomLevel={setZoomLevel}
              individuals={individuals}
              families={families}
              treeDirection={treeDirection}
              previousRootName={previousRootName}
              onGoBackRoot={handleGoBackRoot}
            />
          )}

          {viewMode === 'grid' && (
            <Trombinoscope
              individuals={individuals}
              searchQuery={searchQuery}
              selectedPersonId={selectedPersonId}
              onSelectPerson={handleSelectPerson}
              onSetRoot={handleSetRoot}
              photosData={photosData}
              actsCatalog={actsCatalog}
            />
          )}

          {viewMode === 'map' && (
            <GenealogyMap
              individuals={individuals}
              families={families}
              gedcomPlaces={gedcomPlaces}
              rootPersonId={rootPersonId}
              isDefaultTree={false}
              selectedPersonId={selectedPersonId}
              onSelectPerson={handleSelectPerson}
            />
          )}
        </main>

        {/* Side Inspector Drawer */}
        {selectedPersonId && (
          <PersonInspector
            personId={selectedPersonId}
            onClose={() => setSelectedPersonId(null)}
            individuals={individuals}
            families={families}
            photosData={photosData}
            actsCatalog={actsCatalog}
            onSelectPerson={handleSelectPerson}
            onSetRoot={handleSetRoot}
            onOpenAct={(act) => setActiveActModal(act)}
          />
        )}
      </div>

      {/* Drag & Drop Overlay */}
      {isDraggingFile && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center pointer-events-none">
          <div className="rounded-2xl border-2 border-dashed border-brand-400 bg-slate-900 px-8 py-6 text-center shadow-2xl">
            <p className="text-lg font-bold text-white">Déposez votre fichier .ged</p>
            <p className="text-xs text-slate-300 mt-1">L’arbre sera chargé instantanément</p>
          </div>
        </div>
      )}

      {/* High-Resolution Act Modal */}
      {activeActModal && (
        <ActModal
          act={activeActModal}
          onClose={() => setActiveActModal(null)}
        />
      )}
    </div>
  );
}
