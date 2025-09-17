import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

interface Order { id: string; date: string; customer: string; status: string; total: number }

export default function Orders() {
  const [items, setItems] = useState<Order[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>("all");

  const load = () => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (status !== "all") params.set("status", status);
    fetch(`/api/orders?${params.toString()}`).then((r) => r.json()).then((d) => setItems(d.items));
  };
  useEffect(() => { load(); }, [search, status]);

  const act = async (id: string, action: "fulfill" | "cancel") => {
    await fetch(`/api/orders/${id}/${action}`, { method: "POST" });
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Input placeholder="Search orders" value={search} onChange={(e) => setSearch(e.target.value)} className="w-full sm:max-w-xs" />
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="All status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="fulfilled">Fulfilled</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Order ID</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Total</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((o) => (
              <TableRow key={o.id}>
                <TableCell className="font-medium">{o.id}</TableCell>
                <TableCell>{o.date}</TableCell>
                <TableCell>{o.customer}</TableCell>
                <TableCell>${o.total.toLocaleString()}</TableCell>
                <TableCell className="text-right space-x-2">
                  <Badge className="mr-2" variant={o.status === "fulfilled" ? "default" : o.status === "pending" ? "secondary" : "destructive"}>{o.status}</Badge>
                  <Button size="sm" variant="outline" disabled={o.status!=="pending"} onClick={() => act(o.id, "fulfill")}>Fulfill</Button>
                  <Button size="sm" variant="destructive" disabled={o.status!=="pending"} onClick={() => act(o.id, "cancel")}>Cancel</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
