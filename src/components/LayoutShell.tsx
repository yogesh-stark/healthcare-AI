import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  History,
  Info,
  Languages,
  Moon,
  Network,
  ShieldCheck,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  SUPPORTED_LANGUAGES,
  type IncidentRecord,
  type LanguageCode,
} from '../types/sentinel';
import type { VoiceAvailability } from '../utils/speech';

export type PageId = 'dashboard' | 'incident' | 'history' | 'architecture' | 'about';

interface LayoutShellProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  voiceStatus: VoiceAvailability | null;
  demoMode: boolean;
  onToggleDemoMode: (val: boolean) => void;
  simulateAiFailure: boolean;
  onToggleAiFallback: (val: boolean) => void;
  activeIncident: IncidentRecord | null;
  soundUnlocked: boolean;
  sirenActive: boolean;
  muted: boolean;
  volume: number;
  onEnableSound: () => void;
  onTestSound: () => void;
  onToggleMute: () => void;
  onVolumeChange: (v: number) => void;
  onAcknowledgeCritical: () => void;
  onSpeakAlert: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: Activity },
  { id: 'incident', label: 'Incident', icon: AlertOctagon },
  { id: 'history', label: 'History', icon: History },
  { id: 'architecture', label: 'Architecture', icon: Network },
  { id: 'about', label: 'About & Setup', icon: BookOpen },
];

