import { MotionConfig } from "framer-motion";
import { useEffect, useState } from "react";
import DailyAnalyticsPanel from "./components/DailyAnalyticsPanel";
import DailyQuestsPanel from "./components/DailyQuestsPanel";
import FlashcardDeckPanel from "./components/FlashcardDeckPanel";
import KanjiPosterCard from "./components/KanjiPosterCard";
import { DAILY_KANJI_SET, DAILY_QUESTS } from "./data/kanjiDailyData";
import { triggerClickFeedback } from "./utils/tactileFeedback";

const STORAGE_KEY = "kanji_equation_studio_v1";
const THEME_KEY = "kanji_equation_dark_mode";

export default function App() {
  const [activeTab, setActiveTab] = useState("cards");
  const [hideMeaning, setHideMeaning] = useState(false);

  const [darkMode, setDarkMode] = useState(() => {
    try {
      return localStorage.getItem(THEME_KEY) === "true";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem(THEME_KEY, String(darkMode));
    } catch {
      // Abaikan jika storage tidak tersedia
    }
  }, [darkMode]);

  const [savedState, setSavedState] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // Abaikan jika storage tidak tersedia
    }
    return {
      xp: 0,
      completedQuests: [],
      kanjiStats: {},
    };
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedState));
    } catch {
      // Abaikan jika kuota storage penuh
    }
  }, [savedState]);

  const handleSpeak = (text) => {
    triggerClickFeedback({ tone: "tap" });
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "ja-JP";
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
  };

  const handleCompleteQuest = (report) => {
    setSavedState((prev) => {
      const nextStats = { ...prev.kanjiStats };
      report.details.forEach((d) => {
        const current = nextStats[d.kanjiId] || { right: 0, wrong: 0 };
        nextStats[d.kanjiId] = {
          right: current.right + (d.isCorrect ? 1 : 0),
          wrong: current.wrong + (!d.isCorrect ? 1 : 0),
        };
      });

      const filteredQuests = prev.completedQuests.filter((q) => q.questId !== report.questId);

      return {
        xp: prev.xp + report.earnedXp,
        completedQuests: [...filteredQuests, report],
        kanjiStats: nextStats,
      };
    });
  };

  const handleRateFlashcard = ({ kanjiId, isCorrect, quality }) => {
    const xpGain = quality === "easy" ? 35 : quality === "good" ? 25 : 15;
    setSavedState((prev) => {
      const current = prev.kanjiStats[kanjiId] || { right: 0, wrong: 0 };
      return {
        ...prev,
        xp: prev.xp + xpGain,
        kanjiStats: {
          ...prev.kanjiStats,
          [kanjiId]: {
            right: current.right + (isCorrect ? 1 : 0),
            wrong: current.wrong + (!isCorrect ? 1 : 0),
          },
        },
      };
    });
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="theme-app min-h-screen px-4 py-8">
        <div className="mx-auto max-w-5xl">
          <header className="theme-elevated flex flex-wrap items-center justify-between gap-4 rounded-3xl border p-6 transition-colors duration-300">
            <div>
              <span className="theme-accent-text text-xs font-bold uppercase tracking-widest">KANJI EQUATION STUDIO · N5</span>
              <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">Belajar 5 Kanji Harian dengan Rumus Cerita</h1>
              <p className="theme-muted mt-1 text-sm">
                Dekomposisi radikal, <em>romaji</em>, arti ID &amp; EN, tugas kecil harian, serta analisa otomatis.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  triggerClickFeedback({ tone: "tap" });
                  setDarkMode((prev) => !prev);
                }}
                className="theme-surface rounded-2xl border px-4 py-3 text-xs font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98]"
              >
                {darkMode ? "☀️ Mode Terang" : "🌙 Mode Gelap"}
              </button>

              <div className="theme-surface rounded-2xl border px-4 py-3 text-right transition-colors duration-300">
                <div className="theme-faint text-xs font-semibold">Total XP Harian</div>
                <div className="theme-accent-text text-2xl font-extrabold">{savedState.xp} XP</div>
              </div>
            </div>
          </header>

          <nav className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {[
                { id: "cards", label: "1. Kartu Visual (5 Kanji)" },
                { id: "quests", label: "2. Tugas Harian (3 Misi)" },
                { id: "analytics", label: "3. Analisa Harian" },
                { id: "flashcards", label: "4. Flashcard" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    triggerClickFeedback({ tone: "tap" });
                    setActiveTab(tab.id);
                  }}
                  className={`rounded-2xl border px-4 py-2.5 text-sm font-semibold transition-colors duration-200 active:scale-[0.98] ${activeTab === tab.id ? "theme-pill-active" : "theme-surface hover:opacity-85"}`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab === "cards" && (
              <button
                type="button"
                onClick={() => {
                  triggerClickFeedback({ tone: "tap" });
                  setHideMeaning((prev) => !prev);
                }}
                className="theme-elevated rounded-2xl border px-4 py-2.5 text-xs font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98]"
              >
                {hideMeaning ? "Tampilkan Arti" : "Mode Uji: Sembunyikan Arti"}
              </button>
            )}
          </nav>

          <main className="mt-6">
            {activeTab === "cards" && (
              <div className="grid gap-5 md:grid-cols-2">
                {DAILY_KANJI_SET.map((item) => (
                  <KanjiPosterCard key={item.id} item={item} hideMeaning={hideMeaning} onSpeak={handleSpeak} />
                ))}
              </div>
            )}

            {activeTab === "quests" && <DailyQuestsPanel quests={DAILY_QUESTS} completedQuests={savedState.completedQuests} onCompleteQuest={handleCompleteQuest} />}

            {activeTab === "analytics" && <DailyAnalyticsPanel kanjiList={DAILY_KANJI_SET} completedQuests={savedState.completedQuests} kanjiStats={savedState.kanjiStats} />}

            {activeTab === "flashcards" && <FlashcardDeckPanel kanjiList={DAILY_KANJI_SET} kanjiStats={savedState.kanjiStats} onRateFlashcard={handleRateFlashcard} onSpeak={handleSpeak} />}
          </main>
        </div>
      </div>
    </MotionConfig>
  );
}
