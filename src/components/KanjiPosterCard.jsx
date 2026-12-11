import { motion } from "framer-motion";
import { forwardRef, useMemo } from "react";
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

function FrontFormulaFace({ item, hideMeaning, isFlipped, isBackPreview = false }) {
  return (
    <div className={`flashcard-face theme-card physical-card-shadow flex flex-col justify-between rounded-2xl border p-4 sm:rounded-3xl sm:p-7 ${isBackPreview ? "" : isFlipped ? "pointer-events-none" : "pointer-events-auto"}`}>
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

          <div className="theme-elevated min-w-[96px] rounded-xl border px-3.5 py-2.5">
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
  );
}

const KanjiPosterCard = forwardRef(function KanjiPosterCard({ item, prevItem, nextItem, peekCardRef, isFlipped, onFlip, hideMeaning, onSpeak, suppressFlipRef }, cardRef) {
  const radicalDetails = useMemo(() => {
    const left = buildRadicalDetail(item.leftRadical, item);
    const right = buildRadicalDetail(item.rightRadical, item);
    return [left, right].filter(Boolean);
  }, [item]);

  const handleCardClick = () => {
    if (suppressFlipRef?.current) return;
    onFlip();
  };

  return (
    <div className="relative mx-auto w-full max-w-2xl select-none py-1">
      {/* Lapisan kartu di bawah saat digeser: diam di tempat tanpa animasi masuk */}
      <div
        ref={peekCardRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1 z-10 h-[440px] w-full sm:h-[430px]"
        style={{
          opacity: 0,
          transform: "translate3d(0px, 0px, 0)",
        }}
      >
        {nextItem && (
          <div data-peek-dir="next" className="h-full w-full">
            <FrontFormulaFace item={nextItem} hideMeaning={hideMeaning} isFlipped={false} isBackPreview={true} />
          </div>
        )}
        {prevItem && (
          <div data-peek-dir="prev" className="hidden h-full w-full">
            <FrontFormulaFace item={prevItem} hideMeaning={hideMeaning} isFlipped={false} isBackPreview={true} />
          </div>
        )}
      </div>

      {/* Kartu terdepan */}
      <div
        ref={cardRef}
        onClick={handleCardClick}
        className="flashcard-scene relative z-20 cursor-grab active:cursor-grabbing"
        style={{
          transform: "translate3d(0px, 0px, 0)",
          transition: "transform 0.16s ease-out",
        }}
      >
        <motion.div className="flashcard-inner h-[440px] w-full sm:h-[430px]" animate={{ rotateY: isFlipped ? 180 : 0 }} transition={{ duration: 0.38, ease: FLIP_EASE }}>
          <FrontFormulaFace item={item} hideMeaning={hideMeaning} isFlipped={isFlipped} />

          {/* SISI BELAKANG */}
          <div className={`flashcard-face flashcard-back theme-elevated physical-card-shadow flex flex-col justify-between rounded-2xl border p-4 sm:rounded-3xl sm:p-6 ${isFlipped ? "pointer-events-auto" : "pointer-events-none"}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="theme-accent-text text-[10px] font-bold uppercase tracking-wider sm:text-xs">SISI BELAKANG · DETAIL &amp; PENJELASAN RADIKAL</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSpeak(item.sample.jp);
                }}
                className="theme-surface rounded-full border px-2.5 py-1 text-[11px] font-bold hover:opacity-85 sm:px-3 sm:text-xs"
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
});

export default KanjiPosterCard;
