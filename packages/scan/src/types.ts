import type { Runs } from '@cs/energy';
export type RuleId =
  | 'busy-polling'
  | 'network-in-loop'
  | 'n-plus-one-query'
  | 'nested-loop'
  | 'uncached-recompute'
  | 'string-concat-loop'
  | 'regex-in-loop'
  | 'parse-in-loop'
  | 'verbose-logging'
  | 'heavy-dependency'
  | 'ci-no-cache'
  | 'ci-no-path-filter'
  | 'ci-no-cancel';
export type Lang = 'python' | 'javascript' | 'typescript' | 'tsx' | 'java' | 'actions';
/** Take away `remove` lines starting at `line` (counted from 1), and put `add` there. */
export type Edit = { line: number; remove: number; add: string[] };
export type Fix = { edits: Edit[]; changed: string; careful: string };
export type Finding = {
  id: string;
  rule: RuleId;
  file: string;
  line: number;
  /** Other lines in the same loop that do the same. Hand over all of a row together, and they all go. */
  also?: number[];
  /** The function that really does it, when the loop only calls that one. `file` is there when it's in another file. */
  inside?: { name: string; line: number; file?: string };
  /** The line where the loop around it begins, when it's in one. */
  loop?: number;
  code: string;
  why: string;
  fineWhen: string;
  /** What a person can do about it. Words between backticks are code. */
  todo: string;
  sure: 'high' | 'medium';
  runs: Runs | null;
  fix: Fix | null;
};
export type SourceFile = { path: string; text: string };
export type Rule = { name: string; why: string; fineWhen: string; todo: string; weight: number };
