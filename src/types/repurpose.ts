export type WorkflowMode = 'angle-first' | 'direct';
export type AppView = 'studio' | 'library' | 'rules' | 'json';
export type DirectPlatform = 'twitter' | 'linkedin' | 'instagram' | 'newsletter';

export interface ExtractedAngle {
  headline: string;
  core_idea: string;
  why_it_matters: string;
}

export interface InstagramSimpleSlide {
  headline: string;
  body: string;
}

/** Strict JSON schema for Step 2 (Angle-First Workflow) */
export interface AngleAssetsOutput {
  linkedin: string;
  twitter_thread: string[];
  instagram_carousel: InstagramSimpleSlide[];
  short_video_script: string;
  newsletter_blurb: string;
}

export interface DirectTwitterOutput {
  thread: string[];
  hashtags: string[];
}

export interface DirectLinkedInOutput {
  post_text: string;
  hook_line: string;
}

export interface DirectInstagramSlide {
  slide_number: number;
  headline: string;
  body_text: string;
}

export interface DirectInstagramOutput {
  carousel_slides: DirectInstagramSlide[];
  caption: string;
}

export interface DirectNewsletterOutput {
  subject_line: string;
  preview_text: string;
  body: string;
}

/** Strict JSON schema for Direct Engine Mode */
export interface DirectEngineOutput {
  twitter?: DirectTwitterOutput;
  linkedin?: DirectLinkedInOutput;
  instagram?: DirectInstagramOutput;
  newsletter?: DirectNewsletterOutput;
}

export interface SavedSession {
  id: string;
  createdAt: string;
  mode: WorkflowMode;
  title: string;
  sourceContent: string;
  targetAudience: string;
  brandVoice: string;
  /** Angle-First fields */
  angles?: ExtractedAngle[];
  selectedAngleIndex?: number | null;
  angleAssets?: AngleAssetsOutput | null;
  /** Direct Engine fields */
  directPlatforms?: DirectPlatform[];
  directOutput?: DirectEngineOutput | null;
}

export interface RuleCheck {
  id: string;
  platform: string;
  label: string;
  detail: string;
  passed: boolean;
}

export type AngleTab = 'linkedin' | 'twitter' | 'instagram' | 'video' | 'newsletter' | 'json';
export type DirectTab = DirectPlatform | 'json';
