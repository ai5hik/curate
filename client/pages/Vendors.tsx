import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Star } from "lucide-react";

interface Vendor { id: string; name: string; rating: number; email: string; phone: string; contracts: { id: string; title: string; start: string; end: string }[] }

export default function Vendors() {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    fetch(`/api/vendors?${params.toString()}`).then((r) => r.json()).then((d) => setVendors(d.items));
  }, [search]);

  return (
    <div className="space-y-4">
      <Input placeholder="Search vendors" value={search} onChange={(e) => setSearch(e.target.value)} className="w-full sm:max-w-xs" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {vendors.map((v) => (
          <Card key={v.id}>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>{v.name}</span>
                <span className="flex items-center gap-1 text-sm text-muted-foreground">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className={`h-4 w-4 ${i < Math.round(v.rating) ? 'text-yellow-500 fill-yellow-500' : 'text-muted-foreground'}`} />
                  ))}
                  <span>{v.rating.toFixed(1)}</span>
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="text-sm text-muted-foreground">{v.email} · {v.phone}</div>
              <div>
                <div className="font-medium mb-2">Contracts</div>
                <ul className="text-sm space-y-1">
                  {v.contracts.map((c) => (
                    <li key={c.id} className="flex items-center justify-between rounded border p-2">
                      <span>{c.title}</span>
                      <span className="text-muted-foreground">{c.start} → {c.end}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
