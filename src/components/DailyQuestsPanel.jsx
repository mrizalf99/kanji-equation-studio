import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { triggerClickFeedback } from "../utils/tactileFeedback";

const FLUID_EASE = [0.22, 1, 0.36, 1];
const QUESTION_SWIPE_DISTANCE = 65;
const QUESTION_SWIPE_VELOCITY = 420;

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
  const [stepDirection, setStepDirection] = useState(1);

  const arenaRef = useRef(null);
  const wasDraggedRef = useRef(false);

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

  const goToQuestion = (targetIdx, dir = 1) => {
    if (targetIdx < 0 || targetIdx >= totalQuestions) return;
    triggerClickFeedback({ tone: "tap" });
    setStepDirection(dir);
    setCurrentIndex(targetIdx);
  };

  const enterFullscreenPractice = async (questId = activeQuestId, resetTimer = true) => {
    if (isTransitioning) return;
    triggerClickFeedback({ tone: "tap" });
    setCurtainLabel("Menyiapkan ruang latihan...");
    setIsTransitioning(true);

    setActiveQuestId(questId);
    setCurrentIndex(0);
    setStepDirection(1);
    setLatestReport(null);
    if (resetTimer) {
      setAnswers({});
      setElapsedSec(0);
    }

    await new Promise((r) => setTimeout(r, 240));

    try {
      if (arenaRef.current && document.fullscreenEnabled && !document.fullscreenElement) {
        await arenaRef.current.requestFullscreen();
      }
    } catch {
      // Tetap gunakan tampilan layar penuh terpusat di dalam viewport bila browser memblokir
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

    await new Promise((r) => setTimeout(r, 220));
    setIsFullscreenMode(false);

    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Abaikan jika sudah keluar
    }

    await new Promise((r) => setTimeout(r, 120));
    setIsTransitioning(false);
  };

  const handleChooseOption = (question, option) => {
    if (wasDraggedRef.current) return;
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

  const handleQuestionDragEnd = (_, info) => {
    const { offset, velocity } = info;
    if (Math.abs(offset.x) > 8) {
      wasDraggedRef.current = true;
      setTimeout(() => {
        wasDraggedRef.current = false;
      }, 140);
    }

    // Geser ke kiri -> soal berikutnya
    if (offset.x < -QUESTION_SWIPE_DISTANCE || velocity.x < -QUESTION_SWIPE_VELOCITY) {
      if (currentIndex < totalQuestions - 1) {
        goToQuestion(currentIndex + 1, 1);
      }
      return;
    }

    // Geser ke kanan -> soal sebelumnya
    if (offset.x > QUESTION_SWIPE_DISTANCE || velocity.x > QUESTION_SWIPE_VELOCITY) {
      if (currentIndex > 0) {
        goToQuestion(currentIndex - 1, -1);
      }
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
      <AnimatePresence>
        {isTransitioning && (
          <motion.div
            key="fullscreen-slide-curtain"
            initial={{ x: "100%", opacity: 0.85 }}
            animate={{ x: "0%", opacity: 1 }}
            exit={{ x: "-100%", opacity: 0.85 }}
            transition={{ duration: 0.32, ease: FLUID_EASE }}
            className="theme-elevated fixed inset-0 z-50 flex flex-col items-center justify-center gap-2 px-6 text-center"
          >
            <div className="theme-accent-text text-[11px] font-bold uppercase tracking-[0.2em]">KANJI EQUATION STUDIO</div>
            <div className="text-lg font-bold sm:text-2xl">{curtainLabel}</div>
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
                <div key={quest.id} className={`flex flex-col justify-between rounded-3xl border p-4 transition-colors duration-300 sm:p-5 ${isSelected ? "theme-elevated" : "theme-surface"}`}>
                  <div>
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="theme-accent-text">+{quest.xpReward} XP</span>
                      <span className={done ? "text-emerald-500" : "theme-faint"}>{done ? "✓ Selesai" : `${quest.questions.length} Soal`}</span>
                    </div>
                    <h3 className="mt-2 text-base font-extrabold sm:text-lg">{quest.title}</h3>
                    <p className="theme-muted mt-1 text-xs leading-relaxed">{quest.subtitle}</p>
                  </div>

                  <button type="button" onClick={() => enterFullscreenPractice(quest.id, true)} className="theme-accent-btn mt-4 w-full rounded-2xl px-4 py-3 text-xs font-bold transition-colors duration-200 active:scale-[0.98] sm:text-sm">
                    ⛶ Mulai Latihan Soal (Fullscreen)
                  </button>
                </div>
              );
            })}
          </div>

          {latestReport && (
            <section className="theme-elevated rounded-3xl border p-4 transition-colors duration-300 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold sm:text-lg">📊 Analisa Tugas: {latestReport.title}</h3>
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

              <div className="mt-4 grid grid-cols-3 gap-2.5 text-center sm:gap-3">
                <div className="theme-surface rounded-2xl border p-3">
                  <div className="theme-muted text-[11px] sm:text-xs">Skor</div>
                  <div className="mt-1 text-lg font-extrabold sm:text-xl">
                    {latestReport.correctCount}/{latestReport.total}
                  </div>
                </div>
                <div className="theme-surface rounded-2xl border p-3">
                  <div className="theme-muted text-[11px] sm:text-xs">Akurasi</div>
                  <div className="theme-accent-text mt-1 text-lg font-extrabold sm:text-xl">{latestReport.accuracy}%</div>
                </div>
                <div className="theme-surface rounded-2xl border p-3">
                  <div className="theme-muted text-[11px] sm:text-xs">Waktu</div>
                  <div className="mt-1 text-lg font-extrabold sm:text-xl">{formatDuration(latestReport.durationSec)}</div>
                </div>
              </div>

              <div className="mt-4 space-y-2.5">
                {latestReport.details.map((item, i) => (
                  <div key={item.questionId} className={`rounded-2xl border p-3 text-xs sm:p-3.5 sm:text-sm ${item.isCorrect ? "theme-feedback-ok" : "theme-feedback-err"}`}>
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
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.34, ease: FLUID_EASE }}
          className="theme-app fixed inset-0 z-40 flex min-h-dvh w-full items-center justify-center overflow-y-auto px-3 py-5 sm:px-8 sm:py-8"
        >
          <div className="mx-auto my-auto flex w-full max-w-6xl flex-col justify-center gap-4 sm:gap-5">
            <div className="theme-elevated flex items-center justify-between gap-2 rounded-2xl border px-4 py-3 sm:rounded-3xl sm:px-5 sm:py-4">
              <div className="min-w-0">
                <div className="theme-accent-text text-[10px] font-bold uppercase tracking-wider sm:text-xs">MODE LATIHAN FULLSCREEN</div>
                <h2 className="truncate text-base font-extrabold sm:text-2xl">{activeQuest.title}</h2>
              </div>

              <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                <div className="theme-pill-active rounded-xl border px-3 py-1.5 text-center sm:rounded-2xl sm:px-4 sm:py-2">
                  <div className="text-[9px] font-semibold uppercase tracking-wider opacity-75 sm:text-[10px]">Waktu</div>
                  <div className="font-mono text-base font-extrabold sm:text-2xl">{formatDuration(elapsedSec)}</div>
                </div>

                <button
                  type="button"
                  onClick={exitFullscreenPractice}
                  className="theme-surface rounded-xl border px-3 py-2 text-xs font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98] sm:rounded-2xl sm:px-4 sm:py-2.5 sm:text-sm"
                >
                  Keluar
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <div className="theme-muted flex justify-between text-[11px] font-semibold sm:text-xs">
                <span>
                  Terjawab {answeredCount} dari {totalQuestions} soal
                </span>
                <span>{progressPercent}%</span>
              </div>
              <div className="theme-elevated h-2 w-full overflow-hidden rounded-full border sm:h-2.5">
                <motion.div className="theme-accent-btn h-full rounded-full" initial={false} animate={{ width: `${progressPercent}%` }} transition={{ duration: 0.28, ease: FLUID_EASE }} />
              </div>
            </div>

            <div className="grid items-center gap-4 lg:grid-cols-[250px_1fr] lg:gap-6">
              <aside className="theme-elevated rounded-2xl border p-3 sm:rounded-3xl sm:p-4">
                <div className="flex items-center justify-between lg:block">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider sm:text-xs">Bank Soal</div>
                  <p className="theme-muted mt-0.5 hidden text-xs lg:block">Klik kotak nomor atau geser kartu soal.</p>
                </div>

                <div className="mt-2.5 grid grid-cols-5 gap-2 lg:mt-4 lg:grid-cols-3 lg:gap-2.5">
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
                      boxStyle += " ring-2 ring-current ring-offset-1 sm:ring-offset-2";
                    }

                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => goToQuestion(idx, idx >= currentIndex ? 1 : -1)}
                        className={`flex h-11 flex-col items-center justify-center rounded-xl border font-bold transition-colors duration-200 active:scale-[0.97] sm:h-14 sm:rounded-2xl ${boxStyle}`}
                      >
                        <span className="text-sm sm:text-base">{idx + 1}</span>
                        <span className="hidden text-[10px] opacity-90 sm:block">{isAnswered ? (isRight ? "Benar" : "Salah") : "Kosong"}</span>
                      </button>
                    );
                  })}
                </div>
              </aside>

              <div className="overflow-hidden">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.section
                    key={currentQuestion.id}
                    initial={{ opacity: 0, x: stepDirection * 32 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: stepDirection * -32 }}
                    transition={{ duration: 0.24, ease: FLUID_EASE }}
                    drag="x"
                    dragConstraints={{ left: 0, right: 0 }}
                    dragElastic={0.35}
                    dragSnapToOrigin
                    onDragEnd={handleQuestionDragEnd}
                    style={{ touchAction: "pan-y" }}
                    className={`theme-card flex flex-col justify-between rounded-2xl border p-4 sm:min-h-[400px] sm:rounded-3xl sm:p-8 ${recoilQuestionId === currentQuestion.id ? "soft-recoil" : ""}`}
                  >
                    <div>
                      <div className="theme-faint flex items-center justify-between text-xs font-bold sm:text-sm">
                        <span>
                          SOAL {currentIndex + 1} / {totalQuestions}
                        </span>
                        <span className="lg:hidden">Geser ← / → pindah soal</span>
                        {hasAnsweredCurrent && <span className={isCurrentRight ? "text-emerald-500" : "theme-accent-text"}>{isCurrentRight ? "✓ Benar" : "✕ Kurang Tepat"}</span>}
                      </div>

                      <h3 className="mt-3 text-xl font-extrabold leading-snug sm:mt-5 sm:text-5xl sm:leading-tight">{currentQuestion.prompt}</h3>

                      <p className="theme-muted mt-2 text-xs font-medium sm:mt-4 sm:text-xl">Petunjuk: {currentQuestion.hint}</p>

                      <div className="mt-5 grid gap-2.5 sm:mt-8 sm:grid-cols-2 sm:gap-3.5">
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
                              className={`rounded-xl border px-4 py-3 text-left text-base font-bold transition-colors duration-200 active:scale-[0.98] sm:rounded-2xl sm:px-5 sm:py-4 sm:text-2xl ${optStyle}`}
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
                          className={`mt-4 rounded-xl border p-3 text-xs leading-relaxed sm:mt-6 sm:rounded-2xl sm:p-4 sm:text-base ${isCurrentRight ? "theme-feedback-ok" : "theme-feedback-err"}`}
                        >
                          <span className="font-extrabold">{isCurrentRight ? "Tepat sekali! " : `Jawaban yang tepat: ${currentQuestion.answer}. `}</span>
                          {currentQuestion.explanation}
                        </motion.div>
                      )}
                    </div>

                    <div className="theme-subtle mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 sm:mt-8 sm:gap-3 sm:rounded-2xl sm:p-4">
                      <button
                        type="button"
                        disabled={currentIndex === 0}
                        onClick={() => goToQuestion(currentIndex - 1, -1)}
                        className="theme-surface rounded-xl border px-3 py-2 text-xs font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 sm:rounded-2xl sm:px-4 sm:py-2.5 sm:text-sm"
                      >
                        ← Sebelumnya
                      </button>

                      <div className="flex items-center gap-2 sm:gap-3">
                        {currentIndex < totalQuestions - 1 && (
                          <button
                            type="button"
                            onClick={() => goToQuestion(currentIndex + 1, 1)}
                            className="theme-elevated rounded-xl border px-3 py-2 text-xs font-bold transition-colors duration-200 hover:opacity-85 active:scale-[0.98] sm:rounded-2xl sm:px-4 sm:py-2.5 sm:text-sm"
                          >
                            Berikutnya →
                          </button>
                        )}

                        <button type="button" onClick={handleFinishQuest} className="theme-accent-btn rounded-xl px-4 py-2 text-xs font-bold transition-colors duration-200 active:scale-[0.98] sm:rounded-2xl sm:px-5 sm:py-2.5 sm:text-sm">
                          Selesai &amp; Analisa
                        </button>
                      </div>
                    </div>
                  </motion.section>
                </AnimatePresence>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
