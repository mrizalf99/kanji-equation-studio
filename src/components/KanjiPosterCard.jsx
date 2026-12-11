import { motion } from "framer-motion";
import { RADICAL_LIBRARY } from "../data/kanjiDailyData";

const FLIP_EASE = [0.22, 1, 0.36, 1];

function buildRadicalDetail(radicalObj, fallbackKanjiItem) {
  if (!radicalObj?.char) return null;
  const lib = RADICAL_LIBRARY[radicalObj.char];
  if (lib) return lib;

  return {
    char: radicalObj.char,
    meaningId: radicalObj.meaningId || "komponen radikal",
    meaningEn: radicalObj.meaningEn || "radical component",
    romaji: radicalObj.romaji || "lihat kamus kanji",
    kanjiExamples: [
      {
        jp: fallbackKanjiItem.kanji,
        romaji: fallbackKanjiItem.romaji,
        meaning: `${fallbackKanjiItem.meaningId} / ${fallbackKanjiItem.meaningEn}`,
      },
    ],
  };
}

export default function KanjiPosterCard({ item, nextItem, isFlipped, onFlip, hideMeaning, onSpeak, dragOffsetX = 0, isDragging = false, suppressFlip = false }) {
  const handleCardClick = () => {
    if (suppressFlip || isDragging || Math.abs(dragOffsetX) > 8) return;
    onFlip();
  };

  const leftDetail = buildRadicalDetail(item.leftRadical, item);
  const rightDetail = buildRadicalDetail(item.rightRadical, item);
  const radicalDetails = [leftDetail, rightDetail].filter(Boolean);

  const dragProgress = Math.min(1, Math.abs(dragOffsetX) / 140);
  const tiltDeg = Math.max(-9, Math.min(9, dragOffsetX * 0.045));
  const nextScale = 0.955 + dragProgress * 0.045;
  const nextOffsetX = 12 * (1 - dragProgress);
  const nextOffsetY = 8 * (1 - dragProgress);

  return (
    <div className="relative mx-auto w-full max-w-2xl select-none pt-2 pb-2 pr-3">
      {/* Kartu berikutnya di tumpukan belakang */}
      {nextItem && (
        <div
          aria-hidden="true"
          className="theme-elevated physical-card-shadow pointer-events-none absolute inset-x-0 top-2 bottom-2 z-10 mr-3 flex h-[440px] flex-col justify-between rounded-2xl border p-4 opacity-75 sm:h-[430px] sm:rounded-3xl sm:p-7"
          style={{
            transform: `translate3d(${nextOffsetX}px, ${nextOffsetY}px, 0) scale(${nextScale})`,
            transition: isDragging ? "none" : "transform 0.25s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.25s ease",
          }}
        >
          <div className="theme-faint flex items-center justify-between text-[10px] font-bold uppercase tracking-wider sm:text-xs">
            <span>KARTU BERIKUTNYA</span>
            <span>{nextItem.level}</span>
          </div>

          <div className="my-auto text-center">
            <div className="theme-accent-text text-5xl font-extrabold opacity-80 sm:text-6xl">{nextItem.kanji}</div>
            <div className="theme-muted mt-2 text-xs font-semibold">
              {nextItem.hiragana} · ({nextItem.romaji})
            </div>
            <div className="mt-1 text-sm font-bold">{hideMeaning ? "???" : `${nextItem.meaningId} · ${nextItem.meaningEn}`}</div>
          </div>

          <div className="theme-subtle rounded-xl border px-3.5 py-2 text-[11px] opacity-80 sm:rounded-2xl sm:text-xs">Geser kartu di depan untuk membuka {nextItem.kanji}</div>
        </div>
      )}

      {/* Kartu terdepan aktif */}
      <div
        onClick={handleCardClick}
        className="flashcard-scene relative z-20 cursor-grab active:cursor-grabbing"
        style={{
          transform: `translate3d(${dragOffsetX}px, 0px, 0) rotate(${tiltDeg}deg)`,
          transition: isDragging ? "none" : "transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        <motion.div className="flashcard-inner h-[440px] w-full sm:h-[430px]" animate={{ rotateY: isFlipped ? 180 : 0 }} transition={{ duration: 0.44, ease: FLIP_EASE }}>
          {/* SISI DEPAN */}
          <div
            className={`flashcard-face theme-card physical-card-shadow flex flex-col justify-between rounded-2xl border p-4 transition-colors duration-300 sm:rounded-3xl sm:p-7 ${isFlipped ? "pointer-events-none" : "pointer-events-auto"}`}
          >
            <div className="theme-faint flex items-center justify-between text-[10px] font-bold uppercase tracking-wider sm:text-xs">
              <span>SISI DEPAN · RUMUS &amp; CERITA</span>
              <span>GESER ← / → ATAU KLIK BALIK</span>
            </div>

            <div className="my-auto py-2 text-center">
              <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
                <div className="theme-surface min-w-[82px] rounded-xl border px-3 py-2.5">
                  <div className="text-2xl font-bold sm:text-3xl">{item.leftRadical.char}</div>
                  <div className="theme-muted mt-0.5 text-xs font-medium">{item.leftRadical.meaningId}</div>
                </div>

                <span className="theme-faint text-xl font-bold">+</span>

                <div className="theme-surface min-w-[82px] rounded-xl border px-3 py-2.5">
                  <div className="text-2xl font-bold sm:text-3xl">{item.rightRadical.char}</div>
                  <div className="theme-muted mt-0.5 text-xs font-medium">{item.rightRadical.meaningId}</div>
                </div>

                <span className="theme-faint text-xl font-bold">=</span>

                <div className="theme-elevated min-w-[96px] rounded-xl border px-3.5 py-2.5 transition-colors duration-300">
                  <div className="theme-accent-text text-xs font-semibold">{item.hiragana.split(" / ")[0]}</div>
                  <div className="theme-accent-text text-4xl font-extrabold sm:text-5xl">{item.kanji}</div>
                  <div className="mt-0.5 text-xs font-bold">{hideMeaning ? "???" : item.meaningId}</div>
                </div>
              </div>

              <p className="theme-muted mx-auto mt-4 max-w-xl text-xs leading-relaxed sm:text-sm">{item.story}</p>
            </div>

            <div className="theme-subtle flex items-center justify-between rounded-xl border px-3.5 py-2 text-[11px] font-semibold sm:rounded-2xl sm:px-4 sm:py-2.5 sm:text-xs">
              <span className="theme-muted truncate">{hideMeaning ? "Arti disembunyikan" : `${item.meaningId} · ${item.meaningEn}`}</span>
              <span className="theme-accent-text ml-2 shrink-0 font-bold">Balik untuk Penjelasan &amp; Radikal ↻</span>
            </div>
          </div>

          {/* SISI BELAKANG (scrollbar disembunyikan dengan no-scrollbar) */}
          <div
            className={`flashcard-face flashcard-back theme-elevated physical-card-shadow flex flex-col justify-between rounded-2xl border p-4 transition-colors duration-300 sm:rounded-3xl sm:p-6 ${
              isFlipped ? "pointer-events-auto" : "pointer-events-none"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="theme-accent-text text-[10px] font-bold uppercase tracking-wider sm:text-xs">SISI BELAKANG · DETAIL &amp; PENJELASAN RADIKAL</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSpeak(item.sample.jp);
                }}
                className="theme-surface rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors duration-200 hover:opacity-85 sm:px-3 sm:text-xs"
              >
                🔊 Dengarkan
              </button>
            </div>

            <div className="no-scrollbar my-auto max-h-[305px] space-y-2.5 overflow-y-auto text-xs sm:max-h-[300px] sm:text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-current/10 pb-1.5">
                <span className="theme-accent-text text-3xl font-extrabold sm:text-4xl">{item.kanji}</span>
                <div className="text-right">
                  <div className="text-sm font-bold sm:text-base">{item.hiragana}</div>
                  <div className="theme-muted text-[11px] italic sm:text-xs">({item.romaji})</div>
                </div>
              </div>

              <div>
                <div className="text-sm font-bold sm:text-base">{hideMeaning ? "???" : `${item.meaningId} · ${item.meaningEn}`}</div>
                <p className="theme-muted mt-0.5 text-[11px] sm:text-xs">
                  Turunan: <strong>{item.derivative.jp}</strong> ({item.derivative.kana} · <em>{item.derivative.romaji}</em>){!hideMeaning && ` = ${item.derivative.meaningId} / ${item.derivative.meaningEn}`}
                </p>
              </div>

              <div className="theme-card rounded-xl border p-2.5 text-xs sm:rounded-2xl sm:p-3">
                <div className="font-bold">{item.sample.jp}</div>
                <div className="theme-muted text-[11px] italic sm:text-xs">{item.sample.romaji}</div>
                {!hideMeaning && (
                  <div className="theme-muted mt-0.5 text-[11px] sm:text-xs">
                    ID: {item.sample.meaningId} · EN: {item.sample.meaningEn}
                  </div>
                )}
              </div>

              {radicalDetails.length > 0 && (
                <div className="space-y-1.5 pt-0.5">
                  <div className="theme-faint text-[10px] font-bold uppercase tracking-wider sm:text-[11px]">Bedah Komponen Radikal</div>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {radicalDetails.map((rad) => (
                      <div key={rad.char} className="theme-subtle rounded-xl border p-2.5 text-[11px] sm:text-xs">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-extrabold">
                            <span className="theme-accent-text text-sm">{rad.char}</span> · {rad.meaningId}
                          </span>
                          <span className="theme-muted italic">({rad.romaji})</span>
                        </div>
                        <div className="theme-muted mt-0.5 text-[10px]">EN: {rad.meaningEn}</div>
                        {Array.isArray(rad.kanjiExamples) && rad.kanjiExamples.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {rad.kanjiExamples.slice(0, 3).map((ex) => (
                              <span key={`${rad.char}-${ex.jp}`} className="theme-card rounded-md border px-1.5 py-0.5 text-[10px]">
                                <strong className="theme-accent-text">{ex.jp}</strong> <span className="italic">({ex.romaji})</span>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="theme-subtle flex items-center justify-between rounded-xl border px-3 py-2 text-[11px] sm:rounded-2xl sm:px-4 sm:text-xs">
              <span className="theme-muted truncate">{hideMeaning ? "Mode Uji aktif" : `${item.romaji} · ${item.meaningId}`}</span>
              <span className="ml-2 shrink-0 font-bold">Klik untuk balik ke rumus</span>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
