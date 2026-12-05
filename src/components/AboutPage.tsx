import React from 'react';
import {
  BookOpen,
  CheckCircle2,
  Code2,
  ShieldAlert,
  Users,
} from 'lucide-react';

const TEAM_PLACEHOLDERS = [
  {
    name: 'Sarah Jenkins',
    role: 'Site Reliability Lead (Demo Persona)',
    focus: 'Incident command, failover safety gates & MTTR verification',
  },
  {
    name: 'Dr. Aarav Mehta',
    role: 'Healthcare IT Systems Architect',
    focus: 'Service dependency modeling & 3D cluster resilience visualization',
  },
  {
    name: 'Priya Ramanathan',
    role: 'AI & Multilingual Voice Engineer',
    focus: 'Structured Gemini diagnosis, Live Voice streaming & rule-based fallback',
  },
];

const THIRD_PARTY_TOOLS = [
  { name: 'React 19 + Vite', purpose: 'Single-page web application framework and fast bundler' },
  { name: 'Tailwind CSS v4', purpose: 'Vibrant Obsidian Plum, Acid Chartreuse, Magenta & Mint palette' },
  { name: 'Three.js (WebGL)', purpose: 'Interactive 3D Hospital IT Infrastructure Twin with live packet flows' },
  { name: 'Recharts', purpose: 'Real-time latency telemetry and 30-day Recent Trends charts' },
  { name: 'Motion (Framer Motion)', purpose: 'Smooth page transitions, timeline reveals & status feedback' },
  { name: 'Express + ws + Node.js', purpose: 'Simulated hospital IT backend, /health probe & /live voice proxy' },
  { name: 'Google @google/genai', purpose: 'Server-side Gemini 4 Hydrogen diagnosis & Gemini 4 Live voice' },
  { name: 'Web Audio & Web Speech APIs', purpose: 'Browser siren synthesis, PCM audio streaming & TTS' },
];

export const AboutPage: React.FC = () => {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display font-bold text-3xl text-[#12091E] dark:text-[#F6F0FF]">
          About & Setup Disclosure
        </h1>
        <p className="text-[15px] text-[#2E1D47]/85 dark:text-[#D6C8F0] max-w-3xl">
          Project overview, simulation safety charter, 3-minute demo guide, and third-party software disclosure.
        </p>
      </div>

      {/* Mandatory Safety Charter */}
      <section className="rounded-2xl bg-[#160C24] text-[#F6F0FF] border-2 border-[#FF9422] p-6 flex items-start gap-4 shadow-md">
        <div className="w-11 h-11 rounded-xl bg-[#FF9422]/20 border border-[#FF9422]/60 flex items-center justify-center shrink-0">
          <ShieldAlert className="w-6 h-6 text-[#FF9422]" />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-display font-bold text-lg text-[#FF9422]">
            Simulation Charter · Not For Patient Care
          </h2>
          <p className="text-[14px] text-[#FAF0D7] leading-relaxed">
            Fake data only. PROJECT SENTINEL is an IT operations demonstration console simulating synthetic infrastructure metrics for a fictional hospital appointment portal. It never connects to real hospital networks, EHR databases, or patient records, and never provides clinical or medical advice.
          </p>
        </div>
      </section>

      {/* 3-Minute Demo Walkthrough Guide */}
      <section className="rounded-2xl bg-[#FAF0D7] dark:bg-[#160D24] border-2 border-[#FF9422]/60 dark:border-[#332052] p-6 space-y-4 shadow-sm">
        <div className="flex items-center gap-2.5">
          <BookOpen className="w-5 h-5 text-[#6246FF] dark:text-[#C8FF2E]" />
          <h2 className="font-display font-bold text-xl text-[#12091E] dark:text-[#F6F0FF]">
            3-Minute Live Demo Script
          </h2>
        </div>
        <ol className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[14px] text-[#2E1D47] dark:text-[#D6C8F0]">
          {[
            '1. Start on Dashboard showing all 6 services healthy, 30-day Recent Trends, and click "Enable Alerts & Sound".',
            '2. Open the 3D Infra Twin tab to inspect the live 3D dependency cluster or trigger "Run Demo" from Dashboard.',
            '3. Acknowledge the Critical banner to mute the siren, then inspect evidence & circular confidence in Incident.',
            '4. Toggle "Why?" for plain words and "What if? Preview" before approving Failover to Standby Replica.',
            '5. Try the Ops Assistant in bottom-right: ask about 30-day recurring weaknesses or switch to Live Voice mode.',
            '6. Submit thumbs up/down feedback and review the History & Audit Log ledger.',
          ].map((step) => (
            <li
              key={step}
              className="flex items-start gap-2.5 rounded-xl bg-white/75 dark:bg-[#1E1233] p-3.5 border border-[#FF9422]/35 dark:border-[#332052]"
            >
              <CheckCircle2 className="w-4 h-4 text-[#00A882] dark:text-[#C8FF2E] shrink-0 mt-0.5" />
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* Team Section */}
      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <Users className="w-5 h-5 text-[#FF3D7F]" />
          <h2 className="font-display font-bold text-xl text-[#12091E] dark:text-[#F6F0FF]">
            Project Team (Demo Roles)
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {TEAM_PLACEHOLDERS.map((member, idx) => {
            const cardTone =
              idx === 0
                ? 'bg-[#DFF7EE] border-[#00C49A]/60'
                : idx === 1
                  ? 'bg-[#F6E4F6] border-[#DF87E8]/70'
                  : 'bg-[#E4ECFF] border-[#7D8CFF]/70';
            return (
              <div
                key={member.name}
                className={`rounded-2xl ${cardTone} dark:bg-[#160D24] border-2 dark:border-[#332052] p-5 space-y-1.5 shadow-sm`}
              >
                <div className="font-display font-bold text-base text-[#12091E] dark:text-[#F6F0FF]">
                  {member.name}
                </div>
                <div className="text-[13px] font-bold text-[#6246FF] dark:text-[#00E5FF]">
                  {member.role}
                </div>
                <p className="text-[13px] text-[#2E1D47]/90 dark:text-[#D6C8F0] pt-1">
                  {member.focus}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Third-Party Tools Disclosure */}
      <section className="rounded-2xl bg-[#160C24] text-[#F6F0FF] border-2 border-[#00E5FF]/45 p-6 space-y-4 shadow-md">
        <div className="flex items-center gap-2.5">
          <Code2 className="w-5 h-5 text-[#C8FF2E]" />
          <h2 className="font-display font-bold text-xl">
            Third-Party Libraries & APIs Disclosure
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {THIRD_PARTY_TOOLS.map((tool) => (
            <div
              key={tool.name}
              className="rounded-xl bg-[#1E1233] border border-[#332052] p-3.5 space-y-1"
            >
              <div className="font-bold text-[14px] text-[#C8FF2E]">{tool.name}</div>
              <div className="text-[12px] text-[#D6C8F0]">{tool.purpose}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
