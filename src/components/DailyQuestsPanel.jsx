import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { triggerClickFeedback } from "../utils/tactileFeedback";

const FLUID_EASE = [0.22, 1, 0.36, 1];

function formatDuration(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function DailyQuestsPanel({ quests, completedQuests, onCompleteQuest }) {
  const [activeQuestId, setActiveQuestId] = useState(quests[0].id);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isFullscreenMode, setIsFullscreenMode] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [curtainLabel, setCurtainLabel] = useState("");
  const [latestReport, setLatestReport] = useState(null);
  const [recoilQuestionId, setRecoilQuestionId] = useState(null);

  const arenaRef = useRef(null);

  const activeQuest = quests.find((q) => q.id === activeQuestId) || quests[0];
  const questions = activeQuest.questions;
  const totalQuestions = questions.length;
  const currentQuestion = questions[currentIndex] || questions[0];
  const answeredCount = Object.keys(answers).length;
  const progressPercent = Math.round((answeredCount / totalQuestions) * 100);

  useEffect(() => {
    if (!isFullscreenMode) return;
    const interval = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isFullscreenMode]);

  useEffect(() => {
    const onFullscreenChange = () => {
      if (!document.fullscreenElement && isFullscreenMode && !isTransitioning) {
        setIsFullscreenMode(false);
      }
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, [isFullscreenMode, isTransitioning]);

  const enterFullscreenPractice = async (questId = activeQuestId, resetTimer = true) => {
    if (isTransitioning) return;
    triggerClickFeedback({ tone: "tap" });
    setCurtainLabel("Menyiapkan ruang latihan...");
    setIsTransitioning(true);

    setActiveQuestId(questId);
    setCurrentIndex(0);
    setLatestReport(null);
    if (resetTimer) {
      setAnswers({});
      setElapsedSec(0);
    }

    await new Promise((r) => setTimeout(r, 260));

    try {
      if (arenaRef.current && document.fullscreenEnabled && !document.fullscreenElement) {
        await arenaRef.current.requestFullscreen();
      }
    } catch {
      // Lanjutkan di tengah layar bila fullscreen browser diblokir
    }

    setIsFullscreenMode(true);
    await new Promise((r) => setTimeout(r, 120));
    setIsTransitioning(false);
  };

  const exitFullscreenPractice = async () => {
    if (isTransitioning) return;
    triggerClickFeedback({ tone: "tap" });
    setCurtainLabel("Kembali ke halaman utama...");
    setIsTransitioning(true);

    await new Promise((r) => setTimeout(r, 240));
    setIsFullscreenMode(false);

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Abaikan jika sudah keluar
    }

    await new Promise((r) => setTimeout(r, 140));
    setIsTransitioning(false);
  };

  const handleChooseOption = (question, option) => {
    const isRight = option === question.answer;
    setAnswers((prev) => ({ ...prev, [question.id]: option }));

    if (isRight) {
      triggerClickFeedback({ tone: "success" });
    } else {
      triggerClickFeedback({ tone: "error" });
      setRecoilQuestionId(question.id);
      setTimeout(() => {
        setRecoilQuestionId((prev) => (prev === question.id ? null : prev));
      }, 260);
    }
  };

  const handleFinishQuest = async () => {
    triggerClickFeedback({ tone: "success" });
    const durationSec = Math.max(1, elapsedSec);

    let correctCount = 0;
    const details = questions.map((q) => {
      const userAnswer = answers[q.id] || "(Belum dijawab)";
      const isCorrect = userAnswer === q.answer;
      if (isCorrect) correctCount += 1;
      return {
        questionId: q.id,
        kanjiId: q.kanjiId,
        prompt: q.prompt,
        userAnswer,
        correctAnswer: q.answer,
        isCorrect,
        explanation: q.explanation,
      };
    });

    const accuracy = Math.round((correctCount / totalQuestions) * 100);
    const earnedXp = Math.round((correctCount / totalQuestions) * activeQuest.xpReward);

    const report = {
      questId: activeQuest.id,
      title: activeQuest.title,
      correctCount,
      total: totalQuestions,
      accuracy,
      earnedXp,
      durationSec,
      details,
    };

    setLatestReport(report);
    onCompleteQuest(report);
    await exitFullscreenPractice();
  };

  const pickedAnswer = answers[currentQuestion.id];
  const hasAnsweredCurrent = Boolean(pickedAnswer);
  const isCurrentRight = pickedAnswer === currentQuestion.answer;

  return (
    <div ref={arenaRef} className="theme-app relative space-y-6 overflow-x-clip">
      {/* Layar transisi geser halus saat masuk / keluar fullscreen */}
      <AnimatePresence>
        {isTransitioning && (
          <motion.div
            key="fullscreen-slide-curtain"
            initial={{ x: "100%", opacity: 0.85 }}
            animate={{ x: "0%", opacity: 1 }}
            exit={{ x: "-100%", opacity: 0.85 }}
            transition={{ duration: 0.34, ease: FLUID_EASE }}
            className="theme-elevated fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 px-6 text-center"
          >
            <div className="theme-accent-text text-xs font-bold uppercase tracking-[0.22em]">KANJI EQUATION STUDIO</div>
            <div className="text-xl font-bold sm:text-2xl">{curtainLabel}</div>
          </motion.div>
        )}
      </AnimatePresence>

      {!isFullscreenMode ? (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            {quests.map((quest) => {
              const done = completedQuests.some((c) => c.questId === quest.id);
              const isSelected = quest.id === activeQuest.id;

              return (
                <div key={quest.id} className={`flex flex-col justify-between rounded-3xl border p-5 transition-colors duration-300 ${isSelected ? "theme-elevated" : "theme-surface"}`}>
                  <div>
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="theme-accent-text">+{quest.xpReward} XP</span>
                      <span className={done ? "text-emerald-500" : "theme-faint"}>{done ? "✓ Selesai" : `${quest.questions.length} Soal`}</span>
                    </div>
                    <h3 className="mt-2 text-lg font-extrabold">{quest.title}</h3>
                    <p className="theme-muted mt-1 text-xs leading-relaxed">{quest.subtitle}</p>
                  </div>

                  <button type="button" onClick={() => enterFullscreenPractice(quest.id, true)} className="theme-accent-btn mt-5 w-full rounded-2xl px-4 py-3 text-sm font-bold transition-colors duration-200 active:scale-[0.98]">
                    ⛶ Mulai Latihan Soal (Fullscreen)
                  </button>
                </div>
              );
            })}
          </div>

          {latestReport && (
            <section className="theme-elevated rounded-3xl border p-6 transition-colors duration-300">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-bold">📊 Analisa Tugas: {latestReport.title}</h3>
                <div className="flex items-center gap-2">
                  <span className="theme-pill-active rounded-full border px-3 py-1 text-xs font-semibold">
                    +{latestReport.earnedXp} XP · {formatDuration(latestReport.durationSec)}
                  </span>
                  <button
                    type="button"
                    onClick={() => enterFullscreenPractice(latestReport.questId, true)}
                    className="theme-surface rounded-full border px-3 py-1 text-xs font-semibold transition-colors duration-200 hover:opacity-85 active:scale-[0.98]"
                  >
                    Ulangi Fullscreen
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                <div className="theme-surface rounded-2xl border p-3">
                  <div className="theme-muted text-xs">Skor</div>
                  <div className="mt-1 text-xl font-extrabold">
                    {latestReport.correctCount}/{latestReport.total}
                  </div>
                </div>
                <div className="theme-surface rounded-2xl border p-3">
                  <div className="theme-muted text-xs">Akurasi</div>
                  <div className="theme-accent-text mt-1 text-xl font-extrabold">{latestReport.accuracy}%</div>
                </div>
                <div className="theme-surface rounded-2xl border p-3">
                  <div className="theme-muted text-xs">Waktu Pengerjaan</div>
                  <div className="mt-1 text-xl font-extrabold">{formatDuration(latestReport.durationSec)}</div>
                </div>
              </div>

              <div className="mt-4 space-y-2.5">
                {latestReport.details.map((item, i) => (
                  <div key={item.questionId} className={`rounded-2xl border p-3.5 text-sm ${item.isCorrect ? "theme-feedback-ok" : "theme-feedback-err"}`}>
                    <div className="font-semibold">
                      {i + 1}. {item.isCorrect ? "Benar" : "Perlu Diulang"} — Jawaban Anda: <span className="underline">{item.userAnswer}</span>{" "}
                      {!item.isCorrect && (
                        <span>
                          (Kunci: <strong>{item.correctAnswer}</strong>)
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs opacity-90">{item.explanation}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        <motion.div
          key="quest-fullscreen-stage"
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.36, ease: FLUID_EASE }}
          className="theme-app flex min-h-screen w-full items-center justify-center px-4 py-8 sm:px-8"
        >
          <div className="mx-auto flex w-full max-w-6xl flex-col justify-center gap-5">
            <div className="theme-elevated flex flex-wrap items-center justify-between gap-3 rounded-3xl border px-5 py-4">
              <div>
                <div className="theme-accent-text text-xs font-bold uppercase tracking-wider">MODE LATIHAN FULLSCREEN</div>
                <h2 className="text-xl font-extrabold sm:text-2xl">{activeQuest.title}</h2>
              </div>

              <div className="flex items-center gap-3">
                <div className="theme-pill-active rounded-2xl border px-4 py-2 text-center">
                  <div className="text-[10px] font-semibold uppercase tracking-wider opacity-75">Waktu</div>
                  <div className="font-mono text-xl font-extrabold sm:text-2xl">{formatDuration(elapsedSec)}</div>
                </div>

                <button type="button" onClick={exitFullscreenPractice} className="theme-surface rounded-2xl border px-4 py-2.5 text-sm font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98]">
                  Keluar
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="theme-muted flex justify-between text-xs font-semibold">
                <span>
                  Terjawab {answeredCount} dari {totalQuestions} soal
                </span>
                <span>{progressPercent}%</span>
              </div>
              <div className="theme-elevated h-2.5 w-full overflow-hidden rounded-full border">
                <motion.div className="theme-accent-btn h-full rounded-full" initial={false} animate={{ width: `${progressPercent}%` }} transition={{ duration: 0.28, ease: FLUID_EASE }} />
              </div>
            </div>

            <div className="grid items-center gap-6 lg:grid-cols-[260px_1fr]">
              <aside className="theme-elevated rounded-3xl border p-4">
                <div className="text-xs font-extrabold uppercase tracking-wider">Bank Soal</div>
                <p className="theme-muted mt-1 text-xs">Klik kotak nomor untuk berpindah soal.</p>

                <div className="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-5 lg:grid-cols-3">
                  {questions.map((q, idx) => {
                    const isCurrent = idx === currentIndex;
                    const ans = answers[q.id];
                    const isAnswered = Boolean(ans);
                    const isRight = ans === q.answer;

                    let boxStyle = "theme-surface hover:opacity-85";
                    if (isAnswered) {
                      boxStyle = isRight ? "border-emerald-600 bg-emerald-600 text-white" : "border-red-600 bg-red-600 text-white";
                    }
                    if (isCurrent) {
                      boxStyle += " ring-2 ring-current ring-offset-2";
                    }

                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => {
                          triggerClickFeedback({ tone: "tap" });
                          setCurrentIndex(idx);
                        }}
                        className={`flex h-14 flex-col items-center justify-center rounded-2xl border font-bold transition-colors duration-200 active:scale-[0.97] ${boxStyle}`}
                      >
                        <span className="text-base">{idx + 1}</span>
                        <span className="text-[10px] opacity-90">{isAnswered ? (isRight ? "Benar" : "Salah") : "Kosong"}</span>
                      </button>
                    );
                  })}
                </div>
              </aside>

              <AnimatePresence mode="wait">
                <motion.section
                  key={currentQuestion.id}
                  initial={{ opacity: 0, x: 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -14 }}
                  transition={{ duration: 0.24, ease: FLUID_EASE }}
                  className={`theme-card flex min-h-[420px] flex-col justify-between rounded-3xl border p-6 sm:p-9 ${recoilQuestionId === currentQuestion.id ? "soft-recoil" : ""}`}
                >
                  <div>
                    <div className="theme-faint flex items-center justify-between text-sm font-bold">
                      <span>
                        SOAL {currentIndex + 1} / {totalQuestions}
                      </span>
                      {hasAnsweredCurrent && <span className={isCurrentRight ? "text-emerald-500" : "theme-accent-text"}>{isCurrentRight ? "✓ Jawaban Benar" : "✕ Kurang Tepat"}</span>}
                    </div>

                    <h3 className="mt-5 text-3xl font-extrabold leading-tight sm:text-5xl">{currentQuestion.prompt}</h3>

                    <p className="theme-muted mt-4 text-lg font-medium sm:text-xl">Petunjuk: {currentQuestion.hint}</p>

                    <div className="mt-8 grid gap-3.5 sm:grid-cols-2">
                      {currentQuestion.options.map((opt) => {
                        const isSelectedOpt = pickedAnswer === opt;
                        const isCorrectOpt = opt === currentQuestion.answer;

                        let optStyle = "theme-surface hover:opacity-85";
                        if (hasAnsweredCurrent) {
                          if (isCorrectOpt) {
                            optStyle = "border-emerald-600 bg-emerald-600 text-white";
                          } else if (isSelectedOpt && !isCorrectOpt) {
                            optStyle = "border-red-600 bg-red-600 text-white";
                          } else {
                            optStyle = "theme-subtle opacity-60";
                          }
                        }

                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => handleChooseOption(currentQuestion, opt)}
                            className={`rounded-2xl border px-5 py-4 text-left text-xl font-bold transition-colors duration-200 active:scale-[0.98] sm:text-2xl ${optStyle}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>

                    {hasAnsweredCurrent && (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.22, ease: FLUID_EASE }}
                        className={`mt-6 rounded-2xl border p-4 text-sm leading-relaxed sm:text-base ${isCurrentRight ? "theme-feedback-ok" : "theme-feedback-err"}`}
                      >
                        <span className="font-extrabold">{isCurrentRight ? "Tepat sekali! " : `Jawaban yang tepat: ${currentQuestion.answer}. `}</span>
                        {currentQuestion.explanation}
                      </motion.div>
                    )}
                  </div>

                  <div className="theme-subtle mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4">
                    <button
                      type="button"
                      disabled={currentIndex === 0}
                      onClick={() => {
                        triggerClickFeedback({ tone: "tap" });
                        setCurrentIndex((prev) => Math.max(0, prev - 1));
                      }}
                      className="theme-surface rounded-2xl border px-4 py-2.5 text-sm font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      ← Soal Sebelumnya
                    </button>

                    <div className="flex items-center gap-3">
                      {currentIndex < totalQuestions - 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            triggerClickFeedback({ tone: "tap" });
                            setCurrentIndex((prev) => Math.min(totalQuestions - 1, prev + 1));
                          }}
                          className="theme-elevated rounded-2xl border px-4 py-2.5 text-sm font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98]"
                        >
                          Soal Berikutnya →
                        </button>
                      )}

                      <button type="button" onClick={handleFinishQuest} className="theme-accent-btn rounded-2xl px-5 py-2.5 text-sm font-bold transition-colors duration-200 active:scale-[0.98]">
                        Selesaikan &amp; Lihat Analisa
                      </button>
                    </div>
                  </div>
                </motion.section>
              </AnimatePresence>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
