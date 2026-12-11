import { useState } from "react";
import { RADICAL_LIBRARY } from "../data/kanjiDailyData";
import { triggerClickFeedback } from "../utils/tactileFeedback";

export default function KanjiPosterCard({ item, hideMeaning, onSpeak }) {
  const [selectedRadicalChar, setSelectedRadicalChar] = useState(null);

  const handleToggleRadical = (char) => {
    triggerClickFeedback({ tone: "tap" });
    setSelectedRadicalChar((prev) => (prev === char ? null : char));
  };

  const activeRadicalInfo = selectedRadicalChar
    ? RADICAL_LIBRARY[selectedRadicalChar] || {
        char: selectedRadicalChar,
        meaningId: "komponen radikal",
        meaningEn: "radical component",
        romaji: "lihat kamus kanji",
        kanjiExamples: [{ jp: item.kanji, romaji: item.romaji, meaning: `${item.meaningId} / ${item.meaningEn}` }],
      }
    : null;

  return (
    <article className="theme-surface rounded-3xl border p-6 transition-colors duration-300">
      <div className="theme-faint flex items-center justify-between text-xs font-semibold tracking-wider">
        <span>KANJI · {item.level}</span>
        <button type="button" onClick={() => onSpeak(item.sample.jp)} className="theme-elevated rounded-full border px-3 py-1 transition-colors duration-200 hover:opacity-85 active:scale-[0.98]">
          🔊 Dengarkan
        </button>
      </div>

      {/* Rumus Kanji Equation — klik radikal kiri/kanan untuk melihat romaji & kanji lain */}
      <div className="theme-elevated mt-4 rounded-2xl border px-4 py-5 text-center transition-colors duration-300">
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => handleToggleRadical(item.leftRadical.char)}
            className={`theme-surface min-w-[84px] rounded-xl border px-3 py-2 transition-colors duration-200 hover:opacity-90 active:scale-[0.98] ${selectedRadicalChar === item.leftRadical.char ? "ring-2 ring-current" : ""}`}
          >
            <div className="text-2xl font-bold">{item.leftRadical.char}</div>
            <div className="theme-muted mt-0.5 text-[11px]">{item.leftRadical.meaningId}</div>
            <div className="theme-faint mt-0.5 text-[10px] italic">{RADICAL_LIBRARY[item.leftRadical.char]?.romaji || "klik cek"}</div>
          </button>

          <span className="theme-faint text-xl font-bold">+</span>

          <button
            type="button"
            onClick={() => handleToggleRadical(item.rightRadical.char)}
            className={`theme-surface min-w-[84px] rounded-xl border px-3 py-2 transition-colors duration-200 hover:opacity-90 active:scale-[0.98] ${selectedRadicalChar === item.rightRadical.char ? "ring-2 ring-current" : ""}`}
          >
            <div className="text-2xl font-bold">{item.rightRadical.char}</div>
            <div className="theme-muted mt-0.5 text-[11px]">{item.rightRadical.meaningId}</div>
            <div className="theme-faint mt-0.5 text-[10px] italic">{RADICAL_LIBRARY[item.rightRadical.char]?.romaji || "klik cek"}</div>
          </button>

          <span className="theme-faint text-xl font-bold">=</span>

          <div className="theme-card min-w-[92px] rounded-xl border px-3 py-2 transition-colors duration-300">
            <div className="theme-accent-text text-[11px] font-medium">{item.hiragana.split(" / ")[0]}</div>
            <div className="theme-accent-text text-3xl font-extrabold">{item.kanji}</div>
            <div className="mt-0.5 text-xs font-semibold">{hideMeaning ? "???" : item.meaningId}</div>
          </div>
        </div>

        <p className="mt-3 text-sm font-medium">{item.story}</p>

        {/* Panel detail radikal saat diklik */}
        {activeRadicalInfo && (
          <div className="theme-card mt-4 rounded-2xl border p-3.5 text-left text-xs">
            <div className="flex items-center justify-between">
              <span className="font-extrabold">
                Komponen <span className="theme-accent-text text-base">{activeRadicalInfo.char}</span> — {activeRadicalInfo.meaningId} (<em>{activeRadicalInfo.meaningEn}</em>)
              </span>
              <span className="theme-muted italic">Romaji: {activeRadicalInfo.romaji}</span>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-2">
              {activeRadicalInfo.kanjiExamples.map((ex) => (
                <div key={`${activeRadicalInfo.char}-${ex.jp}`} className="theme-subtle rounded-xl border px-2.5 py-1.5">
                  <span className="theme-accent-text font-extrabold">{ex.jp}</span> <span className="italic">({ex.romaji})</span> · <span className="theme-muted">{ex.meaning}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bacaan, arti ID/EN, kata turunan, & contoh kalimat */}
      <div className="mt-4 space-y-2 text-sm">
        <div className="theme-subtle flex items-baseline justify-between rounded-xl border px-3 py-2 transition-colors duration-300">
          <span className="theme-faint text-xs uppercase tracking-wide">Bacaan &amp; Romaji</span>
          <span className="font-semibold">
            {item.hiragana} <span className="theme-muted font-normal italic">({item.romaji})</span>
          </span>
        </div>

        <div className="theme-subtle flex items-baseline justify-between rounded-xl border px-3 py-2 transition-colors duration-300">
          <span className="theme-faint text-xs uppercase tracking-wide">Arti (ID / EN)</span>
          <span className="text-right font-medium">{hideMeaning ? "Klik 'Mode Uji' untuk menampilkan" : `${item.meaningId} · ${item.meaningEn}`}</span>
        </div>

        <div className="theme-subtle rounded-xl border p-3 transition-colors duration-300">
          <div className="theme-faint text-xs font-semibold">Kata Turunan</div>
          <div className="mt-1 font-semibold">
            {item.derivative.jp} ({item.derivative.kana} · <em>{item.derivative.romaji}</em>)
          </div>
          {!hideMeaning && (
            <div className="theme-muted text-xs">
              ID: {item.derivative.meaningId} / EN: {item.derivative.meaningEn}
            </div>
          )}
        </div>

        <div className="theme-card rounded-xl border p-3 transition-colors duration-300">
          <div className="theme-faint text-xs font-semibold">Contoh Kalimat</div>
          <p className="mt-1 text-base font-semibold">{item.sample.jp}</p>
          <p className="theme-muted text-xs italic">{item.sample.romaji}</p>
          {!hideMeaning && (
            <p className="theme-muted mt-1 text-xs">
              ID: {item.sample.meaningId} · EN: {item.sample.meaningEn}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
