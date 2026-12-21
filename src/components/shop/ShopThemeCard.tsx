import { Coins } from "lucide-react";
import { memo, useState, type CSSProperties, type MouseEvent } from "react";
import { DEFAULT_THEME_ID, type ShopTheme } from "../../features/shop";
import type { ShopAccountState } from "../../hooks/shop";
import { ThemePreview } from "../theme";
import { Carousel, Track, Slide, Padlock, EventBadge } from "../../styles/shop/Carousel.styles";

import { useThemeCarousel } from "../../hooks/shop/useThemeCarousel";

const Preview = memo(ThemePreview);
const slots = [-2, -1, 0, 1, 2];

function cardStyle(distance: number): CSSProperties {
  const depth = Math.abs(distance);
  const side = Math.sign(distance);
  const near = Math.min(depth, 1);
  const far = Math.max(0, depth - 1);
  return {
    "--carousel-position": `translateX(${side * (near * 28 + far * 19)}cqw)
      perspective(750px) rotateY(${-side * near * 24}deg) scale(${1 - near * .35 - far * .13})`,
    "--veil": near * .27 + far * .25,
    zIndex: Math.round((3 - depth) * 100),
  } as CSSProperties;
}

interface ShopThemeCardProps {
  themes: ShopTheme[];
  unlocked: string | null;
  wallet: ShopAccountState;
  onOpenDetails: (theme: ShopTheme, trigger: HTMLButtonElement) => void;
}

export default function ShopThemeCard({
  themes, unlocked, wallet, onOpenDetails,
}: ShopThemeCardProps) {
  const count = themes.length;
  const initialTheme = unlocked ?? wallet.account?.equippedThemeId ?? DEFAULT_THEME_ID;
  const initialIndex = themes.findIndex((item) => item.themeId === initialTheme);
  const { center, position, move, handlers, suppressClick } = useThemeCarousel(count, Math.max(0, initialIndex));
  const [celebrated, setCelebrated] = useState<string | null>(null);
  const current = ((center % count) + count) % count;
  const theme = themes[current];
  const equipped = wallet.account?.equippedThemeId === theme.themeId;
  const owns = (id: string) =>
    id === DEFAULT_THEME_ID || wallet.account?.equippedThemeId === id || wallet.account?.ownedThemeIds.includes(id);
  const defaultEquipped = equipped && theme.themeId === DEFAULT_THEME_ID;
  const owned = owns(theme.themeId);
  const opening = owned && unlocked === theme.themeId && celebrated !== unlocked;

  function details(event: MouseEvent<HTMLButtonElement>) {
    onOpenDetails(theme, event.currentTarget);
  }

  return (
    <Carousel
      aria-label="테마 선택"
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          move(event.key === "ArrowLeft" ? -1 : 1);
        }
      }}
    >
      <Track
        {...handlers}
        onDragStart={(event) => event.preventDefault()}
        onClickCapture={(event) => {
          if (event.detail && suppressClick.current) {
            event.stopPropagation();
            suppressClick.current = false;
          }
        }}
      >
        {(count > 1 ? slots : [0]).map((offset) => {
          const item = themes[(current + offset + count) % count];
          const locked = !!wallet.account && !owns(item.themeId);
          const reveal = offset === 0 && opening;
          return (
            <Slide
              key={center + offset}
              style={cardStyle(center + offset - position)}
              tabIndex={offset === 0 ? 0 : -1}
              type="button"
              data-side={offset}
              data-locked={locked}
              data-opening={!!reveal}
              aria-label={offset ? item.name + " 선택" : item.name + " 상세 보기"}
              onClick={offset ? () => move(offset) : details}
            >
              <Preview themeId={item.themeId} />
              {item.themeId === "theme_christmas" && (
                <EventBadge data-snow-exclude>이벤트 한정 테마</EventBadge>
              )}
              {(locked || reveal) && (
                <Padlock
                  viewBox="0 0 64 72"
                  aria-hidden="true"
                  onAnimationEnd={(event) => {
                    if (reveal && event.target === event.currentTarget) {
                      setCelebrated(item.themeId);
                    }
                  }}
                >
                  <path d="M17 34V22a15 15 0 0 1 30 0v12" fill="none"
                    stroke="#fff" strokeWidth="8" strokeLinecap="round" />
                  <rect x="5" y="28" width="54" height="39" rx="10" fill="#fff" />
                  <path d="M29 49a6 6 0 1 1 6 0l1 8h-8z" fill="#344667" />
                </Padlock>
              )}
            </Slide>
          );
        })}
      </Track>
      <h3>{theme.name}</h3>
      <div role="img" aria-label={`테마 ${count}개 중 ${current + 1}번째`}>
        {themes.map((item, position) => (
          <span key={item.themeId} data-current={position === current} />
        ))}
      </div>
      <button
        className="shop-purchase"
        type="button"
        disabled={wallet.pending || defaultEquipped || (owned && !wallet.account)}
        aria-pressed={owned ? equipped : undefined}
        onClick={owned ? () => void wallet.equip(equipped ? DEFAULT_THEME_ID : theme.themeId) : details}
      >
        {owned ? (defaultEquipped ? "장착 완료" : equipped ? "장착 취소" : "테마 장착") : (
          <><Coins size={19} /> {theme.price.toLocaleString("ko-KR")} · {wallet.account ? "구매하기" : "상세 보기"}</>
        )}
      </button>
    </Carousel>
  );
}
