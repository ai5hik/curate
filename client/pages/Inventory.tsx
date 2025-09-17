import { useEffect, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";

interface InventoryItem { id: string; name: string; sku: string; category: string; stock: number; status: string; vendorId: string }

export default function Inventory() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>("all");
  const [category, setCategory] = useState<string>("all");
  const [vendorId, setVendorId] = useState<string>("all");
  const [selected, setSelected] = useState<Record<string, boolean>>({});

  const selectedIds = useMemo(() => Object.keys(selected).filter((k) => selected[k]), [selected]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (status !== "all") params.set("status", status);
    if (category !== "all") params.set("category", category);
    if (vendorId !== "all") params.set("vendorId", vendorId);
    fetch(`/api/inventory?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => setItems(d.items));
  }, [search, status, category, vendorId]);

  const bulk = async (action: "archive" | "activate" | "deactivate") => {
    await fetch("/api/inventory/bulk", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: selectedIds, action }) });
    setSelected({});
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (status !== "all") params.set("status", status);
    if (category !== "all") params.set("category", category);
    if (vendorId !== "all") params.set("vendorId", vendorId);
    fetch(`/api/inventory?${params.toString()}`).then((r) => r.json()).then((d) => setItems(d.items));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Input placeholder="Search name or SKU" value={search} onChange={(e) => setSearch(e.target.value)} className="w-full sm:max-w-xs" />
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="All status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
            <SelectItem value="archived">Archived</SelectItem>
          </SelectContent>
        </Select>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="Category" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="Hardware">Hardware</SelectItem>
            <SelectItem value="Software">Software</SelectItem>
            <SelectItem value="Accessories">Accessories</SelectItem>
          </SelectContent>
        </Select>
        <Select value={vendorId} onValueChange={setVendorId}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="Vendor" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="v1">Acme Co.</SelectItem>
            <SelectItem value="v2">Globex</SelectItem>
          </SelectContent>
        </Select>
        <div className="ml-auto flex gap-2">
          <Button variant="outline" disabled={!selectedIds.length} onClick={() => bulk("activate")}>Activate</Button>
          <Button variant="outline" disabled={!selectedIds.length} onClick={() => bulk("deactivate")}>Deactivate</Button>
          <Button variant="destructive" disabled={!selectedIds.length} onClick={() => bulk("archive")}>Archive</Button>
        </div>
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  checked={items.length > 0 && selectedIds.length === items.length}
                  onCheckedChange={(v) => {
                    const next: Record<string, boolean> = {};
                    if (v) items.forEach((i) => (next[i.id] = true));
                    setSelected(next);
                  }}
                />
              </TableHead>
              <TableHead>Name</TableHead>
              <TableHead>SKU</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Stock</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((i) => (
              <TableRow key={i.id}>
                <TableCell>
                  <Checkbox checked={!!selected[i.id]} onCheckedChange={(v) => setSelected((s) => ({ ...s, [i.id]: !!v }))} />
                </TableCell>
                <TableCell className="font-medium">{i.name}</TableCell>
                <TableCell>{i.sku}</TableCell>
                <TableCell>{i.category}</TableCell>
                <TableCell>{i.stock}</TableCell>
                <TableCell>
                  <Badge variant={i.status === "active" ? "default" : i.status === "inactive" ? "secondary" : "destructive"}>{i.status}</Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
