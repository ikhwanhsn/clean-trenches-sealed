/** Strings of the market pages. Same rules as dict.ts: both languages carry the same keys and the same facts. */
export const marketEn = {
  "st.launched": "launched in the last {h} h",
  "st.graduated": "graduated",
  "st.volume": "traded",
  "st.grades": "Grades of the {n} new tokens with enough trades to judge",
  "pf.title": "Portfolio",
  "pf.lead": "Your Flap tokens, what they cost and what they are worth now.",
  "pf.empty": "No Flap trades by this wallet in our records.",
  "pf.open": "Not sold yet",
} as const satisfies Record<string, string>;
export const marketId: Record<keyof typeof marketEn, string> = {
  "st.launched": "diluncurkan dalam {h} jam terakhir",
  "st.graduated": "lulus",
  "st.volume": "diperdagangkan",
  "st.grades": "Nilai dari {n} token baru yang transaksinya cukup untuk dinilai",
  "pf.title": "Portofolio",
  "pf.lead": "Token Flap Anda, berapa biayanya dan berapa nilainya sekarang.",
  "pf.empty": "Tidak ada transaksi Flap dari wallet ini di catatan kami.",
  "pf.open": "Belum dijual",
};
