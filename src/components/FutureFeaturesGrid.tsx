import {
  Bell,
  Bot,
  CalendarClock,
  PackageSearch,
  UserCheck,
  Utensils,
} from 'lucide-react';

const FUTURE_TILES = [
  {
    id: 'notices',
    title: 'Notice Board',
    description: 'Official hostel announcements, curfew updates, and maintenance schedules.',
    icon: Bell,
  },
  {
    id: 'mess',
    title: 'Mess Menu & Feedback',
    description: 'Weekly dining schedule and structured meal quality feedback.',
    icon: Utensils,
  },
  {
    id: 'leave',
    title: 'Leave / Gate Pass',
    description: 'Request overnight leave and track warden digital sign-off.',
    icon: CalendarClock,
  },
  {
    id: 'visitors',
    title: 'Visitor Log',
    description: 'Pre-register guests and record front-desk check-in times.',
    icon: UserCheck,
  },
  {
    id: 'lost-found',
    title: 'Lost & Found',
    description: 'Report missing items or claim items held at the hostel desk.',
    icon: PackageSearch,
  },
  {
    id: 'ai-helper',
    title: 'AI Helper',
    description:
      'Draft and categorise maintenance complaints clearly. AI will never receive SafeSpace content.',
    icon: Bot,
  },
];

export function FutureFeaturesGrid() {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-bold text-[#0B1F4D] dark:text-white">
          Upcoming Hostel Tools
        </h2>
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Coming soon · Previews only
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {FUTURE_TILES.map((tile) => {
          const Icon = tile.icon;
          return (
            <div
              key={tile.id}
              aria-disabled="true"
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0D1838]/60 p-5 flex flex-col justify-between gap-3 opacity-85"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 text-[#0B1F4D] dark:text-[#DCEEFF]">
                    <Icon className="w-4 h-4 shrink-0" />
                    <h3 className="font-display text-sm font-bold">{tile.title}</h3>
                  </div>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    Coming soon
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {tile.description}
                </p>
              </div>
              <button
                type="button"
                disabled
                className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/50 text-xs font-semibold text-slate-400 dark:text-slate-500 cursor-not-allowed"
              >
                Coming soon
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
