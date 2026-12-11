import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import DailyQuestsPanel from "./components/DailyQuestsPanel";
import FlashcardDeckPanel from "./components/FlashcardDeckPanel";
import KanjiPosterCard from "./components/KanjiPosterCard";
import { DAILY_KANJI_SET, DAILY_QUESTS } from "./data/kanjiDailyData";
import { triggerClickFeedback } from "./utils/tactileFeedback";

const STORAGE_KEY = "kanji_equation_studio_v1";
const THEME_STORAGE_KEY = "kanji_equation_studio_theme_v1";
const TAB_EASE = [0.22, 1, 0.36, 1];
const CARD_HORIZONTAL_LOCK = 16;
const CARD_SWIPE_DISTANCE = 80;

function getTodayKey() {
  return new Date().toISOString().slice(0, 10);
}

function loadInitialState() {
  const today = getTodayKey();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        date: today,
        xp: 0,
        streak: 1,
        completedQuests: [],
        kanjiStats: {},
      };
    }
    const parsed = JSON.parse(raw);
    if (parsed.date !== today) {
      return {
        date: today,
        xp: parsed.xp || 0,
        streak: (parsed.streak || 0) + 1,
        completedQuests: [],
        kanjiStats: parsed.kanjiStats || {},
      };
    }
    return {
      date: today,
      xp: parsed.xp || 0,
      streak: parsed.streak || 1,
      completedQuests: parsed.completedQuests || [],
      kanjiStats: parsed.kanjiStats || {},
    };
  } catch {
    return {
      date: today,
      xp: 0,
      streak: 1,
      completedQuests: [],
      kanjiStats: {},
    };
  }
}

function loadInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "dark" || saved === "light") return saved;
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      return "dark";
    }
  } catch {
    // Abaikan error akses storage pada mode terbatas
  }
  return "light";
}

