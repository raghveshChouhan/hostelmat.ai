import { CheckCircle2, ClipboardList, Lock } from 'lucide-react';

const TIMELINE_STEPS = ['Submitted', 'Acknowledged', 'In progress', 'Resolved'] as const;

const SAMPLE_COMPLAINTS = [
  {
    id: 'SAMPLE-101',
    category: 'Electrical',
    priority: 'High',
    description:
      'Sample data: Ceiling fan regulator in Room B-204 sparks when switched above speed 2.',
    activeStepIndex: 2,
    date: 'Sample entry',
  },
  {
    id: 'SAMPLE-102',
    category: 'Plumbing',
    priority: 'Medium',
    description:
      'Sample data: Washbasin tap on 2nd floor west wing drips continuously.',
    activeStepIndex: 3,
    date: 'Sample entry',
  },
];

export function ComplaintCentreScreen({ hostelName }: { hostelName?: string }) {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#DCEEFF]/45 dark:bg-[#0D1838] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Coming soon · Designed Layout Preview{hostelName ? ` · ${hostelName}` : ''}
          </p>
          <h1 className="font-display text-2xl font-bold text-[#0B1F4D] dark:text-white">
            Complaint Centre
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Complaints will be readable only by you and your assigned hostel manager.
            Submitting complaints is not active yet.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B1F4D] dark:text-[#DCEEFF] shrink-0">
          <Lock className="w-4 h-4" />
          <span>Coming soon</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Disabled Complaint Form */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-6 space-y-4 opacity-85">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[#0B1F4D] dark:text-white">
              Raise a Complaint
            </h2>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Coming soon
            </span>
          </div>

          <div className="space-y-3.5">
            <div>
              <label className="block text-sm font-medium mb-1" htmlFor="comp-category">
                Category
              </label>
              <select
                id="comp-category"
                disabled
                defaultValue="Electrical"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900/60 px-3.5 py-2 text-sm text-slate-500 cursor-not-allowed"
              >
                <option>Maintenance</option>
                <option>Electrical</option>
                <option>Plumbing</option>
                <option>Wi-Fi</option>
                <option>Mess</option>
                <option>Cleanliness</option>
                <option>Other</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1" htmlFor="comp-priority">
                Priority
              </label>
              <select
                id="comp-priority"
                disabled
                defaultValue="Medium"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900/60 px-3.5 py-2 text-sm text-slate-500 cursor-not-allowed"
              >
                <option>Low</option>
                <option>Medium</option>
                <option>High</option>
                <option>Urgent</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1" htmlFor="comp-desc">
                Description
              </label>
              <textarea
                id="comp-desc"
                rows={4}
                disabled
                value=""
                placeholder="Complaint submission is disabled in this first build (Coming soon)."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900/60 px-3.5 py-2.5 text-sm text-slate-400 cursor-not-allowed"
              />
            </div>

            <button
              type="button"
              disabled
              className="w-full min-h-[48px] rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-sm font-semibold cursor-not-allowed"
            >
              Submit Complaint (Coming soon)
            </button>
          </div>
        </section>

        {/* Sample Timeline Preview */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-[#0B1F4D] dark:text-[#DCEEFF]" />
              <h2 className="font-display text-lg font-bold text-[#0B1F4D] dark:text-white">
                Status Timeline Preview
              </h2>
            </div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Sample data
            </span>
          </div>

          <div className="space-y-4">
            {SAMPLE_COMPLAINTS.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#060E24]/60 p-4 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular font-semibold text-[#0B1F4D] dark:text-slate-200">
                      {item.id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>Priority: {item.priority}</span>
                  </div>
                  <span>{item.date}</span>
                </div>

                <p className="text-sm text-slate-700 dark:text-slate-200">
                  {item.description}
                </p>

                {/* 4-Step Status Timeline */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  {TIMELINE_STEPS.map((step, idx) => {
                    const reached = idx <= item.activeStepIndex;
                    return (
                      <div
                        key={step}
                        className={`rounded-lg border px-2.5 py-2 flex items-center gap-1.5 text-xs ${
                          reached
                            ? 'border-[#0B1F4D]/30 dark:border-[#DCEEFF]/40 bg-[#DCEEFF]/50 dark:bg-[#0B1F4D] text-[#0B1F4D] dark:text-white font-semibold'
                            : 'border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{step}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
