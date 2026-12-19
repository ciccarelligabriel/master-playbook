import { ClipboardList, PanelRightClose, PanelRightOpen, Tag } from 'lucide-react';
import { useState } from 'react';
import {
  DIRECTIONS,
  FORMATION_FAMILIES,
  MOTION_TYPES,
  PASS_TEMPO_BUCKETS,
  PERSONNEL_OPTIONS,
  PROTECTIONS,
  READ_FILTERS,
  ROUTE_STRUCTURES,
  RUN_OPTION_CONCEPTS,
  RUN_SCHEMES,
  TIERS,
  type Direction,
  type FormationFamily,
  type MotionType,
  type Personnel,
  type PlayCategory,
  type PlayMetadata,
  type PlayPlayer,
  type Protection,
  type ReadFilter,
  type RouteStructure,
  type RunOptionConcept,
  type RunScheme,
  type TempoBucket,
  type Tier,
} from '../../types/playbook';
import {
  createDefaultFormationDetails,
  createDefaultMotionDetails,
  createDefaultProtectionDetails,
  createDefaultRunDetails,
  getPlayCategory,
  isRunOptionPlay,
  resolveAssignmentRoleLabel,
} from '../../utils/defaults';

interface MetadataDrawerProps {
  metadata: PlayMetadata;
  offense?: PlayPlayer[];
  onChange: (next: PlayMetadata) => void;
}

const TAB_LABELS: Record<PlayCategory, string> = {
  Pass: 'A.C.T.S. & Roles',
  Run: 'Run Rules & Roles',
  Formation: 'Alignment & Roles',
  Motion: 'Motion Rules & Roles',
  'Pass Protection': 'Prot. Rules & Roles',
};

const NAME_PLACEHOLDERS: Record<PlayCategory, string> = {
  Pass: 'e.g., 64 Stick / Boundary Slant',
  Run: 'e.g., Inside Zone Read / Counter GT',
  Formation: 'e.g., 3x2 Spread / Bunch Right',
  Motion: 'e.g., Slot Waggle / Jet Sweep Motion',
  'Pass Protection': 'e.g., Half-Slide Left / 6-Man Bob',
};

const FAMILY_PLACEHOLDERS: Record<PlayCategory, string> = {
  Pass: 'e.g., Stick / Mesh',
  Run: 'e.g., Duo / Power / Split Zone',
  Formation: 'e.g., Spread / Stack / Heavy',
  Motion: 'e.g., Pre-Snap / Waggle',
  'Pass Protection': 'e.g., Half-Slide / Full-Slide',
};

const ASSIGNMENT_PLACEHOLDERS: Record<
  PlayCategory,
  readonly (readonly [keyof PlayMetadata['assignments'], string, string])[]
> = {
  Pass: [
    ['OL', 'OL (5)', 'Protection rules'],
    ['RB', 'RB', 'Check / Flare / Track'],
    ['W', 'W (Weak WR)', 'Route & depth'],
    ['Z', 'Z (Strong WR)', 'Route & depth'],
    ['Slot', 'Slot (Field)', 'Route & waggle motion'],
    ['H', 'H (Wing)', 'Route / Insert / Block'],
    ['F', 'F (FB / Weak Slot)', 'Route / Split flow'],
  ],
  Run: [
    ['OL', 'OL (5)', 'Combo / Reach / Pull rules'],
    ['RB', 'RB', 'Depth, mesh & aiming point'],
    ['W', 'W (Weak WR)', 'Stalk / Crack / Gift route'],
    ['Z', 'Z (Strong WR)', 'Stalk / Crack / Clear'],
    ['Slot', 'Slot (Field)', 'Crack / Insert / RPO tag'],
    ['H', 'H (Wing)', 'Kick-out / Slice / Arc'],
    ['F', 'F (FB / Weak Slot)', 'Split-flow / Lead / Motion'],
  ],
  Formation: [
    ['OL', 'OL (5)', 'Splits & stance rules'],
    ['RB', 'RB', 'Depth & offset from QB'],
    ['W', 'W (Weak WR)', 'Numbers / hash split'],
    ['Z', 'Z (Strong WR)', 'Outside alignment & LOS'],
    ['Slot', 'Slot (Field)', 'Inside split & depth'],
    ['H', 'H (Wing)', 'Off-ball depth & leverage'],
    ['F', 'F (FB / Weak Slot)', 'Weak-side split / alignment'],
  ],
  Motion: [
    ['OL', 'OL (5)', 'Cadence & snap hold'],
    ['RB', 'RB', 'Hold or flare offset'],
    ['W', 'W (Weak WR)', 'Alignment hold / clear'],
    ['Z', 'Z (Strong WR)', 'Hold / exchange cue'],
    ['Slot', 'Slot (Field)', 'Start point, landmark & snap'],
    ['H', 'H (Wing)', 'Motion path / mesh timing'],
    ['F', 'F (FB / Weak Slot)', 'Backside bump / shift rule'],
  ],
  'Pass Protection': [
    ['OL', 'OL (5)', 'Slide vs. man assignments'],
    ['RB', 'RB', 'Scan / dual-read / check'],
    ['W', 'W (Weak WR)', 'Hot / sight-adjust rule'],
    ['Z', 'Z (Strong WR)', 'Hot / sight-adjust rule'],
    ['Slot', 'Slot (Field)', 'Hot / blitz replace'],
    ['H', 'H (Wing)', 'Chip / edge help / release'],
    ['F', 'F (FB / Weak Slot)', 'Chip / scan / flare'],
  ],
};

