import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  CornerDownRight,
  Calendar,
  MapPin,
  Briefcase,
  FileText,
  ExternalLink,
  User,
  Heart,
  Baby,
  Clock,
  Users,
  Award,
  BookOpen,
  ChevronRight,
  Home,
  Shield,
  Sparkles,
  HeartOff
} from 'lucide-react';
import { getImmediateFamily } from '../utils/treeHelpers';

function extractYear(val) {
  if (!val) return null;
  if (typeof val === 'number') return val;
  const m = String(val).match(/\b(1[5-9]\d{2}|20\d{2})\b/);
  return m ? parseInt(m[1], 10) : null;
}

function formatAge(eventYear, birthYear) {
  if (!eventYear || !birthYear || eventYear < birthYear) return null;
  const diff = eventYear - birthYear;
  if (diff === 0) return 'Naissance';
  if (diff === 1) return '1 an';
  return `${diff} ans`;
}

function getIconStyles(type) {
  switch (type) {
    case 'birth':
      return 'bg-emerald-500 text-white ring-4 ring-emerald-50';
    case 'marriage':
      return 'bg-rose-500 text-white ring-4 ring-rose-50';
    case 'divorce':
      return 'bg-orange-500 text-white ring-4 ring-orange-50';
    case 'child':
      return 'bg-blue-500 text-white ring-4 ring-blue-50';
    case 'residence':
      return 'bg-teal-600 text-white ring-4 ring-teal-50';
    case 'custom_event':
      return 'bg-amber-600 text-white ring-4 ring-amber-50';
    case 'act':
      return 'bg-indigo-600 text-white ring-4 ring-indigo-50';
    case 'death':
      return 'bg-slate-700 text-white ring-4 ring-slate-100';
    default:
      return 'bg-slate-400 text-white ring-4 ring-slate-50';
  }
}

function getEventIcon(type) {
  switch (type) {
    case 'birth':
      return <Baby className="w-3 h-3" />;
    case 'marriage':
      return <Heart className="w-3 h-3" />;
    case 'divorce':
      return <HeartOff className="w-3 h-3" />;
    case 'child':
      return <Users className="w-3 h-3" />;
    case 'residence':
      return <Home className="w-3 h-3" />;
    case 'custom_event':
      return <Shield className="w-3 h-3" />;
    case 'act':
      return <Award className="w-3 h-3" />;
    case 'death':
      return <Clock className="w-3 h-3" />;
    default:
      return <Calendar className="w-3 h-3" />;
  }
}

