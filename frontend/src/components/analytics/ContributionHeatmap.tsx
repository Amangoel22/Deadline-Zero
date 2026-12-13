type Day = { date: string; count: number };
export default function ContributionHeatmap({
  days = [],
  timezone,
}: {
  days?: Day[];
  timezone?: string;
}) {
  const total = days.reduce((sum, d) => sum + d.count, 0);
  return (
    <section className="rounded-2xl border border-white/10 p-6">
      <h2 className="font-semibold">Tasks completed · last 30 days</h2>
      <p className="text-sm text-neutral-400 my-3">
        {total} completed across {days.filter((d) => d.count > 0).length} active
        days {timezone && " · " + timezone}
      </p>
      <div className="grid grid-cols-10 sm:grid-cols-15 gap-2">
        {days.map((d) => (
          <div key={d.date} className="text-center text-xs">
            <time dateTime={d.date} className="text-neutral-400">
              {d.date.slice(8, 10)}
            </time>
            <span
              title={d.date.slice(0, 10)}
              className={
                "block rounded py-2 mt-1 " +
                (d.count >= 4
                  ? "bg-emerald-300 text-black"
                  : d.count
                    ? "bg-emerald-900"
                    : "bg-white/5 text-neutral-400")
              }
            >
              {d.count}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
