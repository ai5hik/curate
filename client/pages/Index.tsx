import React, { useMemo } from "react";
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
import { Bar, BarChart, Line, LineChart, XAxis, YAxis, CartesianGrid } from "recharts";
import { Download } from "lucide-react";
import React, { useMemo } from "react";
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

  const monthlyData = useMemo(
    () => [
      { month: "Jan", sales: 12000 },
      { month: "Feb", sales: 14500 },
      { month: "Mar", sales: 9800 },
      { month: "Apr", sales: 16800 },
      { month: "May", sales: 18400 },
      { month: "Jun", sales: 21000 },
      { month: "Jul", sales: 19500 },
      { month: "Aug", sales: 22200 },
      { month: "Sep", sales: 23800 },
      { month: "Oct", sales: 25000 },
      { month: "Nov", sales: 27000 },
      { month: "Dec", sales: 32000 },
    ],
    [],
  );

  const annualData = useMemo(
    () => [
      { year: "2021", revenue: 210000 },
      { year: "2022", revenue: 260000 },
      { year: "2023", revenue: 305000 },
      { year: "2024", revenue: 342000 },
    ],
    [],
  );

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
        <StatCard title="Total Sales" value={isLoading ? "Loading..." : fmtCurrency(metrics?.totalSales ?? 0)} trend="" />
        <StatCard title="Orders" value={isLoading ? "Loading..." : String(metrics?.orders ?? 0)} trend="" />
        <StatCard title="Inventory Items" value={isLoading ? "Loading..." : String(metrics?.inventoryItems ?? 0)} trend="" />
        <StatCard title="Vendors" value={isLoading ? "Loading..." : String(metrics?.vendors ?? 0)} trend="" />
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
                {[
                  { id: "INV-2031", date: "2024-08-02", customer: "Acme Co.", status: "Fulfilled" },
                  { id: "INV-2032", date: "2024-08-03", customer: "Globex", status: "Pending" },
                  { id: "INV-2033", date: "2024-08-06", customer: "Soylent", status: "Fulfilled" },
                  { id: "INV-2034", date: "2024-08-08", customer: "Initech", status: "Cancelled" },
                ].map((o) => (
                  <TableRow key={o.id}>
                    <TableCell className="font-medium">{o.id}</TableCell>
                    <TableCell>{o.date}</TableCell>
                    <TableCell>{o.customer}</TableCell>
                    <TableCell className="text-right">
                      <OrderBadge status={o.status} />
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
        <CardTitle className="text-sm text-muted-foreground">{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex items-end justify-between">
        <div className="text-2xl font-bold">{value}</div>
        <Badge variant="secondary">{trend}</Badge>
      </CardContent>
    </Card>
  );
}

function OrderBadge({ status }: { status: string }) {
  const variant =
    status === "Fulfilled" ? "default" : status === "Pending" ? "secondary" : "destructive";
  return <Badge variant={variant as any}>{status}</Badge>;
}
