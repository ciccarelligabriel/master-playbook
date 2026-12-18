import { Check, ImagePlus, Palette, Plus, Shield, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { BrandProfile } from '../../types/playbook';
import { createBrandProfile } from '../../utils/installDeck';

interface BrandManagerModalProps {
  brands: BrandProfile[];
  activeBrandId: string;
  brandLogos: Record<string, string>;
  onClose: () => void;
  onSaveBrand: (
    profile: BrandProfile,
    options?: {
      logoFile?: Blob;
      logoFileName?: string;
      removeLogo?: boolean;
      setAsActive?: boolean;
    },
  ) => Promise<BrandProfile>;
  onDeleteBrand: (brandId: string) => Promise<void>;
  onSetActiveBrand: (brandId: string) => Promise<void>;
}

const HEX_COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;

export function BrandManagerModal({
  brands,
  activeBrandId,
  brandLogos,
  onClose,
  onSaveBrand,
  onDeleteBrand,
  onSetActiveBrand,
}: BrandManagerModalProps) {
  const [selectedId, setSelectedId] = useState<string>(
    activeBrandId || brands[0]?.id || '',
  );
  const [draft, setDraft] = useState<BrandProfile>(() => {
    const initial =
      brands.find((b) => b.id === activeBrandId) ?? brands[0] ?? createBrandProfile();
    return { ...initial };
  });
  const [pendingLogoFile, setPendingLogoFile] = useState<File | null>(null);
  const [pendingLogoPreviewUrl, setPendingLogoPreviewUrl] = useState<string | null>(null);
  const [removeLogoRequested, setRemoveLogoRequested] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    return () => {
      if (pendingLogoPreviewUrl) {
        URL.revokeObjectURL(pendingLogoPreviewUrl);
      }
    };
  }, [pendingLogoPreviewUrl]);

  const selectBrand = (brand: BrandProfile) => {
    if (pendingLogoPreviewUrl) {
      URL.revokeObjectURL(pendingLogoPreviewUrl);
    }
    setPendingLogoFile(null);
    setPendingLogoPreviewUrl(null);
    setRemoveLogoRequested(false);
    setSelectedId(brand.id);
    setDraft({ ...brand });
  };

  const handleCreateNewProfile = () => {
    const fresh = createBrandProfile(`Team ${brands.length + 1}`);
    if (pendingLogoPreviewUrl) {
      URL.revokeObjectURL(pendingLogoPreviewUrl);
    }
    setPendingLogoFile(null);
    setPendingLogoPreviewUrl(null);
    setRemoveLogoRequested(false);
    setSelectedId(fresh.id);
    setDraft(fresh);
  };

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (pendingLogoPreviewUrl) {
      URL.revokeObjectURL(pendingLogoPreviewUrl);
    }
    const preview = URL.createObjectURL(file);
    setPendingLogoFile(file);
    setPendingLogoPreviewUrl(preview);
    setRemoveLogoRequested(false);
  };

  const handleRemoveLogo = () => {
    if (pendingLogoPreviewUrl) {
      URL.revokeObjectURL(pendingLogoPreviewUrl);
    }
    setPendingLogoFile(null);
    setPendingLogoPreviewUrl(null);
    setRemoveLogoRequested(true);
    setDraft((prev) => ({ ...prev, logoFileName: undefined }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await onSaveBrand(draft, {
        logoFile: pendingLogoFile ?? undefined,
        logoFileName: pendingLogoFile?.name,
        removeLogo: removeLogoRequested,
      });
      if (pendingLogoPreviewUrl) {
        URL.revokeObjectURL(pendingLogoPreviewUrl);
      }
      setPendingLogoFile(null);
      setPendingLogoPreviewUrl(null);
      setRemoveLogoRequested(false);
      setSelectedId(saved.id);
      setDraft({ ...saved });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAndActivate = async () => {
    setSaving(true);
    try {
      const saved = await onSaveBrand(draft, {
        logoFile: pendingLogoFile ?? undefined,
        logoFileName: pendingLogoFile?.name,
        removeLogo: removeLogoRequested,
        setAsActive: true,
      });
      if (pendingLogoPreviewUrl) {
        URL.revokeObjectURL(pendingLogoPreviewUrl);
      }
      setPendingLogoFile(null);
      setPendingLogoPreviewUrl(null);
      setRemoveLogoRequested(false);
      setSelectedId(saved.id);
      setDraft({ ...saved });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    const existing = brands.find((b) => b.id === draft.id);
    if (!existing) {
      const fallback = brands[0];
      if (fallback) selectBrand(fallback);
      return;
    }
    if (brands.length <= 1) return;
    const remaining = brands.filter((b) => b.id !== existing.id);
    await onDeleteBrand(existing.id);
    if (remaining[0]) {
      selectBrand(remaining[0]);
    }
  };

  const isExistingBrand = brands.some((b) => b.id === draft.id);
  const isActive = activeBrandId === draft.id;
  const activePreviewLogo = removeLogoRequested
    ? undefined
    : (pendingLogoPreviewUrl ?? brandLogos[draft.id]);

  const safePrimary = HEX_COLOR_PATTERN.test(draft.primaryColor)
    ? draft.primaryColor
    : '#0F223D';
  const safeAccent = HEX_COLOR_PATTERN.test(draft.accentColor)
    ? draft.accentColor
    : '#B91C1C';
  const safeBg = HEX_COLOR_PATTERN.test(draft.slideBgColor)
    ? draft.slideBgColor
    : '#F3F4F6';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="brand-manager-title"
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#253D63] bg-[#0F223D] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#253D63] bg-[#0B172A] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#B91C1C] text-white">
              <Palette className="h-4 w-4" />
            </div>
            <div>
              <h2 id="brand-manager-title" className="text-base font-bold text-white">
                Team Brand Profiles Manager
              </h2>
              <p className="text-xs text-slate-400">
                Saved to <code className="font-mono text-slate-300">config.json</code> &amp;{' '}
                <code className="font-mono text-slate-300">/brands/</code>. Switching the active
                brand restyles all install slides.
              </p>
            </div>
          </div>
          <button
            id="btn-close-brand-manager"
            type="button"
            aria-label="Close Brand Profiles Manager"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 overflow-y-auto md:grid-cols-[270px_1fr]">
          {/* Left: Profile List */}
          <aside className="flex flex-col border-b border-[#253D63] bg-[#0B172A]/60 p-4 md:border-r md:border-b-0">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                Saved Profiles ({brands.length})
              </span>
              <button
                id="btn-new-brand-profile"
                type="button"
                onClick={handleCreateNewProfile}
                className="inline-flex items-center gap-1 rounded-md bg-[#B91C1C] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#991B1B]"
              >
                <Plus className="h-3 w-3" />
                <span>New Profile</span>
              </button>
            </div>

            <div className="space-y-2">
              {brands.map((brand) => {
                const selected = selectedId === brand.id;
                const active = activeBrandId === brand.id;
                const logoUrl = brandLogos[brand.id];
                return (
                  <div
                    key={brand.id}
                    className={`rounded-xl border p-2.5 transition ${
                      selected
                        ? 'border-[#B91C1C] bg-[#162C4E]'
                        : 'border-[#253D63] bg-[#0F223D]/70 hover:border-slate-500'
                    }`}
                  >
                    <button
                      id={`btn-select-brand-${brand.id}`}
                      type="button"
                      onClick={() => selectBrand(brand)}
                      className="flex w-full items-center gap-2.5 text-left"
                    >
                      <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/15"
                        style={{ backgroundColor: brand.primaryColor }}
                      >
                        {logoUrl ? (
                          <img
                            src={logoUrl}
                            alt={brand.name}
                            className="h-full w-full object-contain p-0.5"
                          />
                        ) : (
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-white/40"
                            style={{ backgroundColor: brand.accentColor }}
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-bold text-white">
                          {brand.name}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <span
                            className="h-2.5 w-2.5 rounded-xs border border-white/20"
                            style={{ backgroundColor: brand.primaryColor }}
                          />
                          <span
                            className="h-2.5 w-2.5 rounded-xs border border-white/20"
                            style={{ backgroundColor: brand.accentColor }}
                          />
                          <span
                            className="h-2.5 w-2.5 rounded-xs border border-white/20"
                            style={{ backgroundColor: brand.slideBgColor }}
                          />
                          {active && (
                            <span className="ml-auto rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300 uppercase">
                              Active
                            </span>
                          )}
                        </div>
                      </div>
                    </button>

                    {!active && (
                      <button
                        id={`btn-activate-brand-${brand.id}`}
                        type="button"
                        onClick={() => {
                          selectBrand(brand);
                          void onSetActiveBrand(brand.id);
                        }}
                        className="mt-2 flex w-full items-center justify-center gap-1 rounded-md border border-[#253D63] bg-[#0B172A] py-1 text-[11px] font-semibold text-slate-300 transition hover:border-emerald-500/60 hover:text-emerald-300"
                      >
                        <Check className="h-3 w-3" />
                        <span>Set Active</span>
                      </button>
                    )}
                  </div>
                );
              })}

              {!isExistingBrand && (
                <div className="rounded-xl border border-amber-500/50 bg-amber-500/10 p-2.5 text-xs text-amber-200">
                  Editing unsaved draft: <strong>{draft.name}</strong>
                </div>
              )}
            </div>
          </aside>

          {/* Right: Edit Form + Live Mini Preview */}
          <form onSubmit={handleSave} className="space-y-5 p-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_auto]">
              <div>
                <label
                  htmlFor="input-brand-name"
                  className="mb-1.5 block text-xs font-semibold text-slate-300"
                >
                  Team / Program Name
                </label>
                <input
                  id="input-brand-name"
                  type="text"
                  required
                  value={draft.name}
                  onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g., Barons Varsity"
                  className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-[#B91C1C]"
                />
              </div>

              <div className="flex items-end">
                {isActive ? (
                  <span className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 text-xs font-semibold text-emerald-300">
                    <Check className="h-3.5 w-3.5" />
                    Active Brand
                  </span>
                ) : (
                  <button
                    id="btn-set-active-selected-brand"
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveAndActivate()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#253D63] bg-[#162C4E] px-3 text-xs font-semibold text-white transition hover:border-emerald-400 hover:bg-[#1E3A64]"
                  >
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>{isExistingBrand ? 'Save & Set Active' : 'Create & Set Active'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Logo upload */}
            <div className="rounded-xl border border-[#253D63] bg-[#0B172A]/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div
                    className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/15"
                    style={{ backgroundColor: safePrimary }}
                  >
                    {activePreviewLogo ? (
                      <img
                        src={activePreviewLogo}
                        alt={`${draft.name} logo`}
                        className="h-full w-full object-contain p-1.5"
                      />
                    ) : (
                      <ImagePlus className="h-6 w-6 text-slate-400" />
                    )}
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-white">Team Crest / Logo</div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      PNG, JPG, WebP, or SVG stored inside{' '}
                      <code className="font-mono text-slate-300">/brands/</code>.
                    </p>
                    {draft.logoFileName && !removeLogoRequested && (
                      <p className="mt-1 font-mono text-[10px] text-emerald-300">
                        File: {draft.logoFileName}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <label
                    htmlFor="input-brand-logo-upload"
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#253D63] bg-[#162C4E] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1E3A64]"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload Logo</span>
                    <input
                      id="input-brand-logo-upload"
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      onChange={handleLogoFileChange}
                      className="sr-only"
                    />
                  </label>
                  {(activePreviewLogo || draft.logoFileName) && (
                    <button
                      id="btn-remove-brand-logo"
                      type="button"
                      onClick={handleRemoveLogo}
                      className="rounded-lg border border-[#253D63] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-red-500/60 hover:text-red-300"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Brand Colors */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[#253D63] bg-[#0B172A]/70 p-3">
                <label
                  htmlFor="input-brand-primary-hex"
                  className="mb-2 block text-xs font-semibold text-slate-300"
                >
                  Primary Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="input-brand-primary-color"
                    type="color"
                    aria-label="Primary color picker"
                    value={safePrimary}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, primaryColor: e.target.value.toUpperCase() }))
                    }
                    className="h-9 w-11 cursor-pointer rounded border border-[#253D63] bg-transparent p-0.5"
                  />
                  <input
                    id="input-brand-primary-hex"
                    type="text"
                    value={draft.primaryColor}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, primaryColor: e.target.value }))
                    }
                    className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 font-mono text-xs text-white uppercase outline-none focus:border-[#B91C1C]"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-[#253D63] bg-[#0B172A]/70 p-3">
                <label
                  htmlFor="input-brand-accent-hex"
                  className="mb-2 block text-xs font-semibold text-slate-300"
                >
                  Accent Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="input-brand-accent-color"
                    type="color"
                    aria-label="Accent color picker"
                    value={safeAccent}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, accentColor: e.target.value.toUpperCase() }))
                    }
                    className="h-9 w-11 cursor-pointer rounded border border-[#253D63] bg-transparent p-0.5"
                  />
                  <input
                    id="input-brand-accent-hex"
                    type="text"
                    value={draft.accentColor}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, accentColor: e.target.value }))
                    }
                    className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 font-mono text-xs text-white uppercase outline-none focus:border-[#B91C1C]"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-[#253D63] bg-[#0B172A]/70 p-3">
                <label
                  htmlFor="input-brand-bg-hex"
                  className="mb-2 block text-xs font-semibold text-slate-300"
                >
                  Slide Background
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="input-brand-bg-color"
                    type="color"
                    aria-label="Slide background color picker"
                    value={safeBg}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        slideBgColor: e.target.value.toUpperCase(),
                      }))
                    }
                    className="h-9 w-11 cursor-pointer rounded border border-[#253D63] bg-transparent p-0.5"
                  />
                  <input
                    id="input-brand-bg-hex"
                    type="text"
                    value={draft.slideBgColor}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, slideBgColor: e.target.value }))
                    }
                    className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 font-mono text-xs text-white uppercase outline-none focus:border-[#B91C1C]"
                  />
                </div>
              </div>
            </div>

            {/* Live Mini Brand Slide Preview */}
            <div>
              <div className="mb-1.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                Live Slide Theme Preview
              </div>
              <div
                className="overflow-hidden rounded-xl border border-[#253D63] shadow-inner"
                style={{ backgroundColor: safeBg }}
              >
                <div
                  className="flex items-center justify-between px-4 py-2.5"
                  style={{
                    backgroundColor: safePrimary,
                    borderBottom: `4px solid ${safeAccent}`,
                  }}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-7 w-7 items-center justify-center overflow-hidden rounded bg-white/10">
                      {activePreviewLogo ? (
                        <img
                          src={activePreviewLogo}
                          alt=""
                          className="h-full w-full object-contain p-0.5"
                        />
                      ) : (
                        <Shield className="h-4 w-4 text-white" />
                      )}
                    </div>
                    <div>
                      <div className="font-display text-sm leading-none font-bold tracking-wide text-white uppercase">
                        {draft.name || 'Team Name'}
                      </div>
                      <div className="text-[10px] text-white/75">
                        64 Stick · 3×2 Spread
                      </div>
                    </div>
                  </div>
                  <span
                    className="rounded px-2 py-0.5 text-[10px] font-bold text-white uppercase"
                    style={{ backgroundColor: safeAccent }}
                  >
                    Tier 1
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2.5 p-3">
                  <div className="col-span-2 flex h-16 items-center justify-center rounded-lg border border-slate-300 bg-white text-[11px] font-medium text-slate-500">
                    12-Man Play Diagram (White PNG)
                  </div>
                  <div
                    className="flex flex-col justify-between rounded-lg border bg-white p-2 text-[10px]"
                    style={{ borderColor: safePrimary }}
                  >
                    <span className="font-bold" style={{ color: safePrimary }}>
                      A.C.T.S. &amp; Prot
                    </span>
                    <span className="text-slate-600">Half-Slide</span>
                    <span
                      className="rounded px-1.5 py-0.5 text-center font-semibold text-white"
                      style={{ backgroundColor: safeAccent }}
                    >
                      Eye Fix
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#253D63] pt-4">
              <button
                id="btn-delete-brand-profile"
                type="button"
                disabled={!isExistingBrand || brands.length <= 1 || saving}
                onClick={() => void handleDelete()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#253D63] px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-red-500/60 hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete Profile</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  id="btn-cancel-brand-manager"
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-[#253D63] px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5 hover:text-white"
                >
                  Done
                </button>
                <button
                  id="btn-save-brand-profile"
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#B91C1C] px-4 py-2 text-xs font-semibold text-white shadow transition hover:bg-[#991B1B] disabled:opacity-60"
                >
                  {saving ? 'Saving...' : isExistingBrand ? 'Save Profile' : 'Create Profile'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
