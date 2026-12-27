import type {
  AngleAssetsOutput,
  DirectEngineOutput,
  DirectPlatform,
  RuleCheck,
} from '../types/repurpose';

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function hasHashtags(text: string): boolean {
  return /(^|\s)#[a-zA-Z][a-zA-Z0-9_]*/.test(text);
}

export function stripVisualCues(script: string): string {
  return script.replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function estimateVideoSeconds(script: string): {
  spokenWords: number;
  estimatedSeconds: number;
  cueCount: number;
} {
  const cueMatches = script.match(/\[[^\]]+\]/g);
  const cueCount = cueMatches ? cueMatches.length : 0;
  const spokenText = stripVisualCues(script);
  const spokenWords = countWords(spokenText);
  // Energetic short-form speaking pace ~155 words/minute (~2.58 words/sec)
  const estimatedSeconds = spokenWords === 0 ? 0 : Math.round((spokenWords / 155) * 60);
  return { spokenWords, estimatedSeconds, cueCount };
}

export interface ScriptSegment {
  type: 'cue' | 'spoken';
  text: string;
}

export function parseVideoScriptSegments(script: string): ScriptSegment[] {
  const segments: ScriptSegment[] = [];
  const regex = /(\[[^\]]+\])/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = regex.exec(script);

  while (match !== null) {
    if (match.index > lastIndex) {
      const spoken = script.slice(lastIndex, match.index).trim();
      if (spoken) {
        segments.push({ type: 'spoken', text: spoken });
      }
    }
    segments.push({ type: 'cue', text: match[1].slice(1, -1).trim() });
    lastIndex = match.index + match[0].length;
    match = regex.exec(script);
  }

  if (lastIndex < script.length) {
    const trailing = script.slice(lastIndex).trim();
    if (trailing) {
      segments.push({ type: 'spoken', text: trailing });
    }
  }

  return segments;
}

export function auditAngleAssets(assets: AngleAssetsOutput): RuleCheck[] {
  const liWords = countWords(assets.linkedin);
  const liEndsWithQuestion = assets.linkedin.trim().endsWith('?');
  const liHasTags = hasHashtags(assets.linkedin);

  const tweetCount = assets.twitter_thread.length;
  const overLimitTweets = assets.twitter_thread.filter((t) => t.length > 280).length;

  const slideCount = assets.instagram_carousel.length;
  const videoStats = estimateVideoSeconds(assets.short_video_script);
  const blurbWords = countWords(assets.newsletter_blurb);

  return [
    {
      id: 'li-words',
      platform: 'LinkedIn',
      label: 'Length 150–300 words',
      detail: `${liWords} words`,
      passed: liWords >= 150 && liWords <= 300,
    },
    {
      id: 'li-cta',
      platform: 'LinkedIn',
      label: 'Ends with question CTA',
      detail: liEndsWithQuestion ? 'Question detected' : 'No trailing question',
      passed: liEndsWithQuestion,
    },
    {
      id: 'li-hashtags',
      platform: 'LinkedIn',
      label: 'No hashtags in body',
      detail: liHasTags ? 'Hashtag detected' : 'Clean body',
      passed: !liHasTags,
    },
    {
      id: 'tw-count',
      platform: 'Twitter / X',
      label: '8–12 tweets in thread',
      detail: `${tweetCount} tweets`,
      passed: tweetCount >= 8 && tweetCount <= 12,
    },
    {
      id: 'tw-chars',
      platform: 'Twitter / X',
      label: 'Every tweet under 280 chars',
      detail: overLimitTweets === 0 ? 'All within limit' : `${overLimitTweets} over 280 chars`,
      passed: overLimitTweets === 0,
    },
    {
      id: 'ig-slides',
      platform: 'Instagram',
      label: '7–10 carousel slides',
      detail: `${slideCount} slides`,
      passed: slideCount >= 7 && slideCount <= 10,
    },
    {
      id: 'vid-duration',
      platform: 'Short Video',
      label: '30–60s pacing with cues',
      detail: `~${videoStats.estimatedSeconds}s · ${videoStats.cueCount} cues`,
      passed: videoStats.estimatedSeconds >= 25 && videoStats.estimatedSeconds <= 70 && videoStats.cueCount > 0,
    },
    {
      id: 'nl-words',
      platform: 'Newsletter',
      label: 'Blurb 80–120 words',
      detail: `${blurbWords} words`,
      passed: blurbWords >= 80 && blurbWords <= 120,
    },
  ];
}

