interface SummaryStripProps {
  totalSets: number;
  totalVolumeKg: number;
  streak: number;
}

export function SummaryStrip({
  totalSets,
  totalVolumeKg,
  streak,
}: SummaryStripProps) {
  const formattedVolume =
    totalVolumeKg >= 1000
      ? totalVolumeKg.toLocaleString('en-IN')
      : String(totalVolumeKg);

  return (
    <section
      aria-label="Today's summary"
      className="grid grid-cols-3 gap-2.5"
    >
      <div className="rounded-2xl border-2 border-obsidian bg-paper px-3 py-3 poster-shadow">
        <p className="text-[11px] font-bold text-ink-muted whitespace-nowrap">
          Total Sets
        </p>
        <p className="mt-1 font-display text-2xl font-extrabold leading-none text-obsidian tabular-nums">
          {totalSets}
        </p>
      </div>

      <div className="rounded-2xl border-2 border-obsidian bg-paper px-3 py-3 poster-shadow">
        <p className="text-[11px] font-bold text-ink-muted whitespace-nowrap">
          Volume (kg)
        </p>
        <p className="mt-1 font-display text-2xl font-extrabold leading-none text-vermilion tabular-nums">
          {formattedVolume}
        </p>
      </div>

      <div className="rounded-2xl border-2 border-obsidian bg-marigold px-3 py-3 poster-shadow">
        <p className="text-[11px] font-bold text-obsidian/80 whitespace-nowrap">
          Streak
        </p>
        <p className="mt-1 font-display text-2xl font-extrabold leading-none text-obsidian tabular-nums">
          {streak}d
        </p>
      </div>
    </section>
  );
}
