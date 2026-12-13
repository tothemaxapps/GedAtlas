import React, { useState, useEffect } from 'react';
import { X, ZoomIn, ZoomOut, RotateCcw, ExternalLink, FileText } from 'lucide-react';
import { isPdfPath, isSafeMediaUrl } from '../utils/mediaResolver';

export default function ActModal({ act, onClose }) {
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!act) return null;

  const rawSelected = currentPage === 2 && act.fileP2 ? act.fileP2 : act.file;
  const currentFile = isSafeMediaUrl(rawSelected) ? rawSelected : '';
  const rawCurrentFile = currentPage === 2 && act.rawFileP2 ? act.rawFileP2 : (act.rawFile || currentFile);
  const isPdf = isPdfPath(rawCurrentFile) || isPdfPath(currentFile);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-3 sm:p-6 animate-fade-in">
      <div className="relative w-full max-w-5xl h-[92vh] bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col border border-slate-200">
        
        {/* Top Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 bg-white border-b border-slate-100">
          <div className="flex items-center gap-3 min-w-0 pr-2">
            <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center shrink-0 border border-brand-200">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm sm:text-base text-slate-900 truncate">
                {act.title}
              </h3>
              <p className="text-xs text-slate-500 truncate">
                {act.date} • {act.place} • {act.source}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Page switcher if 2 pages */}
            {act.fileP2 && (
              <div className="flex items-center bg-slate-100 rounded-lg p-0.5 mr-1">
                <button
                  onClick={() => setCurrentPage(1)}
                  className={`px-2.5 py-1 text-xs font-bold rounded ${
                    currentPage === 1 ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  P. 1
                </button>
                <button
                  onClick={() => setCurrentPage(2)}
                  className={`px-2.5 py-1 text-xs font-bold rounded ${
                    currentPage === 2 ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  P. 2
                </button>
              </div>
            )}

            {/* Zoom Controls */}
            <div className="flex items-center bg-slate-100 rounded-lg p-0.5 border border-slate-200">
              <button
                onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
                className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-white rounded transition"
                title="Dézoomer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-bold text-slate-700 px-1.5 min-w-[38px] text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                onClick={() => setZoom((z) => Math.min(3, z + 0.25))}
                className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-white rounded transition"
                title="Zoomer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setZoom(1)}
                className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-white rounded transition"
                title="Taille réelle"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:text-slate-900 hover:bg-slate-200 transition ml-1 flex items-center gap-1.5 text-xs font-semibold"
              title="Fermer la visionneuse"
            >
              <X className="w-4 h-4" />
              <span>Fermer</span>
            </button>
          </div>
        </div>

        {/* Image or PDF Viewer */}
        <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-slate-900 select-none">
          {isPdf ? (
            <iframe
              src={currentFile}
              title={act.title}
              className="w-full h-full rounded bg-white shadow-lg"
            />
          ) : (
            <img
              src={currentFile}
              alt={act.title}
              style={{
                transform: `scale(${zoom})`,
                transformOrigin: 'center center',
                transition: 'transform 0.15s ease-out'
              }}
              className="max-w-full max-h-full object-contain rounded shadow-lg"
            />
          )}
        </div>

        {/* Footer info */}
        <div className="px-4 sm:px-5 py-2.5 bg-white border-t border-slate-100 flex flex-wrap items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-700">Personnes concernées :</span>
            <span className="text-slate-600">{act.personNames?.join(', ')}</span>
          </div>
          {currentFile && (
            <a
              href={currentFile}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-brand-600 hover:underline font-medium"
            >
              <span>Ouvrir l'image originale</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
