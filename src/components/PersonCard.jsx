import React from 'react';
import { User, CornerDownRight } from 'lucide-react';

export default function PersonCard({
  person,
  isSelected,
  onSelect,
  onSetRoot,
  photo,
  actsCount = 0,
  compact = false
}) {
  if (!person) return null;

  const isMale = person.sex === 'M';

  // Calcul strict et propre des dates de naissance, décès et de l'âge
  const bYear = person.birt_year ? String(person.birt_year).trim() : '';
  const dYear = person.deat_year ? String(person.deat_year).trim() : '';
  const bNum = parseInt(bYear, 10);
  const dNum = parseInt(dYear, 10);

  // Statut décédé : tag is_dead, date de décès ou naissance avant 1921
  const isDead = person.is_dead || !!dYear || !!person.deat_date_fr || (!isNaN(bNum) && bNum < 1921);

  // Naissance : année si disponible sinon 'inconnu'
  const birthPart = bYear || 'inconnu';

  // Décès : si décédé, année si dispo sinon 'inconnu' ; si vivant, 'vivant'
  const deathPart = isDead ? (dYear || 'inconnu') : 'vivant';

  const dateStr = `${birthPart} – ${deathPart}`;

  // Âge calculé uniquement si pertinent et vérifié
  let ageStr = '';
  if (isDead && bYear && dYear && !isNaN(bNum) && !isNaN(dNum) && dNum >= bNum) {
    ageStr = `${dNum - bNum} ans`;
  } else if (!isDead && bYear && !isNaN(bNum) && bNum <= 2026) {
    ageStr = `${2026 - bNum} ans`;
  }

  // Infobulle complète au survol pour afficher les mentions d'archives détaillées
  const bFull = person.birt_date_fr || (bYear ? `En ${bYear}` : 'inconnue');
  const dFull = isDead
    ? (person.deat_date_fr || (dYear ? `En ${dYear}` : 'inconnu'))
    : 'vivant(e)';
  const hoverDatesTitle = `Naissance : ${bFull} • Décès : ${dFull}`;

  return (
    <div
      onClick={() => onSelect(person.id)}
      className={`group relative rounded-xl transition-all duration-200 cursor-pointer select-none text-left border ${
        compact ? 'p-2.5 min-w-[190px]' : 'p-3 min-w-[220px]'
      } ${
        isSelected
          ? 'bg-white ring-2 ring-brand-600 border-brand-500 shadow-md shadow-brand-600/10'
          : 'bg-white hover:bg-slate-50/70 border-slate-200/90 hover:border-slate-300 shadow-2xs hover:shadow-xs'
      }`}
    >
      <div className="flex items-center gap-2.5">
        {/* Photo / Avatar */}
        <div className="relative shrink-0">
          {photo ? (
            <img
              src={photo}
              alt={person.name}
              className="w-10 h-10 rounded-full object-cover border-2 border-white shadow-2xs ring-1 ring-slate-200"
            />
          ) : (
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs ${
                isMale
                  ? 'bg-blue-50 text-blue-600 ring-1 ring-blue-200/60'
                  : 'bg-rose-50 text-rose-600 ring-1 ring-rose-200/60'
              }`}
            >
              <User className="w-5 h-5 opacity-80" />
            </div>
          )}

          {/* Acts Badge */}
          {actsCount > 0 && (
            <span
              className="absolute -bottom-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-slate-900 text-white flex items-center justify-center text-[9px] font-bold shadow-xs"
              title={`${actsCount} acte(s) d'état civil numérisé(s)`}
            >
              {actsCount}
            </span>
          )}
        </div>

        {/* Person Information */}
        <div className="min-w-0 flex-1">
          <h4 className="font-semibold text-xs text-slate-900 truncate group-hover:text-brand-600 transition-colors">
            {person.name || 'Inconnu'}
          </h4>

          {/* Dates de naissance et de décès + Âge */}
          {dateStr && (
            <div
              className="flex items-center gap-1.5 mt-0.5"
              title={hoverDatesTitle}
            >
              <span className="text-[11px] font-medium text-slate-600 truncate">
                {dateStr}
              </span>
              {ageStr && (
                <span className="text-[10px] font-semibold text-slate-400 bg-slate-100 px-1 py-0.2 rounded-md shrink-0">
                  {ageStr}
                </span>
              )}
            </div>
          )}

          {/* Localisation / Métier */}
          <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-slate-400 truncate">
            {person.birt_city && (
              <span className="truncate">📍 {person.birt_city}</span>
            )}
            {person.occu && !person.birt_city && (
              <span className="truncate">💼 {person.occu}</span>
            )}
          </div>
        </div>
      </div>

      {/* Hover action : Set Root button */}
      {onSetRoot && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onSetRoot(person.id);
          }}
          className="opacity-0 group-hover:opacity-100 absolute top-2 right-2 p-1 rounded-md bg-slate-100 hover:bg-brand-600 text-slate-500 hover:text-white transition-all shadow-2xs"
          title="Définir comme racine de l'arbre"
        >
          <CornerDownRight className="w-3 h-3" />
        </button>
      )}
    </div>
  );
}
