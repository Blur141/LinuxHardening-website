export type Family = 'rhel' | 'debian' | 'arch';
export type Priority = 'first' | 'important' | 'extra';

export interface Sys {
  distro: string;
  distroName: string;
  family: Family;
  /** Version as people write it, e.g. "24.04". */
  version: string;
  /** Version as it appears in URLs, e.g. "24-04". */
  slug: string;
  /** Major version as a number; 0 for rolling releases. */
  major: number;
  name: string;
  support: string;
  /** Things that differ on this release and catch people out. */
  notes: string[];
}

export interface Step {
  text?: string;
  code?: string;
}

export interface Check {
  id: string;
  title: string;
  priority: Priority;
  why: string;
  /** What can go wrong. Shown before the commands. */
  risk?: string;
  steps: Step[];
  /** How to see that it worked, and what you should see. */
  verify: { code: string; expect: string };
  undo?: string;
  source?: { label: string; url: string };
}

export interface Area {
  id: string;
  name: string;
  short: string;
  summary: string;
  checks: (s: Sys) => Check[];
}