export default function App() {
  const [state, setState] = useState(loadInitialState);
  const [theme, setTheme] = useState(loadInitialTheme);
  const [activeTab, setActiveTab] = useState("cards");
  const [posterIndex, setPosterIndex] = useState(0);
  const [isPosterFlipped, setIsPosterFlipped] = useState(false);
  const [hideMeaning, setHideMeaning] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [installPromptEvent, setInstallPromptEvent] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);

  const posterCardRef = useRef(null);
  const peekCardRef = useRef(null);
  const suppressFlipRef = useRef(false);
  const toastTimerRef = useRef(null);
  const flipResetTimerRef = useRef(null);
  const posterIndexRef = useRef(posterIndex);
  posterIndexRef.current = posterIndex;

  const gestureRef = useRef({
    startX: 0,
    startY: 0,
    lastDx: 0,
    tracking: false,
    horizontalLocked: false,
  });

  const totalPosters = DAILY_KANJI_SET.length;

  useEffect(() => {
    const root = document.documentElement;
    const isDarkTheme = theme === "dark";

    if (isDarkTheme) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }

    let metaTheme = document.querySelector('meta[name="theme-color"]');
    if (!metaTheme) {
      metaTheme = document.createElement("meta");
      metaTheme.setAttribute("name", "theme-color");
      document.head.appendChild(metaTheme);
    }
    metaTheme.setAttribute("content", isDarkTheme ? "#0E1117" : "#F9F6F0");

    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Abaikan error storage
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Abaikan error storage
    }
  }, [state]);

  useEffect(() => {
    const onBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setInstallPromptEvent(e);
    };

    const onAppInstalled = () => {
      setInstallPromptEvent(null);
      setIsInstalled(true);
      setToastMessage("Kanji Equation Studio berhasil diinstal.");
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setToastMessage(""), 2600);
    };

    if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) {
      setIsInstalled(true);
    }

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (flipResetTimerRef.current) clearTimeout(flipResetTimerRef.current);
    };
  }, []);

  const showToast = (msg) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage("");
    }, 2600);
  };

  const setPeekDirection = useCallback((dirOrNull) => {
    const peekEl = peekCardRef.current;
    if (!peekEl) return;

    if (!dirOrNull) {
      peekEl.style.opacity = "0";
      return;
    }

    const nextEl = peekEl.querySelector('[data-peek-dir="next"]');
    const prevEl = peekEl.querySelector('[data-peek-dir="prev"]');

    if (nextEl) {
      nextEl.classList.toggle("hidden", dirOrNull !== "next");
    }
    if (prevEl) {
      prevEl.classList.toggle("hidden", dirOrNull !== "prev");
    }
    peekEl.style.opacity = "1";
  }, []);

  const resetCardTransform = useCallback(
    (instant = false) => {
      const el = posterCardRef.current;
      if (el) {
        el.style.transition = instant ? "none" : "transform 0.16s ease-out";
        el.style.transform = "translate3d(0px, 0px, 0)";
      }
      setPeekDirection(null);
    },
    [setPeekDirection],
  );

  const goToPoster = useCallback(
    (nextIdx) => {
      if (totalPosters === 0) return;
      triggerClickFeedback({ tone: "tap" });
      gestureRef.current.tracking = false;
      gestureRef.current.horizontalLocked = false;
      gestureRef.current.lastDx = 0;
      setIsPosterFlipped(false);
      resetCardTransform(true);
      setPosterIndex(((nextIdx % totalPosters) + totalPosters) % totalPosters);
    },
    [resetCardTransform, totalPosters],
  );

  const handleFlipPoster = useCallback(() => {
    triggerClickFeedback({ tone: "tap" });
    setIsPosterFlipped((prev) => !prev);
  }, []);

  const handleInstallClick = async () => {
    if (!installPromptEvent) return;
    triggerClickFeedback({ tone: "tap" });
    installPromptEvent.prompt();
    const choiceResult = await installPromptEvent.userChoice;
    if (choiceResult.outcome === "accepted") {
      setInstallPromptEvent(null);
    }
  };

  const handleToggleTheme = () => {
    triggerClickFeedback({ tone: "tap" });
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  const handleSpeakJapanese = (text) => {
    triggerClickFeedback({ tone: "tap" });
    if (!("speechSynthesis" in window)) {
      showToast("Browser belum mendukung suara otomatis (TTS).");
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "ja-JP";
    utter.rate = 0.92;
    window.speechSynthesis.speak(utter);
  };

  const handleCompleteQuest = ({ questId, title, earnedXp, accuracy }) => {
    setState((prev) => {
      const alreadyDone = prev.completedQuests.some((q) => q.questId === questId);
      const bonusXp = alreadyDone ? Math.round(earnedXp * 0.4) : earnedXp;
      const updatedQuests = alreadyDone ? prev.completedQuests.map((q) => (q.questId === questId ? { ...q, accuracy, earnedXp: bonusXp } : q)) : [...prev.completedQuests, { questId, title, accuracy, earnedXp: bonusXp }];

      return {
        ...prev,
        xp: prev.xp + bonusXp,
        completedQuests: updatedQuests,
      };
    });

    showToast(`${title} selesai! +${earnedXp} XP (Akurasi ${accuracy}%)`);
  };

  const handleRateFlashcard = ({ kanjiId, isCorrect, quality }) => {
    const xpGain = quality === "easy" ? 35 : quality === "good" ? 25 : 15;
    setState((prev) => {
      const current = prev.kanjiStats[kanjiId] || { right: 0, wrong: 0 };
      return {
        ...prev,
        xp: prev.xp + xpGain,
        kanjiStats: {
          ...prev.kanjiStats,
          [kanjiId]: {
            right: current.right + (isCorrect ? 1 : 0),
            wrong: current.wrong + (isCorrect ? 0 : 1),
          },
        },
      };
    });
  };

  useEffect(() => {
    if (activeTab !== "cards") return;

    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (e.code === "Space") {
        e.preventDefault();
        handleFlipPoster();
      } else if (e.key === "ArrowRight") {
        goToPoster(posterIndexRef.current + 1);
      } else if (e.key === "ArrowLeft") {
        goToPoster(posterIndexRef.current - 1);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeTab, goToPoster, handleFlipPoster]);

  useEffect(() => {
    if (activeTab !== "cards") return;

    const onPointerMove = (e) => {
      const g = gestureRef.current;
      if (!g.tracking) return;

      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;
      g.lastDx = dx;

      if (!g.horizontalLocked) {
        if (Math.abs(dx) > CARD_HORIZONTAL_LOCK && Math.abs(dx) > Math.abs(dy) * 1.25) {
          g.horizontalLocked = true;
        } else if (Math.abs(dy) > 18) {
          g.tracking = false;
          g.lastDx = 0;
          resetCardTransform(false);
          return;
        }
      }

      if (g.horizontalLocked && posterCardRef.current) {
        const clampedDx = dx * 0.7;
        const tilt = Math.max(-5, Math.min(5, clampedDx * 0.025));
        posterCardRef.current.style.transform = `translate3d(${clampedDx}px, 0px, 0) rotate(${tilt}deg)`;

        if (Math.abs(dx) > 6) {
          setPeekDirection(dx > 0 ? "prev" : "next");
        } else {
          setPeekDirection(null);
        }
      }
    };

    const onPointerEnd = (e) => {
      const g = gestureRef.current;
      if (!g.tracking) return;

      const finalDx = typeof e?.clientX === "number" && e.type !== "pointercancel" ? e.clientX - g.startX : g.lastDx;
      const wasHorizontal = g.horizontalLocked;

      g.tracking = false;
      g.horizontalLocked = false;
      g.lastDx = 0;

      if (wasHorizontal && Math.abs(finalDx) > CARD_HORIZONTAL_LOCK) {
        suppressFlipRef.current = true;
        if (flipResetTimerRef.current) clearTimeout(flipResetTimerRef.current);
        flipResetTimerRef.current = setTimeout(() => {
          suppressFlipRef.current = false;
        }, 200);
      }

      if (finalDx < -CARD_SWIPE_DISTANCE) {
        goToPoster(posterIndexRef.current + 1);
      } else if (finalDx > CARD_SWIPE_DISTANCE) {
        goToPoster(posterIndexRef.current - 1);
      } else {
        resetCardTransform(false);
      }
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerEnd);
    window.addEventListener("pointercancel", onPointerEnd);

    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerEnd);
      window.removeEventListener("pointercancel", onPointerEnd);
    };
  }, [activeTab, goToPoster, resetCardTransform, setPeekDirection]);

  const handleCardPointerDownCapture = (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    gestureRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      lastDx: 0,
      tracking: true,
      horizontalLocked: false,
    };
    if (posterCardRef.current) {
      posterCardRef.current.style.transition = "none";
    }
  };

  const currentPosterItem = DAILY_KANJI_SET[posterIndex] || DAILY_KANJI_SET[0];
  const prevPosterItem = totalPosters > 0 ? DAILY_KANJI_SET[(posterIndex - 1 + totalPosters) % totalPosters] : null;
  const nextPosterItem = totalPosters > 0 ? DAILY_KANJI_SET[(posterIndex + 1) % totalPosters] : null;

  const completedCount = state.completedQuests.length;
  const totalQuests = DAILY_QUESTS.length;
  const isDark = theme === "dark";

  const levelInfo = useMemo(() => {
    const level = Math.floor(state.xp / 100) + 1;
    const currentLevelXp = state.xp % 100;
    return { level, currentLevelXp };
  }, [state.xp]);

  return (
    <div className="theme-app min-h-dvh overflow-x-clip transition-colors duration-300">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <header className="theme-elevated rounded-3xl border p-5 transition-colors duration-300 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="theme-accent-text text-[11px] font-bold uppercase tracking-[0.2em] sm:text-xs">KANJI EQUATION STUDIO · N5</div>
              <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">Belajar Kanji Lewat Rumus &amp; Cerita</h1>
              <p className="theme-muted mt-1 text-xs sm:text-sm">
                Bacaan <em>hiragana/katakana &amp; romaji</em>, arti Bahasa Indonesia &amp; Inggris, serta latihan harian.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              {!isInstalled && installPromptEvent && (
                <button type="button" onClick={handleInstallClick} className="theme-accent-btn rounded-2xl px-4 py-3 text-xs font-bold transition-colors duration-200 active:scale-[0.98]">
                  📲 Instal Web
                </button>
              )}

              <button
                type="button"
                onClick={handleToggleTheme}
                aria-label="Ganti tema gelap atau terang"
                className="theme-surface flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98]"
              >
                <span>{isDark ? "☀️" : "🌙"}</span>
                <span>{isDark ? "Mode Terang" : "Mode Gelap"}</span>
              </button>

              <div className="theme-pill-active rounded-2xl border px-4 py-2.5 text-center">
                <div className="text-[10px] uppercase tracking-wider opacity-75">Level</div>
                <div className="text-lg font-extrabold">Lv.{levelInfo.level}</div>
              </div>

              <div className="theme-surface rounded-2xl border px-4 py-2.5 text-center">
                <div className="theme-faint text-[10px] uppercase tracking-wider">Total XP</div>
                <div className="theme-accent-text text-lg font-extrabold">{state.xp} XP</div>
              </div>

              <div className="theme-surface rounded-2xl border px-4 py-2.5 text-center">
                <div className="theme-faint text-[10px] uppercase tracking-wider">Misi Hari Ini</div>
                <div className="text-lg font-extrabold">
                  {completedCount}/{totalQuests}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5">
            <div className="theme-muted mb-1.5 flex justify-between text-xs">
              <span>Progress ke Level {levelInfo.level + 1}</span>
              <span>{levelInfo.currentLevelXp}/100 XP</span>
            </div>
            <div className="theme-surface h-2.5 w-full overflow-hidden rounded-full border">
              <div className="theme-accent-btn h-full rounded-full transition-all duration-300" style={{ width: `${levelInfo.currentLevelXp}%` }} />
            </div>
          </div>
        </header>

        <AnimatePresence>
          {toastMessage && (
            <motion.div
              key="toast-banner"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.2, ease: TAB_EASE }}
              className="theme-pill-active mt-4 rounded-2xl border px-4 py-3 text-xs font-semibold sm:text-sm"
            >
              {toastMessage}
            </motion.div>
          )}
        </AnimatePresence>

        <nav className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                triggerClickFeedback({ tone: "tap" });
                setActiveTab("cards");
              }}
              className={`rounded-2xl border px-4 py-2.5 text-xs font-bold transition-colors duration-200 active:scale-[0.98] sm:text-sm ${activeTab === "cards" ? "theme-pill-active" : "theme-surface hover:opacity-85"}`}
            >
              🃏 Kartu Visual ({DAILY_KANJI_SET.length})
            </button>

            <button
              type="button"
              onClick={() => {
                triggerClickFeedback({ tone: "tap" });
                setActiveTab("quests");
              }}
              className={`rounded-2xl border px-4 py-2.5 text-xs font-bold transition-colors duration-200 active:scale-[0.98] sm:text-sm ${activeTab === "quests" ? "theme-pill-active" : "theme-surface hover:opacity-85"}`}
            >
              🎯 Misi Harian ({completedCount}/{totalQuests})
            </button>

            <button
              type="button"
              onClick={() => {
                triggerClickFeedback({ tone: "tap" });
                setActiveTab("flashcards");
              }}
              className={`rounded-2xl border px-4 py-2.5 text-xs font-bold transition-colors duration-200 active:scale-[0.98] sm:text-sm ${activeTab === "flashcards" ? "theme-pill-active" : "theme-surface hover:opacity-85"}`}
            >
              🧠 Flashcard Latihan
            </button>
          </div>
        </nav>

        <main className="mt-6">
          <AnimatePresence mode="wait">
            {activeTab === "cards" && (
              <motion.section key="tab-cards" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2, ease: TAB_EASE }} className="space-y-5 sm:space-y-6">
                <div className="theme-elevated flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 transition-colors duration-300 sm:rounded-3xl sm:px-5 sm:py-4">
                  <div>
                    <div className="theme-accent-text text-[11px] font-bold uppercase tracking-wider sm:text-xs">KARTU VISUAL · {currentPosterItem.level}</div>
                    <h2 className="text-base font-extrabold sm:text-xl">
                      Kartu {posterIndex + 1} dari {totalPosters} · {currentPosterItem.kanji}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        triggerClickFeedback({ tone: "tap" });
                        setHideMeaning((prev) => !prev);
                      }}
                      className="theme-surface rounded-xl border px-3 py-2 text-xs font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98] sm:rounded-2xl sm:px-3.5"
                    >
                      {hideMeaning ? "👁️ Tampilkan Arti" : "🙈 Sembunyikan Arti"}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSpeakJapanese(currentPosterItem.sample.jp)}
                      className="theme-surface rounded-xl border px-3 py-2 text-xs font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98] sm:rounded-2xl sm:px-3.5"
                    >
                      🔊 Suara
                    </button>
                  </div>
                </div>

                <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:justify-center sm:gap-2">
                  {DAILY_KANJI_SET.map((item, idx) => {
                    const isCurrent = idx === posterIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => goToPoster(idx)}
                        className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors duration-200 active:scale-[0.97] sm:rounded-2xl sm:px-3.5 sm:py-2 ${
                          isCurrent ? "theme-pill-active" : "theme-surface hover:opacity-85"
                        }`}
                      >
                        {idx + 1}. {item.kanji}
                      </button>
                    );
                  })}
                </div>

                <div className="mx-auto max-w-2xl">
                  <div onPointerDownCapture={handleCardPointerDownCapture} className="swipe-card-stage overflow-x-clip px-0.5 py-1">
                    <KanjiPosterCard
                      ref={posterCardRef}
                      peekCardRef={peekCardRef}
                      item={currentPosterItem}
                      prevItem={prevPosterItem}
                      nextItem={nextPosterItem}
                      isFlipped={isPosterFlipped}
                      onFlip={handleFlipPoster}
                      hideMeaning={hideMeaning}
                      onSpeak={handleSpeakJapanese}
                      suppressFlipRef={suppressFlipRef}
                    />
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 pt-1 sm:mt-5">
                    <button
                      type="button"
                      onClick={() => goToPoster(posterIndex - 1)}
                      className="theme-surface rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98] sm:rounded-2xl sm:px-4"
                    >
                      ← Sebelumnya
                    </button>

                    <span className="theme-faint text-xs font-semibold">
                      Kartu {posterIndex + 1}/{totalPosters} · Geser ← / →
                    </span>

                    <button
                      type="button"
                      onClick={() => goToPoster(posterIndex + 1)}
                      className="theme-elevated rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98] sm:rounded-2xl sm:px-4"
                    >
                      Berikutnya →
                    </button>
                  </div>
                </div>
              </motion.section>
            )}

            {activeTab === "quests" && (
              <motion.section key="tab-quests" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2, ease: TAB_EASE }}>
                <DailyQuestsPanel quests={DAILY_QUESTS} completedQuests={state.completedQuests} onCompleteQuest={handleCompleteQuest} />
              </motion.section>
            )}

            {activeTab === "flashcards" && (
              <motion.section key="tab-flashcards" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2, ease: TAB_EASE }}>
                <FlashcardDeckPanel kanjiList={DAILY_KANJI_SET} kanjiStats={state.kanjiStats} onRateFlashcard={handleRateFlashcard} onSpeak={handleSpeakJapanese} />
              </motion.section>
            )}
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
