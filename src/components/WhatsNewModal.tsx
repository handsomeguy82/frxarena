import React, { useEffect, useState } from 'react';
import { X, Sparkles, Gift, Copy, Check, ArrowRight, Pencil, Clock } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { copyTextToClipboard } from '../game/clipboard';
import { socialClient } from '../game/socialClient';
import type { WhatsNewGiftCodeEntry, WhatsNewPayload, WhatsNewSectionPayload } from '../game/types';

interface WhatsNewModalProps {
  onClose: () => void;
  onHideForOneHour?: () => void;
  onGoToCredits: () => void;
  onOpenAdminEditor?: () => void;
}

const BADGE_COLOR_CLASSES: Record<WhatsNewSectionPayload['badgeColor'], string> = {
  amber: 'bg-orange-500/20 border-orange-400/50 text-orange-300',
  rose: 'bg-rose-500/20 border-rose-400/50 text-rose-300',
  sky: 'bg-sky-500/20 border-sky-400/50 text-sky-300',
  emerald: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300',
};

const DEFAULT_WHATS_NEW: WhatsNewPayload = {
  version: 'UPDATE 11',
  subtitle: 'Shop Ngày • Nhiệm Vụ Thông Minh • Vòng Quay Vé Gacha • Bot Nổi Điên • Khoe Mythical Cầu Vồng',
  updatedAt: 0,
  sections: [
    {
      badge: 'SHOP NGÀY & GACHA',
      badgeColor: 'rose',
      title: 'Shop Ngày Đồng Bộ Toàn Server & Khoe Skin Mythical Cầu Vồng',
      items: [
        'Shop Ngày mới bán 2 vật phẩm mỗi ngày với số lượng ngẫu nhiên 5–10 (mua sẽ trừ tồn kho trực tiếp cho toàn server): Boost May Mắn (+10% Gacha, 10 phút) & Boost Coin (+25% Xu trận, 10 phút) — mua nhiều cộng dồn thời gian.',
        'Vòng Quay May Mắn hàng ngày đổi toàn bộ phần thưởng sang 100% Vé Gacha Skin (1–10 Vé).',
        'Thêm nút Khoe Bạn Bè khi quay trúng skin Legend hoặc Mythical; skin Mythical có hiệu ứng glint ánh xạ cầu vồng.',
      ],
    },
    {
      badge: 'NHIỆM VỤ & THÀNH TỰU',
      badgeColor: 'sky',
      title: 'Nhiệm Vụ Thông Minh (10 Ngày / 20 Tuần) & 4 Danh Hiệu Mới',
      items: [
        'Thêm 50 nhiệm vụ tuần mới (cày 3–4 ngày): thời gian chơi (3 tiếng), block sát thương (100–300), damage gây ra (30k–50k), đánh Boss, kill Bot và đấu Online.',
        'Thưởng Xu & Vé Gacha tuần tăng x1.3; nhiệm vụ yêu cầu dùng tướng tự động lọc thông minh theo nhân vật bạn đã sở hữu.',
        'Cân bằng lại Thành Tựu nhẹ nhàng hơn (không hardcore) và bổ sung 4 danh hiệu mới: Cựu Binh Đấu Trường, Kẻ Đi Bão, Ngôi Sao May Mắn, Chỉ Huy Raid.',
      ],
    },
    {
      badge: 'CÂN BẰNG BOT & RAID',
      badgeColor: 'emerald',
      title: 'Buff Co-op Raid Boss, Bot Mới & Sự Kiện Chống Cày Trận 21',
      items: [
        'Chơi Co-op Raid Boss cùng bạn bè được buff +10% đủ cả 7 chỉ số cho mỗi người bạn trong đội.',
        'Chỉnh chỉ số Bot: Easy (-25% HP/DMG/Speed/Nhảy, +25% CD) • Normal (+10% / -10% CD) • Hard (+15% / -15% CD) • Expert (+20% / -20% CD).',
        'Ép Bot dùng 1 tướng liên tục 20 ván → trận 21 Bot sẽ NỔI ĐIÊN kèm thoại đặc biệt (x2 HP, x2 DMG, giảm nửa CD). Thắng được thì tướng đó bị cấm cho Bot trong 1 giờ.',
        'Cân bằng Tù và khai cuộc: chỉ cho 40% Nộ khởi đầu ở Lv.10.',
      ],
    },
    {
      badge: 'RIÊNG TƯ & QUẢN TRỊ',
      badgeColor: 'amber',
      title: 'Hồ Sơ Chỉ Bạn Bè, Chỉnh Mốc RP Rank & Ban/Unban',
      items: [
        'Thêm chế độ riêng tư 3 mức cho hồ sơ: Công khai / Chỉ bạn bè được xem / Riêng tư.',
        'Admin có thể chỉnh mức RP tối thiểu cho từng hạng (VD: Vàng = 1.000 RP) đồng bộ ngay toàn server.',
        'Bổ sung tính năng Ban / Unban tài khoản; người chơi bị khóa sẽ thấy thông báo lý do rõ ràng.',
      ],
    },
  ],
};

const PUBLIC_UPDATE_CODES: WhatsNewGiftCodeEntry[] = [
  { code: 'TAMBIETTITANVAMRBIT', reward: '300 Xu' },
  { code: 'UPDATE7VUIVE', reward: '300 Xu' },
];

