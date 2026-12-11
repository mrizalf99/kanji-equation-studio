import { motion } from "framer-motion";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { triggerClickFeedback } from "../utils/tactileFeedback";

const FLIP_EASE = [0.22, 1, 0.36, 1];
const CARD_HORIZONTAL_LOCK = 16;
const CARD_SWIPE_DISTANCE = 80;

function FlashcardFace({ item, isFlipped, hideReading, isBackPreview = false }) {
  return (
    <div
      className={`flashcard-face theme-card physical-card-shadow flex flex-col justify-between rounded-2xl border p-5 transition-colors duration-300 sm:rounded-3xl sm:p-8 ${
        isBackPreview ? "" : isFlipped ? "pointer-events-none" : "pointer-events-auto"
      }`}
    >
      <div className="theme-faint flex items-center justify-between text-[10px] font-bold uppercase tracking-wider sm:text-xs">
        <span>SISI DEPAN · KANJI &amp; RUMUS</span>
        <span>GESER ← / → ATAU KLIK BALIK</span>
      </div>

      <div className="my-auto py-2 text-center">
        <div className="theme-accent-text text-6xl font-extrabold sm:text-7xl">{item.kanji}</div>
        <div className="theme-muted mt-3 text-sm font-semibold sm:text-base">{hideReading ? "Bacaan disembunyikan" : `${item.hiragana} · (${item.romaji})`}</div>
        <div className="theme-faint mt-2 text-xs sm:text-sm">
          Rumus: {item.leftRadical.char} ({item.leftRadical.meaningId}) + {item.rightRadical.char} ({item.rightRadical.meaningId})
        </div>
      </div>

      <div className="theme-subtle flex items-center justify-between rounded-xl border px-3.5 py-2 text-[11px] font-semibold sm:rounded-2xl sm:px-4 sm:py-2.5 sm:text-xs">
        <span className="theme-muted truncate">{item.level}</span>
        <span className="theme-accent-text ml-2 shrink-0 font-bold">Klik untuk lihat arti &amp; contoh ↻</span>
      </div>
    </div>
  );
}

