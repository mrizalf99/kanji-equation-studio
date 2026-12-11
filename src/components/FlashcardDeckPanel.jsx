import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { triggerClickFeedback } from "../utils/tactileFeedback";

const FLIP_EASE = [0.22, 1, 0.36, 1];

export default function FlashcardDeckPanel({ kanjiList, kanjiStats, onRateFlashcard, onSpeak }) {
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [directionMode, setDirectionMode] = useState("kanji-to-meaning");
  const [sessionReviewed, setSessionReviewed] = useState({});

  const totalCards = kanjiList.length;
  const currentCard = kanjiList[cardIndex] || kanjiList[0];
  const reviewedCount = Object.keys(sessionReviewed).length;
  const currentStats = kanjiStats[currentCard.id] || { right: 0, wrong: 0 };

  const goToCard = (nextIdx, withSound = true) => {
    if (withSound) triggerClickFeedback({ tone: "tap" });
    setIsFlipped(false);
    setCardIndex((nextIdx + totalCards) % totalCards);
  };

  const handleFlip = () => {
    triggerClickFeedback({ tone: "tap" });
    setIsFlipped((prev) => !prev);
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
        goToCard(cardIndex + 1);
      } else if (e.key === "ArrowLeft") {
        goToCard(cardIndex - 1);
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
    <div className="space-y-6">
      {/* Bar kontrol dek */}
      <div className="theme-elevated flex flex-wrap items-center justify-between gap-3 rounded-3xl border px-5 py-4 transition-colors duration-300">
        <div>
          <div className="theme-accent-text text-xs font-bold uppercase tracking-wider">FLASHCARD HARIAN · {currentCard.level}</div>
          <h2 className="text-lg font-extrabold sm:text-xl">
            Kartu {cardIndex + 1} dari {totalCards} · Direview sesi ini: {reviewedCount}/{totalCards}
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
            className="theme-surface rounded-2xl border px-3.5 py-2 text-xs font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98]"
          >
            ⇄ Arah: {directionMode === "kanji-to-meaning" ? "Kanji → Arti" : "Arti → Kanji"}
          </button>

          <button type="button" onClick={() => onSpeak(currentCard.sample.jp)} className="theme-surface rounded-2xl border px-3.5 py-2 text-xs font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98]">
            🔊 Suara Kalimat
          </button>
        </div>
      </div>

      {/* Indikator pil 5 kartu di atas */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {kanjiList.map((item, idx) => {
          const isCurrent = idx === cardIndex;
          const rated = sessionReviewed[item.id];
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => goToCard(idx)}
              className={`rounded-2xl border px-3.5 py-2 text-xs font-bold transition-colors duration-200 active:scale-[0.97] ${isCurrent ? "theme-pill-active" : "theme-surface hover:opacity-85"}`}
            >
              {idx + 1}. {item.kanji}
              {rated === "hard" && " · Sulit"}
              {rated === "good" && " · Pas"}
              {rated === "easy" && " · Mudah"}
            </button>
          );
        })}
      </div>

      {/* Area Kartu 3D Flip Bertumpuk Rapi */}
      <div className="mx-auto max-w-2xl">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${currentCard.id}-${directionMode}`}
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -14 }}
            transition={{ duration: 0.22, ease: FLIP_EASE }}
            className="flashcard-scene cursor-pointer select-none"
            onClick={handleFlip}
          >
            <motion.div className="flashcard-inner h-[400px] w-full sm:h-[380px]" animate={{ rotateY: isFlipped ? 180 : 0 }} transition={{ duration: 0.44, ease: FLIP_EASE }}>
              {/* SISI DEPAN KARTU */}
              <div className={`flashcard-face theme-card flex flex-col justify-between rounded-3xl border p-6 sm:p-8 ${isFlipped ? "pointer-events-none" : "pointer-events-auto"}`}>
                <div className="theme-faint flex items-center justify-between text-xs font-bold uppercase tracking-wider">
                  <span>SISI DEPAN · KLIK KARTU UNTUK BALIK</span>
                  <span>
                    Riwayat: {currentStats.right}✓ / {currentStats.wrong}✕
                  </span>
                </div>

                {directionMode === "kanji-to-meaning" ? (
                  <div className="my-auto py-2 text-center">
                    <div className="theme-muted text-xs font-semibold">
                      Rumus: {currentCard.leftRadical.char} ({currentCard.leftRadical.meaningId}) + {currentCard.rightRadical.char} ({currentCard.rightRadical.meaningId})
                    </div>
                    <div className="theme-accent-text mt-3 text-6xl font-extrabold sm:text-7xl">{currentCard.kanji}</div>
                    <p className="theme-muted mt-3 text-sm">
                      Tebak cara baca (<em>romaji</em>) dan arti (ID / EN) di balik kartu.
                    </p>
                  </div>
                ) : (
                  <div className="my-auto py-2 text-center">
                    <div className="theme-faint text-xs font-bold uppercase tracking-wider">ARTI TARGET (ID &amp; EN)</div>
                    <div className="mt-3 text-2xl font-extrabold sm:text-4xl">{currentCard.meaningId}</div>
                    <div className="theme-muted mt-1 text-base italic sm:text-lg">{currentCard.meaningEn}</div>
                    <p className="theme-muted mt-4 text-xs">Petunjuk cerita: {currentCard.story}</p>
                  </div>
                )}

                <div className="theme-subtle flex items-center justify-between rounded-2xl border px-4 py-2.5 text-xs font-semibold">
                  <span className="theme-muted">Klik area kartu untuk melihat jawaban</span>
                  <span className="theme-accent-text font-bold">Balik Kartu ↻</span>
                </div>
              </div>

              {/* SISI BELAKANG KARTU */}
              <div className={`flashcard-face flashcard-back theme-elevated flex flex-col justify-between rounded-3xl border p-6 sm:p-8 ${isFlipped ? "pointer-events-auto" : "pointer-events-none"}`}>
                <div className="flex items-center justify-between">
                  <span className="theme-accent-text text-xs font-bold uppercase tracking-wider">SISI BELAKANG · JAWABAN &amp; KONTEKS</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSpeak(currentCard.sample.jp);
                    }}
                    className="theme-surface rounded-full border px-3 py-1 text-xs font-bold transition-colors duration-200 hover:opacity-85"
                  >
                    🔊 Dengarkan
                  </button>
                </div>

                <div className="my-auto space-y-2.5 py-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-current/10 pb-2">
                    <span className="theme-accent-text text-4xl font-extrabold">{currentCard.kanji}</span>
                    <div className="text-right">
                      <div className="text-base font-bold">{currentCard.hiragana}</div>
                      <div className="theme-muted text-xs italic">({currentCard.romaji})</div>
                    </div>
                  </div>

                  <div>
                    <div className="text-base font-bold">
                      {currentCard.meaningId} · <span className="italic">{currentCard.meaningEn}</span>
                    </div>
                    <p className="theme-muted mt-0.5 text-xs">{currentCard.story}</p>
                  </div>

                  <div className="theme-card rounded-2xl border p-3 text-xs sm:text-sm">
                    <div className="font-bold">{currentCard.sample.jp}</div>
                    <div className="theme-muted italic">{currentCard.sample.romaji}</div>
                    <div className="theme-muted mt-0.5 text-xs">
                      ID: {currentCard.sample.meaningId} · EN: {currentCard.sample.meaningEn}
                    </div>
                  </div>
                </div>

                <div className="theme-subtle flex items-center justify-between rounded-2xl border px-4 py-2 text-xs">
                  <span className="theme-muted truncate">
                    Turunan: <strong>{currentCard.derivative.jp}</strong> ({currentCard.derivative.romaji} = {currentCard.derivative.meaningId})
                  </span>
                  <span className="ml-2 shrink-0 font-bold">Klik untuk balik lagi</span>
                </div>
              </div>
            </motion.div>
          </motion.div>
        </AnimatePresence>

        {/* Tombol Penilaian Ingatan */}
        <div className="mt-5 space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => handleRating("hard")}
              className="theme-feedback-err rounded-2xl border px-4 py-3 text-center text-xs font-extrabold transition-colors duration-200 hover:opacity-90 active:scale-[0.98] sm:text-sm"
            >
              1 · Sulit (+15 XP)
              <span className="block text-[10px] font-normal opacity-80">Ulang lebih cepat</span>
            </button>

            <button type="button" onClick={() => handleRating("good")} className="theme-surface rounded-2xl border px-4 py-3 text-center text-xs font-extrabold transition-colors duration-200 hover:opacity-90 active:scale-[0.98] sm:text-sm">
              2 · Pas (+25 XP)
              <span className="theme-muted block text-[10px] font-normal">Terjadwal rutin</span>
            </button>

            <button
              type="button"
              onClick={() => handleRating("easy")}
              className="theme-feedback-ok rounded-2xl border px-4 py-3 text-center text-xs font-extrabold transition-colors duration-200 hover:opacity-90 active:scale-[0.98] sm:text-sm"
            >
              3 · Mudah (+35 XP)
              <span className="block text-[10px] font-normal opacity-80">Interval lebih lama</span>
            </button>
          </div>

          <div className="flex items-center justify-between pt-1">
            <button type="button" onClick={() => goToCard(cardIndex - 1)} className="theme-surface rounded-2xl border px-4 py-2 text-xs font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98]">
              ← Kartu Sebelumnya
            </button>

            <span className="theme-faint hidden text-xs sm:inline">
              Shortcut: <kbd className="font-mono">Space</kbd> balik · <kbd className="font-mono">←/→</kbd> pindah · <kbd className="font-mono">1/2/3</kbd> nilai
            </span>

            <button type="button" onClick={() => goToCard(cardIndex + 1)} className="theme-elevated rounded-2xl border px-4 py-2 text-xs font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98]">
              Kartu Berikutnya →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