export default function PersonInspector({
  personId,
  onClose,
  individuals,
  families,
  photosData,
  actsCatalog,
  onSelectPerson,
  onSetRoot,
  onOpenAct,
  onOpenHistory
}) {
  const [activeTab, setActiveTab] = useState('chronology'); // 'chronology' | 'family' | 'notes'

  // Reset tab to chronology when inspecting a new individual
  useEffect(() => {
    setActiveTab('chronology');
  }, [personId]);

  const family = useMemo(() => {
    return getImmediateFamily(personId, individuals, families);
  }, [personId, individuals, families]);

  const personActs = useMemo(() => {
    if (!personId) return [];
    return actsCatalog.filter((a) => a.personIds && a.personIds.includes(personId));
  }, [personId, actsCatalog]);

  const person = individuals?.[personId];

  // Build the complete chronological life timeline (including RESI, EVEN, DIV, OBJE)
  const chronologyEvents = useMemo(() => {
    if (!person) return [];

    const birthYear = extractYear(person.birt_year || person.birt_date_fr);
    const events = [];

    // 1. Birth event
    if (person.birt_date_fr || person.birt_year || person.birt_plac) {
      const birthAct = personActs.find(
        (a) =>
          a.type === 'Naissance' &&
          (!a.personNames ||
            a.personNames.some(
              (n) =>
                person.name.includes(n) ||
                (person.surname && n.includes(person.surname)) ||
                (person.given && n.includes(person.given))
            ))
      );

      events.push({
        id: 'evt-birth',
        type: 'birth',
        year: birthYear,
        dateStr: person.birt_date_fr || (birthYear ? `En ${birthYear}` : 'Date inconnue'),
        title: 'Naissance',
        subtitle: person.birt_plac || person.birt_city || '',
        age: birthYear ? '0 an' : null,
        act: birthAct,
        order: 1
      });
    }

    // 2. Marriages / Unions & Divorces (DIV)
    family.spouses.forEach((s, idx) => {
      if (s.individual?.name?.toLowerCase().includes('inconnu') && !s.marriageDate) {
        return;
      }

      const marrYear = extractYear(s.marriageDate);
      const marrAct = personActs.find(
        (a) =>
          a.type === 'Mariage' &&
          (a.year === marrYear ||
            (s.individual && a.personIds && a.personIds.includes(s.individual.id)))
      );

      events.push({
        id: `evt-marr-${idx}`,
        type: 'marriage',
        year: marrYear,
        dateStr: s.marriageDate || (marrYear ? `En ${marrYear}` : 'Union'),
        title: `Mariage avec ${s.individual?.name || 'Conjoint(e)'}`,
        subtitle: s.marriagePlace || '',
        personId: s.individual?.id,
        age: formatAge(marrYear, birthYear),
        act: marrAct,
        order: 2
      });

      if (s.isDivorced) {
        const divYear = extractYear(s.divorceDate);
        events.push({
          id: `evt-div-${idx}`,
          type: 'divorce',
          year: divYear,
          dateStr: s.divorceDate || (divYear ? `En ${divYear}` : 'Divorce'),
          title: `Divorce d'avec ${s.individual?.name || 'Conjoint(e)'}`,
          subtitle: s.divorcePlace || '',
          personId: s.individual?.id,
          age: formatAge(divYear, birthYear),
          order: 4
        });
      }
    });

    // 3. Children's births
    family.children.forEach((c) => {
      const cYear = extractYear(c.birt_year || c.birt_date_fr);
      events.push({
        id: `evt-child-${c.id}`,
        type: 'child',
        year: cYear,
        dateStr: c.birt_date_fr || (cYear ? `En ${cYear}` : 'Date inconnue'),
        title: `Naissance de ${c.given || c.name}`,
        subtitle: (c.sex === 'M' ? 'Fils' : 'Fille') + (c.birt_city ? ` • ${c.birt_city}` : ''),
        personId: c.id,
        age: formatAge(cYear, birthYear),
        order: 3
      });
    });

    // 4. Custom GEDCOM Events (1 EVEN: Service militaire, Recensement, etc.)
    if (Array.isArray(person.events)) {
      person.events.forEach((ev, idx) => {
        const evYear = extractYear(ev.year || ev.date_fr);
        const matchingAct = personActs.find(
          (a) =>
            (ev.type?.toLowerCase().includes('militaire') && a.type === 'Militaire') ||
            (evYear && a.year === evYear)
        );
        events.push({
          id: `evt-even-${idx}`,
          type: 'custom_event',
          year: evYear,
          dateStr: ev.date_fr || (evYear ? `En ${evYear}` : 'Événement'),
          title: ev.type || 'Événement',
          subtitle: ev.plac || ev.city || '',
          details: ev.note || ev.sour || '',
          age: formatAge(evYear, birthYear),
          act: matchingAct,
          order: 2.2
        });
      });
    }

    // 5. GEDCOM Residences (1 RESI: Domiciles successifs)
    if (Array.isArray(person.resi)) {
      person.resi.forEach((r, idx) => {
        const rYear = extractYear(r.year || r.date_fr);
        events.push({
          id: `evt-resi-${idx}`,
          type: 'residence',
          year: rYear,
          dateStr: r.date_fr || (rYear ? `En ${rYear}` : 'Résidence'),
          title: `Domicile : ${r.city || r.plac || 'Lieu mentionné'}`,
          subtitle: r.plac || '',
          details: r.note || '',
          age: formatAge(rYear, birthYear),
          order: 2.4
        });
      });
    }

    // 6. Archives, Military, Census & Official Acts (not already linked above)
    personActs.forEach((act) => {
      const isAlreadyLinked = events.some((e) => e.act && e.act.id === act.id);
      if (isAlreadyLinked) return;

      const aYear = extractYear(act.year || act.date);
      events.push({
        id: `evt-act-${act.id}`,
        type: 'act',
        actType: act.type,
        year: aYear,
        dateStr: act.date || (aYear ? `En ${aYear}` : ''),
        title: act.title,
        subtitle: act.place + (act.source ? ` • ${act.source}` : ''),
        act: act,
        age: formatAge(aYear, birthYear),
        order: 2.5
      });
    });

    // 7. Death
    if (person.deat_date_fr || person.deat_year || person.is_dead || person.deat_plac) {
      const deathYear = extractYear(person.deat_year || person.deat_date_fr);
      const deathAct = personActs.find((a) => a.type === 'Décès');

      events.push({
        id: 'evt-death',
        type: 'death',
        year: deathYear,
        dateStr: person.deat_date_fr || (deathYear ? `En ${deathYear}` : 'Décédé(e)'),
        title: 'Décès',
        subtitle: person.deat_plac || person.deat_city || '',
        age: formatAge(deathYear, birthYear),
        act: deathAct,
        order: 9
      });
    }

    // Sort chronologically by year, then by standard order of life events
    return events.sort((a, b) => {
      if (a.year && b.year) {
        if (a.year !== b.year) return a.year - b.year;
        return (a.order || 5) - (b.order || 5);
      }
      if (a.year && !b.year) return -1;
      if (!a.year && b.year) return 1;
      return (a.order || 5) - (b.order || 5);
    });
  }, [person, family, personActs]);

  if (!personId || !person) return null;

  const photo = photosData[personId];
  const isMale = person.sex === 'M';

  const totalFamilyCount =
    family.parents.length +
    family.spouses.length +
    family.children.length +
    family.siblings.length +
    (family.associations ? family.associations.length : 0);

  return (
    <>
      {/* Mobile backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-2xs z-30 md:hidden"
        onClick={onClose}
      />

      <aside className="fixed inset-y-0 right-0 z-40 w-full sm:w-[420px] bg-white border-l border-slate-200 shadow-2xl flex flex-col h-full overflow-hidden animate-slide-left">
        {/* Top Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50/50 relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition"
            title="Fermer la fiche"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-start gap-3.5">
            {photo ? (
              <img
                src={photo}
                alt={person.name}
                className="w-16 h-16 rounded-2xl object-cover border-2 border-white shadow-sm ring-1 ring-slate-200 shrink-0"
              />
            ) : (
              <div
                className={`w-16 h-16 rounded-2xl flex items-center justify-center font-bold text-xl shadow-xs shrink-0 ${
                  isMale
                    ? 'bg-blue-50 text-blue-600 ring-1 ring-blue-200/60'
                    : 'bg-rose-50 text-rose-600 ring-1 ring-rose-200/60'
                }`}
              >
                <User className="w-8 h-8 opacity-75" />
              </div>
            )}

            <div className="min-w-0 flex-1 pr-6">
              <span
                className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider mb-1 ${
                  isMale
                    ? 'bg-blue-50 text-blue-700 border border-blue-200/50'
                    : 'bg-rose-50 text-rose-700 border border-rose-200/60'
                }`}
              >
                {isMale ? 'Homme' : 'Femme'}
              </span>
              <h2 className="font-bold text-base sm:text-lg text-slate-900 leading-snug">
                {person.name}
              </h2>
              {(() => {
                const bYear = person.birt_year ? String(person.birt_year).trim() : '';
                const dYear = person.deat_year ? String(person.deat_year).trim() : '';
                const bNum = parseInt(bYear, 10);
                const isDead =
                  person.is_dead ||
                  !!dYear ||
                  !!person.deat_date_fr ||
                  (!isNaN(bNum) && bNum < 1921);
                const birthText = person.birt_date_fr || bYear || 'inconnu';
                const deathText = isDead ? person.deat_date_fr || dYear || 'inconnu' : 'vivant';
                return (
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    {birthText} – {deathText}
                  </p>
                );
              })()}
            </div>
          </div>

          {/* Action Button: Set Root */}
          <div className="mt-3.5 space-y-2">
            <button
              onClick={() => onSetRoot(person.id)}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-white hover:bg-brand-600 text-slate-700 hover:text-white text-xs font-semibold border border-slate-200 hover:border-brand-600 transition shadow-2xs group"
            >
              <CornerDownRight className="w-3.5 h-3.5 text-brand-600 group-hover:text-white transition-colors" />
              <span>Placer comme racine de l'arbre</span>
            </button>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="flex border-b border-slate-200 bg-slate-50/70 px-4 pt-2 gap-1.5 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('chronology')}
            className={`pb-2.5 px-3 flex items-center gap-1.5 border-b-2 transition ${
              activeTab === 'chronology'
                ? 'border-brand-600 text-brand-600 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Chronologie</span>
            <span className="ml-1 px-1.5 py-0.2 text-[10px] rounded-full bg-slate-200 text-slate-700">
              {chronologyEvents.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('family')}
            className={`pb-2.5 px-3 flex items-center gap-1.5 border-b-2 transition ${
              activeTab === 'family'
                ? 'border-brand-600 text-brand-600 font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Famille</span>
            <span className="ml-1 px-1.5 py-0.2 text-[10px] rounded-full bg-slate-200 text-slate-700">
              {totalFamilyCount}
            </span>
          </button>

          {(personActs.length > 0 || person.note) && (
            <button
              onClick={() => setActiveTab('notes')}
              className={`pb-2.5 px-3 flex items-center gap-1.5 border-b-2 transition ${
                activeTab === 'notes'
                  ? 'border-brand-600 text-brand-600 font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Actes &amp; Notes</span>
              {personActs.length > 0 && (
                <span className="ml-1 px-1.5 py-0.2 text-[10px] rounded-full bg-slate-200 text-slate-700">
                  {personActs.length}
                </span>
              )}
            </button>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 text-xs text-slate-800">
          {/* TAB 1: CHRONOLOGIE */}
          {activeTab === 'chronology' && (
            <div className="space-y-4">
              {/* Profile summary: Profession, Physical Description (DSCR), Direct parents & Foster parents (ASSO) */}
              {(person.occu ||
                person.dscr ||
                family.parents.length > 0 ||
                (family.associations && family.associations.length > 0)) && (
                <div className="space-y-2">
                  {person.occu && (
                    <div className="flex items-center gap-2.5 p-2.5 bg-amber-50/70 border border-amber-200/70 rounded-xl text-amber-950">
                      <div className="w-7 h-7 rounded-lg bg-amber-100 flex items-center justify-center text-amber-700 shrink-0">
                        <Briefcase className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
                          Profession
                        </div>
                        <div className="text-xs font-semibold">{person.occu}</div>
                      </div>
                    </div>
                  )}

                  {person.dscr && (
                    <div className="flex items-start gap-2.5 p-2.5 bg-indigo-50/60 border border-indigo-200/70 rounded-xl text-indigo-950">
                      <div className="w-7 h-7 rounded-lg bg-indigo-100 flex items-center justify-center text-indigo-700 shrink-0 mt-0.5">
                        <Sparkles className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                          Signalement &amp; Description (GEDCOM DSCR)
                        </div>
                        <div className="text-[11px] font-medium leading-snug mt-0.5">
                          {person.dscr}
                        </div>
                      </div>
                    </div>
                  )}

                  {family.parents.length > 0 && (
                    <div className="p-2.5 bg-slate-50/80 border border-slate-200 rounded-xl text-xs space-y-1.5">
                      <span className="font-bold text-[10px] uppercase tracking-wider text-slate-400 block">
                        Filiation directe
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {family.parents.map((p) => (
                          <button
                            key={p.id}
                            onClick={() => onSelectPerson(p.id)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white hover:bg-brand-50 hover:border-brand-400 border border-slate-200 rounded-lg text-slate-700 hover:text-brand-700 font-medium transition shadow-2xs group"
                          >
                            <span className="text-[10px] text-slate-400 group-hover:text-brand-500 font-semibold">
                              {p.sex === 'M' ? 'Père :' : 'Mère :'}
                            </span>
                            <span className="font-semibold text-slate-900 group-hover:text-brand-700">
                              {p.name}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {family.associations && family.associations.length > 0 && (
                    <div className="p-2.5 bg-teal-50/60 border border-teal-200/80 rounded-xl text-xs space-y-1.5">
                      <span className="font-bold text-[10px] uppercase tracking-wider text-teal-700 block">
                        Famille d’accueil &amp; Liens associés (GEDCOM ASSO)
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {family.associations.map((a) => (
                          <button
                            key={a.individual.id}
                            onClick={() => onSelectPerson(a.individual.id)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white hover:bg-teal-50 hover:border-teal-400 border border-teal-200 rounded-lg text-slate-700 hover:text-teal-800 font-medium transition shadow-2xs group"
                          >
                            <span className="text-[10px] text-teal-600 font-semibold">
                              {a.roleLabel} :
                            </span>
                            <span className="font-semibold text-slate-900 group-hover:text-teal-900">
                              {a.individual.name}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Vertical Timeline */}
              {chronologyEvents.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs italic bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  Aucun événement daté répertorié pour cette personne.
                </div>
              ) : (
                <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200">
                  {chronologyEvents.map((evt) => (
                    <div key={evt.id} className="relative group">
                      {/* Node Icon */}
                      <div
                        className={`absolute -left-6 top-1 w-5 h-5 rounded-full flex items-center justify-center border-2 border-white shadow-xs ${getIconStyles(
                          evt.type
                        )}`}
                      >
                        {getEventIcon(evt.type)}
                      </div>

                      {/* Event Card */}
                      <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs hover:border-slate-300 transition">
                        {/* Top Line: Date & Age */}
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-bold text-xs text-slate-900">
                            {evt.dateStr}
                          </span>
                          {evt.age && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                              {evt.age}
                            </span>
                          )}
                        </div>

                        {/* Title & Person Link if available */}
                        <div className="font-semibold text-slate-800 text-xs flex items-center gap-1.5 flex-wrap">
                          <span>{evt.title}</span>
                          {evt.personId && (
                            <button
                              onClick={() => onSelectPerson(evt.personId)}
                              className="inline-flex items-center gap-0.5 text-brand-600 hover:text-brand-800 font-medium hover:underline text-[11px]"
                              title="Consulter sa fiche"
                            >
                              <span>Voir</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </button>
                          )}
                        </div>

                        {/* Location / Subtitle */}
                        {evt.subtitle && (
                          <div className="text-[11px] text-slate-500 mt-1 flex items-start gap-1">
                            <MapPin className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                            <span className="line-clamp-2">{evt.subtitle}</span>
                          </div>
                        )}

                        {/* Extra Details (RESI address or EVEN military notes) */}
                        {evt.details && (
                          <div className="mt-1.5 p-2 rounded-lg bg-slate-50 border border-slate-100 text-[11px] text-slate-600 leading-relaxed">
                            {evt.details}
                          </div>
                        )}

                        {/* Attached Official Act Button */}
                        {evt.act && (
                          <button
                            onClick={() => onOpenAct(evt.act)}
                            className="mt-2.5 w-full flex items-center justify-between p-2 rounded-lg bg-indigo-50/70 hover:bg-indigo-100/90 border border-indigo-200/70 text-indigo-950 transition text-[11px] font-medium group/act"
                          >
                            <span className="flex items-center gap-1.5 truncate">
                              <FileText className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                              <span className="truncate">{evt.act.title}</span>
                            </span>
                            <span className="text-[10px] font-bold text-indigo-600 shrink-0 uppercase tracking-wider ml-2 group-hover/act:underline">
                              Consulter →
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: FAMILLE PROCHE */}
          {activeTab === 'family' && (
            <div className="space-y-4">
              {/* Parents */}
              <div>
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  Parents ({family.parents.length})
                </div>
                {family.parents.length > 0 ? (
                  <div className="space-y-1.5">
                    {family.parents.map((p) => (
                      <div
                        key={p.id}
                        onClick={() => onSelectPerson(p.id)}
                        className="p-2.5 rounded-xl bg-white border border-slate-200 hover:border-brand-400 hover:bg-slate-50 cursor-pointer flex items-center justify-between transition shadow-2xs"
                      >
                        <div>
                          <span className="font-semibold text-slate-900">{p.name}</span>
                          <span className="text-[10px] text-slate-500 ml-2">
                            {p.birt_year ? `(${p.birt_year})` : ''}
                          </span>
                        </div>
                        <span className="text-[10px] text-brand-600 font-semibold px-2 py-0.5 bg-brand-50 rounded-md">
                          {p.sex === 'M' ? 'Père' : 'Mère'}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400 italic">Parents non répertoriés</p>
                )}
              </div>

              {/* Associations (Famille nourricière, Parrains, Témoins) */}
              {family.associations && family.associations.length > 0 && (
                <div>
                  <div className="text-[10px] font-bold text-teal-700 uppercase tracking-wider mb-1.5">
                    Famille d’accueil &amp; Personnes associées ({family.associations.length})
                  </div>
                  <div className="space-y-1.5">
                    {family.associations.map((a) => (
                      <div
                        key={a.individual.id}
                        onClick={() => onSelectPerson(a.individual.id)}
                        className="p-2.5 rounded-xl bg-teal-50/40 border border-teal-200 hover:border-teal-400 hover:bg-teal-50 cursor-pointer flex items-center justify-between transition shadow-2xs"
                      >
                        <div>
                          <span className="font-semibold text-slate-900">
                            {a.individual.name}
                          </span>
                          <span className="text-[10px] text-slate-500 ml-2">
                            {a.individual.birt_year ? `(${a.individual.birt_year})` : ''}
                          </span>
                        </div>
                        <span className="text-[10px] text-teal-700 font-semibold px-2 py-0.5 bg-teal-100/80 rounded-md">
                          {a.roleLabel}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Spouses */}
              {family.spouses.length > 0 && (
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    Conjoint(s) &amp; Unions ({family.spouses.length})
                  </div>
                  <div className="space-y-1.5">
                    {family.spouses.map((s, idx) => (
                      <div
                        key={s.individual.id || idx}
                        onClick={() => onSelectPerson(s.individual.id)}
                        className="p-2.5 rounded-xl bg-white border border-slate-200 hover:border-brand-400 hover:bg-slate-50 cursor-pointer transition shadow-2xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-900">
                            {s.individual.name}
                          </span>
                          <div className="flex items-center gap-1">
                            {s.isDivorced && (
                              <span className="text-[10px] text-orange-700 font-semibold px-2 py-0.5 bg-orange-50 border border-orange-200 rounded-md">
                                Divorcé(e)
                              </span>
                            )}
                            <span className="text-[10px] text-rose-600 font-semibold px-2 py-0.5 bg-rose-50 rounded-md">
                              Conjoint
                            </span>
                          </div>
                        </div>
                        {s.marriageDate && (
                          <div className="text-[10px] text-slate-500 mt-1">
                            💍 Mariage : {s.marriageDate}{' '}
                            {s.marriagePlace ? `(${s.marriagePlace})` : ''}
                          </div>
                        )}
                        {s.isDivorced && (s.divorceDate || s.divorcePlace) && (
                          <div className="text-[10px] text-orange-600 mt-0.5">
                            ⚡ Divorce : {s.divorceDate || 'Mentionné'}{' '}
                            {s.divorcePlace ? `(${s.divorcePlace})` : ''}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Children */}
              {family.children.length > 0 && (
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    Enfants ({family.children.length})
                  </div>
                  <div className="space-y-1.5">
                    {family.children.map((c) => (
                      <div
                        key={c.id}
                        onClick={() => onSelectPerson(c.id)}
                        className="p-2.5 rounded-xl bg-white border border-slate-200 hover:border-brand-400 hover:bg-slate-50 cursor-pointer flex items-center justify-between transition shadow-2xs"
                      >
                        <span className="font-semibold text-slate-900">{c.name}</span>
                        <span className="text-[10px] text-slate-500">
                          {c.birt_year ? `né(e) en ${c.birt_year}` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Siblings */}
              {family.siblings.length > 0 && (
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    Fratrie ({family.siblings.length})
                  </div>
                  <div className="space-y-1.5">
                    {family.siblings.map((sib) => (
                      <div
                        key={sib.id}
                        onClick={() => onSelectPerson(sib.id)}
                        className="p-2.5 rounded-xl bg-white border border-slate-200 hover:border-brand-400 hover:bg-slate-50 cursor-pointer flex items-center justify-between transition shadow-2xs"
                      >
                        <span className="font-semibold text-slate-900">{sib.name}</span>
                        <span className="text-[10px] text-slate-500">
                          {sib.birt_year ? `(${sib.birt_year})` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: NOTES & ACTES */}
          {activeTab === 'notes' && (
            <div className="space-y-4">
              {/* Certified Acts Catalog */}
              {personActs.length > 0 && (
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center justify-between">
                    <span>Actes certifiés &amp; Archives (GEDCOM OBJE)</span>
                    <span className="px-1.5 py-0.2 rounded-full bg-slate-900 text-white text-[10px] font-bold">
                      {personActs.length}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {personActs.map((act) => (
                      <div
                        key={act.id}
                        onClick={() => onOpenAct(act)}
                        className="p-2.5 rounded-xl border border-slate-200 bg-white hover:border-brand-500 hover:bg-brand-50/20 transition cursor-pointer flex items-center justify-between gap-2 shadow-2xs group"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 group-hover:bg-brand-600 group-hover:text-white text-slate-600 flex items-center justify-center shrink-0 transition">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-xs text-slate-900 truncate">
                              {act.title}
                            </div>
                            <div className="text-[10px] text-slate-500 truncate mt-0.5">
                              {act.place} • {act.date}
                            </div>
                          </div>
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-brand-600 shrink-0" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* GEDCOM Notes */}
              {person.note && (
                <div className="space-y-2">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Notes &amp; Renseignements
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-[11px] text-slate-700 leading-relaxed whitespace-pre-wrap font-mono">
                    {person.note}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
