import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { triggerClickFeedback } from "../utils/tactileFeedback";

const FLIP_EASE = [0.22, 1, 0.36, 1];
const SWIPE_DISTANCE_THRESHOLD = 70;
const SWIPE_VELOCITY_THRESHOLD = 450;

export default function FlashcardDeckPanel({ kanjiList, kanjiStats, onRateFlashcard, onSpeak }) {
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [directionMode, setDirectionMode] = useState("kanji-to-meaning");
  const [sessionReviewed, setSessionReviewed] = useState({});
  const [slideDir, setSlideDir] = useState(1); // 1 = masuk dari kanan (next), -1 = masuk dari kiri (prev)

  const wasDraggedRef = useRef(false);

  const totalCards = kanjiList.length;
  const currentCard = kanjiList[cardIndex] || kanjiList[0];
  const reviewedCount = Object.keys(sessionReviewed).length;
  const currentStats = kanjiStats[currentCard.id] || { right: 0, wrong: 0 };

  const goToCard = (nextIdx, withSound = true, stepDir = 1) => {
    if (withSound) triggerClickFeedback({ tone: "tap" });
    setSlideDir(stepDir);
    setIsFlipped(false);
    setCardIndex((nextIdx + totalCards) % totalCards);
  };

  const handleFlip = () => {
    if (wasDraggedRef.current) {
      wasDraggedRef.current = false;
      return;
    }
    triggerClickFeedback({ tone: "tap" });
    setIsFlipped((prev) => !prev);
  };

  const handleDragEnd = (_, info) => {
    const { offset, velocity } = info;

    if (Math.abs(offset.x) > 8) {
      wasDraggedRef.current = true;
      setTimeout(() => {
        wasDraggedRef.current = false;
      }, 120);
    }

    if (offset.x < -SWIPE_DISTANCE_THRESHOLD || velocity.x < -SWIPE_VELOCITY_THRESHOLD) {
      goToCard(cardIndex + 1, true, 1);
    } else if (offset.x > SWIPE_DISTANCE_THRESHOLD || velocity.x > SWIPE_VELOCITY_THRESHOLD) {
      goToCard(cardIndex - 1, true, -1);
    }
  };

  const handleRating = (quality) => {
    const isSuccess = quality !== "hard";
    triggerClickFeedback({ tone: isSuccess ? "success" : "error" });

    setSessionReviewed((prev) => ({
      ...prev,
      [currentCard.id]: quality,
    }));

    onRateFlashcard({
      kanjiId: currentCard.id,
      isCorrect: isSuccess,
      quality,
    });

    setSlideDir(1);
    setIsFlipped(false);
    setTimeout(() => {
      setCardIndex((prev) => (prev + 1) % totalCards);
    }, 180);
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (e.code === "Space") {
        e.preventDefault();
        handleFlip();
      } else if (e.key === "ArrowRight") {
        goToCard(cardIndex + 1, true, 1);
      } else if (e.key === "ArrowLeft") {
        goToCard(cardIndex - 1, true, -1);
      } else if (e.key === "1") {
        handleRating("hard");
      } else if (e.key === "2") {
        handleRating("good");
      } else if (e.key === "3") {
        handleRating("easy");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="theme-elevated flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 transition-colors duration-300 sm:rounded-3xl sm:px-5 sm:py-4">
        <div>
          <div className="theme-accent-text text-[11px] font-bold uppercase tracking-wider sm:text-xs">FLASHCARD HARIAN · {currentCard.level}</div>
          <h2 className="text-base font-extrabold sm:text-xl">
            Kartu {cardIndex + 1} dari {totalCards} · Direview: {reviewedCount}/{totalCards}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              triggerClickFeedback({ tone: "tap" });
              setIsFlipped(false);
              setDirectionMode((prev) => (prev === "kanji-to-meaning" ? "meaning-to-kanji" : "kanji-to-meaning"));
            }}
            className="theme-surface rounded-xl border px-3 py-2 text-xs font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98] sm:rounded-2xl sm:px-3.5"
          >
            ⇄ Arah: {directionMode === "kanji-to-meaning" ? "Kanji → Arti" : "Arti → Kanji"}
          </button>

          <button
            type="button"
            onClick={() => onSpeak(currentCard.sample.jp)}
            className="theme-surface rounded-xl border px-3 py-2 text-xs font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98] sm:rounded-2xl sm:px-3.5"
          >
            🔊 Suara
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
        {kanjiList.map((item, idx) => {
          const isCurrent = idx === cardIndex;
          const rated = sessionReviewed[item.id];
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => goToCard(idx, true, idx >= cardIndex ? 1 : -1)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors duration-200 active:scale-[0.97] sm:rounded-2xl sm:px-3.5 sm:py-2 ${isCurrent ? "theme-pill-active" : "theme-surface hover:opacity-85"}`}
            >
              {idx + 1}. {item.kanji}
              {rated === "hard" && " · Sulit"}
              {rated === "good" && " · Pas"}
              {rated === "easy" && " · Mudah"}
            </button>
          );
        })}
      </div>

      <div className="mx-auto max-w-2xl overflow-hidden px-0.5 py-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${currentCard.id}-${directionMode}`}
            initial={{ opacity: 0, x: slideDir * 36 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: slideDir * -36 }}
            transition={{ duration: 0.22, ease: FLIP_EASE }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.45}
            dragSnapToOrigin
            onDragEnd={handleDragEnd}
            onClick={handleFlip}
            className="flashcard-scene cursor-grab select-none active:cursor-grabbing"
          >
            <motion.div className="flashcard-inner h-[350px] w-full sm:h-[380px]" animate={{ rotateY: isFlipped ? 180 : 0 }} transition={{ duration: 0.44, ease: FLIP_EASE }}>
              <div className={`flashcard-face theme-card flex flex-col justify-between rounded-2xl border p-4 sm:rounded-3xl sm:p-8 ${isFlipped ? "pointer-events-none" : "pointer-events-auto"}`}>
                <div className="theme-faint flex items-center justify-between text-[10px] font-bold uppercase tracking-wider sm:text-xs">
                  <span>GESER ← / → ATAU KLIK BALIK</span>
                  <span>
                    {currentStats.right}✓ / {currentStats.wrong}✕
                  </span>
                </div>

                {directionMode === "kanji-to-meaning" ? (
                  <div className="my-auto py-2 text-center">
                    <div className="theme-muted text-[11px] font-semibold sm:text-xs">
                      Rumus: {currentCard.leftRadical.char} ({currentCard.leftRadical.meaningId}) + {currentCard.rightRadical.char} ({currentCard.rightRadical.meaningId})
                    </div>
                    <div className="theme-accent-text mt-2 text-5xl font-extrabold sm:mt-3 sm:text-7xl">{currentCard.kanji}</div>
                    <p className="theme-muted mt-2 text-xs sm:mt-3 sm:text-sm">
                      Tebak cara baca (<em>romaji</em>) dan arti (ID / EN) di balik kartu.
                    </p>
                  </div>
                ) : (
                  <div className="my-auto py-2 text-center">
                    <div className="theme-faint text-[11px] font-bold uppercase tracking-wider sm:text-xs">ARTI TARGET (ID &amp; EN)</div>
                    <div className="mt-2 text-xl font-extrabold sm:mt-3 sm:text-4xl">{currentCard.meaningId}</div>
                    <div className="theme-muted mt-1 text-sm italic sm:text-lg">{currentCard.meaningEn}</div>
                    <p className="theme-muted mt-3 text-xs sm:mt-4">Petunjuk cerita: {currentCard.story}</p>
                  </div>
                )}

                <div className="theme-subtle flex items-center justify-between rounded-xl border px-3.5 py-2 text-[11px] font-semibold sm:rounded-2xl sm:px-4 sm:py-2.5 sm:text-xs">
                  <span className="theme-muted">Geser kiri/kanan · Klik untuk balik</span>
                  <span className="theme-accent-text font-bold">Balik Kartu ↻</span>
                </div>
              </div>

              <div className={`flashcard-face flashcard-back theme-elevated flex flex-col justify-between rounded-2xl border p-4 sm:rounded-3xl sm:p-8 ${isFlipped ? "pointer-events-auto" : "pointer-events-none"}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="theme-accent-text text-[10px] font-bold uppercase tracking-wider sm:text-xs">SISI BELAKANG · JAWABAN</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSpeak(currentCard.sample.jp);
                    }}
                    className="theme-surface rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors duration-200 hover:opacity-85 sm:px-3 sm:text-xs"
                  >
                    🔊 Dengarkan
                  </button>
                </div>

                <div className="my-auto space-y-2 py-1.5 sm:space-y-2.5 sm:py-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-current/10 pb-1.5">
                    <span className="theme-accent-text text-3xl font-extrabold sm:text-4xl">{currentCard.kanji}</span>
                    <div className="text-right">
                      <div className="text-sm font-bold sm:text-base">{currentCard.hiragana}</div>
                      <div className="theme-muted text-[11px] italic sm:text-xs">({currentCard.romaji})</div>
                    </div>
                  </div>

                  <div>
                    <div className="text-sm font-bold sm:text-base">
                      {currentCard.meaningId} · <span className="italic">{currentCard.meaningEn}</span>
                    </div>
                    <p className="theme-muted mt-0.5 text-[11px] sm:text-xs">{currentCard.story}</p>
                  </div>

                  <div className="theme-card rounded-xl border p-2.5 text-xs sm:rounded-2xl sm:p-3 sm:text-sm">
                    <div className="font-bold">{currentCard.sample.jp}</div>
                    <div className="theme-muted text-[11px] italic sm:text-xs">{currentCard.sample.romaji}</div>
                    <div className="theme-muted mt-0.5 text-[11px] sm:text-xs">
                      ID: {currentCard.sample.meaningId} · EN: {currentCard.sample.meaningEn}
                    </div>
                  </div>
                </div>

                <div className="theme-subtle flex items-center justify-between rounded-xl border px-3 py-2 text-[11px] sm:rounded-2xl sm:px-4 sm:text-xs">
                  <span className="theme-muted truncate">
                    Turunan: <strong>{currentCard.derivative.jp}</strong> ({currentCard.derivative.romaji} = {currentCard.derivative.meaningId})
                  </span>
                  <span className="ml-2 shrink-0 font-bold">Balik lagi</span>
                </div>
              </div>
            </motion.div>
          </motion.div>
        </AnimatePresence>

        <div className="mt-4 space-y-3 sm:mt-5">
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => handleRating("hard")}
              className="theme-feedback-err rounded-xl border px-2.5 py-2.5 text-center text-[11px] font-extrabold transition-colors duration-200 hover:opacity-90 active:scale-[0.98] sm:rounded-2xl sm:px-4 sm:py-3 sm:text-sm"
            >
              1 · Sulit (+15)
              <span className="block text-[10px] font-normal opacity-80">Ulang cepat</span>
            </button>

            <button
              type="button"
              onClick={() => handleRating("good")}
              className="theme-surface rounded-xl border px-2.5 py-2.5 text-center text-[11px] font-extrabold transition-colors duration-200 hover:opacity-90 active:scale-[0.98] sm:rounded-2xl sm:px-4 sm:py-3 sm:text-sm"
            >
              2 · Pas (+25)
              <span className="theme-muted block text-[10px] font-normal">Rutin</span>
            </button>

            <button
              type="button"
              onClick={() => handleRating("easy")}
              className="theme-feedback-ok rounded-xl border px-2.5 py-2.5 text-center text-[11px] font-extrabold transition-colors duration-200 hover:opacity-90 active:scale-[0.98] sm:rounded-2xl sm:px-4 sm:py-3 sm:text-sm"
            >
              3 · Mudah (+35)
              <span className="block text-[10px] font-normal opacity-80">Interval lama</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => goToCard(cardIndex - 1, true, -1)}
              className="theme-surface rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98] sm:rounded-2xl sm:px-4"
            >
              ← Sebelumnya
            </button>

            <span className="theme-faint hidden text-xs sm:inline">
              Geser kiri/kanan · <kbd className="font-mono">Space</kbd> balik · <kbd className="font-mono">←/→</kbd> pindah · <kbd className="font-mono">1/2/3</kbd> nilai
            </span>

            <button
              type="button"
              onClick={() => goToCard(cardIndex + 1, true, 1)}
              className="theme-elevated rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98] sm:rounded-2xl sm:px-4"
            >
              Berikutnya →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
