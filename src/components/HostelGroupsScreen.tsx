import { useState } from 'react';
import { Lock, Megaphone, Send, Trophy, Users, Utensils } from 'lucide-react';

type GroupSpace = 'Announcements' | 'Mess' | 'Sports' | 'Floor';

const SPACES: {
  id: GroupSpace;
  icon: typeof Megaphone;
  description: string;
  samplePosts: { author: string; time: string; text: string }[];
}[] = [
  {
    id: 'Announcements',
    icon: Megaphone,
    description: 'Official hostel notices, water supply updates, and inspection timings.',
    samplePosts: [
      {
        author: 'Hostel Office',
        time: 'Sample · 09:00 AM',
        text: 'Sample data: Overhead tank cleaning is scheduled for Sunday 7:00 AM – 10:00 AM.',
      },
    ],
  },
  {
    id: 'Mess',
    icon: Utensils,
    description: 'Daily dining hall timings, special meal polls, and hygiene suggestions.',
    samplePosts: [
      {
        author: 'Mess Committee',
        time: 'Sample · 01:15 PM',
        text: 'Sample data: Dinner service starts 15 minutes early today for exam week.',
      },
    ],
  },
  {
    id: 'Sports',
    icon: Trophy,
    description: 'Badminton court bookings, evening cricket matches, and gym slot updates.',
    samplePosts: [
      {
        author: 'Sports Rep',
        time: 'Sample · 05:30 PM',
        text: 'Sample data: Inter-block table tennis sign-ups open at the common room.',
      },
    ],
  },
  {
    id: 'Floor',
    icon: Users,
    description: 'Quiet-hours coordination and shared corridor maintenance updates.',
    samplePosts: [
      {
        author: 'Floor Rep',
        time: 'Sample · 08:40 PM',
        text: 'Sample data: Corridor tube light near Room 208 has been reported for replacement.',
      },
    ],
  },
];

export function HostelGroupsScreen({ hostelName }: { hostelName?: string }) {
  const [activeSpace, setActiveSpace] = useState<GroupSpace>('Announcements');
  const current = SPACES.find((s) => s.id === activeSpace) || SPACES[0];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#DCEEFF]/45 dark:bg-[#0D1838] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Coming soon · Designed Layout Preview{hostelName ? ` · ${hostelName}` : ''}
          </p>
          <h1 className="font-display text-2xl font-bold text-[#0B1F4D] dark:text-white">
            Hostel Groups
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Dedicated spaces within your single hostel. Group messaging is not active
            yet.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B1F4D] dark:text-[#DCEEFF] shrink-0">
          <Lock className="w-4 h-4" />
          <span>Coming soon</span>
        </div>
      </div>

      {/* Space Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-1.5 rounded-2xl bg-[#DCEEFF]/60 dark:bg-slate-800/80">
        {SPACES.map((space) => {
          const Icon = space.icon;
          const active = space.id === activeSpace;
          return (
            <button
              key={space.id}
              type="button"
              onClick={() => setActiveSpace(space.id)}
              className={`min-h-[44px] flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white dark:bg-[#0B1F4D] text-[#0B1F4D] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#0B1F4D]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{space.id}</span>
            </button>
          );
        })}
      </div>

      {/* Space Preview Card */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1838] p-6 space-y-5">
        <div className="space-y-1 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[#0B1F4D] dark:text-white">
              {current.id} Space
            </h2>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Sample data · Not live
            </span>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {current.description}
          </p>
        </div>

        <div className="space-y-3">
          {current.samplePosts.map((post, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#060E24]/60 p-4 space-y-1.5"
            >
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-[#0B1F4D] dark:text-slate-200">
                  {post.author}
                </span>
                <span aria-hidden="true">·</span>
                <span>{post.time}</span>
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300">{post.text}</p>
            </div>
          ))}
        </div>

        {/* Disabled Composer */}
        <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            disabled
            value=""
            placeholder={`Posting in ${current.id} is coming soon...`}
            className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/60 px-3.5 py-2 text-sm text-slate-400 cursor-not-allowed"
          />
          <button
            type="button"
            disabled
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-5 py-2 text-sm font-semibold cursor-not-allowed whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            <span>Coming soon</span>
          </button>
        </div>
      </section>
    </div>
  );
}
