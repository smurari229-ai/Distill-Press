import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { AuditSummary } from './components/AuditSummary';
import { LibraryView } from './components/LibraryView';
import {
  InstagramCarouselPreview,
  JsonInspectorPanel,
  LinkedInPreview,
  NewsletterPreview,
  TwitterThreadPreview,
  VideoScriptPreview,
} from './components/PlatformPreviews';
import { RulesView } from './components/RulesView';
import { TopBar } from './components/TopBar';
import {
  SAMPLE_AUDIENCE,
  SAMPLE_BRAND_VOICE,
  SAMPLE_SOURCE_CONTENT,
  VOICE_PRESETS,
} from './lib/samples';
import { auditAngleAssets, auditDirectOutput, countWords } from './lib/validators';
import type {
  AngleAssetsOutput,
  AngleTab,
  AppView,
  DirectEngineOutput,
  DirectPlatform,
  DirectTab,
  ExtractedAngle,
  SavedSession,
  WorkflowMode,
} from './types/repurpose';

const STORAGE_KEY = 'distill_press_library_v1';

const DIRECT_PLATFORM_OPTIONS: Array<{ id: DirectPlatform; label: string }> = [
  { id: 'twitter', label: 'Twitter / X' },
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'newsletter', label: 'Newsletter' },
];

const ANGLE_TABS: Array<{ id: AngleTab; label: string }> = [
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'twitter', label: 'Twitter / X' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'video', label: 'Video Script' },
  { id: 'newsletter', label: 'Newsletter' },
  { id: 'json', label: 'Raw JSON' },
];

function deriveTitle(source: string, fallback = 'Untitled source draft'): string {
  const firstMeaningfulLine = source
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.length > 8);
  if (!firstMeaningfulLine) return fallback;
  return firstMeaningfulLine.length > 72
    ? `${firstMeaningfulLine.slice(0, 69)}...`
    : firstMeaningfulLine;
}

