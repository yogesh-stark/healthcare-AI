import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  BookOpen,
  Box,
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

export type PageId = 'dashboard' | '3d-twin' | 'incident' | 'history' | 'architecture' | 'about';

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

const NAV_ITEMS: Array<{ id: PageId; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Dash', icon: Activity },
  { id: '3d-twin', label: '3D Infra Twin', shortLabel: '3D Twin', icon: Box },
  { id: 'incident', label: 'Incident', shortLabel: 'Incident', icon: AlertOctagon },
  { id: 'history', label: 'History', shortLabel: 'History', icon: History },
  { id: 'architecture', label: 'Architecture', shortLabel: 'Arch', icon: Network },
  { id: 'about', label: 'About & Setup', shortLabel: 'About', icon: BookOpen },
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
  const is3dPage = currentPage === '3d-twin';

  return (
    <div
      className={`min-h-screen flex flex-col md:flex-row relative ${
        isCriticalUnacked ? 'critical-frame-glow' : ''
      }`}
    >
      {/* Mixed Chromatic Ambient Background Layer (skip extra blur over WebGL 3D page) */}
      {!is3dPage && (
        <div className="pointer-events-none fixed inset-0 overflow-hidden z-0" aria-hidden="true">
          <div className="sentinel-dot-grid absolute inset-0 opacity-85" />
          <div
            className="ambient-orb absolute -top-24 right-[10%] w-[430px] h-[430px] rounded-full blur-3xl opacity-25 dark:opacity-20"
            style={{ background: 'radial-gradient(circle, #FF3D7F 0%, transparent 70%)' }}
          />
          <div
            className="ambient-orb absolute top-[35%] left-[18%] w-[360px] h-[360px] rounded-full blur-3xl opacity-20 dark:opacity-15"
            style={{
              background: 'radial-gradient(circle, #00E5FF 0%, transparent 70%)',
              animationDelay: '-4s',
            }}
          />
          <div
            className="ambient-orb absolute bottom-[-110px] right-[24%] w-[400px] h-[400px] rounded-full blur-3xl opacity-25 dark:opacity-15"
            style={{
              background: 'radial-gradient(circle, #C8FF2E 0%, transparent 70%)',
              animationDelay: '-8s',
            }}
          />
        </div>
      )}

      {/* Desktop Obsidian-Plum Sidebar */}
      <aside
        className={`hidden md:flex flex-col shrink-0 z-20 bg-[#12091E] text-[#F6F0FF] border-r-2 border-[#332052] transition-[width] duration-200 ${
          collapsed ? 'w-[82px]' : 'w-[266px]'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-[#332052] bg-gradient-to-r from-[#12091E] to-[#1D1030]">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8FF2E] rounded-lg p-1"
            aria-label="Project Sentinel Home"
          >
            <div className="w-9 h-9 rounded-xl bg-[#1B102B] border border-[#C8FF2E]/60 flex items-center justify-center shadow-[0_0_16px_rgba(200,255,46,0.3)] shrink-0">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M12 2.5L4.5 5.6V11.4C4.5 16.3 7.7 20.6 12 21.9C16.3 20.6 19.5 16.3 19.5 11.4V5.6L12 2.5Z"
                  stroke="#C8FF2E"
                  strokeWidth="1.9"
                />
                <path
                  d="M7.5 12H9.8L11.2 9L13.1 14.8L14.5 12H16.5"
                  stroke="#00E5FF"
                  strokeWidth="1.8"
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
                <div className="text-[11px] text-[#00E5FF] font-semibold whitespace-nowrap truncate">
                  Hospital IT Console
                </div>
              </div>
            )}
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="p-1.5 rounded-lg text-[#C8FF2E] hover:text-white hover:bg-[#2E1D47] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8FF2E]"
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
                className={`w-full relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8FF2E] ${
                  active
                    ? 'bg-gradient-to-r from-[#2D1A4A] to-[#1D1233] text-[#C8FF2E] border border-[#C8FF2E]/45 shadow-[0_0_20px_rgba(200,255,46,0.16)]'
                    : 'text-[#D6C8F0] hover:bg-[#1D1030] hover:text-[#00E5FF] border border-transparent'
                }`}
              >
                {active && (
                  <span
                    className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#C8FF2E] shadow-[0_0_12px_rgba(200,255,46,0.9)]"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active
                      ? 'text-[#C8FF2E]'
                      : showIncidentAlert
                        ? 'text-[#FF3D7F]'
                        : item.id === '3d-twin'
                          ? 'text-[#00E5FF]'
                          : 'text-[#FF9422]'
                  }`}
                />
                {!collapsed && (
                  <span className="flex-1 text-left whitespace-nowrap truncate">{item.label}</span>
                )}
                {!collapsed && showIncidentAlert && (
                  <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-[#FF3D7F] text-white">
                    Live
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Simulation & Safety Controls */}
        {!collapsed && (
          <div className="p-3 m-3 rounded-xl bg-[#1B102B] border border-[#FF9422]/40 space-y-3">
            <label className="flex items-start justify-between gap-2 cursor-pointer">
              <div>
                <div className="text-[13px] font-bold text-[#C8FF2E]">Demo mode</div>
                <div className="text-[12px] leading-snug text-[#D6C8F0]/85">
                  Simulation: no real systems are touched
                </div>
              </div>
              <input
                type="checkbox"
                checked={demoMode}
                onChange={(e) => onToggleDemoMode(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#C8FF2E] rounded cursor-pointer"
                aria-label="Toggle Demo Mode"
              />
            </label>

            <div className="h-px bg-[#332052]" />

            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <span className="text-[12px] text-[#FAF0D7]">Test AI Fallback Mode</span>
              <input
                type="checkbox"
                checked={simulateAiFailure}
                onChange={(e) => onToggleAiFallback(e.target.checked)}
                className="h-4 w-4 accent-[#FF9422] rounded cursor-pointer"
                aria-label="Simulate AI failure fallback"
              />
            </label>
          </div>
        )}

        {/* Mandatory Visible Disclaimer */}
        <div className="px-4 py-3 border-t border-[#332052] bg-[#0D0617]">
          {collapsed ? (
            <div className="flex justify-center" title="Fake data only. IT operations demo, not for patient care.">
              <Info className="w-4 h-4 text-[#FF9422]" />
            </div>
          ) : (
            <div className="flex items-start gap-2 text-[12px] leading-snug text-[#FAF0D7]">
              <ShieldCheck className="w-4 h-4 text-[#00E5FF] shrink-0 mt-0.5" />
              <span>Fake data only. IT operations demo, not for patient care.</span>
            </div>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 z-10">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 px-4 lg:px-6 bg-[#160C24] text-[#F6F0FF] border-b-2 border-[#332052] flex items-center justify-between gap-3">
          {/* Left: Global Telemetry Status + Mobile Title */}
          <div className="flex items-center gap-3 min-w-0">
            <span className="md:hidden font-display font-extrabold text-base sentinel-brand-gradient whitespace-nowrap">
              SENTINEL
            </span>
            <button
              type="button"
              onClick={() => onNavigate(hasActiveIncident ? 'incident' : 'dashboard')}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[13px] font-bold border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8FF2E] ${
                hasActiveIncident
                  ? 'bg-[#FF3D7F]/20 border-[#FF3D7F] text-[#FF85AE]'
                  : 'bg-[#C8FF2E]/15 border-[#C8FF2E]/60 text-[#C8FF2E]'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  hasActiveIncident ? 'bg-[#FF3D7F]' : 'bg-[#00E5FF]'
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
              <Languages className="w-4 h-4 text-[#00E5FF] absolute left-2.5 pointer-events-none" aria-hidden="true" />
              <select
                value={language}
                onChange={(e) => onChangeLanguage(e.target.value as LanguageCode)}
                aria-label="Select interface and voice language"
                className="pl-8 pr-3 py-1.5 rounded-lg bg-[#221438] border border-[#452D6D] text-[13px] text-[#F6F0FF] hover:border-[#00E5FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8FF2E] cursor-pointer"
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
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-bold border transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8FF2E] ${
                  !soundUnlocked
                    ? 'bg-[#C8FF2E] border-[#C8FF2E] text-[#12091E] shadow-[0_0_16px_rgba(200,255,46,0.4)] hover:bg-[#d8ff66]'
                    : muted
                      ? 'bg-[#221438] border-[#452D6D] text-[#D6C8F0]'
                      : sirenActive
                        ? 'bg-[#FF3D7F] border-[#FF3D7F] text-white'
                        : 'bg-[#221438] border-[#00E5FF]/50 text-[#00E5FF] hover:border-[#C8FF2E]'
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
                <div className="absolute right-0 mt-2 w-64 rounded-xl bg-[#160C24] border border-[#452D6D] shadow-2xl p-3.5 z-50 space-y-3">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-semibold text-[#F6F0FF]">Alert Audio Status</span>
                    <span className="text-[#C8FF2E] font-bold">
                      {soundUnlocked ? 'Armed' : 'Locked'}
                    </span>
                  </div>
                  <div>
                    <div className="flex justify-between text-[12px] text-[#D6C8F0] mb-1">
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
                      className="w-full accent-[#C8FF2E]"
                      aria-label="Alert volume"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onTestSound}
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#C8FF2E] hover:bg-[#d8ff66] text-[#12091E] text-[12px] font-bold"
                    >
                      Test Sound
                    </button>
                    <button
                      type="button"
                      onClick={onToggleMute}
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#2E1D47] hover:bg-[#3e2960] text-[#F6F0FF] text-[12px] font-medium"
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
              className="p-2 rounded-lg bg-[#221438] border border-[#452D6D] text-[#FAF0D7] hover:border-[#FF9422] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8FF2E]"
              aria-label={darkMode ? 'Switch to Mixed Pastel + Plum Light Canvas' : 'Switch to Deep Cosmic Plum Dark Canvas'}
              title={darkMode ? 'Switch to Mixed Lavender-Mint-Apricot + Plum theme' : 'Switch to Cosmic Plum Dark theme'}
            >
              {darkMode ? <Sun className="w-4 h-4 text-[#FF9422]" /> : <Moon className="w-4 h-4 text-[#C8FF2E]" />}
            </button>

            {/* Live Clock */}
            <div className="hidden lg:block font-mono-tabular text-[13px] text-[#FF9422] font-semibold px-2">
              {clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </div>

            {/* Operator Avatar */}
            <div
              className="w-8 h-8 rounded-full overflow-hidden border-2 border-[#FF3D7F] bg-[#221438] flex items-center justify-center shrink-0"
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
                <span className="text-[12px] font-bold text-[#C8FF2E]">SJ</span>
              )}
            </div>
          </div>
        </header>

        {/* Voice Availability Notice (only when installed voices are scanned and selected voice is missing) */}
        {voiceStatus && !voiceStatus.voiceFound && voiceStatus.message && (
          <div className="px-4 lg:px-6 py-2 bg-[#1B102B] text-[#FF9422] border-b border-[#332052] text-[13px] flex items-center justify-between gap-2">
            <span>{voiceStatus.message}</span>
          </div>
        )}

        {/* Critical Incident Emergency Banner (Synchronized with Siren) */}
        {isCriticalUnacked && activeIncident && (
          <div
            role="alert"
            className="px-4 lg:px-6 py-3 bg-gradient-to-r from-[#FF3D7F] via-[#D92B68] to-[#FF9422] text-white flex flex-wrap items-center justify-between gap-3 shadow-lg"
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
                className="px-3 py-1.5 rounded-lg bg-[#12091E]/35 hover:bg-[#12091E]/55 text-white text-[13px] font-semibold whitespace-nowrap"
              >
                Speak Alert
              </button>
              <button
                type="button"
                onClick={onAcknowledgeCritical}
                className="px-4 py-1.5 rounded-lg bg-[#C8FF2E] hover:bg-[#d8ff66] text-[#12091E] text-[13px] font-extrabold whitespace-nowrap shadow"
              >
                Acknowledge & Stop Siren
              </button>
            </div>
          </div>
        )}

        {/* Mobile Disclaimer Strip */}
        <div className="md:hidden px-4 py-1.5 bg-[#1B102B] text-[#FAF0D7] text-[12px] flex items-center justify-between border-b border-[#332052]">
          <span>Fake data only. IT demo, not patient care.</span>
          <span className="font-bold text-[#C8FF2E]">{demoMode ? 'Demo ON' : 'Sandbox'}</span>
        </div>

        {/* Main Viewport Canvas */}
        <main
          className={
            is3dPage
              ? 'flex-1 w-full relative overflow-hidden min-h-[calc(100vh-4rem)]'
              : 'flex-1 p-4 sm:p-6 lg:p-8 pb-24 md:pb-10 max-w-[1440px] w-full mx-auto'
          }
        >
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation (Compact <= 15% viewport height) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#12091E] border-t-2 border-[#332052] px-1.5 py-1 flex items-center justify-around"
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
              className={`flex flex-col items-center justify-center gap-0.5 px-1.5 py-1 rounded-lg min-h-[44px] text-[11px] font-semibold ${
                active ? 'text-[#C8FF2E]' : 'text-[#D6C8F0]/80'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="whitespace-nowrap">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
