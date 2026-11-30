import React, { useEffect, useId } from 'react';
import { BookOpen, Dumbbell, SlidersHorizontal, Sparkles, UserCheck, X } from 'lucide-react';

interface PlanChoiceOption {
  id: 'solo' | 'books' | 'coach';
  title: string;
  subtitle: string;
  isRecommended?: boolean;
  icon: React.ReactNode;
  buttonClassName: string;
  iconBadgeClassName: string;
  onClick: () => void;
}

interface PlanChoiceModalProps {
  isOpen: boolean;
  isArabic?: boolean;
  title: string;
  subtitle: string;
  buildSoloLabel: string;
  buildSoloDesc: string;
  chooseFromBooksLabel: string;
  chooseFromBooksDesc: string;
  recommendedLabel?: string;
  withCoachLabel: string;
  withCoachDesc: string;
  closeLabel?: string;
  onClose: () => void;
  onSelectSolo: () => void;
  onSelectBooks: () => void;
  onSelectCoach: () => void;
}

const CurlyArrowIcon: React.FC<{ isArabic?: boolean }> = ({ isArabic = false }) => (
  <span className={`plan-choice-arrow inline-flex shrink-0 items-center pt-0.5 ${isArabic ? '-scale-x-100' : ''}`}>
    <svg xmlns="http://www.w3.org/2000/svg" width={40} height={16} viewBox="0 0 38 15" fill="none" aria-hidden="true">
      <path
        fill="white"
        d="M10 7.519l-.939-.344h0l.939.344zm14.386-1.205l-.981-.192.981.192zm1.276 5.509l.537.843.148-.094.107-.139-.792-.611zm4.819-4.304l-.385-.923h0l.385.923zm7.227.707a1 1 0 0 0 0-1.414L31.343.448a1 1 0 0 0-1.414 0 1 1 0 0 0 0 1.414l5.657 5.657-5.657 5.657a1 1 0 0 0 1.414 1.414l6.364-6.364zM1 7.519l.554.833.029-.019.094-.061.361-.23 1.277-.77c1.054-.609 2.397-1.32 3.629-1.787.617-.234 1.17-.392 1.623-.455.477-.066.707-.008.788.034.025.013.031.021.039.034a.56.56 0 0 1 .058.235c.029.327-.047.906-.39 1.842l1.878.689c.383-1.044.571-1.949.505-2.705-.072-.815-.45-1.493-1.16-1.865-.627-.329-1.358-.332-1.993-.244-.659.092-1.367.305-2.056.566-1.381.523-2.833 1.297-3.921 1.925l-1.341.808-.385.245-.104.068-.028.018c-.011.007-.011.007.543.84zm8.061-.344c-.198.54-.328 1.038-.36 1.484-.032.441.024.94.325 1.364.319.45.786.64 1.21.697.403.054.824-.001 1.21-.09.775-.179 1.694-.566 2.633-1.014l3.023-1.554c2.115-1.122 4.107-2.168 5.476-2.524.329-.086.573-.117.742-.115s.195.038.161.014c-.15-.105.085-.139-.076.685l1.963.384c.192-.98.152-2.083-.74-2.707-.405-.283-.868-.37-1.28-.376s-.849.069-1.274.179c-1.65.43-3.888 1.621-5.909 2.693l-2.948 1.517c-.92.439-1.673.743-2.221.87-.276.064-.429.065-.492.057-.043-.006.066.003.155.127.07.099.024.131.038-.063.014-.187.078-.49.243-.94l-1.878-.689zm14.343-1.053c-.361 1.844-.474 3.185-.413 4.161.059.95.294 1.72.811 2.215.567.544 1.242.546 1.664.459a2.34 2.34 0 0 0 .502-.167l.15-.076.049-.028.018-.011c.013-.008.013-.008-.524-.852l-.536-.844.019-.012c-.038.018-.064.027-.084.032-.037.008.053-.013.125.056.021.02-.151-.135-.198-.895-.046-.734.034-1.887.38-3.652l-1.963-.384zm2.257 5.701l.791.611.024-.031.08-.101.311-.377 1.093-1.213c.922-.954 2.005-1.894 2.904-2.27l-.771-1.846c-1.31.547-2.637 1.758-3.572 2.725l-1.184 1.314-.341.414-.093.117-.025.032c-.01.013-.01.013.781.624zm5.204-3.381c.989-.413 1.791-.42 2.697-.307.871.108 2.083.385 3.437.385v-2c-1.197 0-2.041-.226-3.19-.369-1.114-.139-2.297-.146-3.715.447l.771 1.846z"
      />
    </svg>
  </span>
);

