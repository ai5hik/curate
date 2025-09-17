import React, { useMemo, useState, useEffect, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BarChart, Bar, CartesianGrid, XAxis, YAxis, LineChart, Line, PieChart, Pie, Cell, Tooltip as RTooltip, ResponsiveContainer } from "recharts";

export default function Reports() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [result, setResult] = useState<{ total: number; count: number; byMonth: Record<string, number> } | null>(null);

  // Uploads & XLSX state
  const [uploads, setUploads] = useState<{ name: string; url: string }[]>([]);
  const [selectedUpload, setSelectedUpload] = useState<string | null>(null);
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [sheetMap, setSheetMap] = useState<Record<string, any[]> | null>(null);
  const [sheets, setSheets] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<string | null>(null);
  const [tableData, setTableData] = useState<Record<string, any>[]>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [xCol, setXCol] = useState<string | null>(null);
  const [yCol, setYCol] = useState<string | null>(null);
  const [chartType, setChartType] = useState<'bar'|'line'|'pie'>('bar');
  const [showAllColumns, setShowAllColumns] = useState(false);

  // report UI state
  const [viewMode, setViewMode] = useState<'visualizer'|'report'>('visualizer');
  const [fullReportOpen, setFullReportOpen] = useState(false);
  const [filtersCollapsed, setFiltersCollapsed] = useState(false);
  const [stackedView, setStackedView] = useState(false);
  const [searchFilter, setSearchFilter] = useState("");
  // per-column multi-select filters (values)
  const [colFilterValues, setColFilterValues] = useState<Record<string,string[]>>({});
  const [colFilters, setColFilters] = useState<Record<string,string>>({});

  const [visibleCols, setVisibleCols] = useState<Record<string, boolean>>({});

  const setColFilter = (col: string, value: string) => {
    // backward compatibility: single text filter
    setColFilters(prev => ({ ...prev, [col]: value }));
    setPage(1);
  };

  // helper to update multi-select values and reset page
  const updateColFilterValues = (col: string, values: string[]) => {
    setColFilterValues(prev => ({ ...prev, [col]: values }));
    setPage(1);
    // close filter dropdown after applying values
    setOpenFilterCol(null);
  };

  const [tempColSearch, setTempColSearch] = useState("");

  // Auto-switch to stacked view on initial load when there are many columns.
  // Do NOT auto-switch after the user has manually toggled columns/filters.
  const [userToggledCols, setUserToggledCols] = useState(false);
  useEffect(() => {
    if (userToggledCols) return;
    // If there are many columns, enable stacked view by default for readability
    setStackedView(columns.length > 8);
  }, [columns, userToggledCols]);
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc'|'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const printableRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/uploads');
        if (!res.ok) return;
        const json = await res.json();
        setUploads(json.items.map((i: any) => ({ name: i.name, url: i.url })));
      } catch (err) {
        console.error(err);
      }
    })();
  }, []);

  const loadXlsx = async (url: string) => {
    setLoadingSheet(true);
    try {
      const X = await import('xlsx');
      const res = await fetch(url);
      const ab = await res.arrayBuffer();
      const wb = X.read(ab, { type: 'array' });
      const names = wb.SheetNames;
      setSheets(names);
      const map: Record<string, any[]> = {};
      for (const name of names) {
        const ws = wb.Sheets[name];
        const json = X.utils.sheet_to_json(ws, { defval: null });
        map[name] = json as any[];
      }
      setSheetMap(map);
      if (names.length) {
        setSelectedSheet(names[0]);
        const json = map[names[0]];
        setTableData(json as any[]);
        const cols = Array.from(new Set((json as any[]).flatMap((r: any) => Object.keys(r))));
        setColumns(cols);
        setXCol(cols[0] ?? null);
        const firstNum = cols.find((c) => (json as any[]).some((r: any) => typeof r[c] === 'number')) || null;
        setYCol(firstNum);
        // default visible cols = first N for readability
        const vis: Record<string, boolean> = {};
        const DEFAULT_VISIBLE = 6;
        cols.forEach((c, i) => vis[c] = i < DEFAULT_VISIBLE);
        setVisibleCols(vis);
        setShowAllColumns(cols.length <= DEFAULT_VISIBLE);
      }
    } catch (err) {
      console.error(err);
      alert('Failed to load report file');
    } finally {
      setLoadingSheet(false);
    }
  };

  useEffect(() => {
    if (!selectedSheet || !sheetMap) return;
    setLoadingSheet(true);
    try {
      const json = sheetMap[selectedSheet] || [];
      setTableData(json as any[]);
      const cols = Array.from(new Set((json as any[]).flatMap((r: any) => Object.keys(r))));
      setColumns(cols);
      setXCol(cols[0] ?? null);
      const firstNum = cols.find((c) => (json as any[]).some((r: any) => typeof r[c] === 'number')) || null;
      setYCol(firstNum);
      // reset visible if empty
      if (Object.keys(visibleCols).length === 0 && cols.length) {
        const vis: Record<string, boolean> = {};
        cols.forEach(c=>vis[c]=true);
        setVisibleCols(vis);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingSheet(false);
    }
  }, [selectedSheet, sheetMap]);

  // Derived dataset after filter/sort
  const filtered = useMemo(() => {
    if (!tableData) return [];
    const q = searchFilter.trim().toLowerCase();
    let rows = tableData;

    // global search
    if (q) {
      rows = rows.filter(r => Object.values(r).some(v => String(v ?? '').toLowerCase().includes(q)));
    }

    // per-column text filters
    const fkeys = Object.keys(colFilters).filter(k => (colFilters[k] ?? '').toString().trim() !== '');
    if (fkeys.length) {
      rows = rows.filter(r => {
        return fkeys.every(col => {
          const filterVal = (colFilters[col] ?? '').toString().toLowerCase();
          const cell = r[col];
          if (cell == null) return false;
          return String(cell).toLowerCase().includes(filterVal);
        });
      });
    }

    // per-column multi-select value filters
    const mvKeys = Object.keys(colFilterValues).filter(k => (colFilterValues[k] ?? []).length>0);
    if (mvKeys.length){
      rows = rows.filter(r=> mvKeys.every(col => {
        const allowed = colFilterValues[col] || [];
        const cell = r[col];
        if (cell == null) return false;
        return allowed.includes(String(cell));
      }));
    }

    // sorting
    if (sortCol) {
      rows = [...rows].sort((a,b)=>{
        const A = a[sortCol]; const B = b[sortCol];
        if (A == null && B == null) return 0;
        if (A == null) return sortDir === 'asc' ? -1 : 1;
        if (B == null) return sortDir === 'asc' ? 1 : -1;
        if (typeof A === 'number' && typeof B === 'number') return sortDir === 'asc' ? A-B : B-A;
        return sortDir === 'asc' ? String(A).localeCompare(String(B)) : String(B).localeCompare(String(A));
      });
    }
    return rows;
  }, [tableData, searchFilter, sortCol, sortDir, colFilters, colFilterValues]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  useEffect(()=> { if(page>totalPages) setPage(1); }, [totalPages]);

  const pageRows = useMemo(()=>{
    const start = (page-1)*pageSize; const end = start + pageSize; return filtered.slice(start,end);
  }, [filtered, page, pageSize]);

  // distinct values per column (for filter dropdowns)
  const distinctValues = useMemo(()=>{
    const map: Record<string,string[]> = {};
    for(const c of columns){
      const set = new Set<string>();
      for(const r of tableData){
        const v = r[c]; if(v==null) continue; set.add(String(v));
        if(set.size>100) break; // cap
      }
      map[c] = Array.from(set).slice(0,100);
    }
    return map;
  }, [tableData, columns]);

  const [openFilterCol, setOpenFilterCol] = useState<string | null>(null);

  // Close open filter dropdown when clicking outside
  useEffect(()=>{
    const handleDocClick = (e: any) => {
      const el = (e.target as HTMLElement);
      if(!el.closest('.report-filter-dropdown') && !el.closest('.report-filter-button')){
        setOpenFilterCol(null);
      }
    };
    document.addEventListener('click', handleDocClick);
    return () => document.removeEventListener('click', handleDocClick);
  }, []);

  const numericColumns = useMemo(()=> columns.filter(c=> tableData.some(r=> typeof r[c]==='number')), [columns, tableData]);

  const kpis = useMemo(()=>{
    const out: Record<string, {sum:number,avg:number,count:number}> = {};
    for(const c of numericColumns){
      const vals = tableData.map(r=>Number(r[c])).filter(v=>!isNaN(v));
      const sum = vals.reduce((a,b)=>a+b,0);
      out[c] = { sum, avg: vals.length? sum/vals.length: 0, count: vals.length };
    }
    return out;
  }, [numericColumns, tableData]);

  const toggleCol = (c:string)=>{ setVisibleCols(prev=> ({...prev, [c]: !prev[c]})); setUserToggledCols(true); };
  const setSort = (c:string)=>{
    if(sortCol===c) setSortDir(d=> d==='asc'?'desc':'asc'); else { setSortCol(c); setSortDir('desc'); }
  };

  const exportCSV = ()=>{
    const cols = columns.filter(c=> visibleCols[c]);
    const rows = filtered;
    const lines = [cols.join(',')];
    for(const r of rows){
      const vals = cols.map(c=> {
        const v = r[c]==null? '': String(r[c]);
        return '"'+v.replace(/"/g,'""')+'"';
      });
      lines.push(vals.join(','));
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = (selectedSheet||'report')+'.csv'; a.click(); URL.revokeObjectURL(url);
  };

  const printReport = ()=>{
    // open new window with table HTML for printing
    const cols = columns.filter(c=> visibleCols[c]);
    const rows = filtered;
    const htmlCols = cols.map(c=>`<th style="padding:6px;border:1px solid #ddd;text-align:left">${escapeHtml(c)}</th>`).join('');
    const htmlRows = rows.map(r=>`<tr>${cols.map(c=>`<td style="padding:6px;border:1px solid #ddd">${escapeHtml(String(r[c] ?? ''))}</td>`).join('')}</tr>`).join('');
    const html = `<html><head><title>Report</title><meta name="viewport" content="width=device-width,initial-scale=1"/></head><body><h2>${escapeHtml(selectedSheet||'Report')}</h2><table style="border-collapse:collapse;min-width:800px"> <thead><tr>${htmlCols}</tr></thead><tbody>${htmlRows}</tbody></table></body></html>`;
    const w = window.open('','_blank'); if(!w) return; w.document.write(html); w.document.close(); w.focus(); setTimeout(()=> w.print(),500);
  };

  function escapeHtml(s:string){ return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

  const PIE_COLORS = ['#8884d8','#82ca9d','#ffc658','#ff7f7f','#8dd1e1','#a4de6c'];

  const handleLoadSelected = ()=>{ if(selectedUpload) loadXlsx(selectedUpload); };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Reports</h1>
        <p className="text-muted-foreground">Generate monthly, annual, sales, and custom reports</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Run Sales Report</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="grid gap-2">
            <Label htmlFor="from">From</Label>
            <Input id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="to">To</Label>
            <Input id="to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <Button onClick={async ()=>{
              // keep original run behavior
              const res = await fetch('/api/reports/run', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ from, to, type: 'sales' }) });
              const json = await res.json(); setResult(json);
            }}>Run Report</Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Visualizer & Full Report</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <div className="text-sm">Uploaded XLSX</div>
              <select className="w-full rounded-md border p-2" value={selectedUpload ?? ''} onChange={(e)=>setSelectedUpload(e.target.value)}>
                <option value="">-- select file --</option>
                {uploads.filter(u=>/\.(xlsx|xls)$/i.test(u.name)).map(u=> <option key={u.name} value={u.url}>{u.name}</option>)}
              </select>

              <div className="flex gap-2">
                <Button onClick={handleLoadSelected} disabled={!selectedUpload}>Load Selected</Button>
                <Button onClick={()=>{ setSheetMap(null); setSheets([]); setSelectedSheet(null); setTableData([]); setColumns([]); setVisibleCols({}); }}>Clear</Button>
              </div>

              <div className="mt-2 flex items-center gap-2">
                <Button size="sm" onClick={()=> setViewMode('visualizer')}>Visualizer</Button>
                <Button size="sm" onClick={()=> { setViewMode('report'); setFullReportOpen(true); }}>View Full Report</Button>
              </div>

              <div className="text-sm">Sheets</div>
              <select className="w-full rounded-md border p-2" value={selectedSheet ?? ''} onChange={(e)=>setSelectedSheet(e.target.value)}>
                <option value="">-- sheet --</option>
                {sheets.map(s=> <option key={s} value={s}>{s}</option>)}
              </select>

              <div className="text-sm">Filters</div>
              <Input placeholder="Global search" value={searchFilter} onChange={(e)=>{ setSearchFilter(e.target.value); setPage(1); }} />

              <div className="mt-2">
                <div className="text-sm font-medium">Columns</div>
                <div className="max-h-40 overflow-auto border rounded-md p-2">
                  {columns.map(c => (
                    <label className="flex items-center gap-2 text-sm" key={c}>
                      <input type="checkbox" checked={!!visibleCols[c]} onChange={()=>toggleCol(c)} />
                      <span className="truncate max-w-[200px]">{c}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="mt-4">
                <div className="flex gap-2">
                  <Button onClick={exportCSV} disabled={!tableData || tableData.length===0}>Export CSV</Button>
                  <Button onClick={printReport} disabled={!tableData || tableData.length===0}>Print</Button>
                </div>
              </div>
            </div>

            <div className="md:col-span-2">
              {viewMode === 'visualizer' ? (
                <div className="h-96 bg-background rounded-md p-2">
                  {loadingSheet ? (
                    <div className="h-full w-full animate-pulse rounded-md bg-muted" />
                  ) : (!xCol || !yCol) ? (
                    <div className="p-4 text-sm text-muted-foreground">Select X and Y columns to render charts.</div>
                  ) : chartType === 'bar' ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={ /* build chart data */ (()=>{
                        const map = new Map<string, number>();
                        for(const r of tableData){ const k = String(r[xCol] ?? ''); const v = Number(r[yCol])||0; map.set(k,(map.get(k)||0)+v); }
                        return Array.from(map.entries()).map(([k,v])=>({ [xCol!]:k, [yCol!]: v }));
                      })() }>
                        <CartesianGrid />
                        <XAxis dataKey={xCol ?? ''} />
                        <YAxis />
                        <RTooltip />
                        <Bar dataKey={yCol ?? ''} fill="#8884d8" />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : chartType === 'line' ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={ /* build chart data */ (()=>{
                        const map = new Map<string, number>();
                        for(const r of tableData){ const k = String(r[xCol] ?? ''); const v = Number(r[yCol])||0; map.set(k,(map.get(k)||0)+v); }
                        return Array.from(map.entries()).map(([k,v])=>({ [xCol!]:k, [yCol!]: v }));
                      })() }>
                        <CartesianGrid />
                        <XAxis dataKey={xCol ?? ''} />
                        <YAxis />
                        <RTooltip />
                        <Line type="monotone" dataKey={yCol ?? ''} stroke="#8884d8" />
                      </LineChart>
                    </ResponsiveContainer>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <RTooltip />
                        <Pie data={ /* build pie data */ (()=>{
                          const map = new Map<string, number>();
                          for(const r of tableData){ const k = String(r[xCol] ?? ''); const v = Number(r[yCol])||0; map.set(k,(map.get(k)||0)+v); }
                          return Array.from(map.entries()).map(([k,v])=>({ name:k, value:v }));
                        })() } dataKey="value" nameKey="name" outerRadius={120}>
                          {Array.from({length:20}).map((_,i)=>(<Cell key={i} fill={PIE_COLORS[i%PIE_COLORS.length]} />))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                  ) }
                </div>
              ) : (
                <div>
                  {/* KPI header */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
                    <div className="p-4 rounded-md border bg-muted/30">
                      <div className="text-sm text-muted-foreground">Rows</div>
                      <div className="text-2xl font-semibold">{filtered.length}</div>
                    </div>
                    {numericColumns.slice(0,3).map(c=> (
                      <div key={c} className="p-4 rounded-md border bg-muted/30">
                        <div className="text-sm text-muted-foreground">{c}</div>
                        <div className="text-2xl font-semibold">{(kpis[c]?.sum ?? 0).toLocaleString()}</div>
                        <div className="text-xs text-muted-foreground">avg {(kpis[c]?.avg ?? 0).toFixed(2)}</div>
                      </div>
                    ))}
                  </div>

                  {/* Report table with sorting & pagination */}
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Label>Page size</Label>
                      <select className="rounded border p-1" value={pageSize} onChange={(e)=>{ setPageSize(Number(e.target.value)); setPage(1); }}>
                        {[10,25,50,100].map(n=> <option key={n} value={n}>{n}</option>)}
                      </select>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button size="sm" onClick={()=>exportCSV()} disabled={!tableData || tableData.length===0}>Export CSV</Button>
                      <Button size="sm" onClick={()=>printReport()} disabled={!tableData || tableData.length===0}>Print</Button>
                    </div>
                  </div>

                  <div ref={printableRef} className="overflow-auto border rounded-md">
                    <table className="min-w-full table-auto text-sm">
                      <thead className="text-left text-muted-foreground bg-muted/10">
                        <tr>
                          {columns.filter(c=>visibleCols[c]).map(c=> (
                            <th key={c} className="p-2 border-b" onClick={()=>setSort(c)} style={{cursor:'pointer'}}>
                              <div className="flex items-center gap-2">
                                <span className="font-medium">{c}</span>
                                {sortCol===c ? <small className="text-muted-foreground">{sortDir==='asc'?'↑':'↓'}</small> : null}
                              </div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {pageRows.map((r,ri)=> (
                          <tr key={ri} className="hover:bg-muted/5">
                            {columns.filter(c=>visibleCols[c]).map(c=> (
                              <td key={c} className="p-2 align-top">{String(r[c] ?? '')}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-2 flex items-center justify-between">
                    <div className="text-sm text-muted-foreground">Page {page} / {totalPages}</div>
                    <div className="flex items-center gap-2">
                      <Button size="sm" onClick={()=>setPage(p=>Math.max(1,p-1))} disabled={page<=1}>Prev</Button>
                      <Button size="sm" onClick={()=>setPage(p=>Math.min(totalPages,p+1))} disabled={page>=totalPages}>Next</Button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {fullReportOpen && (
        <div className="fixed inset-0 z-50 bg-card p-6 overflow-auto">
          <div className="flex items-start justify-between mb-4">
            <h2 className="text-xl font-semibold">Full Report — {selectedSheet ?? 'Report'}</h2>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={()=>{ setFullReportOpen(false); }}>Close</Button>
              <Button onClick={()=>printReport()} disabled={!tableData || tableData.length===0}>Print</Button>
              <Button onClick={()=>exportCSV()} disabled={!tableData || tableData.length===0}>Export CSV</Button>
              <Button size="sm" variant={stackedView? 'secondary' : 'outline'} onClick={()=>setStackedView(s=>!s)}>{stackedView? 'Table View' : 'Stacked View'}</Button>
              <Button size="sm" variant={showAllColumns? 'secondary':'outline'} onClick={()=>{
                if(!showAllColumns){
                  const vis: Record<string, boolean> = {}; columns.forEach(c=>vis[c]=true); setVisibleCols(vis); setShowAllColumns(true);
                } else {
                  const DEFAULT_VISIBLE = 6; const vis: Record<string, boolean> = {}; columns.forEach((c,i)=>vis[c]= i < DEFAULT_VISIBLE); setVisibleCols(vis); setShowAllColumns(false);
                }
              }}>{showAllColumns? 'Show Less' : 'Show All Columns'}</Button>
            </div>
          </div>

          <div className="flex gap-6">
            <aside className={"shrink-0 border rounded-md p-4 h-[80vh] overflow-auto bg-card " + (filtersCollapsed ? 'w-16' : 'w-80')}>
              <div className="flex justify-end mb-2">
                <button className="text-sm px-2 py-1 rounded-md bg-muted/10" onClick={()=>setFiltersCollapsed(s=>!s)} aria-label={filtersCollapsed? 'Expand filters' : 'Collapse filters'}>
                  {filtersCollapsed ? '»' : '«'}
                </button>
              </div>

              {!filtersCollapsed ? (
                <>
                <div className="mb-3">
                  <Label>Search</Label>
                  <Input value={searchFilter} onChange={(e)=>{ setSearchFilter(e.target.value); setPage(1); }} />
                </div>

                <div className="mb-3">
                  <div className="text-sm font-medium mb-1">Sheets</div>
                  <select className="w-full rounded-md border p-2" value={selectedSheet ?? ''} onChange={(e)=>setSelectedSheet(e.target.value)}>
                    <option value="">-- sheet --</option>
                    {sheets.map(s=> <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>

                <div className="mb-3">
                  <div className="text-sm font-medium mb-1">Columns</div>
                  <div className="max-h-56 overflow-auto border rounded-md p-2 bg-background">
                    {columns.map(c => (
                      <label key={c} className="flex items-center gap-2 text-sm py-1">
                        <input type="checkbox" checked={!!visibleCols[c]} onChange={()=>toggleCol(c)} />
                        <span className="break-words">{c}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="mb-3">
                  <div className="text-sm font-medium mb-1">Page size</div>
                  <select className="w-full rounded-md border p-2" value={pageSize} onChange={(e)=>{ setPageSize(Number(e.target.value)); setPage(1); }}>
                    {[10,25,50,100].map(n=> <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>

                <div className="mt-4">
                  <div className="text-sm font-medium">Quick KPIs</div>
                  <div className="mt-2 grid grid-cols-1 gap-2">
                    <div className="p-3 rounded border bg-muted/10">
                      <div className="text-xs text-muted-foreground">Rows</div>
                      <div className="text-lg font-semibold">{filtered.length}</div>
                    </div>
                    {numericColumns.slice(0,5).map(c=> (
                      <div key={c} className="p-3 rounded border bg-muted/10">
                        <div className="text-xs text-muted-foreground">{c}</div>
                        <div className="text-lg font-semibold truncate break-words">{(kpis[c]?.sum ?? 0).toLocaleString()}</div>
                      </div>
                    ))}
                  </div>
                </div>
                </>
              ) : (
                <div className="flex flex-col items-center gap-3 mt-6">
                  <button className="px-2 py-1 rounded-md bg-muted/10" onClick={()=>setFiltersCollapsed(false)}>Expand</button>
                  <div className="text-xs text-muted-foreground">Filters</div>
                </div>
              )}
            </aside>

            <main className="flex-1">
              <div className="mb-4">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-stretch">
                  <div className="p-6 rounded-lg shadow-sm border bg-white">
                    <div className="text-xs text-muted-foreground">Rows</div>
                    <div className="text-3xl font-extrabold mt-1">{filtered.length.toLocaleString()}</div>
                  </div>
                  {numericColumns.slice(0,3).map(c=> (
                    <div key={c} className="p-6 rounded-lg shadow-sm border bg-white">
                      <div className="text-xs text-muted-foreground">{c}</div>
                      <div className="text-3xl font-extrabold mt-1 truncate">{(kpis[c]?.sum ?? 0).toLocaleString()}</div>
                      <div className="text-sm text-muted-foreground mt-1">avg {(kpis[c]?.avg ?? 0).toFixed(2)}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="overflow-auto border rounded-md bg-card p-2" style={{maxHeight: '68vh'}}>
                {!stackedView ? (
                  <table className="w-full table-auto text-sm border-collapse">
                    <thead className="text-left text-muted-foreground bg-card sticky top-0 z-30">
                      <tr>
                        {columns.filter(c=>visibleCols[c]).map(c=> (
                        <th key={c} className="p-2 border bg-card sticky top-0 z-40 relative" style={{cursor:'pointer'}} title={c}>
                          <div className="flex flex-col">
                            <div className="flex items-center gap-2 justify-between">
                              <div className="flex items-center gap-2" onClick={()=>setSort(c)}>
                                <span className="font-medium truncate max-w-[220px]">{c}</span>
                                {sortCol===c ? <small className="text-muted-foreground">{sortDir==='asc'?'↑':'↓'}</small> : null}
                              </div>
                              <button className="report-filter-button flex-shrink-0 relative z-50 text-xs px-2 py-1 rounded bg-muted/10" onClick={(e)=>{ e.stopPropagation(); const next = openFilterCol===c? null : c; setOpenFilterCol(next); setTempColSearch(''); }} aria-label={`Open filter for ${c}`}>Filter</button>
                            </div>

                            {/* filter dropdown */}
                            {openFilterCol===c && (
                              <div className="report-filter-dropdown mt-1 absolute left-0 top-full z-50 bg-card border rounded shadow-md p-2 max-w-[28rem] w-auto max-h-56 overflow-auto" style={{minWidth:220}} onClick={(e)=>e.stopPropagation()}>
                                <input className="w-full mb-2 rounded border px-2 py-1 text-xs" placeholder="Search" onChange={(e)=> setTempColSearch(e.target.value)} />
                                <div className="flex gap-2 mb-2">
                                  <button className="text-xs px-2 py-1 rounded bg-muted/10" onClick={()=>{ updateColFilterValues(c, distinctValues[c] || []); }}>Select All</button>
                                  <button className="text-xs px-2 py-1 rounded bg-muted/10" onClick={()=>{ updateColFilterValues(c, []); }}>Clear</button>
                                </div>
                                <div className="max-h-40 overflow-auto">
                                  {distinctValues[c]?.filter(v=> v.toLowerCase().includes((tempColSearch||'').toLowerCase())).map(v=> (
                                    <label key={v} className="flex items-center gap-2 text-sm py-1">
                                      <input type="checkbox" checked={(colFilterValues[c]||[]).includes(v)} onChange={(e)=>{
                                        const cur = new Set(colFilterValues[c]||[]);
                                        if(e.target.checked) cur.add(v); else cur.delete(v);
                                        updateColFilterValues(c, Array.from(cur));
                                      }} />
                                      <span className="truncate max-w-[180px]">{v}</span>
                                    </label>
                                  ))}
                                </div>
                              </div>
                            )}

                          </div>
                        </th>
                      ))}
                      </tr>
                    </thead>
                    <tbody>
                      {pageRows.map((r,ri)=> (
                        <tr key={ri} className="hover:bg-muted/5 align-top">
                          {columns.filter(c=>visibleCols[c]).map(c=> (
                            <td key={c} className="p-2 align-top border break-words text-xs" style={{maxWidth: 600, wordBreak: 'break-word', overflowWrap: 'anywhere'}}>
                              <div title={String(r[c] ?? '')} className="text-xs whitespace-normal break-words max-w-[600px]">
                                {String(r[c] ?? '')}
                              </div>
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  // stacked card view avoids horizontal scrolling by showing rows vertically
                  <div className="space-y-3">
                    {pageRows.map((r,ri)=> (
                      <div key={ri} className="p-3 border rounded bg-white">
                        {columns.filter(c=>visibleCols[c]).map(c=> (
                          <div key={c} className="mb-1">
                            <div className="text-xs text-muted-foreground">{c}</div>
                            <div title={String(r[c] ?? '')} className="text-sm break-words max-w-full">{String(r[c] ?? '')}</div>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-2 flex items-center justify-between">
                <div className="text-sm text-muted-foreground">Page {page} / {totalPages}</div>
                <div className="flex items-center gap-2">
                  <Button size="sm" onClick={()=>setPage(p=>Math.max(1,p-1))} disabled={page<=1}>Prev</Button>
                  <Button size="sm" onClick={()=>setPage(p=>Math.min(totalPages,p+1))} disabled={page>=totalPages}>Next</Button>
                </div>
              </div>
            </main>
          </div>
        </div>
      )}

    </div>
  );
}
