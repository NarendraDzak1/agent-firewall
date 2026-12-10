import { Suspense } from "react";
import { PolicyRow } from "@/components/policy-row";
import { requireOwner } from "@/lib/auth/session";
import { listPolicies } from "@/lib/dashboard/queries";

export default function KebijakanPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Kebijakan</h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-500">
          Gateway memeriksa kebijakan dari prioritas terkecil; kebijakan pertama yang cocok menentukan keputusan dasar.
          Taint tracking dan pagar pengaman data pribadi tetap berjalan di atasnya dan hanya bisa <em>memperketat</em> keputusan.
          Tool tanpa kebijakan yang cocok otomatis ditahan.
        </p>
      </div>
      <Suspense fallback={<p className="text-sm text-slate-400">Memuat kebijakan…</p>}>
        <Policies />
      </Suspense>
    </div>
  );
}

async function Policies() {
  await requireOwner();
  const policies = await listPolicies();
  return (
    <div className="space-y-3">
      {policies.map((p) => <PolicyRow key={p.id} policy={p} />)}
    </div>
  );
}
