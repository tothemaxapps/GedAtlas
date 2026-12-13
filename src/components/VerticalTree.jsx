import React, { useRef, useState, useEffect, useMemo } from 'react';
import PersonCard from './PersonCard';
import { ZoomIn, ZoomOut, RotateCcw, Users, ArrowLeft } from 'lucide-react';
import { getImmediateFamily } from '../utils/treeHelpers';

export default function VerticalTree({
  treeData,
  selectedPersonId,
  onSelectPerson,
  onSetRoot,
  photosData,
  actsCatalog,
  zoomLevel,
  setZoomLevel,
  individuals,
  families,
  treeDirection = 'ascendants', // 'ascendants' | 'descendants'
  previousRootName = '',
  onGoBackRoot
}) {
  const containerRef = useRef(null);
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [panOffset, setPanOffset] = useState({ x: 100, y: 60 });

  // Touch tracking for pinch-to-zoom
  const touchState = useRef({
    initialDistance: null,
    initialZoom: 1.0,
    startPan: { x: 0, y: 0 }
  });

  const getActsCount = (personId) => {
    return actsCatalog.filter((a) => a.personIds && a.personIds.includes(personId)).length;
  };

  // Compute siblings of the selected person
  const selectedSiblings = useMemo(() => {
    if (!selectedPersonId || !individuals || !families) return [];
    const fam = getImmediateFamily(selectedPersonId, individuals, families);
    return fam.siblings || [];
  }, [selectedPersonId, individuals, families]);

  // Mouse wheel zoom
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !setZoomLevel) return;

    const onWheel = (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      setZoomLevel((prev) => Math.min(2.5, Math.max(0.3, +(prev * factor).toFixed(2))));
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [setZoomLevel]);

  // Mouse pan handlers
  const handleMouseDown = (e) => {
    if (e.target.closest('.group') || e.target.closest('button')) return;
    setIsPanning(true);
    setPanStart({ x: e.clientX - panOffset.x, y: e.clientY - panOffset.y });
  };

  const handleMouseMove = (e) => {
    if (!isPanning) return;
    setPanOffset({
      x: e.clientX - panStart.x,
      y: e.clientY - panStart.y
    });
  };

  const handleMouseUp = () => {
    setIsPanning(false);
  };

  // Mobile Touch handlers (1-finger pan, 2-finger pinch zoom)
  const handleTouchStart = (e) => {
    if (e.target.closest('.group') || e.target.closest('button')) return;

    if (e.touches.length === 1) {
      // Single touch pan
      setIsPanning(true);
      setPanStart({
        x: e.touches[0].clientX - panOffset.x,
        y: e.touches[0].clientY - panOffset.y
      });
    } else if (e.touches.length === 2) {
      // Pinch to zoom
      setIsPanning(false);
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      touchState.current.initialDistance = Math.hypot(dx, dy);
      touchState.current.initialZoom = zoomLevel;
    }
  };

  const handleTouchMove = (e) => {
    if (e.touches.length === 1 && isPanning) {
      setPanOffset({
        x: e.touches[0].clientX - panStart.x,
        y: e.touches[0].clientY - panStart.y
      });
    } else if (e.touches.length === 2 && touchState.current.initialDistance) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const scaleChange = dist / touchState.current.initialDistance;
      const newZoom = Math.min(2.5, Math.max(0.3, +(touchState.current.initialZoom * scaleChange).toFixed(2)));
      setZoomLevel(newZoom);
    }
  };

  const handleTouchEnd = () => {
    setIsPanning(false);
    touchState.current.initialDistance = null;
  };

  const handleReset = () => {
    if (setZoomLevel) setZoomLevel(1.0);
    setPanOffset({ x: 100, y: 60 });
  };

  // Render recursive vertical node
  const renderNode = (node) => {
    if (!node) return null;

    const hasParents = node.father || node.mother;
    const hasChildren = Array.isArray(node.children) && node.children.length > 0;
    const isNodeSelected = selectedPersonId === node.id;
    const hasSiblingsToShow = isNodeSelected && selectedSiblings.length > 0;

    return (
      <div className="vtree-branch" key={node.id}>
        {/* Mode Ascendants : Parents au-dessus */}
        {treeDirection === 'ascendants' && hasParents && (
          <div className="vtree-parents">
            {node.father && (
              <div className="vtree-parent-item">
                {renderNode(node.father)}
              </div>
            )}
            {node.mother && (
              <div className="vtree-parent-item">
                {renderNode(node.mother)}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-col items-center relative">
          <PersonCard
            person={node}
            isSelected={isNodeSelected}
            onSelect={onSelectPerson}
            onSetRoot={onSetRoot}
            photo={photosData[node.id]}
            actsCount={getActsCount(node.id)}
            compact={true}
          />

          {/* Sibling cards expansion directly connected under the selected person in vertical tree */}
          {hasSiblingsToShow && (
            <div className="mt-3 pt-2.5 border-t-2 border-brand-300 space-y-2 animate-fade-in relative z-10 bg-slate-50/90 p-2.5 rounded-xl border border-slate-200/80 shadow-md min-w-[210px]">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-brand-700 mb-1">
                <span className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-brand-600" />
                  Fratrie ({selectedSiblings.length})
                </span>
                <span className="text-[9px] font-normal text-slate-500 lowercase">
                  cliquez pour explorer
                </span>
              </div>
              <div className="space-y-1.5">
                {selectedSiblings.map((sibling) => (
                  <PersonCard
                    key={sibling.id}
                    person={sibling}
                    isSelected={selectedPersonId === sibling.id}
                    onSelect={onSelectPerson}
                    onSetRoot={onSetRoot}
                    photo={photosData[sibling.id]}
                    actsCount={getActsCount(sibling.id)}
                    compact={true}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Mode Descendants : Enfants en-dessous */}
        {treeDirection === 'descendants' && hasChildren && (
          <div className="vtree-children">
            {node.children.map((child) => (
              <div className="vtree-child-item" key={child.id}>
                {renderNode(child)}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      style={{ touchAction: 'none' }}
      className={`w-full h-full overflow-hidden select-none bg-white canvas-grid relative ${
        isPanning ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      {/* Floating Back Button when navigating roots */}
      {previousRootName && onGoBackRoot && (
        <button
          onClick={onGoBackRoot}
          className="absolute top-4 left-4 z-20 flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/95 backdrop-blur-md border border-slate-200 shadow-md text-xs font-semibold text-slate-700 hover:text-brand-700 hover:border-brand-300 transition select-none"
        >
          <ArrowLeft className="w-4 h-4 text-brand-600" />
          <span>Revenir à {previousRootName}</span>
        </button>
      )}

      {/* Floating Zoom & Pan Controls on Canvas */}
      <div className="absolute bottom-5 left-5 z-20 flex items-center bg-white/95 backdrop-blur-md p-1.5 rounded-2xl border border-slate-200 shadow-md gap-1 select-none">
        <button
          onClick={() => setZoomLevel((z) => Math.max(0.3, +(z - 0.15).toFixed(2)))}
          className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition flex items-center gap-1"
          title="Dézoomer (-)"
        >
          <ZoomOut className="w-4 h-4" />
          <span className="hidden sm:inline">−</span>
        </button>
        <span className="text-xs font-bold text-slate-800 px-2 min-w-[45px] text-center">
          {Math.round(zoomLevel * 100)}%
        </span>
        <button
          onClick={() => setZoomLevel((z) => Math.min(2.5, +(z + 0.15).toFixed(2)))}
          className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition flex items-center gap-1"
          title="Zoomer (+)"
        >
          <ZoomIn className="w-4 h-4" />
          <span className="hidden sm:inline">+</span>
        </button>
        <div className="w-[1px] h-5 bg-slate-200 mx-0.5"></div>
        <button
          onClick={handleReset}
          className="px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition flex items-center gap-1.5"
          title="Recentrer et réinitialiser le zoom"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Recentrer</span>
        </button>
      </div>

      {/* Tree Content */}
      <div
        style={{
          transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoomLevel})`,
          transformOrigin: 'top center',
          transition: isPanning ? 'none' : 'transform 0.15s ease-out'
        }}
        className="vtree-container"
      >
        {treeData ? renderNode(treeData) : (
          <p className="text-sm text-slate-400">Aucune donnée trouvée pour cette racine.</p>
        )}
      </div>
    </div>
  );
}
