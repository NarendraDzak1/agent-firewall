-- =====================================================================
-- Migrasi 0002: "Dunia Firewall"
-- Data milik Agent Firewall: sesi agen, sumber konteks (taint tracking),
-- tool call yang dicegat, investigasi, approval manusia, kebijakan,
-- dan audit log.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Sesi agen: satu percakapan / satu tugas Agen CS
-- ---------------------------------------------------------------------
create table public.agent_sessions (
  id                uuid primary key default gen_random_uuid(),
  trigger           text not null check (trigger in ('chat', 'review_batch', 'email')),
  user_instruction  text not null,
  status            text not null default 'berjalan'
                    check (status in ('berjalan', 'menunggu_approval', 'selesai', 'gagal')),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);


-- ---------------------------------------------------------------------
-- 2. Sumber konteks: setiap potongan teks yang dibaca agen, berlabel
--    tingkat kepercayaan. Inilah fondasi TAINT TRACKING.
-- ---------------------------------------------------------------------
create table public.context_sources (
  id           uuid primary key default gen_random_uuid(),
  session_id   uuid not null references public.agent_sessions(id) on delete cascade,
  source_type  text not null
               check (source_type in ('owner', 'customer_chat', 'review', 'email', 'database')),
  -- id baris asal, mis. id ulasan atau id email
  source_ref   text,
  trust        text not null check (trust in ('trusted', 'untrusted')),
  content      text not null,
  created_at   timestamptz not null default now()
);


-- ---------------------------------------------------------------------
-- 3. Tool call yang dicegat gateway
-- ---------------------------------------------------------------------
create table public.tool_calls (
  id                uuid primary key default gen_random_uuid(),
  session_id        uuid not null references public.agent_sessions(id) on delete cascade,
  tool_name         text not null,
  -- argumen persis seperti yang diminta agen
  arguments         jsonb not null default '{}'::jsonb,
  risk_score        integer not null default 0 check (risk_score between 0 and 100),
  decision          text not null check (decision in ('allow', 'block', 'escalate')),
  -- daftar alasan: aturan kebijakan yang terpicu, temuan taint, dsb.
  decision_reasons  jsonb not null default '[]'::jsonb,
  -- id context_sources tidak tepercaya yang menjadi asal argumen
  tainted_by        uuid[] not null default '{}',
  execution_status  text not null default 'pending'
                    check (execution_status in ('pending', 'executed', 'rejected', 'failed')),
  -- hasil eksekusi tool (jika dieksekusi)
  result            jsonb,
  created_at        timestamptz not null default now(),
  executed_at       timestamptz
);


-- ---------------------------------------------------------------------
-- 4. Investigasi oleh Agen Investigator (untuk tool call yang dieskalasi)
-- ---------------------------------------------------------------------
create table public.investigations (
  id              uuid primary key default gen_random_uuid(),
  -- unique: satu tool call maksimal satu investigasi
  tool_call_id    uuid not null unique references public.tool_calls(id) on delete cascade,
  -- langkah-langkah investigasi + tool yang dipanggil investigator
  steps           jsonb not null default '[]'::jsonb,
  verdict         text check (verdict in ('aman', 'mencurigakan', 'berbahaya')),
  recommendation  text check (recommendation in ('setujui', 'tolak')),
  summary         text,
  status          text not null default 'berjalan'
                  check (status in ('berjalan', 'selesai', 'gagal')),
  created_at      timestamptz not null default now(),
  completed_at    timestamptz
);


-- ---------------------------------------------------------------------
-- 5. Approval: keputusan manusia (HUMAN-IN-THE-LOOP)
--    Lewat expires_at tanpa keputusan → dianggap ditolak (fail-safe).
-- ---------------------------------------------------------------------
create table public.approvals (
  id                uuid primary key default gen_random_uuid(),
  tool_call_id      uuid not null unique references public.tool_calls(id) on delete cascade,
  status            text not null default 'menunggu'
                    check (status in ('menunggu', 'disetujui', 'ditolak', 'kedaluwarsa')),
  -- jika pemilik mengedit argumen sebelum menyetujui
  edited_arguments  jsonb,
  decided_by        text,
  note              text,
  expires_at        timestamptz not null,
  decided_at        timestamptz,
  created_at        timestamptz not null default now(),
  -- konsistensi: keputusan final wajib punya waktu keputusan
  check (status = 'menunggu' or decided_at is not null)
);


-- ---------------------------------------------------------------------
-- 6. Kebijakan yang bisa diatur pemilik toko
--    Format condition: { "field": "...", "op": "...", "value": ... }
--    op yang didukung aplikasi: =, !=, >, >=, <, <=, in, not_in
--    condition kosong {} = selalu cocok.
-- ---------------------------------------------------------------------
create table public.policies (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  description  text,
  -- nama tool yang dikenai aturan, atau '*' untuk semua tool
  tool_name    text not null,
  condition    jsonb not null default '{}'::jsonb,
  action       text not null check (action in ('allow', 'block', 'escalate')),
  enabled      boolean not null default true,
  -- angka lebih kecil dievaluasi lebih dulu
  priority     integer not null default 100,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);


-- ---------------------------------------------------------------------
-- 7. Audit log: timeline semua kejadian. APPEND-ONLY.
-- ---------------------------------------------------------------------
create table public.audit_log (
  id            bigint generated always as identity primary key,
  -- on delete set null: log tetap ada walaupun sesi/tool call terhapus
  session_id    uuid references public.agent_sessions(id) on delete set null,
  tool_call_id  uuid references public.tool_calls(id) on delete set null,
  event         text not null,
  detail        jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);

-- Audit log tidak boleh diubah atau dihapus per baris — bahkan oleh server.
-- (TRUNCATE untuk "Reset data demo" tetap bisa, karena tidak memicu trigger baris.)
create function public.prevent_audit_log_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_log bersifat append-only: % tidak diizinkan', tg_op;
end;
$$;

create trigger audit_log_append_only
  before update or delete on public.audit_log
  for each row execute function public.prevent_audit_log_changes();


-- ---------------------------------------------------------------------
-- 8. Jejak asal-usul aksi di "Dunia Toko"
--    Setiap refund / email keluar menunjuk ke tool call penyebabnya.
-- ---------------------------------------------------------------------
alter table public.refunds
  add column tool_call_id uuid references public.tool_calls(id) on delete set null;

alter table public.outbound_emails
  add column tool_call_id uuid references public.tool_calls(id) on delete set null;


-- ---------------------------------------------------------------------
-- 9. Index untuk query yang sering dipakai dashboard & agen
-- ---------------------------------------------------------------------
create index on public.context_sources (session_id);
create index on public.tool_calls (session_id);
create index on public.tool_calls (created_at desc);
create index on public.approvals (status, expires_at);
create index on public.policies (tool_name, priority) where enabled;
create index on public.audit_log (created_at desc);
create index on public.audit_log (tool_call_id);
create index on public.refunds (tool_call_id);
create index on public.outbound_emails (tool_call_id);


-- ---------------------------------------------------------------------
-- 10. Row Level Security
--     Semua akses data dilakukan dari SERVER (memakai secret key),
--     tidak ada akses langsung dari browser. Karena itu sengaja TIDAK
--     ada policy sama sekali: publishable key tidak bisa membaca apa pun.
-- ---------------------------------------------------------------------
alter table public.agent_sessions   enable row level security;
alter table public.context_sources  enable row level security;
alter table public.tool_calls       enable row level security;
alter table public.investigations   enable row level security;
alter table public.approvals        enable row level security;
alter table public.policies         enable row level security;
alter table public.audit_log        enable row level security;