export const PlanChoiceModal: React.FC<PlanChoiceModalProps> = ({
  isOpen,
  isArabic = false,
  title,
  subtitle,
  buildSoloLabel,
  buildSoloDesc,
  chooseFromBooksLabel,
  chooseFromBooksDesc,
  recommendedLabel = 'Recommended',
  withCoachLabel,
  withCoachDesc,
  closeLabel = 'Close',
  onClose,
  onSelectSolo,
  onSelectBooks,
  onSelectCoach,
}) => {
  const titleId = useId();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const options: PlanChoiceOption[] = [
    {
      id: 'solo',
      title: buildSoloLabel,
      subtitle: buildSoloDesc,
      icon: <SlidersHorizontal className="h-[18px] w-[18px] text-white" strokeWidth={2.2} />,
      buttonClassName:
        'bg-[#006aff] hover:bg-[#1b7aff] border-[6px] border-[#c0dfff]/35 hover:border-[#b1d8ff]/60 active:border-[4px] shadow-[0_12px_28px_rgba(0,106,255,0.34)]',
      iconBadgeClassName: 'bg-white/20 text-white ring-1 ring-white/25',
      onClick: onSelectSolo,
    },
    {
      id: 'books',
      title: chooseFromBooksLabel,
      subtitle: chooseFromBooksDesc,
      isRecommended: true,
      icon: <BookOpen className="h-[18px] w-[18px] text-[#9bc5ff]" strokeWidth={2.2} />,
      buttonClassName:
        'bg-[#182131] hover:bg-[#1f2b40] border-[6px] border-[#9bc5ff]/25 hover:border-[#b1d8ff]/50 active:border-[4px] shadow-[0_10px_24px_rgba(0,106,255,0.18)]',
      iconBadgeClassName: 'bg-[#006aff]/20 text-[#9bc5ff] ring-1 ring-[#9bc5ff]/25',
      onClick: onSelectBooks,
    },
    {
      id: 'coach',
      title: withCoachLabel,
      subtitle: withCoachDesc,
      icon: <UserCheck className="h-[18px] w-[18px] text-emerald-300" strokeWidth={2.2} />,
      buttonClassName:
        'bg-[#132428] hover:bg-[#193036] border-[6px] border-emerald-300/15 hover:border-emerald-300/40 active:border-[4px] shadow-[0_10px_24px_rgba(0,0,0,0.3)]',
      iconBadgeClassName: 'bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-300/25',
      onClick: onSelectCoach,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        dir={isArabic ? 'rtl' : 'ltr'}
        onClick={(event) => event.stopPropagation()}
        className={`relative w-full max-w-md overflow-hidden rounded-[28px] border border-white/15 bg-gradient-to-b from-[#171d27] via-card to-[#0f131a] p-5 sm:p-6 shadow-[0_24px_64px_rgba(0,0,0,0.7)] ${isArabic ? 'text-right' : 'text-left'}`}
      >
        <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[#70afff]/60 to-transparent" />
        <div className="pointer-events-none absolute -top-20 left-1/2 h-40 w-64 -translate-x-1/2 rounded-full bg-[#006aff]/15 blur-3xl" />

        <div className="relative flex items-start justify-between gap-3 pb-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#006aff]/18 text-[#7ab6ff] ring-1 ring-[#006aff]/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
              <Dumbbell className="h-5 w-5" strokeWidth={2.2} />
            </div>
            <div className="space-y-1">
              <h3 id={titleId} className="text-lg font-bold tracking-[-0.02em] text-white">
                {title}
              </h3>
              <p className="text-xs leading-relaxed text-text-secondary sm:text-sm">
                {subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-text-secondary transition-colors hover:bg-white/[0.12] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7ab6ff]/60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative space-y-3 pt-1">
          {options.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={option.onClick}
              className={`plan-choice-btn group flex w-full items-center justify-between gap-3 rounded-full px-4 py-3 text-white cursor-pointer active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9bc5ff]/70 ${isArabic ? 'text-right' : 'text-left'} ${option.buttonClassName}`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${option.iconBadgeClassName}`}>
                  {option.icon}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-[15px] font-bold tracking-[0.01em] text-white">
                      {option.title}
                    </span>
                    {option.isRecommended && (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-300/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-200 ring-1 ring-amber-300/45">
                        <Sparkles className="h-2.5 w-2.5" strokeWidth={2.4} />
                        {recommendedLabel}
                      </span>
                    )}
                  </div>
                  <div className="truncate text-xs text-white/75">
                    {option.subtitle}
                  </div>
                </div>
              </div>

              <CurlyArrowIcon isArabic={isArabic} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