function loadSavedSessions(): SavedSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedSession[]) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('studio');
  const [mode, setMode] = useState<WorkflowMode>('angle-first');

  // Shared source inputs
  const [sourceContent, setSourceContent] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [brandVoice, setBrandVoice] = useState('');

  // Angle-First state
  const [angles, setAngles] = useState<ExtractedAngle[]>([]);
  const [selectedAngleIndex, setSelectedAngleIndex] = useState<number | null>(null);
  const [angleAssets, setAngleAssets] = useState<AngleAssetsOutput | null>(null);
  const [angleTab, setAngleTab] = useState<AngleTab>('linkedin');

  // Direct Engine state
  const [directPlatforms, setDirectPlatforms] = useState<DirectPlatform[]>([
    'twitter',
    'linkedin',
    'instagram',
    'newsletter',
  ]);
  const [directOutput, setDirectOutput] = useState<DirectEngineOutput | null>(null);
  const [directTab, setDirectTab] = useState<DirectTab>('twitter');

  // Async & session state
  const [isExtractingAngles, setIsExtractingAngles] = useState(false);
  const [isGeneratingAssets, setIsGeneratingAssets] = useState(false);
  const [isGeneratingDirect, setIsGeneratingDirect] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<SavedSession[]>(() => loadSavedSessions());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions.slice(0, 40)));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [sessions]);

  const sourceWordCount = useMemo(() => countWords(sourceContent), [sourceContent]);

  const upsertSession = (session: SavedSession) => {
    setSessions((prev) => {
      const idx = prev.findIndex((item) => item.id === session.id);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = session;
        return updated;
      }
      return [session, ...prev].slice(0, 40);
    });
  };

  const handleResetBrief = () => {
    setSourceContent('');
    setTargetAudience('');
    setBrandVoice('');
    setAngles([]);
    setSelectedAngleIndex(null);
    setAngleAssets(null);
    setDirectOutput(null);
    setErrorMessage(null);
    setActiveSessionId(null);
    setActiveView('studio');
  };

  const handleLoadSample = () => {
    setSourceContent(SAMPLE_SOURCE_CONTENT);
    setTargetAudience(SAMPLE_AUDIENCE);
    setBrandVoice(SAMPLE_BRAND_VOICE);
    setErrorMessage(null);
  };

  const toggleDirectPlatform = (platform: DirectPlatform) => {
    setDirectPlatforms((prev) => {
      if (prev.includes(platform)) {
        if (prev.length === 1) return prev;
        return prev.filter((item) => item !== platform);
      }
      return [...prev, platform];
    });
  };

  const handleExtractAngles = async () => {
    setErrorMessage(null);
    if (sourceContent.trim().length < 60) {
      setErrorMessage('Paste at least a paragraph (60+ characters) of source content to extract angles.');
      return;
    }
    if (targetAudience.trim().length < 2) {
      setErrorMessage('Specify your target audience so each angle explains why it matters to them.');
      return;
    }

    setIsExtractingAngles(true);
    setAngleAssets(null);
    setSelectedAngleIndex(null);

    try {
      const response = await fetch('/api/repurpose/angles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceContent: sourceContent.trim(),
          targetAudience: targetAudience.trim(),
          brandVoice: brandVoice.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Could not extract angles. Please try again.');
      }
      const nextAngles = Array.isArray(data.angles) ? (data.angles as ExtractedAngle[]) : [];
      setAngles(nextAngles);
      setSelectedAngleIndex(nextAngles.length > 0 ? 0 : null);

      const sessionId = activeSessionId ?? `dp_${Date.now()}`;
      setActiveSessionId(sessionId);
      upsertSession({
        id: sessionId,
        createdAt: new Date().toISOString(),
        mode: 'angle-first',
        title: deriveTitle(sourceContent),
        sourceContent: sourceContent.trim(),
        targetAudience: targetAudience.trim(),
        brandVoice: brandVoice.trim(),
        angles: nextAngles,
        selectedAngleIndex: 0,
        angleAssets: null,
      });
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Network error extracting angles.');
    } finally {
      setIsExtractingAngles(false);
    }
  };

  const handleGenerateAngleAssets = async (overrideIndex?: number) => {
    const idx = overrideIndex ?? selectedAngleIndex;
    if (idx === null || !angles[idx]) {
      setErrorMessage('Select one of the 5 extracted angles first.');
      return;
    }
    setErrorMessage(null);
    setSelectedAngleIndex(idx);
    setIsGeneratingAssets(true);

    try {
      const chosen = angles[idx];
      const response = await fetch('/api/repurpose/angle-assets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceContent: sourceContent.trim(),
          targetAudience: targetAudience.trim(),
          brandVoice: brandVoice.trim(),
          angle: chosen,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Could not generate assets for this angle.');
      }
      const assets = data.assets as AngleAssetsOutput;
      setAngleAssets(assets);
      setAngleTab('linkedin');

      const sessionId = activeSessionId ?? `dp_${Date.now()}`;
      setActiveSessionId(sessionId);
      upsertSession({
        id: sessionId,
        createdAt: new Date().toISOString(),
        mode: 'angle-first',
        title: chosen.headline || deriveTitle(sourceContent),
        sourceContent: sourceContent.trim(),
        targetAudience: targetAudience.trim(),
        brandVoice: brandVoice.trim(),
        angles,
        selectedAngleIndex: idx,
        angleAssets: assets,
      });
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Network error generating assets.');
    } finally {
      setIsGeneratingAssets(false);
    }
  };

  const handleGenerateDirect = async () => {
    setErrorMessage(null);
    if (sourceContent.trim().length < 60) {
      setErrorMessage('Paste at least a paragraph (60+ characters) of source content first.');
      return;
    }
    if (targetAudience.trim().length < 2) {
      setErrorMessage('Specify your target audience before generating.');
      return;
    }
    if (brandVoice.trim().length < 2) {
      setErrorMessage('Describe the brand voice before generating in Direct Engine mode.');
      return;
    }

    setIsGeneratingDirect(true);
    try {
      const response = await fetch('/api/repurpose/direct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceContent: sourceContent.trim(),
          targetPlatforms: directPlatforms,
          brandVoice: brandVoice.trim(),
          targetAudience: targetAudience.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'Could not transform source content.');
      }
      const output = data.output as DirectEngineOutput;
      setDirectOutput(output);
      setDirectTab(directPlatforms[0] ?? 'json');

      const sessionId = `dp_${Date.now()}`;
      setActiveSessionId(sessionId);
      upsertSession({
        id: sessionId,
        createdAt: new Date().toISOString(),
        mode: 'direct',
        title: deriveTitle(sourceContent),
        sourceContent: sourceContent.trim(),
        targetAudience: targetAudience.trim(),
        brandVoice: brandVoice.trim(),
        directPlatforms: [...directPlatforms],
        directOutput: output,
      });
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Network error running repurposing engine.');
    } finally {
      setIsGeneratingDirect(false);
    }
  };

  const handleOpenSession = (session: SavedSession) => {
    setMode(session.mode);
    setSourceContent(session.sourceContent);
    setTargetAudience(session.targetAudience);
    setBrandVoice(session.brandVoice);
    setActiveSessionId(session.id);
    setErrorMessage(null);

    if (session.mode === 'angle-first') {
      setAngles(session.angles ?? []);
      setSelectedAngleIndex(session.selectedAngleIndex ?? null);
      setAngleAssets(session.angleAssets ?? null);
      setAngleTab('linkedin');
    } else {
      const platforms = session.directPlatforms ?? ['twitter', 'linkedin', 'instagram', 'newsletter'];
      setDirectPlatforms(platforms);
      setDirectOutput(session.directOutput ?? null);
      setDirectTab(platforms[0] ?? 'json');
    }
    setActiveView('studio');
  };

  const handleDeleteSession = (id: string) => {
    setSessions((prev) => prev.filter((item) => item.id !== id));
    if (activeSessionId === id) {
      setActiveSessionId(null);
    }
  };

  const angleAuditChecks = useMemo(
    () => (angleAssets ? auditAngleAssets(angleAssets) : []),
    [angleAssets]
  );

  const directAuditChecks = useMemo(
    () => (directOutput ? auditDirectOutput(directOutput, directPlatforms) : []),
    [directOutput, directPlatforms]
  );

  const activeJsonPayload = useMemo(() => {
    if (mode === 'angle-first') {
      if (angleAssets) return angleAssets;
      if (angles.length > 0) return { angles };
      return null;
    }
    return directOutput;
  }, [mode, angleAssets, angles, directOutput]);

  const activeDirectTabs = useMemo<Array<{ id: DirectTab; label: string }>>(() => {
    const selected = DIRECT_PLATFORM_OPTIONS.filter((opt) =>
      directPlatforms.includes(opt.id)
    ).map((opt) => ({ id: opt.id as DirectTab, label: opt.label }));
    return [...selected, { id: 'json', label: 'Raw JSON' }];
  }, [directPlatforms]);

  const isBusy = isExtractingAngles || isGeneratingAssets || isGeneratingDirect;

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <TopBar
        activeView={activeView}
        onNavigate={setActiveView}
        onNewBrief={handleResetBrief}
      />

      <main className="flex-1">
        {activeView === 'studio' && (
          <section className="max-w-[1440px] mx-auto px-5 sm:px-8 py-8 space-y-6">
            {/* Compact Studio Heading & Mode Switcher */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-rule">
              <div className="max-w-2xl">
                <h1 className="font-editorial text-2xl sm:text-[32px] font-semibold tracking-tight leading-[1.15] text-ink">
                  Turn one source piece into platform-native copy.
                </h1>
                <p className="mt-2 text-sm text-ink-secondary">
                  {mode === 'angle-first'
                    ? 'Extract 5 sharp, source-grounded angles first — then expand your chosen angle across five channels.'
                    : 'Transform source text straight into a strict JSON bundle matched to your target platforms and voice.'}
                </p>
              </div>

              <div
                role="tablist"
                aria-label="Workflow mode"
                className="inline-flex items-center p-1 bg-surface-subtle rounded-lg border border-rule self-start lg:self-auto shrink-0"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'angle-first'}
                  onClick={() => {
                    setMode('angle-first');
                    setErrorMessage(null);
                  }}
                  className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                    mode === 'angle-first'
                      ? 'bg-surface text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Angle-First Workflow
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'direct'}
                  onClick={() => {
                    setMode('direct');
                    setErrorMessage(null);
                  }}
                  className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                    mode === 'direct'
                      ? 'bg-surface text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Direct Engine
                </button>
              </div>
            </div>

            {/* Primary 2-Column Editorial Workbench */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
              {/* LEFT COLUMN: Source Desk */}
              <div className="lg:col-span-5 bg-surface border border-rule rounded-xl p-5 sm:p-6 space-y-5 lg:sticky lg:top-24">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-sm font-semibold text-ink">Source brief</h2>
                  <div className="flex items-center gap-3 text-xs">
                    <button
                      type="button"
                      onClick={handleLoadSample}
                      className="font-medium text-accent hover:text-accent-hover hover:underline cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Load sample draft
                    </button>
                    {sourceContent && (
                      <>
                        <span className="text-rule-strong" aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() => setSourceContent('')}
                          className="text-ink-muted hover:text-ink cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Clear
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Source Content */}
                <div>
                  <div className="flex items-baseline justify-between mb-1.5">
                    <label
                      htmlFor="source-content"
                      className="text-xs font-medium text-ink-secondary"
                    >
                      Long-form transcript, blog post, or notes
                    </label>
                    <span className="font-mono tabular-nums text-[11px] text-ink-muted">
                      {sourceWordCount} words · {sourceContent.length.toLocaleString()} chars
                    </span>
                  </div>
                  <textarea
                    id="source-content"
                    value={sourceContent}
                    onChange={(e) => setSourceContent(e.target.value)}
                    placeholder="Paste your podcast transcript, essay, blog post, or interview notes here..."
                    rows={10}
                    className="w-full px-3.5 py-3 text-sm leading-[1.6] bg-canvas/50 border border-rule rounded-lg text-ink placeholder:text-ink-muted resize-y focus:bg-surface focus:border-accent focus:outline-none transition-colors"
                  />
                </div>

                {/* Target Audience */}
                <div>
                  <label
                    htmlFor="target-audience"
                    className="block text-xs font-medium text-ink-secondary mb-1.5"
                  >
                    Target audience
                  </label>
                  <input
                    id="target-audience"
                    type="text"
                    value={targetAudience}
                    onChange={(e) => setTargetAudience(e.target.value)}
                    placeholder="e.g., B2B product leads, seed-stage founders, independent writers"
                    className="w-full px-3.5 py-2.5 text-sm bg-canvas/50 border border-rule rounded-lg text-ink placeholder:text-ink-muted focus:bg-surface focus:border-accent focus:outline-none transition-colors"
                  />
                </div>

                {/* Brand Voice */}
                <div>
                  <label
                    htmlFor="brand-voice"
                    className="block text-xs font-medium text-ink-secondary mb-1.5"
                  >
                    Brand voice {mode === 'angle-first' ? '(optional note)' : '(required)'}
                  </label>
                  <textarea
                    id="brand-voice"
                    value={brandVoice}
                    onChange={(e) => setBrandVoice(e.target.value)}
                    rows={2}
                    placeholder="Describe tone, pacing, and phrasing preferences..."
                    className="w-full px-3.5 py-2.5 text-sm bg-canvas/50 border border-rule rounded-lg text-ink placeholder:text-ink-muted resize-none focus:bg-surface focus:border-accent focus:outline-none transition-colors"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {VOICE_PRESETS.map((preset) => {
                      const shortLabel = preset.split('—')[0].trim();
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setBrandVoice(preset)}
                          className="px-2.5 py-1 text-[11px] font-medium text-ink-secondary bg-surface-subtle hover:bg-rule/60 hover:text-ink rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Direct Engine Platform Selector */}
                {mode === 'direct' && (
                  <div>
                    <p className="text-xs font-medium text-ink-secondary mb-2">
                      Target platforms
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {DIRECT_PLATFORM_OPTIONS.map((platform) => {
                        const checked = directPlatforms.includes(platform.id);
                        return (
                          <button
                            key={platform.id}
                            type="button"
                            onClick={() => toggleDirectPlatform(platform.id)}
                            aria-pressed={checked}
                            className={`flex items-center justify-between px-3 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                              checked
                                ? 'bg-accent-tint border-accent text-ink'
                                : 'bg-surface border-rule text-ink-secondary hover:border-rule-strong'
                            }`}
                          >
                            <span>{platform.label}</span>
                            <span
                              className={`w-4 h-4 rounded-sm flex items-center justify-center border ${
                                checked
                                  ? 'bg-accent border-accent text-white'
                                  : 'border-rule-strong bg-surface'
                              }`}
                            >
                              {checked && <Check className="w-3 h-3" aria-hidden="true" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Primary Action */}
                <div className="pt-1">
                  {mode === 'angle-first' ? (
                    <button
                      type="button"
                      onClick={handleExtractAngles}
                      disabled={isBusy}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-accent rounded-lg hover:bg-accent-hover disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      {isExtractingAngles ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          <span>Extracting 5 angles...</span>
                        </>
                      ) : (
                        <>
                          <span>{angles.length > 0 ? 'Re-extract 5 Angles' : 'Extract 5 Angles'}</span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleGenerateDirect}
                      disabled={isBusy}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-accent rounded-lg hover:bg-accent-hover disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      {isGeneratingDirect ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          <span>Generating JSON assets...</span>
                        </>
                      ) : (
                        <>
                          <span>Generate Assets</span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </>
                      )}
                    </button>
                  )}
                  <p className="mt-2.5 text-[11px] text-ink-muted leading-relaxed">
                    Strict source fidelity enabled. Every fact, number, and name stays grounded in your pasted content.
                  </p>
                </div>
              </div>

              {/* RIGHT COLUMN: Output Desk */}
              <div className="lg:col-span-7 space-y-5 min-w-0">
                {errorMessage && (
                  <div
                    role="alert"
                    className="flex items-start gap-3 p-4 rounded-lg bg-fail-tint border border-fail/30 text-sm text-fail"
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <p className="leading-snug">{errorMessage}</p>
                  </div>
                )}

                {/* ============ ANGLE-FIRST OUTPUT ============ */}
                {mode === 'angle-first' && (
                  <>
                    {/* Loading Skeleton for Step 1 */}
                    {isExtractingAngles && (
                      <div className="bg-surface border border-rule rounded-xl p-6 space-y-5">
                        <div className="flex items-center justify-between">
                          <div className="h-4 w-44 bg-surface-subtle rounded animate-pulse" />
                          <div className="h-3 w-20 bg-surface-subtle rounded animate-pulse" />
                        </div>
                        <div className="divide-y divide-rule">
                          {[0, 1, 2, 3, 4].map((idx) => (
                            <div key={idx} className="py-4 space-y-2.5">
                              <div className="h-5 w-4/5 bg-surface-subtle rounded animate-pulse" />
                              <div className="h-3.5 w-full bg-surface-subtle rounded animate-pulse" />
                              <div className="h-3.5 w-2/3 bg-surface-subtle rounded animate-pulse" />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Empty State */}
                    {!isExtractingAngles && angles.length === 0 && !angleAssets && (
                      <div className="bg-surface border border-rule rounded-xl p-8 sm:p-10 space-y-6">
                        <div className="space-y-2 max-w-lg">
                          <p className="text-xs font-medium text-ink-muted">
                            Two-step editorial workflow
                          </p>
                          <h2 className="font-editorial text-2xl font-semibold text-ink leading-snug">
                            Isolate the sharpest angle before writing a single post.
                          </h2>
                          <p className="text-sm text-ink-secondary leading-relaxed">
                            Paste a transcript, article, or podcast notes on the left and enter your target audience. We’ll surface 5 distinct angles grounded strictly in your text—never summarizing or inventing facts.
                          </p>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-5 border-t border-rule text-xs text-ink-secondary">
                          <div className="space-y-1">
                            <p className="font-semibold text-ink">Step 1 · Extract 5 Angles</p>
                            <p className="leading-relaxed">
                              Punchy headline (max 15 words), 2–3 sentence core idea, and why it matters to your audience.
                            </p>
                          </div>
                          <div className="space-y-1">
                            <p className="font-semibold text-ink">Step 2 · Generate 5 Assets</p>
                            <p className="leading-relaxed">
                              LinkedIn post, X thread, Instagram carousel, 30–60s video script, newsletter blurb, and raw JSON.
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleLoadSample}
                          className="text-xs font-medium text-accent hover:text-accent-hover hover:underline cursor-pointer"
                        >
                          Try it with the sample podcast transcript →
                        </button>
                      </div>
                    )}

                    {/* Step 1: Angle Selection List */}
                    {!isExtractingAngles && angles.length > 0 && !angleAssets && (
                      <div className="bg-surface border border-rule rounded-xl overflow-hidden">
                        <div className="px-5 sm:px-6 py-4 border-b border-rule flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <h2 className="text-sm font-semibold text-ink">
                              Step 1 · Pick one angle to expand
                            </h2>
                            <p className="text-xs text-ink-muted mt-0.5">
                              5 distinct, non-obvious ideas grounded strictly in your source.
                            </p>
                          </div>
                          <span className="font-mono tabular-nums text-xs text-ink-muted">
                            {angles.length} angles
                          </span>
                        </div>

                        <div className="divide-y divide-rule">
                          {angles.map((angle, index) => {
                            const selected = selectedAngleIndex === index;
                            return (
                              <div
                                key={index}
                                onClick={() => setSelectedAngleIndex(index)}
                                role="button"
                                tabIndex={0}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    setSelectedAngleIndex(index);
                                  }
                                }}
                                className={`px-5 sm:px-6 py-5 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-inset ${
                                  selected ? 'bg-accent-tint/70' : 'hover:bg-surface-subtle/60'
                                }`}
                              >
                                <div className="flex items-start gap-4">
                                  <span
                                    className={`font-mono tabular-nums text-xs font-semibold pt-1 shrink-0 ${
                                      selected ? 'text-accent' : 'text-ink-muted'
                                    }`}
                                  >
                                    {String(index + 1).padStart(2, '0')}.
                                  </span>
                                  <div className="min-w-0 flex-1 space-y-2">
                                    <div className="flex items-start justify-between gap-3">
                                      <h3 className="font-editorial text-lg font-semibold text-ink leading-[1.28]">
                                        {angle.headline}
                                      </h3>
                                      <span
                                        className={`w-4 h-4 rounded-full border shrink-0 mt-1 flex items-center justify-center ${
                                          selected
                                            ? 'border-accent bg-accent text-white'
                                            : 'border-rule-strong bg-surface'
                                        }`}
                                        aria-hidden="true"
                                      >
                                        {selected && <Check className="w-2.5 h-2.5" />}
                                      </span>
                                    </div>
                                    <p className="text-sm leading-[1.6] text-ink-secondary max-w-[66ch]">
                                      {angle.core_idea}
                                    </p>
                                    <p className="text-xs leading-relaxed text-ink-muted pt-0.5">
                                      <span className="font-medium text-ink-secondary">Why it matters</span>
                                      <span aria-hidden="true"> · </span>
                                      {angle.why_it_matters}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <div className="px-5 sm:px-6 py-4 bg-surface-subtle border-t border-rule flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <span className="text-xs text-ink-secondary truncate">
                            {selectedAngleIndex !== null
                              ? `Selected: Angle ${String(selectedAngleIndex + 1).padStart(2, '0')}`
                              : 'Select an angle above'}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleGenerateAngleAssets()}
                            disabled={selectedAngleIndex === null || isGeneratingAssets}
                            className="inline-flex items-center justify-center gap-2 px-5 py-2 text-xs sm:text-sm font-medium bg-accent text-white rounded-md hover:bg-accent-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            {isGeneratingAssets ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                                <span>Generating 5 assets...</span>
                              </>
                            ) : (
                              <>
                                <span>Generate 5 Assets</span>
                                <ArrowRight className="w-4 h-4" aria-hidden="true" />
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Loading Skeleton for Step 2 */}
                    {isGeneratingAssets && angleAssets && (
                      <div className="bg-surface border border-rule rounded-xl p-6 flex items-center gap-3 text-sm text-ink-secondary">
                        <Loader2 className="w-4 h-4 animate-spin text-accent" aria-hidden="true" />
                        <span>Regenerating platform assets for the selected angle...</span>
                      </div>
                    )}

                    {/* Step 2: Generated Platform Assets */}
                    {angleAssets && !isExtractingAngles && (
                      <div className="bg-surface border border-rule rounded-xl overflow-hidden">
                        {/* Selected Angle Context Strip */}
                        <div className="px-5 sm:px-6 py-4 bg-surface-subtle border-b border-rule flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-[11px] font-medium text-ink-muted">
                              Step 2 · Generated from Angle {selectedAngleIndex !== null ? String(selectedAngleIndex + 1).padStart(2, '0') : '01'}
                            </p>
                            <h2 className="font-editorial text-base sm:text-lg font-semibold text-ink truncate">
                              {selectedAngleIndex !== null && angles[selectedAngleIndex]
                                ? angles[selectedAngleIndex].headline
                                : 'Selected angle assets'}
                            </h2>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setAngleAssets(null)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-surface border border-rule rounded-md text-ink-secondary hover:text-ink hover:border-rule-strong transition-colors cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Change angle</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleGenerateAngleAssets()}
                              disabled={isGeneratingAssets}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-surface border border-rule rounded-md text-ink-secondary hover:text-ink hover:border-rule-strong disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Regenerate</span>
                            </button>
                          </div>
                        </div>

                        {/* Platform Tabs */}
                        <div
                          role="tablist"
                          aria-label="Generated platforms"
                          className="px-5 sm:px-6 border-b border-rule flex items-center gap-5 overflow-x-auto"
                        >
                          {ANGLE_TABS.map((tab) => {
                            const active = angleTab === tab.id;
                            return (
                              <button
                                key={tab.id}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                onClick={() => setAngleTab(tab.id)}
                                className={`py-3 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                                  active
                                    ? 'text-ink border-accent'
                                    : 'text-ink-muted border-transparent hover:text-ink'
                                }`}
                              >
                                {tab.label}
                              </button>
                            );
                          })}
                        </div>

                        {/* Tab Content */}
                        <div className="p-5 sm:p-6">
                          {angleTab === 'linkedin' && (
                            <LinkedInPreview postText={angleAssets.linkedin} />
                          )}
                          {angleTab === 'twitter' && (
                            <TwitterThreadPreview thread={angleAssets.twitter_thread} />
                          )}
                          {angleTab === 'instagram' && (
                            <InstagramCarouselPreview
                              slides={angleAssets.instagram_carousel.map((slide, idx) => ({
                                slideNumber: idx + 1,
                                headline: slide.headline,
                                body: slide.body,
                              }))}
                            />
                          )}
                          {angleTab === 'video' && (
                            <VideoScriptPreview script={angleAssets.short_video_script} />
                          )}
                          {angleTab === 'newsletter' && (
                            <NewsletterPreview
                              body={angleAssets.newsletter_blurb}
                              targetRange="80–120"
                              minWords={80}
                              maxWords={120}
                            />
                          )}
                          {angleTab === 'json' && (
                            <JsonInspectorPanel
                              data={angleAssets}
                              filename="distill-press-angle-assets.json"
                            />
                          )}

                          <AuditSummary checks={angleAuditChecks} />
                        </div>
                      </div>
                    )}
                  </>
                )}

                {/* ============ DIRECT ENGINE OUTPUT ============ */}
                {mode === 'direct' && (
                  <>
                    {isGeneratingDirect && (
                      <div className="bg-surface border border-rule rounded-xl p-6 space-y-4">
                        <div className="flex items-center gap-2.5 text-sm text-ink-secondary">
                          <Loader2 className="w-4 h-4 animate-spin text-accent" aria-hidden="true" />
                          <span>Generating strict JSON for {directPlatforms.length} selected platforms...</span>
                        </div>
                        <div className="space-y-3 pt-2">
                          <div className="h-4 w-3/5 bg-surface-subtle rounded animate-pulse" />
                          <div className="h-24 w-full bg-surface-subtle rounded animate-pulse" />
                          <div className="h-16 w-full bg-surface-subtle rounded animate-pulse" />
                        </div>
                      </div>
                    )}

                    {!isGeneratingDirect && !directOutput && (
                      <div className="bg-surface border border-rule rounded-xl p-8 sm:p-10 space-y-5">
                        <div className="space-y-2 max-w-lg">
                          <p className="text-xs font-medium text-ink-muted">
                            One-shot strict JSON engine
                          </p>
                          <h2 className="font-editorial text-2xl font-semibold text-ink leading-snug">
                            Transform one draft straight into ready-to-publish JSON.
                          </h2>
                          <p className="text-sm text-ink-secondary leading-relaxed">
                            Select your target platforms, describe your brand voice, and define your audience. The engine outputs platform-optimized copy matching the strict JSON schema with zero invented facts.
                          </p>
                        </div>
                        <div className="pt-4 border-t border-rule grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                          <div>
                            <p className="font-semibold text-ink">Twitter / X</p>
                            <p className="text-ink-muted mt-1">Up to 10 tweets + tags</p>
                          </div>
                          <div>
                            <p className="font-semibold text-ink">LinkedIn</p>
                            <p className="text-ink-muted mt-1">150–300w + hook line</p>
                          </div>
                          <div>
                            <p className="font-semibold text-ink">Instagram</p>
                            <p className="text-ink-muted mt-1">Carousel + caption</p>
                          </div>
                          <div>
                            <p className="font-semibold text-ink">Newsletter</p>
                            <p className="text-ink-muted mt-1">300–500w + subject</p>
                          </div>
                        </div>
                      </div>
                    )}

                    {!isGeneratingDirect && directOutput && (
                      <div className="bg-surface border border-rule rounded-xl overflow-hidden">
                        <div className="px-5 sm:px-6 py-4 bg-surface-subtle border-b border-rule flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-[11px] font-medium text-ink-muted">
                              Direct Engine · {directPlatforms.length} platforms generated
                            </p>
                            <h2 className="font-editorial text-base sm:text-lg font-semibold text-ink">
                              Repurposed asset bundle
                            </h2>
                          </div>
                          <button
                            type="button"
                            onClick={handleGenerateDirect}
                            disabled={isGeneratingDirect}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-surface border border-rule rounded-md text-ink-secondary hover:text-ink hover:border-rule-strong transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Regenerate</span>
                          </button>
                        </div>

                        <div
                          role="tablist"
                          aria-label="Direct engine platforms"
                          className="px-5 sm:px-6 border-b border-rule flex items-center gap-5 overflow-x-auto"
                        >
                          {activeDirectTabs.map((tab) => {
                            const active = directTab === tab.id;
                            return (
                              <button
                                key={tab.id}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                onClick={() => setDirectTab(tab.id)}
                                className={`py-3 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                                  active
                                    ? 'text-ink border-accent'
                                    : 'text-ink-muted border-transparent hover:text-ink'
                                }`}
                              >
                                {tab.label}
                              </button>
                            );
                          })}
                        </div>

                        <div className="p-5 sm:p-6">
                          {directTab === 'twitter' && directOutput.twitter && (
                            <TwitterThreadPreview
                              thread={directOutput.twitter.thread}
                              hashtags={directOutput.twitter.hashtags}
                            />
                          )}
                          {directTab === 'linkedin' && directOutput.linkedin && (
                            <LinkedInPreview
                              postText={directOutput.linkedin.post_text}
                              hookLine={directOutput.linkedin.hook_line}
                            />
                          )}
                          {directTab === 'instagram' && directOutput.instagram && (
                            <InstagramCarouselPreview
                              slides={directOutput.instagram.carousel_slides.map((s) => ({
                                slideNumber: s.slide_number,
                                headline: s.headline,
                                body: s.body_text,
                              }))}
                              caption={directOutput.instagram.caption}
                            />
                          )}
                          {directTab === 'newsletter' && directOutput.newsletter && (
                            <NewsletterPreview
                              subjectLine={directOutput.newsletter.subject_line}
                              previewText={directOutput.newsletter.preview_text}
                              body={directOutput.newsletter.body}
                              targetRange="300–500"
                              minWords={300}
                              maxWords={500}
                            />
                          )}
                          {directTab === 'json' && (
                            <JsonInspectorPanel
                              data={directOutput}
                              filename="distill-press-direct-output.json"
                            />
                          )}

                          <AuditSummary checks={directAuditChecks} />
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </section>
        )}

        {activeView === 'library' && (
          <LibraryView
            sessions={sessions}
            onOpenSession={handleOpenSession}
            onDeleteSession={handleDeleteSession}
            onGoToStudio={() => setActiveView('studio')}
          />
        )}

        {activeView === 'rules' && <RulesView />}

        {activeView === 'json' && (
          <section className="max-w-[1160px] mx-auto px-5 sm:px-8 py-10 space-y-6">
            <div className="border-b border-rule pb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-editorial text-3xl font-semibold tracking-tight text-ink">
                  Strict JSON Inspector
                </h1>
                <p className="mt-2 text-sm text-ink-secondary">
                  Inspect, copy, or download the exact structured payload returned for your active Studio run.
                </p>
              </div>
              <span className="text-xs font-mono text-ink-muted">
                {mode === 'angle-first' ? 'Angle-First schema' : 'Direct Engine schema'}
              </span>
            </div>

            {activeJsonPayload ? (
              <div className="bg-surface border border-rule rounded-xl p-6 space-y-6">
                <JsonInspectorPanel
                  data={activeJsonPayload}
                  filename={
                    mode === 'angle-first'
                      ? 'distill-press-angle-assets.json'
                      : 'distill-press-direct-output.json'
                  }
                />
                {mode === 'angle-first' && angleAuditChecks.length > 0 && (
                  <AuditSummary checks={angleAuditChecks} />
                )}
                {mode === 'direct' && directAuditChecks.length > 0 && (
                  <AuditSummary checks={directAuditChecks} />
                )}
              </div>
            ) : (
              <div className="bg-surface border border-rule rounded-xl p-10 text-center max-w-xl mx-auto">
                <h2 className="font-editorial text-xl font-semibold text-ink">
                  No active JSON output yet
                </h2>
                <p className="mt-2 text-sm text-ink-secondary">
                  Run either workflow in the Studio to inspect the strict JSON payload and automated format checks here.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveView('studio')}
                  className="mt-6 px-5 py-2.5 text-sm font-medium bg-accent text-white rounded-md hover:bg-accent-hover transition-colors cursor-pointer"
                >
                  Open Studio
                </button>
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="border-t border-rule bg-surface mt-12">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-ink-muted">
          <span>Distill Press · Source-grounded content repurposing</span>
          <button
            type="button"
            onClick={() => setActiveView('rules')}
            className="hover:text-ink transition-colors self-start sm:self-auto cursor-pointer"
          >
            Editorial rules & JSON schemas
          </button>
        </div>
      </footer>
    </div>
  );
}