export const LayoutShell: React.FC<LayoutShellProps> = ({
  currentPage,
  onNavigate,
  darkMode,
  onToggleDarkMode,
  language,
  onChangeLanguage,
  voiceStatus,
  demoMode,
  onToggleDemoMode,
  simulateAiFailure,
  onToggleAiFallback,
  activeIncident,
  soundUnlocked,
  sirenActive,
  muted,
  volume,
  onEnableSound,
  onTestSound,
  onToggleMute,
  onVolumeChange,
  onAcknowledgeCritical,
  onSpeakAlert,
  children,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [clock, setClock] = useState(() => new Date());
  const [avatarError, setAvatarError] = useState(false);
  const [audioMenuOpen, setAudioMenuOpen] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const hasActiveIncident = Boolean(activeIncident && activeIncident.status !== 'resolved');
  const isCriticalUnacked = Boolean(
    activeIncident &&
      activeIncident.urgency === 'Critical' &&
      activeIncident.status === 'active'
  );

  return (
    <div
      className={`min-h-screen flex flex-col md:flex-row relative ${
        isCriticalUnacked ? 'critical-frame-glow' : ''
      }`}
    >
      {/* Subtle Ambient Background Layer */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0" aria-hidden="true">
        <div className="sentinel-dot-grid absolute inset-0 opacity-70" />
        <div
          className="ambient-orb absolute -top-28 right-[12%] w-[420px] h-[420px] rounded-full blur-3xl opacity-20 dark:opacity-15"
          style={{ background: 'radial-gradient(circle, #3D8BFF 0%, transparent 70%)' }}
        />
        <div
          className="ambient-orb absolute bottom-[-120px] left-[22%] w-[380px] h-[380px] rounded-full blur-3xl opacity-25 dark:opacity-10"
          style={{
            background: 'radial-gradient(circle, #D9C7A3 0%, transparent 70%)',
            animationDelay: '-6s',
          }}
        />
      </div>

      {/* Desktop Charcoal Sidebar */}
      <aside
        className={`hidden md:flex flex-col shrink-0 z-20 bg-[#0E1013] text-[#FAF6EE] border-r border-[#262B34] transition-[width] duration-200 ${
          collapsed ? 'w-[80px]' : 'w-[264px]'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-[#262B34]">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F6FFF] rounded-lg p-1"
            aria-label="Project Sentinel Home"
          >
            <div className="w-9 h-9 rounded-xl bg-[#14171C] border border-[#262B34] flex items-center justify-center shadow-[0_0_16px_rgba(31,111,255,0.35)] shrink-0">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M12 2.5L4.5 5.6V11.4C4.5 16.3 7.7 20.6 12 21.9C16.3 20.6 19.5 16.3 19.5 11.4V5.6L12 2.5Z"
                  stroke="#3D8BFF"
                  strokeWidth="1.8"
                />
                <path
                  d="M7.5 12H9.8L11.2 9L13.1 14.8L14.5 12H16.5"
                  stroke="#FAF6EE"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="font-display font-extrabold text-[17px] tracking-tight sentinel-brand-gradient whitespace-nowrap">
                  SENTINEL
                </div>
                <div className="text-[11px] text-[#D9C7A3]/80 whitespace-nowrap truncate">
                  Hospital IT Console
                </div>
              </div>
            )}
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="p-1.5 rounded-lg text-[#D9C7A3] hover:text-[#FAF6EE] hover:bg-[#1B1F26] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F6FFF]"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 py-4 px-3 space-y-1.5" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = currentPage === item.id;
            const showIncidentAlert = item.id === 'incident' && hasActiveIncident;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F6FFF] ${
                  active
                    ? 'bg-[#1B1F26] text-[#FAF6EE] shadow-[0_0_20px_rgba(31,111,255,0.22)]'
                    : 'text-[#D9C7A3]/85 hover:bg-[#14171C] hover:text-[#FAF6EE]'
                }`}
              >
                {active && (
                  <span
                    className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#3D8BFF] shadow-[0_0_12px_rgba(31,111,255,0.8)]"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-[#3D8BFF]' : showIncidentAlert ? 'text-[#FF4D5E]' : 'text-[#C4AB7E]'
                  }`}
                />
                {!collapsed && (
                  <span className="flex-1 text-left whitespace-nowrap truncate">{item.label}</span>
                )}
                {!collapsed && showIncidentAlert && (
                  <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-[#FF4D5E]/20 text-[#FF4D5E]">
                    Active
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Simulation & Safety Controls */}
        {!collapsed && (
          <div className="p-3 m-3 rounded-xl bg-[#14171C] border border-[#262B34] space-y-3">
            <label className="flex items-start justify-between gap-2 cursor-pointer">
              <div>
                <div className="text-[13px] font-semibold text-[#FAF6EE]">Demo mode</div>
                <div className="text-[12px] leading-snug text-[#D9C7A3]/80">
                  Simulation: no real systems are touched
                </div>
              </div>
              <input
                type="checkbox"
                checked={demoMode}
                onChange={(e) => onToggleDemoMode(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#1F6FFF] rounded cursor-pointer"
                aria-label="Toggle Demo Mode"
              />
            </label>

            <div className="h-px bg-[#262B34]" />

            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <span className="text-[12px] text-[#D9C7A3]/90">Test AI Fallback Mode</span>
              <input
                type="checkbox"
                checked={simulateAiFailure}
                onChange={(e) => onToggleAiFallback(e.target.checked)}
                className="h-4 w-4 accent-[#F5B544] rounded cursor-pointer"
                aria-label="Simulate AI failure fallback"
              />
            </label>
          </div>
        )}

        {/* Mandatory Visible Disclaimer */}
        <div className="px-4 py-3 border-t border-[#262B34] bg-[#0E1013]">
          {collapsed ? (
            <div className="flex justify-center" title="Fake data only. IT operations demo, not for patient care.">
              <Info className="w-4 h-4 text-[#F5B544]" />
            </div>
          ) : (
            <div className="flex items-start gap-2 text-[12px] leading-snug text-[#D9C7A3]">
              <ShieldCheck className="w-4 h-4 text-[#2FD38C] shrink-0 mt-0.5" />
              <span>Fake data only. IT operations demo, not for patient care.</span>
            </div>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 z-10">
        {/* Charcoal Top Bar */}
        <header className="sticky top-0 z-30 h-16 px-4 lg:px-6 bg-[#14171C] text-[#FAF6EE] border-b border-[#262B34] flex items-center justify-between gap-3">
          {/* Left: Global Telemetry Status + Mobile Title */}
          <div className="flex items-center gap-3 min-w-0">
            <span className="md:hidden font-display font-extrabold text-base sentinel-brand-gradient whitespace-nowrap">
              SENTINEL
            </span>
            <button
              type="button"
              onClick={() => onNavigate(hasActiveIncident ? 'incident' : 'dashboard')}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[13px] font-medium border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F6FFF] ${
                hasActiveIncident
                  ? 'bg-[#FF4D5E]/15 border-[#FF4D5E]/40 text-[#FF4D5E]'
                  : 'bg-[#2FD38C]/15 border-[#2FD38C]/35 text-[#2FD38C]'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  hasActiveIncident ? 'bg-[#FF4D5E] animate-ping' : 'bg-[#2FD38C]'
                }`}
                aria-hidden="true"
              />
              <span>{hasActiveIncident ? 'Incident active' : 'All systems operational'}</span>
            </button>
          </div>

          {/* Right: Language, Sound, Theme, Clock, Avatar */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Language Selector */}
            <div className="relative flex items-center">
              <Languages className="w-4 h-4 text-[#3D8BFF] absolute left-2.5 pointer-events-none" aria-hidden="true" />
              <select
                value={language}
                onChange={(e) => onChangeLanguage(e.target.value as LanguageCode)}
                aria-label="Select interface and voice language"
                className="pl-8 pr-3 py-1.5 rounded-lg bg-[#1B1F26] border border-[#262B34] text-[13px] text-[#FAF6EE] hover:border-[#3D8BFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F6FFF] cursor-pointer"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nativeLabel} ({lang.label})
                  </option>
                ))}
              </select>
            </div>

            {/* Sound & Alerts Control */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  if (!soundUnlocked) {
                    onEnableSound();
                  } else {
                    setAudioMenuOpen((o) => !o);
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-medium border transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F6FFF] ${
                  !soundUnlocked
                    ? 'bg-[#1F6FFF] border-[#3D8BFF] text-white shadow-[0_0_16px_rgba(31,111,255,0.45)] hover:bg-[#0A52E0]'
                    : muted
                      ? 'bg-[#1B1F26] border-[#262B34] text-[#D9C7A3]'
                      : sirenActive
                        ? 'bg-[#FF4D5E] border-[#FF4D5E] text-white'
                        : 'bg-[#1B1F26] border-[#262B34] text-[#FAF6EE] hover:border-[#3D8BFF]'
                }`}
                aria-label="Alert sound controls"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span className="hidden sm:inline">
                  {!soundUnlocked
                    ? 'Enable Alerts & Sound'
                    : muted
                      ? 'Sound Muted'
                      : sirenActive
                        ? 'Siren Active'
                        : 'Alerts Ready'}
                </span>
              </button>

              {audioMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-xl bg-[#14171C] border border-[#262B34] shadow-2xl p-3.5 z-50 space-y-3">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-semibold text-[#FAF6EE]">Alert Audio Status</span>
                    <span className="text-[#2FD38C] font-medium">
                      {soundUnlocked ? 'Armed' : 'Locked'}
                    </span>
                  </div>
                  <div>
                    <div className="flex justify-between text-[12px] text-[#D9C7A3] mb-1">
                      <span>Volume</span>
                      <span className="font-mono-tabular">{Math.round(volume * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={volume}
                      onChange={(e) => onVolumeChange(Number(e.target.value))}
                      className="w-full accent-[#1F6FFF]"
                      aria-label="Alert volume"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onTestSound}
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#1F6FFF] hover:bg-[#0A52E0] text-white text-[12px] font-semibold"
                    >
                      Test Sound
                    </button>
                    <button
                      type="button"
                      onClick={onToggleMute}
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#262B34] hover:bg-[#323844] text-[#FAF6EE] text-[12px] font-medium"
                    >
                      {muted ? 'Unmute' : 'Mute'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="p-2 rounded-lg bg-[#1B1F26] border border-[#262B34] text-[#FAF6EE] hover:border-[#3D8BFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F6FFF]"
              aria-label={darkMode ? 'Switch to Sand Light Canvas' : 'Switch to Dark Charcoal Canvas'}
              title={darkMode ? 'Switch to Sand + Charcoal theme' : 'Switch to Full Charcoal Dark theme'}
            >
              {darkMode ? <Sun className="w-4 h-4 text-[#F5B544]" /> : <Moon className="w-4 h-4 text-[#3D8BFF]" />}
            </button>

            {/* Live Clock */}
            <div className="hidden lg:block font-mono-tabular text-[13px] text-[#D9C7A3] px-2">
              {clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </div>

            {/* Operator Avatar */}
            <div
              className="w-8 h-8 rounded-full overflow-hidden border border-[#3D8BFF]/60 bg-[#1B1F26] flex items-center justify-center shrink-0"
              title="Sarah Jenkins · On-Call SRE (Simulated Operator)"
            >
              {!avatarError ? (
                <img
                  src="/src/assets/images/avatar_ops_lead_1796468600451.jpg"
                  alt="Sarah Jenkins, On-Call SRE"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-[12px] font-bold text-[#FAF6EE]">SJ</span>
              )}
            </div>
          </div>
        </header>

        {/* Voice Availability Notice (friendly non-blocking banner if selected voice missing) */}
        {voiceStatus && !voiceStatus.voiceFound && voiceStatus.message && (
          <div className="px-4 lg:px-6 py-2 bg-[#1B1F26] text-[#F5B544] border-b border-[#262B34] text-[13px] flex items-center justify-between gap-2">
            <span>{voiceStatus.message}</span>
          </div>
        )}

        {/* Critical Incident Emergency Banner (Synchronized with Siren) */}
        {isCriticalUnacked && activeIncident && (
          <div
            role="alert"
            className="px-4 lg:px-6 py-3 bg-[#FF4D5E] text-white flex flex-wrap items-center justify-between gap-3 shadow-lg"
          >
            <div className="flex items-center gap-3 min-w-0">
              <AlertOctagon className="w-5 h-5 shrink-0 animate-alert-shake" />
              <div className="min-w-0">
                <div className="text-[13px] font-extrabold tracking-wide uppercase">
                  CRITICAL INCIDENT · {activeIncident.id}
                </div>
                <div className="text-sm font-medium truncate">
                  {activeIncident.title}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onSpeakAlert}
                className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[13px] font-semibold whitespace-nowrap"
              >
                Speak Alert
              </button>
              <button
                type="button"
                onClick={onAcknowledgeCritical}
                className="px-4 py-1.5 rounded-lg bg-[#0E1013] hover:bg-[#1B1F26] text-white text-[13px] font-bold whitespace-nowrap shadow"
              >
                Acknowledge & Stop Siren
              </button>
            </div>
          </div>
        )}

        {/* Mobile Disclaimer Strip */}
        <div className="md:hidden px-4 py-1.5 bg-[#1B1F26] text-[#D9C7A3] text-[12px] flex items-center justify-between border-b border-[#262B34]">
          <span>Fake data only. IT demo, not patient care.</span>
          <span className="font-semibold text-[#3D8BFF]">{demoMode ? 'Demo ON' : 'Sandbox'}</span>
        </div>

        {/* Main Viewport Canvas (Sand #F3EBDC in Light, Charcoal #0E1013 in Dark) */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 md:pb-10 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation (Compact <= 15% viewport height) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#0E1013] border-t border-[#262B34] px-2 py-1.5 flex items-center justify-around"
        aria-label="Mobile Navigation"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = currentPage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded-lg min-h-[44px] text-[11px] font-medium ${
                active ? 'text-[#3D8BFF]' : 'text-[#D9C7A3]/80'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="whitespace-nowrap">{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
