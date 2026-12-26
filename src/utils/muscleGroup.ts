export type MuscleGroup =
  | 'Chest'
  | 'Back'
  | 'Legs'
  | 'Shoulders'
  | 'Arms'
  | 'Core'
  | 'Full Body';

const RULES: Array<{ group: MuscleGroup; patterns: RegExp[] }> = [
  {
    group: 'Chest',
    patterns: [/\bbench\b/i, /\bchest\b/i, /\bflye?\b/i, /\bpec\b/i, /\bpush[- ]?up/i, /\bdip/i],
  },
  {
    group: 'Back',
    patterns: [
      /\bdeadlift/i,
      /\brow\b/i,
      /\brows\b/i,
      /\bpulldown/i,
      /\bpull[- ]?up/i,
      /\bchin[- ]?up/i,
      /\blat\b/i,
      /\bshrug/i,
    ],
  },
  {
    group: 'Legs',
    patterns: [
      /\bsquat/i,
      /\bleg press/i,
      /\blunge/i,
      /\bcalf\b/i,
      /\bcalves\b/i,
      /\bhamstring/i,
      /\bquad/i,
      /\brdl\b/i,
      /\bhip thrust/i,
    ],
  },
  {
    group: 'Shoulders',
    patterns: [
      /\bshoulder press/i,
      /\boverhead press/i,
      /\bohp\b/i,
      /\blateral raise/i,
      /\bfront raise/i,
      /\brear delt/i,
      /\bmilitary press/i,
    ],
  },
  {
    group: 'Arms',
    patterns: [
      /\bcurl/i,
      /\btricep/i,
      /\bbicep/i,
      /\bpushdown/i,
      /\bskullcrusher/i,
      /\bhammer/i,
    ],
  },
  {
    group: 'Core',
    patterns: [/\bplank/i, /\bcrunch/i, /\bab\b/i, /\babs\b/i, /\bleg raise/i, /\bhang/i],
  },
];

export function inferMuscleGroup(exercise: string): MuscleGroup {
  const normalized = exercise.trim();
  for (const rule of RULES) {
    if (rule.patterns.some((re) => re.test(normalized))) {
      return rule.group;
    }
  }
  return 'Full Body';
}