import * as React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { Bar, BarChart, Line, LineChart, XAxis, YAxis, CartesianGrid, PieChart, Pie, Cell, Tooltip as RTooltip, Legend, ResponsiveContainer } from "recharts";
import { Download } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

export default function Index() {
  const { data: metrics, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["dashboard-metrics"],
    queryFn: async () => {
      try {
        const res = await fetch("/api/dashboard-metrics");
        if (!res.ok) {
          console.error('dashboard fetch non-ok', res.status, await res.text());
          return { totalSales: 0, orders: 0, inventoryItems: 0, vendors: 0 };
        }
        return res.json();
      } catch (err) {
        console.error('dashboard metrics fetch failed', err);
        return { totalSales: 0, orders: 0, inventoryItems: 0, vendors: 0 };
      }
    },
    refetchInterval: 30000,
  });

  const { data: preview = null, refetch: refetchPreview } = useQuery({
    queryKey: ["preview-xlsb"],
    queryFn: async () => {
      const remoteUrl = 'https://cdn.builder.io/o/assets%2Fb75c651d7af84fa9a5409e2761cb0c77%2F48613ba954644ce28ccfcc601aeb5aa3?alt=media&token=fd3d22f0-81a2-4867-acd7-5d3d42ee79bf&apiKey=b75c651d7af84fa9a5409e2761cb0c77';
      const encoded = '/api/preview-xlsb?url=' + encodeURIComponent(remoteUrl);
      try {
        const res = await fetch(encoded);
        if (!res.ok) {
          console.warn('preview remote returned non-ok', res.status);
        } else {
          return await res.json();
        }
      } catch (err) {
        console.warn('preview remote fetch failed, will try local fallback', err);
      }

      // fallback to server-side local preview (no url) which reads public/uploads
      try {
        const res2 = await fetch('/api/preview-xlsb');
        if (!res2.ok) return null;
        return await res2.json();
      } catch (err) {
        console.error('preview fetch failed (both remote and local)', err);
        return null;
      }
    },
    refetchInterval: 0,
  });

  const { data: salesDataQuery = [] } = useQuery({
    queryKey: ["sales"],
    queryFn: async () => {
      try {
        const res = await fetch('/api/sales');
        if (!res.ok) return preview?.sales || [];
        const j = await res.json();
        return j.items || preview?.sales || [];
      } catch (err) {
        console.error('sales fetch failed', err);
        return preview?.sales || [];
      }
    },
    refetchInterval: 30000,
  });

  const { data: recentOrdersQuery = [] } = useQuery({
    queryKey: ["orders", { limit: 10 }],
    queryFn: async () => {
      try {
        const res = await fetch('/api/orders?limit=10');
        if (!res.ok) return preview?.orders || [];
        const j = await res.json();
        return j.items || preview?.orders || [];
      } catch (err) {
        console.error('orders fetch failed', err);
        return preview?.orders || [];
      }
    },
    refetchInterval: 30000,
  });

  // Client-side fallback: if no server data, parse a bundled sample xlsx in public/uploads
  const [localSales, setLocalSales] = React.useState<any[] | null>(null);
  React.useEffect(() => {
    (async () => {
      if ((salesDataQuery && salesDataQuery.length) || (preview && preview.sales && preview.sales.length)) return;
      try {
        const X = await import('xlsx');
        // Try known sample file names in public/uploads
        const candidates = [
          '/uploads/1757310384952-565425689.xlsx',
          '/uploads/1757739696154-376610430.xlsx',
        ];
        let buf: ArrayBuffer | null = null;
        let found = '';
        for (const c of candidates) {
          try {
            const r = await fetch(c);
            if (!r.ok) continue;
            buf = await r.arrayBuffer();
            found = c;
            break;
          } catch (err) {
            // ignore
          }
        }
        if (!buf) return;
        const wb = X.read(new Uint8Array(buf), { type: 'array' });
        // find a sheet that looks like sales
        let sales: any[] = [];
        for (const name of wb.SheetNames) {
          const ws = wb.Sheets[name];
          const json = X.utils.sheet_to_json(ws, { defval: null });
          if (!json || !json.length) continue;
          const sample = json[0];
          const keys = Object.keys(sample).map(k => k.toLowerCase());
          if (keys.some(k => k.includes('amount') || k.includes('total')) || name.toLowerCase().includes('sale') ) {
            for (const row of json) {
              const amtKey = Object.keys(row).find(k => /amount|total|value/i.test(k));
              const dateKey = Object.keys(row).find(k => /date|timestamp|created/i.test(k));
              const amt = amtKey ? Number(String(row[amtKey] || '').replace(/[^0-9.-]/g, '')) || 0 : 0;
              const date = dateKey ? new Date(String(row[dateKey])).toISOString() : new Date().toISOString();
              sales.push({ amount: amt, date });
            }
            break;
          }
        }
        if (sales.length) setLocalSales(sales);
      } catch (err) {
        console.error('local xlsx parse failed', err);
      }
    })();
  }, [salesDataQuery, preview]);

  const salesData = (salesDataQuery && salesDataQuery.length) ? salesDataQuery : (preview?.sales || localSales || []);
  const recentOrders = (recentOrdersQuery && recentOrdersQuery.length) ? recentOrdersQuery : (preview?.orders || []);

  const { data: top4 = null } = useQuery({
    queryKey: ['top4'],
    queryFn: async () => {
      try {
        const remoteUrl = 'https://cdn.builder.io/o/assets%2Fb75c651d7af84fa9a5409e2761cb0c77%2F48613ba954644ce28ccfcc601aeb5aa3?alt=media&token=fd3d22f0-81a2-4867-acd7-5d3d42ee79bf&apiKey=b75c651d7af84fa9a5409e2761cb0c77';
      const res = await fetch('/api/top4?url=' + encodeURIComponent(remoteUrl));
      if (!res.ok) return null;
      return await res.json();
      } catch (err) {
        console.error('top4 fetch failed', err);
        return null;
      }
    },
    refetchInterval: 0,
  });

  const top4Data = top4?.top || null;
  const pieData = top4?.pie || null;
  const PIE_COLORS = ['#4883e1', '#66b3ff', '#4dd0e1', '#9be26b'];

  const monthlyData = React.useMemo(() => {
    // aggregate salesData by month name for current year
    const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    const out = months.map((m) => ({ month: m, sales: 0 }));
    const now = new Date();
    const year = now.getFullYear();
    for (const s of salesData) {
      const d = new Date(s.date);
      if (d.getFullYear() !== year) continue;
      const idx = d.getMonth();
      out[idx].sales += Number(s.amount || 0);
    }
    return out;
  }, [salesData]);

  const annualData = React.useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of salesData) {
      const d = new Date(s.date);
      const y = String(d.getFullYear());
      map[y] = (map[y] || 0) + Number(s.amount || 0);
    }
    return Object.keys(map).sort().map((y) => ({ year: y, revenue: map[y] }));
  }, [salesData]);

  const fmtCurrency = (v = 0) =>
    v.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">Key metrics and recent activity at a glance</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="gap-2"><Download className="size-4" /> Export</Button>
          <Button>New Order</Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {/* Dynamic Top 4 KPIs from XLSB */}
        {top4Data && top4Data.length ? (
          top4Data.map((t: any) => {
            const isCurrency = /(?:amount|total|price|revenue|sales|cost|paid)/i.test(t.name);
            const display = isCurrency ? fmtCurrency(t.total) : Number(t.total).toLocaleString();
            return <StatCard key={t.name} title={t.name} value={display} trend="" />;
          })
        ) : (
          <>
            <StatCard title="Total Sales" value={isLoading ? "Loading..." : fmtCurrency(metrics?.totalSales ?? 0)} trend="" />
            <StatCard title="Orders" value={isLoading ? "Loading..." : String(metrics?.orders ?? 0)} trend="" />
            <StatCard title="Inventory Items" value={isLoading ? "Loading..." : String(metrics?.inventoryItems ?? 0)} trend="" />
            <StatCard title="Vendors" value={isLoading ? "Loading..." : String(metrics?.vendors ?? 0)} trend="" />
          </>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Sales Overview</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer
              config={{ sales: { label: "Sales", color: "hsl(var(--primary))" } }}
              className="h-[280px]"
            >
              <LineChart data={monthlyData} margin={{ left: 12, right: 12 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} tickFormatter={(v) => `$${(v/1000).toFixed(0)}k`} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Line dataKey="sales" stroke="var(--color-sales)" strokeWidth={2} dot={false} />
              </LineChart>
            </ChartContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Annual Revenue</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer
              config={{ revenue: { label: "Revenue", color: "hsl(var(--primary))" } }}
              className="h-[280px]"
            >
              <BarChart data={annualData}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="year" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} tickFormatter={(v) => `$${(v/1000).toFixed(0)}k`} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="revenue" fill="var(--color-revenue)" radius={6} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        {/* Pie chart for top 4 parameters */}
        <Card>
          <CardHeader>
            <CardTitle>Top 4 Parameters</CardTitle>
          </CardHeader>
          <CardContent className="h-[280px] flex items-center justify-center">
            {pieData && pieData.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={40} outerRadius={80} labelLine={false} label={({ percent }) => `${Math.round((percent || 0) * 100)}%`}>
                    {pieData.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <RTooltip formatter={(value:any, name:any, props:any)=>[value, name]} />
                  <Legend formatter={(value:any, entry:any) => {
                    // show percent in legend if available
                    const e = pieData.find((p:any)=>p.name===value);
                    return e ? `${value} (${Math.round(e.percent||0)}%)` : value;
                  }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-muted-foreground">No distribution available</div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Recent Orders</CardTitle>
            <Tabs defaultValue="all" className="w-auto">
              <TabsList>
                <TabsTrigger value="all">All</TabsTrigger>
                <TabsTrigger value="pending">Pending</TabsTrigger>
                <TabsTrigger value="fulfilled">Fulfilled</TabsTrigger>
              </TabsList>
            </Tabs>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order ID</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentOrders.map((o: any) => (
                  <TableRow key={o.id}>
                    <TableCell className="font-medium">{o.id}</TableCell>
                    <TableCell>{new Date(o.date).toLocaleDateString()}</TableCell>
                    <TableCell>{o.customer || "—"}</TableCell>
                    <TableCell className="text-right">
                      <OrderBadge status={o.status || "pending"} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Report Filters</CardTitle>
          </CardHeader>
          <CardContent>
            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="item-1">
                <AccordionTrigger>Monthly Report</AccordionTrigger>
                <AccordionContent>
                  View and export monthly sales breakdown. Adjust date range in Reports.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="item-2">
                <AccordionTrigger>Annual Report</AccordionTrigger>
                <AccordionContent>
                  Compare annual performance with YoY growth metrics.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="item-3">
                <AccordionTrigger>Custom Report</AccordionTrigger>
                <AccordionContent>
                  Build custom reports with filters for vendors, categories, and SKUs.
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatCard({ title, value, trend }: { title: string; value: string; trend: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm text-muted-foreground truncate">{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-bold leading-tight break-words">{value}</div>
        </div>
        <div className="flex-shrink-0">
          <Badge variant="secondary">{trend}</Badge>
        </div>
      </CardContent>
    </Card>
  );
}

function OrderBadge({ status }: { status: string }) {
  const variant =
    status === "Fulfilled" ? "default" : status === "Pending" ? "secondary" : "destructive";
  return <Badge variant={variant as any}>{status}</Badge>;
}