export function auditDirectOutput(
  output: DirectEngineOutput,
  platforms: DirectPlatform[]
): RuleCheck[] {
  const checks: RuleCheck[] = [];

  if (platforms.includes('twitter') && output.twitter) {
    const tweets = output.twitter.thread || [];
    const overLimit = tweets.filter((t) => t.length > 280).length;
    checks.push(
      {
        id: 'd-tw-count',
        platform: 'Twitter / X',
        label: 'Up to 10 tweets',
        detail: `${tweets.length} tweets`,
        passed: tweets.length > 0 && tweets.length <= 10,
      },
      {
        id: 'd-tw-limit',
        platform: 'Twitter / X',
        label: 'Max 280 chars per tweet',
        detail: overLimit === 0 ? 'All within limit' : `${overLimit} over 280 chars`,
        passed: overLimit === 0,
      },
      {
        id: 'd-tw-tags',
        platform: 'Twitter / X',
        label: 'Hashtags separated',
        detail: `${(output.twitter.hashtags || []).length} tags`,
        passed: (output.twitter.hashtags || []).length > 0,
      }
    );
  }

  if (platforms.includes('linkedin') && output.linkedin) {
    const liWords = countWords(output.linkedin.post_text || '');
    const liHasTags = hasHashtags(output.linkedin.post_text || '');
    checks.push(
      {
        id: 'd-li-words',
        platform: 'LinkedIn',
        label: 'Length 150–300 words',
        detail: `${liWords} words`,
        passed: liWords >= 150 && liWords <= 300,
      },
      {
        id: 'd-li-tags',
        platform: 'LinkedIn',
        label: 'No hashtags in body',
        detail: liHasTags ? 'Hashtag detected' : 'Clean body',
        passed: !liHasTags,
      },
      {
        id: 'd-li-hook',
        platform: 'LinkedIn',
        label: 'Standalone hook line',
        detail: output.linkedin.hook_line?.trim() ? 'Present' : 'Missing',
        passed: Boolean(output.linkedin.hook_line?.trim()),
      }
    );
  }

  if (platforms.includes('instagram') && output.instagram) {
    const slides = output.instagram.carousel_slides || [];
    checks.push(
      {
        id: 'd-ig-slides',
        platform: 'Instagram',
        label: 'Structured carousel slides',
        detail: `${slides.length} slides`,
        passed: slides.length >= 5,
      },
      {
        id: 'd-ig-caption',
        platform: 'Instagram',
        label: 'Caption present',
        detail: `${countWords(output.instagram.caption || '')} words`,
        passed: countWords(output.instagram.caption || '') >= 10,
      }
    );
  }

  if (platforms.includes('newsletter') && output.newsletter) {
    const nlWords = countWords(output.newsletter.body || '');
    checks.push(
      {
        id: 'd-nl-words',
        platform: 'Newsletter',
        label: 'Body 300–500 words',
        detail: `${nlWords} words`,
        passed: nlWords >= 300 && nlWords <= 500,
      },
      {
        id: 'd-nl-meta',
        platform: 'Newsletter',
        label: 'Subject & preview text',
        detail:
          output.newsletter.subject_line?.trim() && output.newsletter.preview_text?.trim()
            ? 'Both present'
            : 'Incomplete',
        passed: Boolean(
          output.newsletter.subject_line?.trim() && output.newsletter.preview_text?.trim()
        ),
      }
    );
  }

  return checks;
}

export function formatThreadForCopy(thread: string[], hashtags?: string[]): string {
  const lines = thread.map((tweet, index) => `${index + 1}/${thread.length}\n${tweet.trim()}`);
  if (hashtags && hashtags.length > 0) {
    lines.push(hashtags.join(' '));
  }
  return lines.join('\n\n');
}

export function downloadJsonFile(data: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