export const WhatsNewModal: React.FC<WhatsNewModalProps> = ({
  onClose,
  onHideForOneHour,
  onGoToCredits,
  onOpenAdminEditor,
}) => {
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [liveContent, setLiveContent] = useState<WhatsNewPayload | null>(
    () => socialClient.getState().whatsNew
  );
  const [isAdminUnlocked, setIsAdminUnlocked] = useState<boolean>(
    () => Boolean(socialClient.getAdminState())
  );

  useEffect(() => {
    const unsub = socialClient.subscribe((snap) => {
      if (snap.whatsNew) {
        setLiveContent(snap.whatsNew);
      }
    });
    const unsubAdmin = socialClient.subscribeAdmin((adminSnap) => {
      setIsAdminUnlocked(Boolean(adminSnap));
    });
    void socialClient.fetchWhatsNew();
    return () => {
      unsub();
      unsubAdmin();
    };
  }, []);

  const display = liveContent && liveContent.sections?.length > 0 ? liveContent : DEFAULT_WHATS_NEW;
  const displayGiftCodes = Array.isArray(display.giftCodes)
    ? display.giftCodes
    : PUBLIC_UPDATE_CODES;
  const displayGiftTitle = display.giftTitle || 'Giftcode Quà Tặng';
  const displayGiftSubtitle =
    display.giftSubtitle || 'Nhập tại mục Credits để nhận ngay phần thưởng mỗi mã!';

  const handleCopy = async (code: string) => {
    soundEngine.playSfx('click');
    const copied = await copyTextToClipboard(code);
    if (copied) {
      setCopiedCode(code);
      setTimeout(() => setCopiedCode((prev) => (prev === code ? null : prev)), 1800);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div className="bg-[#141824] border border-slate-700 rounded-2xl w-full max-w-2xl max-h-[90dvh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-800 bg-[#0F131F]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-amber-300">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-white leading-none">
                Có gì mới?
              </h2>
              <p className="text-[11px] font-mono-num text-amber-400 font-bold mt-0.5">
                {display.version} · {display.subtitle}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              soundEngine.playSfx('click');
              onClose();
            }}
            className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Changelog Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-3.5">
          {display.sections.map((item, sIdx) => (
            <div
              key={`${item.title}_${sIdx}`}
              className="bg-[#0F131F] border border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-2"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded border text-[10px] font-mono-num font-bold uppercase ${
                    BADGE_COLOR_CLASSES[item.badgeColor] || BADGE_COLOR_CLASSES.amber
                  }`}
                >
                  {item.badge}
                </span>
                <h3 className="font-display text-lg sm:text-xl font-bold uppercase text-white">
                  {item.title}
                </h3>
              </div>
              <ul className="space-y-1 text-xs sm:text-[13px] text-slate-300 leading-relaxed list-disc pl-4">
                {item.items.map((line, idx) => (
                  <li key={idx}>{line}</li>
                ))}
              </ul>
            </div>
          ))}

          {/* Giftcode Highlight Card */}
          {displayGiftCodes.length > 0 && (
            <div className="bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 border border-amber-400/50 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-300 shrink-0">
                    <Gift className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold uppercase text-amber-300">
                      {displayGiftTitle}
                    </div>
                    <div className="text-xs text-slate-300">{displayGiftSubtitle}</div>
                  </div>
                </div>
                <button
                  onClick={() => {
                    soundEngine.playSfx('click');
                    onGoToCredits();
                  }}
                  className="px-3.5 min-h-[36px] rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shrink-0 whitespace-nowrap"
                >
                  Nhập ngay
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {displayGiftCodes.map((entry) => {
                  const isCopied = copiedCode === entry.code;
                  return (
                    <div
                      key={entry.code}
                      className="flex items-center justify-between gap-2 bg-slate-950/70 border border-amber-400/30 rounded-lg px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="font-mono-num text-xs sm:text-sm font-bold text-white truncate">
                          {entry.code}
                        </div>
                        <div className="text-[11px] font-mono-num text-amber-300 font-semibold truncate">
                          {entry.reward.startsWith('+') ? entry.reward : `+${entry.reward}`}
                        </div>
                      </div>
                      <button
                        onClick={() => handleCopy(entry.code)}
                        className="px-2.5 min-h-[34px] rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1 shrink-0 whitespace-nowrap"
                      >
                        {isCopied ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {isCopied ? 'Đã chép' : 'Copy'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-800 bg-[#0F131F] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {isAdminUnlocked && onOpenAdminEditor && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSfx('click');
                  onOpenAdminEditor();
                }}
                className="px-3.5 min-h-[40px] rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/50 text-amber-300 text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5" />
                Sửa Bảng &amp; Code (Admin)
              </button>
            )}
            {onHideForOneHour && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playSfx('click');
                  onHideForOneHour();
                }}
                className="px-3.5 min-h-[40px] rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Clock className="w-3.5 h-3.5 text-slate-300" />
                Không hiển thị lại trong 1 giờ tới
              </button>
            )}
          </div>
          <button
            onClick={() => {
              soundEngine.playSfx('click');
              onClose();
            }}
            className="px-6 min-h-[40px] rounded-lg bg-red-600 hover:bg-red-500 text-white font-display text-lg font-bold uppercase tracking-wide transition-colors"
          >
            Đã hiểu, chiến thôi!
          </button>
        </div>
      </div>
    </div>
  );
};
