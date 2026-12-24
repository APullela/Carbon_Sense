type Job = { name: string; conclusion: string | null; steps?: { conclusion: string | null }[] };
export function jobRan(jobs: Job[], id: string, name?: string): boolean;
export function decide(o: {
  get: (path: string) => Promise<unknown>;
  tree: string;
  env: Record<string, string | undefined>;
  freshDays: number;
  job: string;
  now: number;
}): Promise<{ needed: boolean; why: string; url: string }>;
