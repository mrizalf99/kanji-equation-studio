export default function DailyAnalyticsPanel({ kanjiList, completedQuests, kanjiStats }) {
  const totalCompleted = completedQuests.length;
  const avgAccuracy = totalCompleted > 0 ? Math.round(completedQuests.reduce((acc, q) => acc + q.accuracy, 0) / totalCompleted) : 0;
  const totalDurationSec = completedQuests.reduce((acc, q) => acc + q.durationSec, 0);

  const sortedByWeakness = [...kanjiList].sort((a, b) => {
    const statA = kanjiStats[a.id] || { right: 0, wrong: 0 };
    const statB = kanjiStats[b.id] || { right: 0, wrong: 0 };
    const rateA = statA.right + statA.wrong > 0 ? statA.right / (statA.right + statA.wrong) : 0;
    const rateB = statB.right + statB.wrong > 0 ? statB.right / (statB.right + statB.wrong) : 0;
    return rateA - rateB;
  });

  const priorityKanji = sortedByWeakness[0];

  return (
    <div className="space-y-6">
      {/* 3 Kartu Ringkasan KPI */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="theme-surface rounded-3xl border p-5">
          <div className="theme-faint text-xs font-semibold uppercase">Tugas Selesai</div>
          <div className="mt-2 text-3xl font-extrabold">{totalCompleted} / 3</div>
          <p className="theme-muted mt-1 text-xs">Target mikro harian: 3 misi singkat</p>
        </div>

        <div className="theme-surface rounded-3xl border p-5">
          <div className="theme-faint text-xs font-semibold uppercase">Rata-Rata Akurasi</div>
          <div className="theme-accent-text mt-2 text-3xl font-extrabold">{avgAccuracy}%</div>
          <p className="theme-muted mt-1 text-xs">Dihitung dari seluruh tugas yang dikerjakan</p>
        </div>

        <div className="theme-surface rounded-3xl border p-5">
          <div className="theme-faint text-xs font-semibold uppercase">Total Waktu Latihan</div>
          <div className="mt-2 text-3xl font-extrabold">{totalDurationSec}d</div>
          <p className="theme-muted mt-1 text-xs">Akumulasi durasi penyelesaian tugas hari ini</p>
        </div>
      </div>

      {/* Daftar Analisa Retensi 5 Kanji */}
      <div className="theme-surface rounded-3xl border p-6">
        <h3 className="text-lg font-bold">Analisa Retensi 5 Kanji Harian</h3>
        <p className="theme-muted mt-1 text-xs">Persentase penguasaan dan jadwal ulang otomatis berdasarkan hasil tugas yang sudah Anda selesaikan.</p>

        <div className="mt-4 space-y-3">
          {kanjiList.map((item) => {
            const st = kanjiStats[item.id] || { right: 0, wrong: 0 };
            const totalTries = st.right + st.wrong;
            const mastery = totalTries > 0 ? Math.round((st.right / totalTries) * 100) : 0;
            const nextReviewDays = mastery >= 80 ? 3 : mastery >= 50 ? 2 : 1;

            return (
              <div key={item.id} className="theme-card rounded-2xl border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="theme-accent-text text-xl font-extrabold">{item.kanji}</span>{" "}
                    <span className="text-sm font-semibold">
                      ({item.romaji.split(" / ")[0]} — {item.meaningId} / {item.meaningEn})
                    </span>
                  </div>
                  <div className="theme-muted text-xs font-semibold">
                    Penguasaan: <span className="font-bold">{mastery}%</span> · Review ulang: <span className="theme-accent-text font-bold">+{nextReviewDays} hari</span>
                  </div>
                </div>

                <div className="theme-elevated mt-2.5 h-2.5 w-full overflow-hidden rounded-full border">
                  <div className="theme-accent-btn h-full rounded-full transition-all" style={{ width: `${mastery}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Kotak Rekomendasi Fokus */}
      <div className="theme-elevated rounded-3xl border p-5">
        <div className="theme-accent-text text-xs font-bold uppercase tracking-wider">Rekomendasi Fokus Berikutnya</div>
        <p className="mt-1.5 text-sm">
          Prioritaskan mengulang Kanji <strong>{priorityKanji.kanji}</strong> (<em>{priorityKanji.romaji}</em> — {priorityKanji.meaningId} / {priorityKanji.meaningEn}) dengan rumus{" "}
          <strong>
            {priorityKanji.leftRadical.char} + {priorityKanji.rightRadical.char}
          </strong>{" "}
          sebelum menambah 5 Kanji baru berikutnya.
        </p>
      </div>
    </div>
  );
}
