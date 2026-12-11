import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import DailyQuestsPanel from "./components/DailyQuestsPanel";
import FlashcardDeckPanel from "./components/FlashcardDeckPanel";
import KanjiPosterCard from "./components/KanjiPosterCard";
import { DAILY_KANJI_SET, DAILY_QUESTS } from "./data/kanjiDailyData";
import { triggerClickFeedback } from "./utils/tactileFeedback";

const STORAGE_KEY = "kanji_equation_studio_v1";
const THEME_STORAGE_KEY = "kanji_equation_studio_theme_v1";
const TAB_EASE = [0.22, 1, 0.36, 1];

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
  const [activeTab, setActiveTab] = useState("cards"); // "cards" | "quests" | "flashcards"
  const [hideMeaning, setHideMeaning] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [installPromptEvent, setInstallPromptEvent] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);

  const toastTimerRef = useRef(null);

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
      showToast("Kanji Equation Studio berhasil diinstal.");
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
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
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
        {/* Header */}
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

          {/* Progress bar XP menuju level berikutnya */}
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

        {/* Notifikasi toast */}
        <AnimatePresence>
          {toastMessage && (
            <motion.div
              key="toast-banner"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: TAB_EASE }}
              className="theme-pill-active mt-4 rounded-2xl border px-4 py-3 text-xs font-semibold sm:text-sm"
            >
              {toastMessage}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Navigasi tab utama */}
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

          {activeTab === "cards" && (
            <button
              type="button"
              onClick={() => {
                triggerClickFeedback({ tone: "tap" });
                setHideMeaning((prev) => !prev);
              }}
              className="theme-surface rounded-2xl border px-4 py-2.5 text-xs font-semibold transition-colors duration-200 hover:opacity-85 active:scale-[0.98]"
            >
              {hideMeaning ? "👁️ Tampilkan Arti" : "🙈 Mode Uji (Sembunyikan Arti)"}
            </button>
          )}
        </nav>

        {/* Konten tab aktif */}
        <main className="mt-6">
          <AnimatePresence mode="wait">
            {activeTab === "cards" && (
              <motion.section key="tab-cards" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22, ease: TAB_EASE }} className="grid gap-5 md:grid-cols-2">
                {DAILY_KANJI_SET.map((item) => (
                  <KanjiPosterCard key={item.id} item={item} hideMeaning={hideMeaning} onSpeak={handleSpeakJapanese} />
                ))}
              </motion.section>
            )}

            {activeTab === "quests" && (
              <motion.section key="tab-quests" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22, ease: TAB_EASE }}>
                <DailyQuestsPanel quests={DAILY_QUESTS} completedQuests={state.completedQuests} onCompleteQuest={handleCompleteQuest} />
              </motion.section>
            )}

            {activeTab === "flashcards" && (
              <motion.section key="tab-flashcards" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22, ease: TAB_EASE }}>
                <FlashcardDeckPanel kanjiList={DAILY_KANJI_SET} kanjiStats={state.kanjiStats} onRateFlashcard={handleRateFlashcard} onSpeak={handleSpeakJapanese} />
              </motion.section>
            )}
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