export default function FlashcardDeckPanel({ kanjiList = [], kanjiStats = {}, onRateFlashcard, onSpeak, cardIndex = 0, onChangeCardIndex }) {
  const [internalIndex, setInternalIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [hideReading, setHideReading] = useState(false);

  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [isDraggingCard, setIsDraggingCard] = useState(false);
  const [suppressFlip, setSuppressFlip] = useState(false);
  const [snapWithoutTransition, setSnapWithoutTransition] = useState(false);

  const flipResetTimerRef = useRef(null);
  const snapTimerRef = useRef(null);

  const total = kanjiList.length;
  const activeIndex = typeof onChangeCardIndex === "function" ? cardIndex : internalIndex;
  const safeIndex = total > 0 ? ((activeIndex % total) + total) % total : 0;

  const activeIndexRef = useRef(safeIndex);
  activeIndexRef.current = safeIndex;

  const gestureRef = useRef({
    startX: 0,
    startY: 0,
    lastDx: 0,
    tracking: false,
    horizontalLocked: false,
  });

  const setIndexValue = (nextIdx) => {
    if (total === 0) return;
    const wrapped = ((nextIdx % total) + total) % total;
    if (typeof onChangeCardIndex === "function") {
      onChangeCardIndex(wrapped);
    } else {
      setInternalIndex(wrapped);
    }
  };

  const goToCard = (nextIdx) => {
    triggerClickFeedback({ tone: "tap" });
    gestureRef.current.tracking = false;
    gestureRef.current.horizontalLocked = false;
    gestureRef.current.lastDx = 0;
    setIsFlipped(false);
    setDragOffsetX(0);
    setIsDraggingCard(false);
    setIndexValue(nextIdx);
  };

  const handleFlip = () => {
    triggerClickFeedback({ tone: "tap" });
    setIsFlipped((prev) => !prev);
  };

  const currentItem = kanjiList[safeIndex] || kanjiList[0];
  const prevItem = total > 0 ? kanjiList[(safeIndex - 1 + total) % total] : null;
  const nextItem = total > 0 ? kanjiList[(safeIndex + 1) % total] : null;

  useLayoutEffect(() => {
    if (prevItemIdRef.current !== currentItem?.id) {
      prevItemIdRef.current = currentItem?.id;
      setSnapWithoutTransition(true);
      if (snapTimerRef.current) cancelAnimationFrame(snapTimerRef.current);
      snapTimerRef.current = requestAnimationFrame(() => {
        snapTimerRef.current = requestAnimationFrame(() => {
          setSnapWithoutTransition(false);
        });
      });
    }
  }, [currentItem?.id]);

  const prevItemIdRef = useRef(currentItem?.id);

  useEffect(() => {
    return () => {
      if (flipResetTimerRef.current) clearTimeout(flipResetTimerRef.current);
      if (snapTimerRef.current) cancelAnimationFrame(snapTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const handleWindowPointerMove = (e) => {
      const g = gestureRef.current;
      if (!g.tracking) return;

      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;
      g.lastDx = dx;

      if (!g.horizontalLocked) {
        if (Math.abs(dx) > CARD_HORIZONTAL_LOCK && Math.abs(dx) > Math.abs(dy) * 1.25) {
          g.horizontalLocked = true;
          setIsDraggingCard(true);
        } else if (Math.abs(dy) > 18) {
          g.tracking = false;
          g.lastDx = 0;
          setIsDraggingCard(false);
          setDragOffsetX(0);
          return;
        }
      }

      if (g.horizontalLocked) {
        setDragOffsetX(dx * 0.7);
      }
    };

    const handleWindowPointerEnd = (e) => {
      const g = gestureRef.current;
      if (!g.tracking) return;

      const finalDx = typeof e?.clientX === "number" && e.type !== "pointercancel" ? e.clientX - g.startX : g.lastDx;
      const wasHorizontal = g.horizontalLocked;

      g.tracking = false;
      g.horizontalLocked = false;
      g.lastDx = 0;

      if (wasHorizontal && Math.abs(finalDx) > CARD_HORIZONTAL_LOCK) {
        setSuppressFlip(true);
        if (flipResetTimerRef.current) clearTimeout(flipResetTimerRef.current);
        flipResetTimerRef.current = setTimeout(() => setSuppressFlip(false), 200);
      }

      if (finalDx < -CARD_SWIPE_DISTANCE) {
        goToCard(activeIndexRef.current + 1);
      } else if (finalDx > CARD_SWIPE_DISTANCE) {
        goToCard(activeIndexRef.current - 1);
      } else {
        setIsDraggingCard(false);
        setDragOffsetX(0);
      }
    };

    window.addEventListener("pointermove", handleWindowPointerMove);
    window.addEventListener("pointerup", handleWindowPointerEnd);
    window.addEventListener("pointercancel", handleWindowPointerEnd);

    return () => {
      window.removeEventListener("pointermove", handleWindowPointerMove);
      window.removeEventListener("pointerup", handleWindowPointerEnd);
      window.removeEventListener("pointercancel", handleWindowPointerEnd);
    };
  });

  const handleCardPointerDownCapture = (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    gestureRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      lastDx: 0,
      tracking: true,
      horizontalLocked: false,
    };
    setIsDraggingCard(false);
  };

  if (!currentItem) {
    return null;
  }

  const stat = kanjiStats[currentItem.id] || { right: 0, wrong: 0 };
  const handleCardClick = () => {
    if (suppressFlip || Math.abs(dragOffsetX) > 12) return;
    handleFlip();
  };

  const absDrag = Math.abs(dragOffsetX);
  const showBackCard = isDraggingCard && absDrag > 4;
  // Geser ke kiri (dragOffsetX < 0) -> buka kartu berikutnya (nextItem)
  // Geser ke kanan (dragOffsetX > 0) -> buka kartu sebelumnya (prevItem)
  const underCardItem = dragOffsetX > 0 ? prevItem : nextItem;
  const tiltDeg = isDraggingCard ? Math.max(-6, Math.min(6, dragOffsetX * 0.03)) : 0;

  const handleRate = (quality, isCorrect) => {
    triggerClickFeedback({ tone: "tap" });
    onRateFlashcard?.({
      kanjiId: currentItem.id,
      isCorrect,
      quality,
    });
    goToCard(safeIndex + 1);
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="theme-elevated flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 transition-colors duration-300 sm:rounded-3xl sm:px-5 sm:py-4">
        <div>
          <div className="theme-accent-text text-[11px] font-bold uppercase tracking-wider sm:text-xs">FLASHCARD LATIHAN · {currentItem.level}</div>
          <h2 className="text-base font-extrabold sm:text-xl">
            Kartu {safeIndex + 1} dari {total} · Benar {stat.right}× · Salah {stat.wrong}×
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              triggerClickFeedback({ tone: "tap" });
              setHideReading((prev) => !prev);
            }}
            className="theme-surface rounded-xl border px-3 py-2 text-xs font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98] sm:rounded-2xl sm:px-3.5"
          >
            {hideReading ? "👁️ Tampilkan Bacaan" : "🙈 Sembunyikan Bacaan"}
          </button>

          <button
            type="button"
            onClick={() => onSpeak?.(currentItem.sample.jp)}
            className="theme-surface rounded-xl border px-3 py-2 text-xs font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98] sm:rounded-2xl sm:px-3.5"
          >
            🔊 Suara
          </button>
        </div>
      </div>

      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:justify-center sm:gap-2">
        {kanjiList.map((item, idx) => {
          const isCurrent = idx === safeIndex;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => goToCard(idx)}
              className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors duration-200 active:scale-[0.97] sm:rounded-2xl sm:px-3.5 sm:py-2 ${isCurrent ? "theme-pill-active" : "theme-surface hover:opacity-85"}`}
            >
              {idx + 1}. {item.kanji}
            </button>
          );
        })}
      </div>

      <div className="mx-auto max-w-2xl">
        <div onPointerDownCapture={handleCardPointerDownCapture} className="swipe-card-stage overflow-x-clip px-0.5 py-1">
          <div className="relative mx-auto w-full max-w-2xl select-none py-1">
            {underCardItem && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-1 z-10 h-[400px] w-full sm:h-[390px]"
                style={{
                  opacity: showBackCard ? 1 : 0,
                  transform: "translate3d(0px, 0px, 0)",
                  transition: "none",
                }}
              >
                <FlashcardFace item={underCardItem} isFlipped={false} hideReading={hideReading} isBackPreview={true} />
              </div>
            )}

            <div
              onClick={handleCardClick}
              className="flashcard-scene relative z-20 cursor-grab active:cursor-grabbing"
              style={{
                transform: isDraggingCard ? `translate3d(${dragOffsetX}px, 0px, 0) rotate(${tiltDeg}deg)` : "translate3d(0px, 0px, 0) rotate(0deg)",
                transition: isDraggingCard || snapWithoutTransition ? "none" : "transform 0.16s cubic-bezier(0.22, 1, 0.36, 1)",
              }}
            >
              <motion.div className="flashcard-inner h-[400px] w-full sm:h-[390px]" animate={{ rotateY: isFlipped ? 180 : 0 }} transition={{ duration: 0.44, ease: FLIP_EASE }}>
                <FlashcardFace item={currentItem} isFlipped={isFlipped} hideReading={hideReading} />

                <div
                  className={`flashcard-face flashcard-back theme-elevated physical-card-shadow flex flex-col justify-between rounded-2xl border p-5 transition-colors duration-300 sm:rounded-3xl sm:p-7 ${
                    isFlipped ? "pointer-events-auto" : "pointer-events-none"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="theme-accent-text text-[10px] font-bold uppercase tracking-wider sm:text-xs">SISI BELAKANG · JAWABAN &amp; CONTOH</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSpeak?.(currentItem.sample.jp);
                      }}
                      className="theme-surface rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors duration-200 hover:opacity-85 sm:px-3 sm:text-xs"
                    >
                      🔊 Dengarkan
                    </button>
                  </div>

                  <div className="no-scrollbar my-auto max-h-[265px] space-y-3 overflow-y-auto text-xs sm:max-h-[255px] sm:text-sm">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-current/10 pb-2">
                      <span className="theme-accent-text text-3xl font-extrabold sm:text-4xl">{currentItem.kanji}</span>
                      <div className="text-right">
                        <div className="text-sm font-bold sm:text-base">{currentItem.hiragana}</div>
                        <div className="theme-muted text-[11px] italic sm:text-xs">({currentItem.romaji})</div>
                      </div>
                    </div>

                    <div>
                      <div className="text-sm font-bold sm:text-base">
                        {currentItem.meaningId} · {currentItem.meaningEn}
                      </div>
                      <p className="theme-muted mt-1 text-xs">
                        Turunan: <strong>{currentItem.derivative.jp}</strong> ({currentItem.derivative.kana} · <em>{currentItem.derivative.romaji}</em>) = {currentItem.derivative.meaningId} / {currentItem.derivative.meaningEn}
                      </p>
                    </div>

                    <div className="theme-card rounded-xl border p-3 text-xs sm:rounded-2xl">
                      <div className="font-bold">{currentItem.sample.jp}</div>
                      <div className="theme-muted italic">{currentItem.sample.romaji}</div>
                      <div className="theme-muted mt-0.5">
                        ID: {currentItem.sample.meaningId} · EN: {currentItem.sample.meaningEn}
                      </div>
                    </div>
                  </div>

                  <div className="theme-subtle flex items-center justify-between rounded-xl border px-3.5 py-2 text-[11px] sm:rounded-2xl sm:px-4 sm:py-2.5 sm:text-xs">
                    <span className="theme-muted truncate">{currentItem.story}</span>
                    <span className="ml-2 shrink-0 font-bold">Klik untuk balik ↻</span>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </div>

        {/* Tombol penilaian & navigasi seperti flashcard */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <button type="button" onClick={() => handleRate("again", false)} className="theme-surface rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98] sm:rounded-2xl">
            ↺ Perlu Ulang (+15 XP)
          </button>
          <button type="button" onClick={() => handleRate("good", true)} className="theme-elevated rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98] sm:rounded-2xl">
            👍 Lumayan (+25 XP)
          </button>
          <button type="button" onClick={() => handleRate("easy", true)} className="theme-pill-active rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98] sm:rounded-2xl">
            ⚡ Mudah (+35 XP)
          </button>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 pt-1">
          <button type="button" onClick={() => goToCard(safeIndex - 1)} className="theme-surface rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98] sm:rounded-2xl sm:px-4">
            ← Sebelumnya
          </button>

          <span className="theme-faint text-xs font-semibold">
            Kartu {safeIndex + 1}/{total} · Geser ← / →
          </span>

          <button type="button" onClick={() => goToCard(safeIndex + 1)} className="theme-elevated rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98] sm:rounded-2xl sm:px-4">
            Berikutnya →
          </button>
        </div>
      </div>
    </div>
  );
}
