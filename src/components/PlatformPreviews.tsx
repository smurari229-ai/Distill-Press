import { useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Grid, Layers } from 'lucide-react';
import {
  countWords,
  downloadJsonFile,
  estimateVideoSeconds,
  formatThreadForCopy,
  hasHashtags,
  parseVideoScriptSegments,
} from '../lib/validators';
import { CopyButton } from './CopyButton';

/* ---------------- LinkedIn Preview ---------------- */

interface LinkedInPreviewProps {
  postText: string;
  hookLine?: string;
}

export function LinkedInPreview({ postText, hookLine }: LinkedInPreviewProps) {
  const words = countWords(postText);
  const containsHashtag = hasHashtags(postText);
  const endsWithQuestion = postText.trim().endsWith('?');
  const inWordRange = words >= 150 && words <= 300;
  const paragraphs = postText.split(/\n{2,}/).filter((p) => p.trim().length > 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
          <span className={`font-mono tabular-nums ${inWordRange ? 'text-pass' : 'text-warn'}`}>
            {words} words
          </span>
          <span aria-hidden="true">·</span>
          <span>Target 150–300</span>
          <span aria-hidden="true">·</span>
          <span className={containsHashtag ? 'text-warn' : 'text-pass'}>
            {containsHashtag ? 'Contains hashtag' : 'No hashtags'}
          </span>
          <span aria-hidden="true">·</span>
          <span className={endsWithQuestion ? 'text-pass' : 'text-ink-muted'}>
            {endsWithQuestion ? 'Ends with question' : 'Review CTA'}
          </span>
        </div>
        <CopyButton text={postText} label="Copy post" />
      </div>

      {hookLine && (
        <div className="bg-surface-subtle rounded-lg px-4 py-3.5 border border-rule">
          <p className="text-xs font-medium text-ink-muted mb-1">Standalone opening hook</p>
          <p className="text-sm font-semibold text-ink leading-relaxed">{hookLine}</p>
        </div>
      )}

      <div className="bg-surface border border-rule rounded-lg p-6">
        <div className="max-w-[65ch] space-y-3.5 text-[15px] leading-[1.68] text-ink">
          {paragraphs.map((paragraph, index) => (
            <p key={index} className="whitespace-pre-line">
              {paragraph}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Twitter / X Thread Preview ---------------- */

interface TwitterThreadPreviewProps {
  thread: string[];
  hashtags?: string[];
}

export function TwitterThreadPreview({ thread, hashtags }: TwitterThreadPreviewProps) {
  const overLimitCount = thread.filter((t) => t.length > 280).length;
  const fullCopyText = formatThreadForCopy(thread, hashtags);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
          <span className="font-mono tabular-nums text-ink">{thread.length} tweets</span>
          <span aria-hidden="true">·</span>
          <span className={overLimitCount === 0 ? 'text-pass' : 'text-fail'}>
            {overLimitCount === 0
              ? 'All within 280 chars'
              : `${overLimitCount} over 280-char limit`}
          </span>
        </div>
        <CopyButton text={fullCopyText} label="Copy full thread" />
      </div>

      <div className="border border-rule rounded-lg bg-surface divide-y divide-rule">
        {thread.map((tweet, index) => {
          const len = tweet.length;
          const isOver = len > 280;
          const ratio = Math.min(100, Math.round((len / 280) * 100));
          return (
            <article key={index} className="p-4 sm:p-5">
              <div className="flex items-start justify-between gap-4 mb-2">
                <span className="font-mono tabular-nums text-xs font-medium text-ink-muted">
                  {String(index + 1).padStart(2, '0')} / {String(thread.length).padStart(2, '0')}
                  {index === 0 ? ' · Hook' : ''}
                </span>
                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`font-mono tabular-nums text-xs ${
                      isOver ? 'text-fail font-medium' : 'text-ink-muted'
                    }`}
                  >
                    {len} / 280
                  </span>
                  <CopyButton text={tweet} label="Copy" variant="subtle" className="px-2 py-1" />
                </div>
              </div>
              <p className="text-[15px] leading-[1.6] text-ink whitespace-pre-line max-w-[66ch]">
                {tweet}
              </p>
              <div className="mt-3 h-1 w-full bg-surface-subtle rounded-full overflow-hidden">
                <div
                  className={`h-full transition-transform duration-150 origin-left ${
                    isOver ? 'bg-fail' : len > 250 ? 'bg-warn' : 'bg-ink/25'
                  }`}
                  style={{ transform: `scaleX(${ratio / 100})` }}
                />
              </div>
            </article>
          );
        })}
      </div>

      {hashtags && hashtags.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-ink-secondary font-mono">
            {hashtags.join('  ')}
          </p>
          <CopyButton text={hashtags.join(' ')} label="Copy tags" variant="subtle" />
        </div>
      )}
    </div>
  );
}

/* ---------------- Instagram Carousel Preview ---------------- */

export interface NormalizedSlide {
  slideNumber: number;
  headline: string;
  body: string;
}

interface InstagramCarouselPreviewProps {
  slides: NormalizedSlide[];
  caption?: string;
}

export function InstagramCarouselPreview({ slides, caption }: InstagramCarouselPreviewProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [viewMode, setViewMode] = useState<'deck' | 'all'>('deck');

  const safeIndex = slides.length > 0 ? Math.min(activeIndex, slides.length - 1) : 0;
  const activeSlide = slides[safeIndex];

  const allSlidesText = slides
    .map((s) => `Slide ${s.slideNumber}: ${s.headline}\n${s.body}`)
    .concat(caption ? [`\nCaption:\n${caption}`] : [])
    .join('\n\n');

  const isFirst = safeIndex === 0;
  const isLast = safeIndex === slides.length - 1;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="font-mono tabular-nums text-xs text-ink">
            {slides.length} slides
          </span>
          <div className="inline-flex items-center p-0.5 bg-surface-subtle rounded-md border border-rule">
            <button
              type="button"
              onClick={() => setViewMode('deck')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'deck' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Deck</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('all')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'all' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Grid className="w-3.5 h-3.5" aria-hidden="true" />
              <span>All Slides</span>
            </button>
          </div>
        </div>
        <CopyButton text={allSlidesText} label="Copy slides" />
      </div>

      {viewMode === 'deck' && activeSlide ? (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
          {/* Interactive editorial slide canvas */}
          <div className="md:col-span-7 flex flex-col">
            <div
              className={`aspect-[4/5] max-h-[420px] w-full rounded-xl p-7 sm:p-8 flex flex-col justify-between border transition-colors duration-200 ${
                isFirst
                  ? 'bg-ink text-white border-ink'
                  : isLast
                    ? 'bg-accent text-white border-accent'
                    : 'bg-surface text-ink border-rule'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-mono tabular-nums opacity-75">
                <span>
                  {String(activeSlide.slideNumber).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
                </span>
                <span>{isFirst ? 'Opening Hook' : isLast ? 'Call to Action' : 'Insight'}</span>
              </div>

              <div className="my-auto py-6">
                <h3
                  className={`font-editorial font-semibold leading-[1.15] tracking-tight ${
                    isFirst || isLast ? 'text-2xl sm:text-[28px]' : 'text-xl sm:text-2xl'
                  }`}
                >
                  {activeSlide.headline}
                </h3>
                <p
                  className={`mt-4 text-sm sm:text-[15px] leading-[1.6] ${
                    isFirst || isLast ? 'text-white/85' : 'text-ink-secondary'
                  }`}
                >
                  {activeSlide.body}
                </p>
              </div>

              <div className="flex items-center justify-between text-xs opacity-65">
                <span>Distill Press Carousel</span>
                <span>{isLast ? 'Save & reply' : 'Swipe →'}</span>
              </div>
            </div>

            <div className="flex items-center justify-between mt-3">
              <button
                type="button"
                onClick={() => setActiveIndex((prev) => Math.max(0, prev - 1))}
                disabled={safeIndex === 0}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-surface border border-rule rounded-md text-ink hover:border-rule-strong disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Previous</span>
              </button>
              <span className="font-mono tabular-nums text-xs text-ink-muted">
                Slide {activeSlide.slideNumber} of {slides.length}
              </span>
              <button
                type="button"
                onClick={() => setActiveIndex((prev) => Math.min(slides.length - 1, prev + 1))}
                disabled={safeIndex === slides.length - 1}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-surface border border-rule rounded-md text-ink hover:border-rule-strong disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Slide index list */}
          <div className="md:col-span-5 border border-rule rounded-lg bg-surface divide-y divide-rule overflow-y-auto max-h-[468px]">
            {slides.map((slide, idx) => {
              const selected = idx === safeIndex;
              return (
                <button
                  key={slide.slideNumber}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`w-full text-left px-4 py-3 transition-colors duration-150 cursor-pointer ${
                    selected ? 'bg-accent-tint' : 'hover:bg-surface-subtle'
                  }`}
                >
                  <div className="flex items-baseline gap-2.5">
                    <span
                      className={`font-mono tabular-nums text-[11px] shrink-0 ${
                        selected ? 'text-accent font-semibold' : 'text-ink-muted'
                      }`}
                    >
                      {String(slide.slideNumber).padStart(2, '0')}
                    </span>
                    <p
                      className={`text-xs font-medium leading-snug line-clamp-2 ${
                        selected ? 'text-ink' : 'text-ink-secondary'
                      }`}
                    >
                      {slide.headline}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="border border-rule rounded-lg bg-surface divide-y divide-rule">
          {slides.map((slide) => (
            <div key={slide.slideNumber} className="p-4 sm:p-5 flex gap-4">
              <span className="font-mono tabular-nums text-xs text-ink-muted pt-0.5 shrink-0">
                {String(slide.slideNumber).padStart(2, '0')}
              </span>
              <div className="min-w-0 flex-1">
                <h4 className="font-editorial text-base font-semibold text-ink leading-snug">
                  {slide.headline}
                </h4>
                <p className="mt-1.5 text-sm text-ink-secondary leading-relaxed">
                  {slide.body}
                </p>
              </div>
              <CopyButton
                text={`${slide.headline}\n${slide.body}`}
                label="Copy"
                variant="subtle"
              />
            </div>
          ))}
        </div>
      )}

      {caption && (
        <div className="border border-rule rounded-lg bg-surface p-5">
          <div className="flex items-center justify-between gap-3 mb-2">
            <h4 className="text-xs font-semibold text-ink">Instagram caption</h4>
            <CopyButton text={caption} label="Copy caption" variant="subtle" />
          </div>
          <p className="text-sm leading-[1.65] text-ink-secondary whitespace-pre-line max-w-[68ch]">
            {caption}
          </p>
        </div>
      )}
    </div>
  );
}

/* ---------------- Short Video Script Preview ---------------- */

interface VideoScriptPreviewProps {
  script: string;
}

export function VideoScriptPreview({ script }: VideoScriptPreviewProps) {
  const stats = estimateVideoSeconds(script);
  const segments = parseVideoScriptSegments(script);
  const inRange = stats.estimatedSeconds >= 25 && stats.estimatedSeconds <= 70;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
          <span className={`font-mono tabular-nums ${inRange ? 'text-pass' : 'text-warn'}`}>
            ~{stats.estimatedSeconds}s read time
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{stats.spokenWords} spoken words</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{stats.cueCount} visual cues</span>
        </div>
        <CopyButton text={script} label="Copy script" />
      </div>

      <div className="border border-rule rounded-lg bg-surface divide-y divide-rule">
        {segments.map((segment, index) => (
          <div
            key={index}
            className={`px-5 py-3.5 ${
              segment.type === 'cue' ? 'bg-surface-subtle' : 'bg-surface'
            }`}
          >
            {segment.type === 'cue' ? (
              <p className="text-xs font-mono text-ink-secondary leading-relaxed">
                <span className="text-accent font-medium mr-2">Visual</span>
                {segment.text}
              </p>
            ) : (
              <p className="text-[15px] leading-[1.65] text-ink max-w-[66ch]">
                {segment.text}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Newsletter Preview ---------------- */

interface NewsletterPreviewProps {
  subjectLine?: string;
  previewText?: string;
  body: string;
  targetRange?: string;
  minWords?: number;
  maxWords?: number;
}

export function NewsletterPreview({
  subjectLine,
  previewText,
  body,
  targetRange = '80–120',
  minWords = 80,
  maxWords = 120,
}: NewsletterPreviewProps) {
  const words = countWords(body);
  const inRange = words >= minWords && words <= maxWords;
  const paragraphs = body.split(/\n{2,}/).filter((p) => p.trim().length > 0);
  const copyPayload = subjectLine
    ? `Subject: ${subjectLine}\n${previewText ? `Preview: ${previewText}\n` : ''}\n${body}`
    : body;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
          <span className={`font-mono tabular-nums ${inRange ? 'text-pass' : 'text-warn'}`}>
            {words} words
          </span>
          <span aria-hidden="true">·</span>
          <span>Target {targetRange} words</span>
        </div>
        <CopyButton text={copyPayload} label="Copy email" />
      </div>

      <div className="border border-rule rounded-lg bg-surface overflow-hidden">
        {(subjectLine || previewText) && (
          <div className="px-6 py-4 bg-surface-subtle border-b border-rule space-y-1.5">
            {subjectLine && (
              <div className="flex items-baseline gap-3 text-sm">
                <span className="text-xs font-medium text-ink-muted w-16 shrink-0">Subject</span>
                <span className="font-semibold text-ink">{subjectLine}</span>
              </div>
            )}
            {previewText && (
              <div className="flex items-baseline gap-3 text-sm">
                <span className="text-xs font-medium text-ink-muted w-16 shrink-0">Preview</span>
                <span className="text-ink-secondary">{previewText}</span>
              </div>
            )}
          </div>
        )}
        <div className="p-6 sm:p-7">
          <div className="max-w-[64ch] space-y-4 font-editorial text-[16px] leading-[1.72] text-ink">
            {paragraphs.map((paragraph, index) => (
              <p key={index} className="whitespace-pre-line">
                {paragraph}
              </p>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Strict JSON Inspector ---------------- */

interface JsonInspectorPanelProps {
  data: unknown;
  filename?: string;
}

export function JsonInspectorPanel({
  data,
  filename = 'distill-press-output.json',
}: JsonInspectorPanelProps) {
  const formatted = JSON.stringify(data, null, 2);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-mono text-ink-muted tabular-nums">
          {formatted.length.toLocaleString()} bytes · Strict JSON
        </span>
        <div className="flex items-center gap-2">
          <CopyButton text={formatted} label="Copy JSON" />
          <button
            type="button"
            onClick={() => downloadJsonFile(data, filename)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-surface text-ink-secondary hover:text-ink border border-rule hover:border-rule-strong rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download .json</span>
          </button>
        </div>
      </div>
      <pre className="bg-[#141619] text-[#E6E8EC] font-mono text-xs leading-[1.65] p-5 rounded-lg overflow-x-auto max-h-[540px]">
        <code>{formatted}</code>
      </pre>
    </div>
  );
}
