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
    focus: 'Service dependency modeling & hospital scheduling resilience',
  },
  {
    name: 'Priya Ramanathan',
    role: 'AI & Multilingual Voice Engineer',
    focus: 'Structured Gemini diagnosis, Indic voice UX & rule-based fallback',
  },
];

const THIRD_PARTY_TOOLS = [
  { name: 'React 19 + Vite', purpose: 'Single-page web application framework and fast bundler' },
  { name: 'Tailwind CSS v4', purpose: 'Two-tone Sand, Charcoal & Electric Blue design system' },
  { name: 'Motion (Framer Motion)', purpose: 'Smooth page transitions, timeline reveals & status feedback' },
  { name: 'Recharts', purpose: 'Real-time multi-service latency and telemetry area charts' },
  { name: 'Lucide React', purpose: 'Crisp operational and infrastructure iconography' },
  { name: 'Express + Node.js', purpose: 'Simulated hospital IT backend, /health probe & API proxy' },
  { name: 'Google @google/genai', purpose: 'Server-side Gemini 4 Hydrogen structured JSON diagnosis & chat' },
  { name: 'Web Audio & Web Speech APIs', purpose: 'Browser-native emergency siren synthesis, TTS & voice input' },
];

export const AboutPage: React.FC = () => {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display font-bold text-3xl text-[#0E1013] dark:text-[#FAF6EE]">
          About & Setup Disclosure
        </h1>
        <p className="text-[15px] text-[#262B34]/80 dark:text-[#D9C7A3]/85 max-w-3xl">
          Project overview, simulation safety charter, 3-minute demo guide, and third-party software disclosure.
        </p>
      </div>

      {/* Mandatory Safety Charter */}
      <section className="rounded-2xl bg-[#14171C] text-[#FAF6EE] border border-[#F5B544]/50 p-6 flex items-start gap-4 shadow-md">
        <div className="w-11 h-11 rounded-xl bg-[#F5B544]/15 border border-[#F5B544]/40 flex items-center justify-center shrink-0">
          <ShieldAlert className="w-6 h-6 text-[#F5B544]" />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-display font-bold text-lg text-[#F5B544]">
            Simulation Charter · Not For Patient Care
          </h2>
          <p className="text-[14px] text-[#E8DCC4] leading-relaxed">
            Fake data only. PROJECT SENTINEL is an IT operations demonstration console simulating synthetic infrastructure metrics for a fictional hospital appointment portal. It never connects to real hospital networks, EHR databases, or patient records, and never provides clinical or medical advice.
          </p>
        </div>
      </section>

      {/* 3-Minute Demo Walkthrough Guide */}
      <section className="rounded-2xl bg-[#FAF6EE] dark:bg-[#14171C] border border-[#D9C7A3]/70 dark:border-[#262B34] p-6 space-y-4 shadow-sm">
        <div className="flex items-center gap-2.5">
          <BookOpen className="w-5 h-5 text-[#1F6FFF] dark:text-[#3D8BFF]" />
          <h2 className="font-display font-bold text-xl text-[#0E1013] dark:text-[#FAF6EE]">
            3-Minute Live Demo Script
          </h2>
        </div>
        <ol className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[14px] text-[#262B34]/90 dark:text-[#E8DCC4]">
          {[
            '1. Start on Dashboard showing all 6 services healthy and click "Enable Alerts & Sound".',
            '2. Click "Run Demo" to inject the Database Delayed scenario and observe the Critical siren & cascade.',
            '3. Acknowledge the Critical banner to mute the siren, then open the Incident Workflow.',
            '4. Review the circular confidence meter, evidence terminal, and click "Why?" for simple terms.',
            '5. Toggle "What if? Preview" to inspect predicted outcomes before approving Failover to Replica.',
            '6. Approve the fix in the confirmation modal, verify recovery, submit feedback, and inspect History.',
          ].map((step) => (
            <li
              key={step}
              className="flex items-start gap-2.5 rounded-xl bg-[#F3EBDC] dark:bg-[#1B1F26] p-3.5 border border-[#D9C7A3]/50 dark:border-[#262B34]"
            >
              <CheckCircle2 className="w-4 h-4 text-[#2FD38C] shrink-0 mt-0.5" />
              <span>{step}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* Team Section */}
      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <Users className="w-5 h-5 text-[#1F6FFF] dark:text-[#3D8BFF]" />
          <h2 className="font-display font-bold text-xl text-[#0E1013] dark:text-[#FAF6EE]">
            Project Team (Demo Roles)
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {TEAM_PLACEHOLDERS.map((member) => (
            <div
              key={member.name}
              className="rounded-2xl bg-[#FAF6EE] dark:bg-[#14171C] border border-[#D9C7A3]/70 dark:border-[#262B34] p-5 space-y-1.5 shadow-sm"
            >
              <div className="font-display font-bold text-base text-[#0E1013] dark:text-[#FAF6EE]">
                {member.name}
              </div>
              <div className="text-[13px] font-semibold text-[#1F6FFF] dark:text-[#3D8BFF]">
                {member.role}
              </div>
              <p className="text-[13px] text-[#262B34]/80 dark:text-[#D9C7A3]/85 pt-1">
                {member.focus}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Third-Party Tools Disclosure */}
      <section className="rounded-2xl bg-[#14171C] text-[#FAF6EE] border border-[#262B34] p-6 space-y-4 shadow-md">
        <div className="flex items-center gap-2.5">
          <Code2 className="w-5 h-5 text-[#3D8BFF]" />
          <h2 className="font-display font-bold text-xl">
            Third-Party Libraries & APIs Disclosure
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {THIRD_PARTY_TOOLS.map((tool) => (
            <div
              key={tool.name}
              className="rounded-xl bg-[#1B1F26] border border-[#262B34] p-3.5 space-y-1"
            >
              <div className="font-semibold text-[14px] text-[#FAF6EE]">{tool.name}</div>
              <div className="text-[12px] text-[#D9C7A3]/80">{tool.purpose}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
