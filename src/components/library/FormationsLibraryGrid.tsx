import {
  Copy,
  Download,
  Edit3,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { FormationTemplate, Personnel, PlayDocument } from '../../types/playbook';
import { getPlayCategory } from '../../utils/defaults';
import { resolveFormationTemplateTags } from '../../utils/formations';

interface FormationsLibraryGridProps {
  formations: FormationTemplate[];
  plays: PlayDocument[];
  isCoachView?: boolean;
  masterFormationIds?: Set<string>;
  onNewFormation: () => void;
  onNewPlayFromFormation: (formation: FormationTemplate) => void;
  onEditFormation: (formation: FormationTemplate) => void;
  onDuplicateFormation: (formationId: string) => Promise<void>;
  onDeleteFormation: (formationId: string) => Promise<void>;
  onImportLegacyFormationPlays?: (legacyPlays: PlayDocument[]) => Promise<void>;
}

function MiniFormationSvg({ formation }: { formation: FormationTemplate }) {
  // Normalized Canadian-width field window: dx from ball in [-28, 28], y in [-9, 2]
  const minX = -28;
  const maxX = 28;
  const minY = -9.5;
  const maxY = 2.5;
  const w = 280;
  const h = 112;
  const padX = 12;
  const padY = 10;

  const toX = (dx: number) =>
    padX + ((Math.max(minX, Math.min(maxX, dx)) - minX) / (maxX - minX)) * (w - padX * 2);
  // Flip Y so positive Y (defense/downfield) is at top
  const toY = (y: number) =>
    padY + ((maxY - Math.max(minY, Math.min(maxY, y))) / (maxY - minY)) * (h - padY * 2);

  const losY = toY(0);

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label={`${formation.name} alignment preview`}
      className="h-28 w-full rounded-lg border border-[#253D63] bg-[#F8FAFC]"
    >
      {/* Subtle 5-yard background lines */}
      <line x1={0} y1={toY(-5)} x2={w} y2={toY(-5)} stroke="#E2E8F0" strokeWidth={1} />
      {/* Center hash marker */}
      <line x1={toX(0)} y1={losY - 6} x2={toX(0)} y2={losY + 6} stroke="#CBD5E1" strokeWidth={1.5} />
      {/* LOS */}
      <line x1={0} y1={losY} x2={w} y2={losY} stroke="#0F223D" strokeWidth={1.5} strokeDasharray="4 3" opacity={0.55} />
      {/* Football */}
      <ellipse cx={toX(0)} cy={losY} rx={4.5} ry={2.8} fill="#92400E" />

      {formation.players.map((slot, idx) => {
        const cx = toX(slot.dxFromBall);
        const cy = toY(slot.y);
        const r = slot.shape === 'square' ? 7 : 7.5;
        return (
          <g key={`${slot.roleKey}-${idx}`}>
            {slot.shape === 'square' ? (
              <rect
                x={cx - r}
                y={cy - r}
                width={r * 2}
                height={r * 2}
                rx={2}
                fill={slot.fill || '#FFFFFF'}
                stroke={slot.stroke || '#0F223D'}
                strokeWidth={1.8}
              />
            ) : (
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill={slot.fill || '#FFFFFF'}
                stroke={slot.stroke || '#0F223D'}
                strokeWidth={1.8}
              />
            )}
            <text
              x={cx}
              y={cy + 2.6}
              textAnchor="middle"
              fontSize={6.2}
              fontWeight={700}
              fill={slot.textColor || '#0F223D'}
              fontFamily="sans-serif"
            >
              {slot.label.slice(0, 3)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function FormationsLibraryGrid({
  formations,
  plays,
  isCoachView,
  masterFormationIds,
  onNewFormation,
  onNewPlayFromFormation,
  onEditFormation,
  onDuplicateFormation,
  onDeleteFormation,
  onImportLegacyFormationPlays,
}: FormationsLibraryGridProps) {
  const [search, setSearch] = useState('');
  const [personnelFilter, setPersonnelFilter] = useState<Personnel | 'All'>('All');
  const [pendingDelete, setPendingDelete] = useState<FormationTemplate | null>(null);
  const [importing, setImporting] = useState(false);

  const legacyFormationPlays = useMemo(() => {
    const existingNames = new Set(formations.map((f) => f.name.trim().toLowerCase()));
    return plays.filter((p) => {
      if (getPlayCategory(p.metadata) !== 'Formation') return false;
      const nameKey = (p.metadata.name || p.metadata.formationName || '').trim().toLowerCase();
      return nameKey.length > 0 && !existingNames.has(nameKey);
    });
  }, [plays, formations]);

  const personnelOptions = useMemo(() => {
    const set = new Set<Personnel>();
    for (const f of formations) {
      if (f.personnel) set.add(f.personnel);
    }
    return Array.from(set).sort();
  }, [formations]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...formations]
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }),
      )
      .filter((f) => {
        if (personnelFilter !== 'All' && f.personnel !== personnelFilter) return false;
        if (!q) return true;
        const tags = resolveFormationTemplateTags(f);
        const haystack = [
          f.name,
          f.personnel ?? '',
          f.routeStructure ?? '',
          f.strength ?? '',
          f.direction ?? '',
          ...tags,
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      });
  }, [formations, search, personnelFilter]);

  const handleImport = async () => {
    if (!onImportLegacyFormationPlays || legacyFormationPlays.length === 0) return;
    setImporting(true);
    try {
      await onImportLegacyFormationPlays(legacyFormationPlays);
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1 sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search formations, tags, strength..."
              className="w-full rounded-xl border border-[#253D63] bg-[#0F223D] py-2 pr-3 pl-8 text-xs text-white placeholder-slate-400 outline-none focus:border-sky-400"
            />
          </div>

          {personnelOptions.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => setPersonnelFilter('All')}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                  personnelFilter === 'All'
                    ? 'border-sky-400 bg-sky-600/30 text-white'
                    : 'border-[#253D63] bg-[#0F223D] text-slate-300 hover:border-slate-400'
                }`}
              >
                All
              </button>
              {personnelOptions.map((pers) => (
                <button
                  key={pers}
                  type="button"
                  onClick={() => setPersonnelFilter(pers)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                    personnelFilter === pers
                      ? 'border-sky-400 bg-sky-600/30 text-white'
                      : 'border-[#253D63] bg-[#0F223D] text-slate-300 hover:border-slate-400'
                  }`}
                >
                  {pers}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onImportLegacyFormationPlays && legacyFormationPlays.length > 0 && (
            <button
              id="btn-import-legacy-formations"
              type="button"
              disabled={importing}
              onClick={() => void handleImport()}
              className="flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25 hover:text-white disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" />
              <span>
                {importing
                  ? 'Importing...'
                  : `Import ${legacyFormationPlays.length} Legacy Formation Play${
                      legacyFormationPlays.length === 1 ? '' : 's'
                    }`}
              </span>
            </button>
          )}
          <button
            id="btn-new-formation"
            type="button"
            onClick={onNewFormation}
            className="flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-3.5 py-2 text-xs font-bold text-white shadow transition hover:bg-[#991B1B]"
          >
            <Plus className="h-4 w-4" />
            <span>New Formation</span>
          </button>
        </div>
      </div>

      {/* Empty State */}
      {formations.length === 0 ? (
        <div className="mx-auto mt-10 max-w-lg rounded-2xl border border-dashed border-[#253D63] bg-[#0F223D]/70 p-10 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#162C4E] text-sky-400">
            <Users className="h-6 w-6" />
          </div>
          <h3 className="font-display text-2xl font-bold text-white">
            No Saved Formations Yet
          </h3>
          <p className="mt-2 text-xs text-slate-300">
            Save your alignments once with their base tags, personnel, route structure, and
            strength. Every new play started from a formation loads all 12 players and tags
            automatically.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={onNewFormation}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#B91C1C] px-4 py-2 text-xs font-bold text-white hover:bg-[#991B1B]"
            >
              <Plus className="h-4 w-4" />
              <span>Create First Formation</span>
            </button>
            {onImportLegacyFormationPlays && legacyFormationPlays.length > 0 && (
              <button
                type="button"
                disabled={importing}
                onClick={() => void handleImport()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
              >
                <Download className="h-4 w-4" />
                <span>Import {legacyFormationPlays.length} Legacy Formation Plays</span>
              </button>
            )}
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-[#253D63] bg-[#0F223D]/70 p-8 text-center text-xs text-slate-400">
          No saved formations match your search or personnel filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((fm) => {
            const isMaster = Boolean(isCoachView && masterFormationIds?.has(fm.id));
            const tags = resolveFormationTemplateTags(fm);
            return (
              <div
                key={fm.id}
                data-testid={`formation-card-${fm.id}`}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#253D63] bg-[#0F223D] p-3.5 shadow-lg transition hover:border-slate-400"
              >
                <div className="space-y-2.5">
                  <MiniFormationSvg formation={fm} />

                  <div className="flex items-start justify-between gap-2">
                    <h3 className="truncate text-sm font-bold text-white">{fm.name}</h3>
                    {isCoachView && (
                      <span
                        className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-bold tracking-wide uppercase ${
                          isMaster
                            ? 'border-sky-300 bg-sky-100 text-sky-900'
                            : 'border-emerald-300 bg-emerald-100 text-emerald-900'
                        }`}
                      >
                        {isMaster ? 'Master' : 'Local'}
                      </span>
                    )}
                  </div>

                  {/* Metadata & Base Tags */}
                  <div className="flex flex-wrap gap-1">
                    {tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-200 ring-1 ring-sky-400/35"
                      >
                        {tag}
                      </span>
                    ))}
                    {fm.personnel && (
                      <span className="rounded bg-[#162C4E] px-1.5 py-0.5 text-[10px] font-bold text-slate-200">
                        {fm.personnel}
                      </span>
                    )}
                    {fm.routeStructure && (
                      <span className="rounded bg-[#162C4E] px-1.5 py-0.5 text-[10px] text-slate-300">
                        {fm.routeStructure}
                      </span>
                    )}
                    {fm.strength && (
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                        {fm.strength}
                      </span>
                    )}
                    {fm.direction && (
                      <span className="rounded bg-[#0B172A] px-1.5 py-0.5 text-[10px] text-slate-400">
                        {fm.direction}
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-3.5 flex items-center gap-1.5 border-t border-[#253D63] pt-3">
                  <button
                    type="button"
                    aria-label={`New play from ${fm.name}`}
                    onClick={() => onNewPlayFromFormation(fm)}
                    className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#B91C1C] py-1.5 text-[11px] font-bold text-white transition hover:bg-[#991B1B]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>New Play</span>
                  </button>

                  {isMaster ? (
                    <button
                      type="button"
                      title="Duplicate to your local workspace to edit"
                      aria-label={`Duplicate ${fm.name}`}
                      onClick={() => void onDuplicateFormation(fm.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-950/60 px-2.5 py-1.5 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-900/60 hover:text-white"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Duplicate</span>
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        title="Edit formation"
                        aria-label={`Edit ${fm.name}`}
                        onClick={() => onEditFormation(fm)}
                        className="rounded-lg border border-[#253D63] bg-[#0B172A] p-1.5 text-slate-200 hover:border-sky-400 hover:text-white"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Duplicate formation"
                        aria-label={`Duplicate ${fm.name}`}
                        onClick={() => void onDuplicateFormation(fm.id)}
                        className="rounded-lg border border-[#253D63] bg-[#0B172A] p-1.5 text-slate-300 hover:border-slate-400 hover:text-white"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Delete formation"
                        aria-label={`Delete ${fm.name}`}
                        onClick={() => setPendingDelete(fm)}
                        className="rounded-lg border border-[#253D63] bg-[#0B172A] p-1.5 text-slate-300 hover:border-red-500/60 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirm Delete Modal */}
      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <div className="w-full max-w-xs rounded-2xl border border-[#253D63] bg-[#0F223D] p-5 shadow-2xl">
            <h3 className="text-sm font-bold text-white">Delete Formation?</h3>
            <p className="mt-2 text-xs text-slate-300">
              Delete <strong className="text-white">{pendingDelete.name}</strong> from your
              saved formations? Existing plays that used it keep their drawn diagrams and
              tags.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="rounded-lg border border-[#253D63] px-3 py-1.5 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = pendingDelete.id;
                  setPendingDelete(null);
                  void onDeleteFormation(id);
                }}
                className="rounded-lg bg-red-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-red-600"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
