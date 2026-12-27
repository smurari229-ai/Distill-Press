import { CopyButton } from './CopyButton';

const ANGLE_SCHEMA = `{
  "linkedin": "150-300 word post with opening hook, human tone, and question CTA",
  "twitter_thread": ["tweet 1 (scroll-stopper, <280 chars)", "tweet 2", "... 8-12 tweets"],
  "instagram_carousel": [
    { "headline": "Slide 1 hook", "body": "Short scannable body" }
  ],
  "short_video_script": "30-60s script with [visual cues in brackets]",
  "newsletter_blurb": "80-120 word personal blurb with one clear takeaway"
}`;

const DIRECT_SCHEMA = `{
  "twitter": {
    "thread": ["tweet 1 text", "tweet 2 text", "... up to 10 tweets"],
    "hashtags": ["#tag1", "#tag2"]
  },
  "linkedin": {
    "post_text": "full LinkedIn post (150-300 words, no hashtags in body)",
    "hook_line": "first line as standalone hook"
  },
  "instagram": {
    "carousel_slides": [
      { "slide_number": 1, "headline": "...", "body_text": "..." }
    ],
    "caption": "Instagram caption with emojis and CTA"
  },
  "newsletter": {
    "subject_line": "email subject",
    "preview_text": "1 sentence complementing subject",
    "body": "newsletter body (300-500 words)"
  }
}`;

export function RulesView() {
  return (
    <section className="max-w-[1160px] mx-auto px-5 sm:px-8 py-10 space-y-12">
      <div className="border-b border-rule pb-6">
        <h1 className="font-editorial text-3xl font-semibold tracking-tight text-ink">
          Editorial Rules & Output Schemas
        </h1>
        <p className="mt-2 text-sm text-ink-secondary max-w-[68ch] leading-relaxed">
          Distill Press enforces strict source fidelity, platform-native structure, and zero cross-platform sentence recycling across both repurposing workflows.
        </p>
      </div>

      {/* Global rules */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div>
          <h2 className="text-sm font-semibold text-ink">01. Source fidelity</h2>
          <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
            Every claim, statistic, name, and quote must originate from the pasted source text. Missing facts are omitted rather than invented.
          </p>
        </div>
        <div>
          <h2 className="text-sm font-semibold text-ink">02. Distinct voice per channel</h2>
          <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
            The author’s cadence and phrasing carry through, while sentences are never recycled verbatim between LinkedIn, X, Instagram, video, and email.
          </p>
        </div>
        <div>
          <h2 className="text-sm font-semibold text-ink">03. Automatic format checks</h2>
          <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
            Every output is audited immediately in the browser for exact word counts, 280-character tweet limits, hashtag rules, and script pacing.
          </p>
        </div>
      </div>

      {/* Angle-First Workflow */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start border-t border-rule pt-10">
        <div className="lg:col-span-5 space-y-4">
          <h2 className="font-editorial text-2xl font-semibold text-ink">
            Angle-First Workflow
          </h2>
          <p className="text-sm text-ink-secondary leading-relaxed">
            A deliberate two-step process: isolate 5 non-obvious, opinionated angles grounded in the source before generating any finished copy.
          </p>
          <ul className="space-y-2.5 text-sm text-ink-secondary pt-1">
            <li className="border-b border-rule pb-2">
              <strong className="text-ink font-medium">Step 1:</strong> 5 angles, max 15-word headline, 2–3 sentence core idea, and why it matters to your audience.
            </li>
            <li className="border-b border-rule pb-2">
              <strong className="text-ink font-medium">LinkedIn:</strong> 150–300 words, hook in line one, human tone, ending question CTA.
            </li>
            <li className="border-b border-rule pb-2">
              <strong className="text-ink font-medium">Twitter / X:</strong> 8–12 tweets, scroll-stopper opener, every tweet under 280 chars.
            </li>
            <li className="border-b border-rule pb-2">
              <strong className="text-ink font-medium">Instagram:</strong> 7–10 slides, slide 1 hook, final slide CTA.
            </li>
            <li className="border-b border-rule pb-2">
              <strong className="text-ink font-medium">Short Video:</strong> 30–60s fast-paced script with visual cues in <span className="font-mono text-xs">[brackets]</span>.
            </li>
            <li>
              <strong className="text-ink font-medium">Newsletter:</strong> 80–120 words, personal tone, single takeaway, transition to full piece.
            </li>
          </ul>
        </div>
        <div className="lg:col-span-7 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-ink-muted">Angle-First Step 2 JSON schema</span>
            <CopyButton text={ANGLE_SCHEMA} label="Copy schema" variant="subtle" />
          </div>
          <pre className="bg-[#141619] text-[#E6E8EC] font-mono text-xs leading-[1.65] p-5 rounded-lg overflow-x-auto">
            <code>{ANGLE_SCHEMA}</code>
          </pre>
        </div>
      </div>

      {/* Direct Engine Mode */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start border-t border-rule pt-10">
        <div className="lg:col-span-5 space-y-4">
          <h2 className="font-editorial text-2xl font-semibold text-ink">
            Direct Engine Mode
          </h2>
          <p className="text-sm text-ink-secondary leading-relaxed">
            One-shot strict JSON generation tailored to your chosen platforms, brand voice description, and target audience.
          </p>
          <ul className="space-y-2.5 text-sm text-ink-secondary pt-1">
            <li className="border-b border-rule pb-2">
              <strong className="text-ink font-medium">Twitter / X:</strong> Hook in every tweet, up to 10 tweets, max 280 chars, separate hashtags array.
            </li>
            <li className="border-b border-rule pb-2">
              <strong className="text-ink font-medium">LinkedIn:</strong> 150–300 words, standalone <span className="font-mono text-xs">hook_line</span>, zero hashtags in body.
            </li>
            <li className="border-b border-rule pb-2">
              <strong className="text-ink font-medium">Instagram:</strong> Numbered slides with visual hierarchy plus caption with emojis and CTA.
            </li>
            <li>
              <strong className="text-ink font-medium">Newsletter:</strong> Subject line, 1-sentence preview text, 300–500 word jargon-free body.
            </li>
          </ul>
        </div>
        <div className="lg:col-span-7 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-ink-muted">Direct Engine strict JSON schema</span>
            <CopyButton text={DIRECT_SCHEMA} label="Copy schema" variant="subtle" />
          </div>
          <pre className="bg-[#141619] text-[#E6E8EC] font-mono text-xs leading-[1.65] p-5 rounded-lg overflow-x-auto">
            <code>{DIRECT_SCHEMA}</code>
          </pre>
        </div>
      </div>
    </section>
  );
}
