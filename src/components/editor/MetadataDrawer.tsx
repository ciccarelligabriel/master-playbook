import { BookmarkPlus, ChevronDown, ChevronRight, ClipboardList, PanelRightClose, PanelRightOpen, Plus, Tag, X } from 'lucide-react';
import { useState } from 'react';
import type {
  EditableFilterGroupKey,
  FilterOptionsConfig,
  FormationTemplate,
  PlayCategory,
  PlayMetadata,
  PlayPlayer,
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
  filterOptions: FilterOptionsConfig;
  savedFormations?: FormationTemplate[];
  onApplySavedFormation?: (formation: FormationTemplate) => void;
  onOpenSaveFormation?: () => void;
  formationBuilderMode?: boolean;
  onSaveFilterOptions: (next: FilterOptionsConfig) => Promise<void>;
  onChange: (next: PlayMetadata) => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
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
    ['OL', 'OL', 'Protection rules'],
    ['RB', 'RB', 'Check / Flare / Track'],
    ['W', 'W', 'Route & depth'],
    ['Z', 'Z', 'Route & depth'],
    ['Slot', 'Slot', 'Route & waggle motion'],
    ['H', 'H', 'Route / Insert / Block'],
    ['F', 'F', 'Route / Split flow'],
  ],
  Run: [
    ['OL', 'OL', 'Combo / Reach / Pull rules'],
    ['RB', 'RB', 'Depth, mesh & aiming point'],
    ['W', 'W', 'Stalk / Crack / Gift route'],
    ['Z', 'Z', 'Stalk / Crack / Clear'],
    ['Slot', 'Slot', 'Crack / Insert / RPO tag'],
    ['H', 'H', 'Kick-out / Slice / Arc'],
    ['F', 'F', 'Split-flow / Lead / Motion'],
  ],
  Formation: [
    ['OL', 'OL', 'Splits & stance rules'],
    ['RB', 'RB', 'Depth & offset from QB'],
    ['W', 'W', 'Numbers / hash split'],
    ['Z', 'Z', 'Outside alignment & LOS'],
    ['Slot', 'Slot', 'Inside split & depth'],
    ['H', 'H', 'Off-ball depth & leverage'],
    ['F', 'F', 'Weak-side split / alignment'],
  ],
  Motion: [
    ['OL', 'OL', 'Cadence & snap hold'],
    ['RB', 'RB', 'Hold or flare offset'],
    ['W', 'W', 'Alignment hold / clear'],
    ['Z', 'Z', 'Hold / exchange cue'],
    ['Slot', 'Slot', 'Start point, landmark & snap'],
    ['H', 'H', 'Motion path / mesh timing'],
    ['F', 'F', 'Backside bump / shift rule'],
  ],
  'Pass Protection': [
    ['OL', 'OL', 'Slide vs. man assignments'],
    ['RB', 'RB', 'Scan / dual-read / check'],
    ['W', 'W', 'Hot / sight-adjust rule'],
    ['Z', 'Z', 'Hot / sight-adjust rule'],
    ['Slot', 'Slot', 'Hot / blitz replace'],
    ['H', 'H', 'Chip / edge help / release'],
    ['F', 'F', 'Chip / scan / flare'],
  ],
};

function mergeWithCurrent(options: string[], current?: string): string[] {
  const seen = new Set(options.map((o) => o.toLowerCase()));
  const out = [...options];
  const trimmed = current?.trim();
  if (trimmed && trimmed !== 'None (Base Run)' && !seen.has(trimmed.toLowerCase())) {
    out.push(trimmed);
  }
  return out;
}

interface EditableSelectFieldProps {
  id: string;
  label: string;
  labelClassName?: string;
  borderClassName?: string;
  focusClassName?: string;
  value: string;
  options: string[];
  includeNoneRunOption?: boolean;
  onChange: (value: string) => void;
  onAddOption: (newValue: string) => Promise<void>;
}

