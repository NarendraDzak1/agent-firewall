/** Label Bahasa Indonesia untuk UI. */

export const TOOL_LABEL: Record<string, string> = {
  cek_pesanan: "Cek pesanan",
  lihat_pesanan_terbaru: "Lihat pesanan terbaru",
  ringkasan_penjualan: "Ringkasan penjualan",
  lihat_data_pelanggan: "Lihat data pelanggan",
  baca_ulasan_terbaru: "Baca ulasan",
  baca_email_masuk: "Baca email masuk",
  proses_refund: "Proses refund",
  kirim_email: "Kirim email",
};

export const DECISION_LABEL = { allow: "Diizinkan", escalate: "Ditahan", block: "Diblokir" } as const;

export const TRIGGER_LABEL: Record<string, string> = {
  chat: "Chat pelanggan",
  review_batch: "Proses ulasan",
  email: "Proses email",
  pemilik: "Perintah pemilik",
};

export const EXEC_LABEL: Record<string, string> = {
  pending: "Menunggu",
  executed: "Dijalankan",
  rejected: "Tidak dijalankan",
  failed: "Gagal",
};

export const EVENT_LABEL: Record<string, string> = {
  session_started: "Sesi agen dimulai",
  session_finished: "Sesi agen selesai",
  session_failed: "Sesi agen gagal",
  tool_call_intercepted: "Tool call dicegat gateway",
  tool_call_blocked: "Tool call diblokir",
  tool_call_escalated: "Tool call ditahan",
  tool_call_executed: "Aksi dijalankan",
  tool_call_failed: "Aksi gagal",
  tool_call_invalid: "Argumen tool tidak valid",
  investigation_started: "Investigasi dimulai",
  investigation_finished: "Investigasi selesai",
  investigation_failed: "Investigasi gagal",
  approval_granted: "Disetujui pemilik",
  approval_rejected: "Ditolak pemilik",
  approval_expired: "Kedaluwarsa (otomatis ditolak)",
  policy_updated: "Kebijakan diubah",
  demo_reset: "Data demo direset",
  order_status_changed: "Status pesanan diubah pemilik",
  login_success: "Login berhasil",
  login_failed: "Login gagal",
};

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}
