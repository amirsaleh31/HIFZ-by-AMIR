import { FastForward, Lock, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { playSoftTasbihChime } from '../../lib/dhikr-tasbih-engine';
import { TREASURE_TIERS, type TreasureTier } from '../../lib/treasure-vault-assets';

interface TreasureVaultChestProps {
  milestoneCount: number;
  pendingCount: number;
  previewTier?: TreasureTier;
  soundEnabled: boolean;
  skipAnimationDefault: boolean;
  nextMilestoneRemaining: number;
  nextMilestoneTarget: number;
  onToggleSkipAnimation: (next: boolean) => void;
  onOpenComplete: () => void;
  onGoCounter: () => void;
}

/**
 * Lightweight 3D-inspired luxury royal black & gold treasure chest.
 * Respects `prefers-reduced-motion`, offers instant «تخطي الحركة», and uses pure CSS transforms.
 */
export function TreasureVaultChest({
  milestoneCount,
  pendingCount,
  previewTier = 'royal',
  soundEnabled,
  skipAnimationDefault,
  nextMilestoneRemaining,
  nextMilestoneTarget,
  onToggleSkipAnimation,
  onOpenComplete,
  onGoCounter,
}: TreasureVaultChestProps) {
  const [phase, setPhase] = useState<'sealed' | 'unlocking' | 'open'>('sealed');
  const tierMeta = TREASURE_TIERS[previewTier] ?? TREASURE_TIERS.royal;

  useEffect(() => {
    setPhase('sealed');
  }, [milestoneCount]);

  if (pendingCount === 0) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-[#E5D7B1] bg-white p-8 text-center space-y-4 dark:border-[#2A251A] dark:bg-[#121216]">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl border border-[#D4C396] bg-[#FAF4E5] text-[#8C6A1D] dark:border-[#3A3222] dark:bg-[#1A160E] dark:text-[#D4AF37]">
          <Lock className="h-9 w-9" aria-hidden="true" />
        </div>
        <h3 className="font-editorial text-2xl font-bold">خزانة الكنوز بانتظار المحطة القادمة</h3>
        <p className="text-xs leading-6 text-[#625947] dark:text-[#B5AC98] tabular-nums">
          متبقٍ {nextMilestoneRemaining.toLocaleString('ar-EG')} تسبيحة للوصول إلى المحطة{' '}
          {nextMilestoneTarget.toLocaleString('ar-EG')} وفتح صندوق كنز جديد تختار منه ما تحب.
        </p>
        <p className="text-[11px] text-[#7A715F] dark:text-[#9F9684]">
          العبادة غاية مستقلة عن المكافآت، والصناديق وسيلة تشجيع هادئة فقط دون أي ضغط أو خسارة.
        </p>
        <button
          type="button"
          onClick={onGoCounter}
          className="inline-flex min-h-[46px] items-center justify-center rounded-xl bg-[#D4AF37] px-6 text-sm font-bold text-[#14110A] cursor-pointer hover:bg-[#E7C86B]"
        >
          العودة للعداد المركزي
        </button>
      </div>
    );
  }

  const triggerOpen = (instant = false) => {
    if (soundEnabled) playSoftTasbihChime();
    if (instant || skipAnimationDefault) {
      onOpenComplete();
      return;
    }
    setPhase('unlocking');
    window.setTimeout(() => setPhase('open'), 280);
    window.setTimeout(() => onOpenComplete(), 920);
  };

  return (
    <div className="mx-auto max-w-xl py-4">
      <div className="relative overflow-hidden rounded-3xl border border-[#D4AF37]/50 bg-gradient-to-b from-[#17130C] via-[#100D08] to-[#080706] p-7 text-center text-[#F8EED3] shadow-[0_24px_60px_rgba(0,0,0,0.45)] sm:p-10">
        {/* Soft golden sanctuary halo behind chest */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl transition-opacity duration-700 ${
            phase === 'sealed' ? 'bg-[#D4AF37]/15 opacity-70' : 'bg-[#F4D98D]/35 opacity-100'
          }`}
        />

        <div className="relative z-10 space-y-6">
          <div className="space-y-1.5 text-xs">
            <p className="font-semibold text-[#E5C97B]">
              HIFZ TREASURE VAULT · خزانة الكنوز
            </p>
            <p className="text-[#D4CCB8]">
              محطة {milestoneCount.toLocaleString('ar-EG')} تسبيحة · {tierMeta.labelAr}
            </p>
          </div>

          {/* 3D-inspired CSS Treasure Chest */}
          <div
            className="relative mx-auto flex h-48 w-64 items-center justify-center"
            style={{ perspective: '900px' }}
          >
            {/* Subtle Floor Shadow */}
            <div
              aria-hidden="true"
              className="absolute bottom-2 h-6 w-48 rounded-full bg-black/70 blur-md"
            />

            {/* Light Beam escaping when open */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute bottom-16 h-28 w-40 rounded-t-full bg-gradient-to-t from-[#F4D98D]/65 via-[#D4AF37]/20 to-transparent blur-md transition-all duration-500 ${
                phase === 'open' ? 'opacity-100 scale-110' : 'opacity-0 scale-75'
              }`}
            />

            <button
              type="button"
              onClick={() => triggerOpen(false)}
              aria-label="افتح صندوق الكنز"
              className="group relative h-32 w-52 cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-[#D4AF37]/60"
            >
              {/* Chest Lid */}
              <div
                className={`absolute inset-x-0 top-0 h-14 origin-bottom rounded-t-2xl border-2 border-[#D4AF37] bg-gradient-to-b from-[#3A2D15] via-[#221A0C] to-[#141008] shadow-[inset_0_2px_10px_rgba(244,217,141,0.3)] transition-transform duration-500 motion-reduce:transition-none ${
                  phase === 'open'
                    ? '-translate-y-4 -rotate-x-45'
                    : phase === 'unlocking'
                      ? '-translate-y-1 motion-safe:scale-[1.03]'
                      : 'group-hover:-translate-y-1'
                }`}
                style={
                  phase === 'open'
                    ? { transform: 'translateY(-18px) rotateX(62deg)' }
                    : undefined
                }
              >
                <div className="mx-auto mt-2 h-2 w-36 rounded-full bg-gradient-to-l from-[#F6E2A2] via-[#D4AF37] to-[#8C6720]" />
                <div className="mt-2 flex justify-between px-4">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F2D583]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F2D583]" />
                </div>
              </div>

              {/* Chest Base */}
              <div className="absolute inset-x-0 bottom-0 h-20 rounded-b-2xl border-2 border-[#D4AF37] bg-gradient-to-b from-[#1E180D] via-[#120F09] to-[#0A0805] shadow-[inset_0_1px_12px_rgba(212,175,55,0.22),0_12px_28px_rgba(0,0,0,0.65)]">
                {/* Vertical gold straps */}
                <span className="absolute inset-y-0 right-5 w-2.5 bg-gradient-to-b from-[#F5E0A0] via-[#C89B2D] to-[#7D5B17]" />
                <span className="absolute inset-y-0 left-5 w-2.5 bg-gradient-to-b from-[#F5E0A0] via-[#C89B2D] to-[#7D5B17]" />
                {/* Center Clasp Lock */}
                <span
                  className={`absolute left-1/2 -top-3.5 flex h-9 w-9 -translate-x-1/2 items-center justify-center rounded-lg border-2 border-[#F6E2A2] bg-gradient-to-b from-[#E5C15C] to-[#9E7621] text-[#14110A] shadow-md transition-transform duration-300 ${
                    phase !== 'sealed' ? 'motion-safe:scale-110' : ''
                  }`}
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
            </button>
          </div>

          <div className="space-y-2">
            <h3 className="font-editorial text-3xl font-bold text-white">
              {phase === 'open' ? 'جارٍ الكشف عن كنوزك...' : 'صندوق كنز ذهبي جاهز للاكتشاف'}
            </h3>
            <p className="mx-auto max-w-md text-xs leading-6 text-[#CFC6B0]">
              ستظهر لك مجموعة متنوعة من الكنوز الرقمية القابلة للتنزيل والمقتنيات الحصرية داخل التطبيق. يمكنك معاينة كل هدية قبل اختيارها، ولن تتكرر الهدايا ضمن نفس الدورة.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={phase !== 'sealed'}
              onClick={() => triggerOpen(false)}
              className="inline-flex min-h-[50px] items-center gap-2 rounded-xl bg-[#D4AF37] px-8 text-sm font-bold text-[#14110A] cursor-pointer transition-colors hover:bg-[#E9CB70] disabled:opacity-75"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>{phase === 'sealed' ? 'افتح صندوق الكنز' : 'جارٍ الفتح...'}</span>
            </button>

            <button
              type="button"
              onClick={() => triggerOpen(true)}
              className="inline-flex min-h-[50px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-4 text-xs font-semibold text-[#E8DFC8] cursor-pointer hover:bg-white/10"
            >
              <FastForward className="h-4 w-4" aria-hidden="true" />
              <span>تخطي الحركة</span>
            </button>
          </div>

          <label className="inline-flex items-center justify-center gap-2 text-[11px] text-[#BFB59F] cursor-pointer">
            <input
              type="checkbox"
              checked={skipAnimationDefault}
              onChange={(e) => onToggleSkipAnimation(e.target.checked)}
              className="h-4 w-4 accent-[#D4AF37]"
            />
            <span>تخطي حركة الصندوق تلقائيًا في المرات القادمة</span>
          </label>
        </div>
      </div>
    </div>
  );
}
