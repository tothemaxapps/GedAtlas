import React, { useRef } from 'react';
import { Upload, Compass, TreePine, MapPin, Users, FileText, Sparkles } from 'lucide-react';

export default function WelcomeScreen({ onImportGedcomFile, onLoadDemo, isDraggingFile }) {
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file && onImportGedcomFile) {
      onImportGedcomFile(file);
    }
    e.target.value = '';
  };

  return (
    <div className="min-h-screen w-screen bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-slate-100 flex items-center justify-center p-6 overflow-y-auto">
      <div className="max-w-3xl w-full space-y-8">
        {/* Header */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-brand-500 via-indigo-600 to-indigo-700 text-white shadow-xl shadow-brand-500/25 ring-1 ring-white/20 mx-auto">
            <Compass className="w-8 h-8" />
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            GedAtlas
          </h1>
          <p className="text-slate-300 text-sm sm:text-base max-w-xl mx-auto">
            Visionneuse généalogique locale pour explorer vos fichiers{' '}
            <span className="font-semibold text-white">GEDCOM</span> (.ged) avec arbres
            interactifs, carte géographique et fiches détaillées.
          </p>
        </div>

        {/* Dropzone Card */}
        <div
          onClick={() => fileInputRef.current?.click()}
          className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 sm:p-10 text-center transition-all ${
            isDraggingFile
              ? 'border-brand-400 bg-brand-500/15 scale-[1.01]'
              : 'border-slate-700 bg-slate-900/70 hover:border-brand-500/70 hover:bg-slate-800/70'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".ged,.gedcom"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="w-12 h-12 rounded-xl bg-brand-500/20 text-brand-400 flex items-center justify-center mx-auto mb-4">
            <Upload className="w-6 h-6" />
          </div>
          <p className="text-base sm:text-lg font-semibold text-white">
            Glissez-déposez un fichier <code className="text-brand-300">.ged</code> ici
          </p>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            ou cliquez pour parcourir votre ordinateur (GEDCOM 5.5, 5.5.1 et 7.0)
          </p>
          <div className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-sm font-semibold shadow-lg shadow-brand-600/25 transition-colors">
            <Upload className="w-4 h-4" />
            <span>Ouvrir un fichier GEDCOM</span>
          </div>
        </div>

        {/* Demo button */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            onClick={onLoadDemo}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs sm:text-sm font-medium transition-colors"
          >
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>Découvrir avec un arbre de démonstration</span>
          </button>
        </div>

        {/* Feature highlights */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-4 flex items-start gap-3">
            <TreePine className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-xs font-semibold text-white">Arbres H &amp; V</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Ascendance et descendance panoramiques avec zoom fluide.
              </p>
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-4 flex items-start gap-3">
            <MapPin className="w-5 h-5 text-brand-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-xs font-semibold text-white">Carte des Terroirs</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Localisation des naissances, mariages et décès par commune.
              </p>
            </div>
          </div>
          <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-4 flex items-start gap-3">
            <FileText className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-xs font-semibold text-white">100 % Privé</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Lecture locale sur votre appareil, aucune donnée envoyée.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
