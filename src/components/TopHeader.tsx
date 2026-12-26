import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Dumbbell, Flame, Globe } from 'lucide-react';
import { LANGUAGE_OPTIONS, SupportedLanguage } from '../types/workout';

const MASCOT_SRC = '/src/assets/images/gymlog_mascot_1798264126136.jpg';

interface TopHeaderProps {
  streak: number;
  language: SupportedLanguage;
  onLanguageChange: (lang: SupportedLanguage) => void;
  mascotEnabled: boolean;
  onToggleMascot: () => void;
}

export function TopHeader({
  streak,
  language,
  onLanguageChange,
  mascotEnabled,
  onToggleMascot,
}: TopHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [imgError, setImgError] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const activeLang =
    LANGUAGE_OPTIONS.find((opt) => opt.code === language) ?? LANGUAGE_OPTIONS[0];

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <header className="sticky top-0 z-40 flex items-center justify-between gap-2 border-b-2 border-obsidian bg-cream/95 px-3.5 py-3 backdrop-blur-sm sm:px-4">
      {/* Brand */}
      <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
        <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-xl border-2 border-obsidian bg-marigold-soft poster-shadow sm:h-10 sm:w-10">
          {!imgError ? (
            <img
              src={MASCOT_SRC}
              alt="CheckItIn mascot"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-obsidian">
              <Dumbbell className="h-5 w-5" />
            </div>
          )}
        </div>
        <div className="min-w-0">
          <h1 className="truncate font-display text-base font-extrabold leading-none tracking-tight text-obsidian whitespace-nowrap sm:text-lg">
            CheckItIn
          </h1>
        </div>
      </div>

      {/* Right actions: mascot toggle + streak badge + language dropdown */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={onToggleMascot}
          aria-pressed={mascotEnabled}
          aria-label={mascotEnabled ? 'Hide coach mascot' : 'Show coach mascot'}
          title={mascotEnabled ? 'Mascot On — tap to hide' : 'Mascot Off — tap to show'}
          className={`poster-press relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-obsidian poster-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vermilion focus-visible:ring-offset-1 sm:h-10 sm:w-10 ${
            mascotEnabled ? 'bg-marigold-soft' : 'bg-paper opacity-60'
          }`}
        >
          <img
            src="/mascot/idle.png"
            alt=""
            className={`mascot-sprite h-7 w-7 object-contain transition-all sm:h-8 sm:w-8 ${
              mascotEnabled ? 'grayscale-0' : 'grayscale opacity-65'
            }`}
          />
          {!mascotEnabled && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute h-[2px] w-7 rotate-45 bg-vermilion"
            />
          )}
        </button>

        <div
          data-mascot-anchor="streak"
          className="inline-flex h-9 items-center gap-1 rounded-full border-2 border-obsidian bg-marigold px-2 text-xs font-extrabold text-obsidian tabular-nums whitespace-nowrap sm:h-10 sm:px-2.5"
          aria-label={`Current streak: Day ${streak}`}
        >
          <Flame className="h-3.5 w-3.5 fill-vermilion text-obsidian" aria-hidden="true" />
          <span>Day {streak}</span>
        </div>

        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-haspopup="listbox"
            aria-expanded={menuOpen}
            aria-label="Select coaching language"
            className="poster-press inline-flex h-9 min-w-[68px] items-center justify-between gap-1 rounded-xl border-2 border-obsidian bg-paper px-2 text-xs font-bold text-obsidian poster-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vermilion focus-visible:ring-offset-1 whitespace-nowrap sm:h-10 sm:min-w-[74px] sm:gap-1.5 sm:px-2.5"
          >
            <Globe className="h-3.5 w-3.5 shrink-0 text-vermilion" aria-hidden="true" />
            <span>{activeLang.shortLabel}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
                menuOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {menuOpen && (
            <div
              role="listbox"
              aria-label="Languages"
              className="frame-scroll absolute right-0 mt-2 max-h-64 w-56 max-w-[calc(100vw-24px)] overflow-y-auto overscroll-contain rounded-2xl border-2 border-obsidian bg-paper p-1.5 poster-shadow-lg z-50"
            >
              {LANGUAGE_OPTIONS.map((opt) => {
                const isSelected = opt.code === language;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onLanguageChange(opt.code);
                      setMenuOpen(false);
                    }}
                    className={`flex w-full min-h-[40px] items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-vermilion text-paper'
                        : 'text-obsidian hover:bg-sand/70'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    <span
                      className={`shrink-0 text-[11px] font-semibold ${
                        isSelected ? 'text-paper/90' : 'text-ink-muted'
                      }`}
                    >
                      {opt.nativeLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}