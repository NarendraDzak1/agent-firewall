import { Suspense } from "react";
import { PolicyRow } from "@/components/policy-row";
import { PageHeader } from "@/components/page-header";
import { SkeletonList } from "@/components/skeleton";
import { requireOwner } from "@/lib/auth/session";
import { listPolicies } from "@/lib/dashboard/queries";

export default function KebijakanPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Pusat Penjual · Agent Firewall" title="Kebijakan">
          Gateway memeriksa kebijakan dari prioritas terkecil; kebijakan pertama yang cocok menentukan keputusan dasar.
          Taint tracking dan pagar pengaman data pribadi tetap berjalan di atasnya dan hanya bisa <em>memperketat</em> keputusan.
          Tool tanpa kebijakan yang cocok otomatis ditahan.
      </PageHeader>
      <Suspense fallback={<SkeletonList rows={5} rowClass="h-24" />}>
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