export function MetadataDrawer({
  metadata,
  offense,
  onChange,
}: MetadataDrawerProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<'tags' | 'assignments'>('tags');

  if (collapsed) {
    return (
      <div className="flex w-10 shrink-0 flex-col items-center border-l border-[#253D63] bg-[#0F223D] py-3">
        <button
          id="btn-expand-meta-drawer"
          type="button"
          onClick={() => setCollapsed(false)}
          title="Expand Play Details & Assignments Drawer"
          aria-label="Expand metadata drawer"
          className="rounded-lg p-2 text-slate-300 hover:bg-[#162C4E] hover:text-white"
        >
          <PanelRightOpen className="h-4 w-4" />
        </button>
      </div>
    );
  }

  const category = getPlayCategory(metadata);
  const isRun = category === 'Run';
  const isFormation = category === 'Formation';
  const isMotion = category === 'Motion';
  const isProtection = category === 'Pass Protection';
  const isPass = category === 'Pass';

  const runDetails = metadata.runDetails ?? createDefaultRunDetails();
  const formationDetails = metadata.formationDetails ?? createDefaultFormationDetails();
  const motionDetails = metadata.motionDetails ?? createDefaultMotionDetails();
  const protectionDetails = metadata.protectionDetails ?? createDefaultProtectionDetails();
  const hasOptionConcept = isRunOptionPlay(metadata.runOption);

  const updateField = <K extends keyof PlayMetadata>(key: K, val: PlayMetadata[K]) => {
    onChange({ ...metadata, [key]: val });
  };

  const switchCategory = (nextCategory: PlayCategory) => {
    switch (nextCategory) {
      case 'Run':
        onChange({
          ...metadata,
          playCategory: 'Run',
          tempoBucket: 'Run',
          runScheme: metadata.runScheme ?? 'Inside Zone (IZ)',
          runOption: metadata.runOption ?? 'None (Base Run)',
          runDetails: metadata.runDetails ?? createDefaultRunDetails(),
        });
        break;
      case 'Formation':
        onChange({
          ...metadata,
          playCategory: 'Formation',
          formationFamily: metadata.formationFamily ?? 'Balanced (2x2 / 3x2)',
          formationDetails: metadata.formationDetails ?? createDefaultFormationDetails(),
        });
        break;
      case 'Motion':
        onChange({
          ...metadata,
          playCategory: 'Motion',
          motionType: metadata.motionType ?? 'Waggle (Forward)',
          motionDetails: metadata.motionDetails ?? createDefaultMotionDetails(),
        });
        break;
      case 'Pass Protection':
        onChange({
          ...metadata,
          playCategory: 'Pass Protection',
          protectionDetails:
            metadata.protectionDetails ?? createDefaultProtectionDetails(),
        });
        break;
      default:
        onChange({
          ...metadata,
          playCategory: 'Pass',
          tempoBucket: metadata.tempoBucket === 'Run' ? 'Quick' : metadata.tempoBucket,
        });
    }
  };

  const protCallLabel = isRun
    ? 'Blocking / Front Call'
    : isFormation
      ? 'Strength / Tag Call'
      : isMotion
        ? 'Cadence / Motion Call'
        : 'Protection Call';

  const protCallPlaceholder = isRun
    ? 'e.g., Duo / Bob / 4-Down'
    : isFormation
      ? 'e.g., Field / Rip / Liz'
      : isMotion
        ? 'e.g., Zip / Jet / On Set'
        : 'e.g., 60 / Bob / Slide Left';

  return (
    <aside
      aria-label="Play Metadata and Assignments"
      className="flex w-80 shrink-0 flex-col border-l border-[#253D63] bg-[#0F223D] xl:w-96"
    >
      {/* Drawer Header & Tabs */}
      <div className="flex items-center justify-between border-b border-[#253D63] px-3 py-2.5">
        <div className="flex flex-1 items-center gap-1 rounded-lg bg-[#0B172A] p-1">
          <button
            id="tab-meta-tags"
            type="button"
            onClick={() => setActiveTab('tags')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold transition ${
              activeTab === 'tags'
                ? 'bg-[#162C4E] text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Tag className="h-3.5 w-3.5" />
            <span>Details &amp; Tags</span>
          </button>
          <button
            id="tab-meta-assignments"
            type="button"
            onClick={() => setActiveTab('assignments')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold transition ${
              activeTab === 'assignments'
                ? 'bg-[#162C4E] text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5" />
            <span>{TAB_LABELS[category]}</span>
          </button>
        </div>
        <button
          id="btn-collapse-meta-drawer"
          type="button"
          onClick={() => setCollapsed(true)}
          title="Collapse Drawer"
          aria-label="Collapse metadata drawer"
          className="ml-2 rounded-lg p-1.5 text-slate-400 hover:bg-[#162C4E] hover:text-white"
        >
          <PanelRightClose className="h-4 w-4" />
        </button>
      </div>

      {/* Drawer Content */}
      <div className="flex-1 space-y-3.5 overflow-y-auto p-4 text-xs">
        {activeTab === 'tags' ? (
          <>
            <div>
              <label
                htmlFor="meta-play-name"
                className="mb-1 block text-[11px] font-semibold text-slate-300"
              >
                {isFormation
                  ? 'Formation Name'
                  : isMotion
                    ? 'Motion Name'
                    : isProtection
                      ? 'Protection Name'
                      : 'Play Name'}
              </label>
              <input
                id="meta-play-name"
                type="text"
                value={metadata.name}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder={NAME_PLACEHOLDERS[category]}
                className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm font-semibold text-white outline-none focus:border-red-500"
              />
            </div>

            {/* 5-Category Segmented Toggle */}
            <div>
              <span className="mb-1 block text-[11px] font-semibold text-slate-300">
                Play Type
              </span>
              <div className="space-y-1.5 rounded-lg border border-[#253D63] bg-[#0B172A] p-1">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    id="btn-meta-category-pass"
                    type="button"
                    aria-pressed={isPass}
                    onClick={() => switchCategory('Pass')}
                    className={`rounded-md py-1.5 text-xs font-semibold transition ${
                      isPass
                        ? 'bg-[#B91C1C] text-white shadow'
                        : 'text-slate-400 hover:bg-[#162C4E] hover:text-white'
                    }`}
                  >
                    Pass Concept
                  </button>
                  <button
                    id="btn-meta-category-run"
                    type="button"
                    aria-pressed={isRun}
                    onClick={() => switchCategory('Run')}
                    className={`rounded-md py-1.5 text-xs font-semibold transition ${
                      isRun
                        ? 'bg-amber-600 text-white shadow'
                        : 'text-slate-400 hover:bg-[#162C4E] hover:text-white'
                    }`}
                  >
                    Run Concept
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    id="btn-meta-category-formation"
                    type="button"
                    aria-pressed={isFormation}
                    onClick={() => switchCategory('Formation')}
                    className={`rounded-md py-1.5 text-[11px] font-semibold transition ${
                      isFormation
                        ? 'bg-sky-600 text-white shadow'
                        : 'text-slate-400 hover:bg-[#162C4E] hover:text-white'
                    }`}
                  >
                    Formation
                  </button>
                  <button
                    id="btn-meta-category-motion"
                    type="button"
                    aria-pressed={isMotion}
                    onClick={() => switchCategory('Motion')}
                    className={`rounded-md py-1.5 text-[11px] font-semibold transition ${
                      isMotion
                        ? 'bg-violet-600 text-white shadow'
                        : 'text-slate-400 hover:bg-[#162C4E] hover:text-white'
                    }`}
                  >
                    Motion
                  </button>
                  <button
                    id="btn-meta-category-pass-protection"
                    type="button"
                    aria-pressed={isProtection}
                    onClick={() => switchCategory('Pass Protection')}
                    className={`rounded-md py-1.5 text-[11px] font-semibold transition ${
                      isProtection
                        ? 'bg-emerald-600 text-white shadow'
                        : 'text-slate-400 hover:bg-[#162C4E] hover:text-white'
                    }`}
                  >
                    Protection
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="meta-family"
                  className="mb-1 block text-[11px] font-semibold text-slate-300"
                >
                  Family / Concept
                </label>
                <input
                  id="meta-family"
                  type="text"
                  value={metadata.family}
                  onChange={(e) => updateField('family', e.target.value)}
                  placeholder={FAMILY_PLACEHOLDERS[category]}
                  className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-red-500"
                />
              </div>

              <div>
                <label
                  htmlFor="meta-formation"
                  className="mb-1 block text-[11px] font-semibold text-slate-300"
                >
                  Formation
                </label>
                <input
                  id="meta-formation"
                  type="text"
                  value={metadata.formationName}
                  onChange={(e) => updateField('formationName', e.target.value)}
                  placeholder="e.g., 3x2 Spread"
                  className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-red-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="meta-tier"
                  className="mb-1 block text-[11px] font-semibold text-slate-300"
                >
                  Install Tier
                </label>
                <select
                  id="meta-tier"
                  value={metadata.tier}
                  onChange={(e) => updateField('tier', e.target.value as Tier)}
                  className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-red-500"
                >
                  {TIERS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="meta-personnel"
                  className="mb-1 block text-[11px] font-semibold text-slate-300"
                >
                  Personnel
                </label>
                <select
                  id="meta-personnel"
                  value={metadata.personnel}
                  onChange={(e) =>
                    updateField('personnel', e.target.value as Personnel)
                  }
                  className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-red-500"
                >
                  {PERSONNEL_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Category-Specific Selectors */}
            {isRun && (
              <>
                <div>
                  <label
                    htmlFor="meta-run-scheme"
                    className="mb-1 block text-[11px] font-semibold text-amber-300"
                  >
                    Run Scheme Bucket
                  </label>
                  <select
                    id="meta-run-scheme"
                    value={metadata.runScheme ?? 'Inside Zone (IZ)'}
                    onChange={(e) =>
                      updateField('runScheme', e.target.value as RunScheme)
                    }
                    className="w-full rounded-lg border border-amber-500/40 bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-amber-400"
                  >
                    {RUN_SCHEMES.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="meta-run-option"
                    className="mb-1 block text-[11px] font-semibold text-teal-300"
                  >
                    Run Option Concept
                  </label>
                  <select
                    id="meta-run-option"
                    value={metadata.runOption ?? 'None (Base Run)'}
                    onChange={(e) =>
                      updateField('runOption', e.target.value as RunOptionConcept)
                    }
                    className="w-full rounded-lg border border-teal-500/40 bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-teal-400"
                  >
                    {RUN_OPTION_CONCEPTS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {isFormation && (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="meta-formation-family"
                    className="mb-1 block text-[11px] font-semibold text-sky-300"
                  >
                    Formation Type
                  </label>
                  <select
                    id="meta-formation-family"
                    value={metadata.formationFamily ?? 'Balanced (2x2 / 3x2)'}
                    onChange={(e) =>
                      updateField('formationFamily', e.target.value as FormationFamily)
                    }
                    className="w-full rounded-lg border border-sky-500/40 bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-sky-400"
                  >
                    {FORMATION_FAMILIES.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="meta-structure"
                    className="mb-1 block text-[11px] font-semibold text-slate-300"
                  >
                    Route Structure
                  </label>
                  <select
                    id="meta-structure"
                    value={metadata.routeStructure}
                    onChange={(e) =>
                      updateField('routeStructure', e.target.value as RouteStructure)
                    }
                    className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-sky-400"
                  >
                    {ROUTE_STRUCTURES.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {isMotion && (
              <div>
                <label
                  htmlFor="meta-motion-type"
                  className="mb-1 block text-[11px] font-semibold text-violet-300"
                >
                  Motion Type
                </label>
                <select
                  id="meta-motion-type"
                  value={metadata.motionType ?? 'Waggle (Forward)'}
                  onChange={(e) =>
                    updateField('motionType', e.target.value as MotionType)
                  }
                  className="w-full rounded-lg border border-violet-500/40 bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-violet-400"
                >
                  {MOTION_TYPES.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {isProtection && (
              <div>
                <label
                  htmlFor="meta-protection"
                  className="mb-1 block text-[11px] font-semibold text-emerald-300"
                >
                  Protection Scheme
                </label>
                <select
                  id="meta-protection"
                  value={metadata.protection}
                  onChange={(e) =>
                    updateField('protection', e.target.value as Protection)
                  }
                  className="w-full rounded-lg border border-emerald-500/40 bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-emerald-400"
                >
                  {PROTECTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {isPass && (
              <>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="meta-tempo"
                      className="mb-1 block text-[11px] font-semibold text-slate-300"
                    >
                      Pass Tempo
                    </label>
                    <select
                      id="meta-tempo"
                      value={
                        metadata.tempoBucket === 'Run' ? 'Quick' : metadata.tempoBucket
                      }
                      onChange={(e) =>
                        updateField('tempoBucket', e.target.value as TempoBucket)
                      }
                      className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-red-500"
                    >
                      {PASS_TEMPO_BUCKETS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="meta-structure"
                      className="mb-1 block text-[11px] font-semibold text-slate-300"
                    >
                      Route Structure
                    </label>
                    <select
                      id="meta-structure"
                      value={metadata.routeStructure}
                      onChange={(e) =>
                        updateField('routeStructure', e.target.value as RouteStructure)
                      }
                      className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-red-500"
                    >
                      {ROUTE_STRUCTURES.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="meta-protection"
                    className="mb-1 block text-[11px] font-semibold text-slate-300"
                  >
                    Protection Family
                  </label>
                  <select
                    id="meta-protection"
                    value={metadata.protection}
                    onChange={(e) =>
                      updateField('protection', e.target.value as Protection)
                    }
                    className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-red-500"
                  >
                    {PROTECTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="meta-read-filter"
                    className="mb-1 block text-[11px] font-semibold text-slate-300"
                  >
                    Read Filter
                  </label>
                  <select
                    id="meta-read-filter"
                    value={metadata.readFilter}
                    onChange={(e) =>
                      updateField('readFilter', e.target.value as ReadFilter)
                    }
                    className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-red-500"
                  >
                    {READ_FILTERS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="meta-direction"
                  className="mb-1 block text-[11px] font-semibold text-slate-300"
                >
                  Direction
                </label>
                <select
                  id="meta-direction"
                  value={metadata.direction}
                  onChange={(e) =>
                    updateField('direction', e.target.value as Direction)
                  }
                  className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-red-500"
                >
                  {DIRECTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="meta-prot-call"
                  className="mb-1 block text-[11px] font-semibold text-slate-300"
                >
                  {protCallLabel}
                </label>
                <input
                  id="meta-prot-call"
                  type="text"
                  value={metadata.protectionCall}
                  onChange={(e) => updateField('protectionCall', e.target.value)}
                  placeholder={protCallPlaceholder}
                  className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-red-500"
                />
              </div>
            </div>
          </>
        ) : (
          <>
            {isRun && (
              <div className="space-y-2 rounded-xl border border-amber-500/35 bg-[#0B172A]/70 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-bold tracking-widest text-amber-300 uppercase">
                    Run Scheme &amp; Option Keys
                  </p>
                  {hasOptionConcept && (
                    <span className="rounded bg-teal-500/20 px-1.5 py-0.5 text-[9px] font-bold text-teal-200 uppercase">
                      {metadata.runOption}
                    </span>
                  )}
                </div>
                {(
                  [
                    [
                      'aimingPoint',
                      'Aiming Point',
                      "e.g., Play-side A-gap / C's play-side hip",
                    ],
                    [
                      'blockingRule',
                      'OL Blocking Rule',
                      'e.g., Zone double to Mike / Pull BSG for PSLB',
                    ],
                    [
                      'rbTrack',
                      'RB Track / Press',
                      'e.g., Press LOS, read 1st DL, cut vertical',
                    ],
                    [
                      'readKey',
                      'Option / Read Key',
                      'e.g., Read BSDE (Zone Read) / Force DB (RPO)',
                    ],
                  ] as const
                ).map(([key, label, placeholder]) => (
                  <div key={key}>
                    <label
                      htmlFor={`run-${key}`}
                      className={`mb-0.5 block text-[11px] font-semibold ${
                        key === 'readKey' && hasOptionConcept
                          ? 'text-teal-300'
                          : 'text-slate-300'
                      }`}
                    >
                      {label}
                    </label>
                    <input
                      id={`run-${key}`}
                      type="text"
                      value={runDetails[key]}
                      onChange={(e) =>
                        updateField('runDetails', {
                          ...runDetails,
                          [key]: e.target.value,
                        })
                      }
                      placeholder={placeholder}
                      className={`w-full rounded-md border bg-[#0F223D] px-2.5 py-1.5 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-400 ${
                        key === 'readKey' && hasOptionConcept
                          ? 'border-teal-500/60'
                          : 'border-[#253D63]'
                      }`}
                    />
                  </div>
                ))}
              </div>
            )}

            {isFormation && (
              <div className="space-y-2 rounded-xl border border-sky-500/35 bg-[#0B172A]/70 p-3">
                <p className="text-[10px] font-bold tracking-widest text-sky-300 uppercase">
                  Formation Alignment &amp; Rules
                </p>
                {(
                  [
                    [
                      'strengthCall',
                      'Strength Call',
                      'e.g., Passing strength to wide field / 3-receiver side',
                    ],
                    [
                      'alignmentRules',
                      'Alignment Rules',
                      'e.g., W top of numbers, Slot +2 off hash, Z 2 yds inside',
                    ],
                    [
                      'hashAdjustments',
                      'Hash Adjustments',
                      'e.g., Middle = field right, Left hash = boundary tight',
                    ],
                    [
                      'stressPoints',
                      'Defensive Stress / Key',
                      'e.g., Forces 1-high check or widens Sam LB',
                    ],
                  ] as const
                ).map(([key, label, placeholder]) => (
                  <div key={key}>
                    <label
                      htmlFor={`form-${key}`}
                      className="mb-0.5 block text-[11px] font-semibold text-slate-300"
                    >
                      {label}
                    </label>
                    <input
                      id={`form-${key}`}
                      type="text"
                      value={formationDetails[key]}
                      onChange={(e) =>
                        updateField('formationDetails', {
                          ...formationDetails,
                          [key]: e.target.value,
                        })
                      }
                      placeholder={placeholder}
                      className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400"
                    />
                  </div>
                ))}
              </div>
            )}

            {isMotion && (
              <div className="space-y-2 rounded-xl border border-violet-500/35 bg-[#0B172A]/70 p-3">
                <p className="text-[10px] font-bold tracking-widest text-violet-300 uppercase">
                  Motion Mechanics &amp; Indicators
                </p>
                {(
                  [
                    [
                      'motionPlayer',
                      'Motion Player & Start',
                      'e.g., Slot starts at 2-yd depth, stems forward at LOS',
                    ],
                    [
                      'timingCue',
                      'Timing / Snap Cue',
                      'e.g., Snap when Slot crosses outside hip of RT',
                    ],
                    [
                      'manZoneTell',
                      'Man / Zone Indicator',
                      'e.g., DB chases = Man, DB bumps/rotates = Zone',
                    ],
                    [
                      'leverageGoal',
                      'Leverage / Purpose',
                      'e.g., Outleverage flat defender & hit seam on run',
                    ],
                  ] as const
                ).map(([key, label, placeholder]) => (
                  <div key={key}>
                    <label
                      htmlFor={`motion-${key}`}
                      className="mb-0.5 block text-[11px] font-semibold text-slate-300"
                    >
                      {label}
                    </label>
                    <input
                      id={`motion-${key}`}
                      type="text"
                      value={motionDetails[key]}
                      onChange={(e) =>
                        updateField('motionDetails', {
                          ...motionDetails,
                          [key]: e.target.value,
                        })
                      }
                      placeholder={placeholder}
                      className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white placeholder-slate-500 outline-none focus:border-violet-400"
                    />
                  </div>
                ))}
              </div>
            )}

            {isProtection && (
              <div className="space-y-2 rounded-xl border border-emerald-500/35 bg-[#0B172A]/70 p-3">
                <p className="text-[10px] font-bold tracking-widest text-emerald-300 uppercase">
                  Protection Rules &amp; Adjustments
                </p>
                {(
                  [
                    [
                      'slideDirection',
                      'Slide Direction / Rule',
                      'e.g., 3-man zone slide to boundary / weak side',
                    ],
                    [
                      'manSideRules',
                      'Man Side / RB Scan',
                      'e.g., Play-side G/T BOB, RB scans Will to Sam',
                    ],
                    [
                      'hotSightRules',
                      'Hot / Sight Adjust',
                      'e.g., Free rusher off edge = RB alerts / QB throw hot',
                    ],
                    [
                      'blitzAdjustments',
                      'Blitz / Front Adjustments',
                      'e.g., Odd front: Center declares Mike, slide away from blitz',
                    ],
                  ] as const
                ).map(([key, label, placeholder]) => (
                  <div key={key}>
                    <label
                      htmlFor={`prot-${key}`}
                      className="mb-0.5 block text-[11px] font-semibold text-slate-300"
                    >
                      {label}
                    </label>
                    <input
                      id={`prot-${key}`}
                      type="text"
                      value={protectionDetails[key]}
                      onChange={(e) =>
                        updateField('protectionDetails', {
                          ...protectionDetails,
                          [key]: e.target.value,
                        })
                      }
                      placeholder={placeholder}
                      className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white placeholder-slate-500 outline-none focus:border-emerald-400"
                    />
                  </div>
                ))}
              </div>
            )}

            {isPass && (
              /* QB A.C.T.S. Eye Fixes */
              <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/70 p-3">
                <p className="text-[10px] font-bold tracking-widest text-red-400 uppercase">
                  QB A.C.T.S. Eye Fixes
                </p>
                {(
                  [
                    ['advantage', 'A — Advantage', 'Alert / Access / Numbers throw'],
                    ['concept', 'C — Concept', 'Primary triangle / shell read'],
                    ['thirdFix', 'T — Third Fix', 'Checkdown / backside dig'],
                    ['scramble', 'S — Scramble', 'Escape lane / scramble drill rule'],
                  ] as const
                ).map(([key, label, placeholder]) => (
                  <div key={key}>
                    <label
                      htmlFor={`acts-${key}`}
                      className="mb-0.5 block text-[11px] font-semibold text-slate-300"
                    >
                      {label}
                    </label>
                    <input
                      id={`acts-${key}`}
                      type="text"
                      value={metadata.acts[key]}
                      onChange={(e) =>
                        updateField('acts', {
                          ...metadata.acts,
                          [key]: e.target.value,
                        })
                      }
                      placeholder={placeholder}
                      className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white placeholder-slate-500 outline-none focus:border-red-500"
                    />
                  </div>
                ))}
              </div>
            )}

            {/* Positional Assignments */}
            <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/70 p-3">
              <p className="text-[10px] font-bold tracking-widest text-slate-300 uppercase">
                Positional Assignments
              </p>
              {ASSIGNMENT_PLACEHOLDERS[category].map(([key, label, placeholder]) => {
                const resolvedLabel = resolveAssignmentRoleLabel(key, offense, label, {
                  preferCustomOnly: true,
                });
                return (
                <div key={key} className="grid grid-cols-[90px_1fr] items-center gap-2">
                  <label
                    htmlFor={`assign-${key}`}
                    className="truncate text-[11px] font-semibold text-slate-300"
                    title={resolvedLabel}
                  >
                    {resolvedLabel}
                  </label>
                  <input
                    id={`assign-${key}`}
                    type="text"
                    value={metadata.assignments[key]}
                    onChange={(e) =>
                      updateField('assignments', {
                        ...metadata.assignments,
                        [key]: e.target.value,
                      })
                    }
                    placeholder={placeholder}
                    className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white placeholder-slate-500 outline-none focus:border-red-500"
                  />
                </div>
                );
              })}
            </div>

            <div>
              <label
                htmlFor="meta-coaching-points"
                className="mb-1 block text-[11px] font-semibold text-slate-300"
              >
                General Coaching Points
              </label>
              <textarea
                id="meta-coaching-points"
                rows={4}
                value={metadata.coachingPoints}
                onChange={(e) => updateField('coachingPoints', e.target.value)}
                placeholder="Tempo, pre-snap tells, hash adjustments, timing cues..."
                className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-xs leading-relaxed text-white placeholder-slate-500 outline-none focus:border-red-500"
              />
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