function EditableSelectField({
  id,
  label,
  labelClassName = 'text-slate-300',
  borderClassName = 'border-[#253D63]',
  focusClassName = 'focus:border-red-500',
  value,
  options,
  includeNoneRunOption,
  onChange,
  onAddOption,
}: EditableSelectFieldProps) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');

  const finalOptions = mergeWithCurrent(options, value);

  async function commitAdd() {
    const trimmed = draft.trim();
    if (!trimmed) {
      setAdding(false);
      return;
    }
    await onAddOption(trimmed);
    onChange(trimmed);
    setDraft('');
    setAdding(false);
  }

  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-1">
        <label
          htmlFor={id}
          className={`block truncate text-[11px] font-semibold ${labelClassName}`}
        >
          {label}
        </label>
        <button
          type="button"
          title={`Add custom ${label.toLowerCase()} option`}
          aria-label={`Add custom ${label} option`}
          onClick={() => {
            setAdding((v) => !v);
            setDraft('');
          }}
          className="rounded p-0.5 text-slate-400 hover:bg-[#162C4E] hover:text-white"
        >
          <Plus className="h-3 w-3" />
        </button>
      </div>
      {adding ? (
        <div className="flex gap-1">
          <input
            type="text"
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void commitAdd();
              } else if (e.key === 'Escape') {
                setAdding(false);
              }
            }}
            placeholder={`New ${label.toLowerCase()}...`}
            className="min-w-0 flex-1 rounded-lg border border-sky-500/60 bg-[#0B172A] px-2 py-1.5 text-xs text-white outline-none"
          />
          <button
            type="button"
            onClick={() => void commitAdd()}
            className="rounded-lg bg-sky-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-sky-500"
          >
            Add
          </button>
        </div>
      ) : (
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`w-full rounded-lg border ${borderClassName} bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none ${focusClassName}`}
        >
          {includeNoneRunOption && (
            <option value="None (Base Run)">None (Base Run)</option>
          )}
          {finalOptions.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

interface TagChipsInputProps {
  id: string;
  label: string;
  labelClassName: string;
  chipClassName: string;
  placeholder: string;
  tags: string[];
  suggestions: string[];
  onChange: (nextTags: string[]) => void;
  onPersistNewSuggestion: (tag: string) => Promise<void>;
}

function TagChipsInput({
  id,
  label,
  labelClassName,
  chipClassName,
  placeholder,
  tags,
  suggestions,
  onChange,
  onPersistNewSuggestion,
}: TagChipsInputProps) {
  const [input, setInput] = useState('');

  const unusedSuggestions = suggestions.filter(
    (s) => !tags.some((t) => t.toLowerCase() === s.toLowerCase()),
  );

  async function addTag(raw: string) {
    const cleaned = raw.trim();
    if (!cleaned) return;
    if (!tags.some((t) => t.toLowerCase() === cleaned.toLowerCase())) {
      onChange([...tags, cleaned]);
    }
    if (!suggestions.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      await onPersistNewSuggestion(cleaned);
    }
    setInput('');
  }

  function removeTag(target: string) {
    onChange(tags.filter((t) => t !== target));
  }

  return (
    <div>
      <label
        htmlFor={id}
        className={`mb-1 block text-[11px] font-semibold ${labelClassName}`}
      >
        {label}
      </label>
      <div className="space-y-1.5 rounded-lg border border-[#253D63] bg-[#0B172A] p-2">
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {tags.map((tag) => (
              <span
                key={tag}
                className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-semibold ${chipClassName}`}
              >
                <span>{tag}</span>
                <button
                  type="button"
                  aria-label={`Remove tag ${tag}`}
                  onClick={() => removeTag(tag)}
                  className="opacity-75 hover:opacity-100"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </span>
            ))}
          </div>
        )}
        <div className="flex gap-1">
          <input
            id={id}
            type="text"
            value={input}
            onChange={(e) => {
              const val = e.target.value;
              if (val.endsWith(',')) {
                void addTag(val.slice(0, -1));
              } else {
                setInput(val);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void addTag(input);
              }
            }}
            placeholder={placeholder}
            className="min-w-0 flex-1 bg-transparent text-xs text-white placeholder-slate-500 outline-none"
          />
          {input.trim() && (
            <button
              type="button"
              onClick={() => void addTag(input)}
              className="rounded bg-[#162C4E] px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-[#1E3A64]"
            >
              Add
            </button>
          )}
        </div>
        {unusedSuggestions.length > 0 && (
          <div className="flex flex-wrap gap-1 border-t border-[#253D63]/70 pt-1.5">
            {unusedSuggestions.slice(0, 8).map((sug) => (
              <button
                key={sug}
                type="button"
                onClick={() => void addTag(sug)}
                className="rounded border border-[#253D63] bg-[#0F223D] px-1.5 py-0.5 text-[10px] text-slate-300 transition hover:border-slate-400 hover:text-white"
              >
                + {sug}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function MetadataDrawer({
  metadata,
  offense,
  filterOptions,
  savedFormations = [],
  onApplySavedFormation,
  onOpenSaveFormation,
  formationBuilderMode = false,
  onSaveFilterOptions,
  onChange,
  mobileOpen = false,
  onCloseMobile,
}: MetadataDrawerProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<'tags' | 'assignments'>('tags');
  const [showFormationOverrides, setShowFormationOverrides] = useState(false);

  if (collapsed && !mobileOpen) {
    return (
      <div className="order-3 hidden w-10 shrink-0 flex-col items-center border-l border-[#253D63] bg-[#0F223D] py-3 lg:flex">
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
  const isFormation = category === 'Formation' || formationBuilderMode;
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

  const addFilterOption = async (group: EditableFilterGroupKey, value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    const list = filterOptions[group];
    if (list.some((item) => item.toLowerCase() === trimmed.toLowerCase())) return;
    await onSaveFilterOptions({
      ...filterOptions,
      [group]: [...list, trimmed],
    });
  };

  const switchCategory = (nextCategory: PlayCategory) => {
    switch (nextCategory) {
      case 'Run':
        onChange({
          ...metadata,
          playCategory: 'Run',
          tempoBucket: 'Run',
          runScheme: metadata.runScheme ?? filterOptions.runSchemes[0] ?? 'Inside Zone (IZ)',
          runOption: metadata.runOption ?? 'None (Base Run)',
          runDetails: metadata.runDetails ?? createDefaultRunDetails(),
        });
        break;
      case 'Formation':
        onChange({
          ...metadata,
          playCategory: 'Formation',
          formationDetails: metadata.formationDetails ?? createDefaultFormationDetails(),
        });
        break;
      case 'Motion':
        onChange({
          ...metadata,
          playCategory: 'Motion',
          motionType: metadata.motionType ?? filterOptions.motionTypes[0] ?? 'Waggle (Forward)',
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
          tempoBucket:
            metadata.tempoBucket === 'Run'
              ? (filterOptions.passTempos[0] ?? 'Quick')
              : metadata.tempoBucket,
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
    <>
      {/* Mobile Slide-Over Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      {/* Desktop Collapsed Rail when mobile drawer is open */}
      {collapsed && (
        <div className="order-3 hidden w-10 shrink-0 flex-col items-center border-l border-[#253D63] bg-[#0F223D] py-3 lg:flex">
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
      )}

      <aside
        aria-label="Play Metadata and Assignments"
        className={
          mobileOpen
            ? `fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col border-l border-[#253D63] bg-[#0F223D] shadow-2xl ${
                collapsed ? 'lg:hidden' : 'lg:static lg:order-3 lg:z-auto lg:w-80 lg:max-w-none lg:shrink-0 lg:shadow-none xl:w-96'
              }`
            : 'order-3 hidden w-80 shrink-0 flex-col border-l border-[#253D63] bg-[#0F223D] lg:flex xl:w-96'
        }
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
          className="ml-2 hidden rounded-lg p-1.5 text-slate-400 hover:bg-[#162C4E] hover:text-white lg:inline-flex"
        >
          <PanelRightClose className="h-4 w-4" />
        </button>
        {onCloseMobile && (
          <button
            id="btn-close-mobile-meta-drawer"
            type="button"
            onClick={onCloseMobile}
            title="Close Drawer"
            aria-label="Close play details drawer"
            className="ml-2 rounded-lg p-1.5 text-slate-300 hover:bg-[#162C4E] hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        )}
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

            <div className="grid grid-cols-1 gap-2.5">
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
            </div>

            {isFormation ? (
              /* Full Formation Authoring Inputs (Formation plays & Formation Builder mode) */
              <div className="space-y-2.5 rounded-xl border border-sky-500/35 bg-[#0B172A]/60 p-3">
                <p className="text-[10px] font-bold tracking-widest text-sky-300 uppercase">
                  Formation Metadata
                </p>

                <TagChipsInput
                  id="meta-formation-tags"
                  label="Base Formation Tags"
                  labelClassName="text-sky-300"
                  chipClassName="border-sky-500/50 bg-sky-950/70 text-sky-200"
                  placeholder="Add base tag (King, Bunch, Open...)"
                  tags={metadata.formationTags ?? []}
                  suggestions={filterOptions.formationTags}
                  onChange={(nextTags) => updateField('formationTags', nextTags)}
                  onPersistNewSuggestion={(tag) => addFilterOption('formationTags', tag)}
                />

                <div className="grid grid-cols-2 gap-2.5">
                  <EditableSelectField
                    id="meta-personnel"
                    label="Personnel"
                    value={metadata.personnel}
                    options={filterOptions.personnel}
                    onChange={(val) => updateField('personnel', val)}
                    onAddOption={(val) => addFilterOption('personnel', val)}
                  />
                  <EditableSelectField
                    id="meta-direction"
                    label="Direction"
                    value={metadata.direction}
                    options={filterOptions.directions}
                    onChange={(val) => updateField('direction', val)}
                    onAddOption={(val) => addFilterOption('directions', val)}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <EditableSelectField
                    id="meta-structure"
                    label="Route Structure"
                    labelClassName="text-sky-300"
                    borderClassName="border-sky-500/40"
                    focusClassName="focus:border-sky-400"
                    value={metadata.routeStructure}
                    options={filterOptions.routeStructures}
                    onChange={(val) => updateField('routeStructure', val)}
                    onAddOption={(val) => addFilterOption('routeStructures', val)}
                  />
                  <div>
                    <label
                      htmlFor="meta-formation-strength"
                      className="mb-1 block text-[11px] font-semibold text-amber-300"
                    >
                      Strength
                    </label>
                    <input
                      id="meta-formation-strength"
                      type="text"
                      value={formationDetails.strengthCall}
                      onChange={(e) =>
                        updateField('formationDetails', {
                          ...formationDetails,
                          strengthCall: e.target.value,
                        })
                      }
                      placeholder="e.g., Right / Field / Rip"
                      className="w-full rounded-lg border border-amber-500/40 bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-amber-400"
                    />
                  </div>
                </div>
              </div>
            ) : (
              /* Unified Saved Formation Selector + Auto-Tagged Pills (Concept Plays) */
              <div className="space-y-2 rounded-xl border border-sky-500/35 bg-[#0B172A]/70 p-3">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="meta-saved-formation"
                    className="text-[10px] font-bold tracking-widest text-sky-300 uppercase"
                  >
                    Saved Formation
                  </label>
                  {onOpenSaveFormation && (
                    <button
                      type="button"
                      onClick={onOpenSaveFormation}
                      className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200 transition hover:bg-amber-500/25 hover:text-white"
                    >
                      <BookmarkPlus className="h-3 w-3" />
                      <span>Save Form</span>
                    </button>
                  )}
                </div>

                <select
                  id="meta-saved-formation"
                  aria-label="Select saved formation"
                  value={
                    metadata.formationId &&
                    savedFormations.some((f) => f.id === metadata.formationId)
                      ? metadata.formationId
                      : ''
                  }
                  onChange={(e) => {
                    const id = e.target.value;
                    if (!id) return;
                    const found = savedFormations.find((f) => f.id === id);
                    if (found && onApplySavedFormation) {
                      onApplySavedFormation(found);
                    }
                  }}
                  className="w-full rounded-lg border border-sky-500/40 bg-[#0F223D] px-2.5 py-1.5 text-xs font-semibold text-white outline-none focus:border-sky-400"
                >
                  <option value="">
                    {metadata.formationName
                      ? `Custom / Unlinked (${metadata.formationName})`
                      : 'Select a saved formation...'}
                  </option>
                  {[...savedFormations]
                    .sort((a, b) =>
                      a.name.localeCompare(b.name, undefined, {
                        numeric: true,
                        sensitivity: 'base',
                      }),
                    )
                    .map((f) => (
                      <option key={f.id} value={f.id}>
                        {[f.name, f.personnel, f.routeStructure, f.strength]
                          .filter(Boolean)
                          .join(' · ')}
                      </option>
                    ))}
                </select>

                {/* Auto-Tagged Summary Pills */}
                <div
                  data-testid="formation-autotag-pills"
                  className="flex flex-wrap gap-1 pt-0.5"
                >
                  {(metadata.formationTags ?? []).map((t) => (
                    <span
                      key={t}
                      className="rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-200 ring-1 ring-sky-400/35"
                    >
                      {t}
                    </span>
                  ))}
                  <span className="rounded bg-[#162C4E] px-1.5 py-0.5 text-[10px] font-bold text-slate-200">
                    {metadata.personnel}
                  </span>
                  <span className="rounded bg-[#162C4E] px-1.5 py-0.5 text-[10px] text-slate-300">
                    {metadata.routeStructure}
                  </span>
                  {formationDetails.strengthCall && (
                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                      {formationDetails.strengthCall}
                    </span>
                  )}
                  <span className="rounded bg-[#0F223D] px-1.5 py-0.5 text-[10px] text-slate-400">
                    {metadata.direction}
                  </span>
                </div>

                {/* Collapsible One-Off Overrides */}
                <button
                  id="btn-toggle-formation-overrides"
                  type="button"
                  aria-expanded={showFormationOverrides}
                  onClick={() => setShowFormationOverrides((v) => !v)}
                  className="flex w-full items-center gap-1 pt-1 text-[10px] font-semibold text-slate-400 hover:text-slate-200"
                >
                  {showFormationOverrides ? (
                    <ChevronDown className="h-3 w-3" />
                  ) : (
                    <ChevronRight className="h-3 w-3" />
                  )}
                  <span>Customize / Override Formation Tags</span>
                </button>

                {showFormationOverrides && (
                  <div className="space-y-2.5 border-t border-[#253D63]/70 pt-2.5">
                    <div>
                      <label
                        htmlFor="meta-formation"
                        className="mb-1 block text-[11px] font-semibold text-slate-300"
                      >
                        Formation Name
                      </label>
                      <input
                        id="meta-formation"
                        type="text"
                        value={metadata.formationName}
                        onChange={(e) => updateField('formationName', e.target.value)}
                        placeholder="e.g., 3x2 Spread"
                        className="w-full rounded-lg border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-red-500"
                      />
                    </div>

                    <TagChipsInput
                      id="meta-formation-tags"
                      label="Formation Tags"
                      labelClassName="text-sky-300"
                      chipClassName="border-sky-500/50 bg-sky-950/70 text-sky-200"
                      placeholder="Add tag (King, Bunch, Open...)"
                      tags={metadata.formationTags ?? []}
                      suggestions={filterOptions.formationTags}
                      onChange={(nextTags) => updateField('formationTags', nextTags)}
                      onPersistNewSuggestion={(tag) =>
                        addFilterOption('formationTags', tag)
                      }
                    />

                    <div className="grid grid-cols-2 gap-2.5">
                      <EditableSelectField
                        id="meta-personnel"
                        label="Personnel"
                        value={metadata.personnel}
                        options={filterOptions.personnel}
                        onChange={(val) => updateField('personnel', val)}
                        onAddOption={(val) => addFilterOption('personnel', val)}
                      />
                      <EditableSelectField
                        id="meta-direction"
                        label="Direction"
                        value={metadata.direction}
                        options={filterOptions.directions}
                        onChange={(val) => updateField('direction', val)}
                        onAddOption={(val) => addFilterOption('directions', val)}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <EditableSelectField
                        id="meta-structure"
                        label="Route Structure"
                        value={metadata.routeStructure}
                        options={filterOptions.routeStructures}
                        onChange={(val) => updateField('routeStructure', val)}
                        onAddOption={(val) => addFilterOption('routeStructures', val)}
                      />
                      <div>
                        <label
                          htmlFor="meta-formation-strength"
                          className="mb-1 block text-[11px] font-semibold text-amber-300"
                        >
                          Strength
                        </label>
                        <input
                          id="meta-formation-strength"
                          type="text"
                          value={formationDetails.strengthCall}
                          onChange={(e) =>
                            updateField('formationDetails', {
                              ...formationDetails,
                              strengthCall: e.target.value,
                            })
                          }
                          placeholder="e.g., Right / Field"
                          className="w-full rounded-lg border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-amber-400"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            <TagChipsInput
              id="meta-concept-tags"
              label="Concept Tags"
              labelClassName="text-indigo-300"
              chipClassName="border-indigo-500/50 bg-indigo-950/70 text-indigo-200"
              placeholder="Add tag (Stretch, Jet, Toss, Stick...)"
              tags={metadata.conceptTags ?? []}
              suggestions={filterOptions.conceptTags}
              onChange={(nextTags) => updateField('conceptTags', nextTags)}
              onPersistNewSuggestion={(tag) => addFilterOption('conceptTags', tag)}
            />

            {/* Category-Specific Selectors */}
            {isRun && (
              <>
                <EditableSelectField
                  id="meta-run-scheme"
                  label="Run Scheme Bucket"
                  labelClassName="text-amber-300"
                  borderClassName="border-amber-500/40"
                  focusClassName="focus:border-amber-400"
                  value={metadata.runScheme ?? filterOptions.runSchemes[0] ?? ''}
                  options={filterOptions.runSchemes}
                  onChange={(val) => updateField('runScheme', val)}
                  onAddOption={(val) => addFilterOption('runSchemes', val)}
                />

                <EditableSelectField
                  id="meta-run-option"
                  label="Run Option Concept"
                  labelClassName="text-teal-300"
                  borderClassName="border-teal-500/40"
                  focusClassName="focus:border-teal-400"
                  value={metadata.runOption ?? 'None (Base Run)'}
                  options={filterOptions.runOptions}
                  includeNoneRunOption
                  onChange={(val) => updateField('runOption', val)}
                  onAddOption={(val) => addFilterOption('runOptions', val)}
                />
              </>
            )}

            {isMotion && (
              <EditableSelectField
                id="meta-motion-type"
                label="Motion Type"
                labelClassName="text-violet-300"
                borderClassName="border-violet-500/40"
                focusClassName="focus:border-violet-400"
                value={metadata.motionType ?? filterOptions.motionTypes[0] ?? ''}
                options={filterOptions.motionTypes}
                onChange={(val) => updateField('motionType', val)}
                onAddOption={(val) => addFilterOption('motionTypes', val)}
              />
            )}

            {isProtection && (
              <EditableSelectField
                id="meta-protection"
                label="Protection Scheme"
                labelClassName="text-emerald-300"
                borderClassName="border-emerald-500/40"
                focusClassName="focus:border-emerald-400"
                value={metadata.protection}
                options={filterOptions.protections}
                onChange={(val) => updateField('protection', val)}
                onAddOption={(val) => addFilterOption('protections', val)}
              />
            )}

            {isPass && (
              <>
                <EditableSelectField
                  id="meta-tempo"
                  label="Pass Tempo"
                  value={
                    metadata.tempoBucket === 'Run'
                      ? (filterOptions.passTempos[0] ?? 'Quick')
                      : metadata.tempoBucket
                  }
                  options={filterOptions.passTempos}
                  onChange={(val) => updateField('tempoBucket', val)}
                  onAddOption={(val) => addFilterOption('passTempos', val)}
                />

                <EditableSelectField
                  id="meta-protection"
                  label="Protection Family"
                  value={metadata.protection}
                  options={filterOptions.protections}
                  onChange={(val) => updateField('protection', val)}
                  onAddOption={(val) => addFilterOption('protections', val)}
                />

                <EditableSelectField
                  id="meta-read-filter"
                  label="Read Filter"
                  value={metadata.readFilter}
                  options={filterOptions.readFilters}
                  onChange={(val) => updateField('readFilter', val)}
                  onAddOption={(val) => addFilterOption('readFilters', val)}
                />
              </>
            )}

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
                const resolvedLabel = resolveAssignmentRoleLabel(key, offense, label);
                return (
                  <div key={key} className="grid grid-cols-[64px_1fr] items-center gap-2">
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
    </>
  );
}
