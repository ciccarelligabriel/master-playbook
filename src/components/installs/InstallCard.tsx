import { Copy, Eye, PenTool, Presentation, Tag, Trash2 } from 'lucide-react';
import type { BrandProfile, InstallManifest, PlayDocument } from '../../types/playbook';
import { ScaledSlidePreview } from './ScaledSlidePreview';

interface InstallCardProps {
  install: InstallManifest;
  brand: BrandProfile;
  brandLogoUrl?: string;
  playsById: Record<string, PlayDocument>;
  thumbnails: Record<string, string>;
  isCoachView?: boolean;
  isMasterInstall?: boolean;
  onOpen: (installId: string) => void;
  onEditLabels: (install: InstallManifest) => void;
  onDuplicate: (installId: string) => void;
  onRequestDelete: (install: InstallManifest) => void;
}

export function InstallCard({
  install,
  brand,
  brandLogoUrl,
  playsById,
  thumbnails,
  isCoachView,
  isMasterInstall,
  onOpen,
  onEditLabels,
  onDuplicate,
  onRequestDelete,
}: InstallCardProps) {
  const firstSlide = install.slides[0];
  const slideCount = install.slides.length;
  const teamLabels = install.teamLabels ?? [];
  const topics = install.topics ?? [];
  const isReadOnlyMaster = Boolean(isCoachView && isMasterInstall);

  return (
    <article
      data-testid={`install-card-${install.id}`}
      className="group relative flex flex-col overflow-hidden rounded-xl border border-[#253D63] bg-[#0F223D] shadow-md transition hover:border-slate-400/70"
    >
      {/* 16:9 Slide #1 Preview */}
      <div className="relative aspect-video w-full overflow-hidden border-b border-[#253D63] bg-[#0B172A]">
        <button
          type="button"
          onClick={() => onOpen(install.id)}
          aria-label={`Open ${install.title}`}
          className="block h-full w-full focus:outline-none"
        >
          {firstSlide ? (
            <ScaledSlidePreview
              slide={firstSlide}
              manifest={install}
              brand={brand}
              brandLogoUrl={brandLogoUrl}
              playsById={playsById}
              thumbnails={thumbnails}
              slideNumber={1}
              totalSlides={slideCount}
            />
          ) : (
            <div
              className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-center"
              style={{
                background: `linear-gradient(135deg, ${brand.primaryColor} 0%, #0B172A 100%)`,
              }}
            >
              <Presentation className="h-6 w-6 text-white/70" />
              <span className="text-[11px] font-semibold text-white/80">
                Empty Install Deck
              </span>
            </div>
          )}
        </button>

        {/* Brand badge */}
        <span className="pointer-events-none absolute top-2 left-2 inline-flex max-w-[65%] items-center gap-1.5 rounded border border-white/20 bg-[#0B172A]/85 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs">
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/40"
            style={{ backgroundColor: brand.accentColor }}
          />
          <span className="truncate">{brand.name}</span>
        </span>

        {/* Master/Local badge & Slide count badge */}
        <div className="pointer-events-none absolute top-2 right-2 flex items-center gap-1">
          {isCoachView && (
            <span
              className={`rounded border px-1.5 py-0.5 text-[10px] font-bold tracking-wide uppercase backdrop-blur-xs ${
                isMasterInstall
                  ? 'border-sky-300 bg-sky-100 text-sky-900'
                  : 'border-emerald-300 bg-emerald-100 text-emerald-900'
              }`}
            >
              {isMasterInstall ? 'Master' : 'Local'}
            </span>
          )}
          <span className="rounded border border-white/20 bg-[#0B172A]/85 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-100 backdrop-blur-xs">
            {slideCount} {slideCount === 1 ? 'slide' : 'slides'}
          </span>
        </div>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
        <div>
          <button
            type="button"
            onClick={() => onOpen(install.id)}
            className="text-left text-sm font-bold leading-snug text-white hover:text-red-300"
          >
            {install.title}
          </button>
          <p className="mt-0.5 truncate text-xs text-slate-400">
            {[install.teamLevel, install.seasonDate].filter(Boolean).join(' · ')}
          </p>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {teamLabels.map((team) => (
              <span
                key={`team-${team}`}
                className="rounded border border-sky-500/40 bg-sky-950/70 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200"
              >
                {team}
              </span>
            ))}
            {topics.map((topic) => (
              <span
                key={`topic-${topic}`}
                className="rounded border border-amber-500/40 bg-amber-950/60 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200"
              >
                {topic}
              </span>
            ))}
            {teamLabels.length === 0 && topics.length === 0 && (
              <span className="text-[11px] italic text-slate-500">
                No team or topic labels yet
              </span>
            )}
          </div>
        </div>

        {/* Action Row */}
        <div className="flex items-center justify-between gap-1 border-t border-[#253D63]/80 pt-2.5">
          <button
            type="button"
            onClick={() => onOpen(install.id)}
            title={isReadOnlyMaster ? 'View Master install (read-only)' : 'Open Install Deck Builder'}
            className="flex items-center gap-1 rounded-md bg-[#162C4E] px-2.5 py-1.5 text-[11px] font-semibold text-slate-100 transition hover:bg-[#1E3A64]"
          >
            {isReadOnlyMaster ? (
              <>
                <Eye className="h-3 w-3 text-sky-300" />
                <span>View</span>
              </>
            ) : (
              <>
                <PenTool className="h-3 w-3" />
                <span>Open</span>
              </>
            )}
          </button>

          {isReadOnlyMaster ? (
            <button
              type="button"
              onClick={() => onDuplicate(install.id)}
              title="Duplicate to your local workspace to edit"
              aria-label={`Duplicate ${install.title}`}
              className="flex items-center gap-1 rounded-md border border-sky-500/40 bg-sky-950/60 px-2.5 py-1.5 text-[11px] font-semibold text-sky-200 transition hover:border-sky-400 hover:bg-sky-900/60 hover:text-white"
            >
              <Copy className="h-3 w-3" />
              <span>Duplicate</span>
            </button>
          ) : (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onEditLabels(install)}
                title="Edit details & labels"
                aria-label={`Edit labels for ${install.title}`}
                className="rounded-md p-1.5 text-slate-300 transition hover:bg-[#162C4E] hover:text-sky-300"
              >
                <Tag className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDuplicate(install.id)}
                title="Duplicate install deck"
                aria-label={`Duplicate ${install.title}`}
                className="rounded-md p-1.5 text-slate-300 transition hover:bg-[#162C4E] hover:text-white"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onRequestDelete(install)}
                title="Delete install deck"
                aria-label={`Delete ${install.title}`}
                className="rounded-md p-1.5 text-slate-400 transition hover:bg-red-950/70 hover:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
