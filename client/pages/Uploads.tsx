import { useQuery, useQueryClient } from "@tanstack/react-query";
import { UploadItem, UploadsListResponse } from "@shared/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";

function formatBytes(bytes: number) {
  const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
  if (bytes === 0) return "0 Bytes";
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${parseFloat((bytes / Math.pow(1024, i)).toFixed(2))} ${sizes[i]}`;
}

export default function Uploads() {
  const { data, isLoading, refetch, isFetching } = useQuery<UploadsListResponse>({
    queryKey: ["uploads"],
    queryFn: async () => {
      const res = await fetch("/api/uploads");
      if (!res.ok) throw new Error("Failed to load uploads");
      return res.json();
    },
    refetchInterval: 3000,
    refetchOnWindowFocus: true,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Uploads</h1>
        <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
          Refresh
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data?.items.map((item) => (
            <UploadCard key={item.url} item={item} />)
          )}
          {data && data.items.length === 0 && (
            <p className="text-sm text-muted-foreground">No files uploaded yet.</p>
          )}
        </div>
      )}
    </div>
  );
}

function UploadCard({ item }: { item: UploadItem }) {
  const isImage = /\.(png|jpe?g|gif|webp|svg)$/i.test(item.name);
  const isVideo = /\.(mp4|webm|ogg)$/i.test(item.name);
  const isText = /\.(txt|md|json|yaml|yml|csv|xml|html|js|ts|css|env)$/i.test(item.name);
  const queryClient = useQueryClient();

  const [open, setOpen] = useState(false);
  const [loadingContent, setLoadingContent] = useState(false);
  const [content, setContent] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  useEffect(() => {
    if (!open) {
      setContent(null);
      setSelectedFile(null);
      setLoadingContent(false);
    }
  }, [open]);

  const openEditor = async () => {
    setOpen(true);
    if (!isText) return;
    setLoadingContent(true);
    try {
      const res = await fetch(`/api/uploads/${encodeURIComponent(item.name)}/content`);
      if (!res.ok) throw new Error("Failed to load content");
      const json = await res.json();
      setContent(json.content);
    } catch (err) {
      setContent(null);
      alert((err as any).message || "Could not load file content");
    } finally {
      setLoadingContent(false);
    }
  };

  const saveChanges = async () => {
    try {
      if (isText) {
        if (content == null) return;
        const res = await fetch(`/api/uploads/${encodeURIComponent(item.name)}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content }),
        });
        if (!res.ok) throw new Error("Save failed");
      } else {
        if (!selectedFile) return alert("Select a replacement file to upload");
        const fd = new FormData();
        fd.append("file", selectedFile);
        const res = await fetch(`/api/uploads/${encodeURIComponent(item.name)}`, { method: "PUT", body: fd });
        if (!res.ok) throw new Error("Upload failed");
      }
      setOpen(false);
      queryClient.invalidateQueries(["uploads"]);
    } catch (err) {
      alert((err as any).message || "Failed to save");
    }
  };

  return (
    <>
      <Card className="overflow-hidden">
        <CardHeader className="space-y-1">
          <CardTitle className="truncate text-base" title={item.name}>{item.name}</CardTitle>
          <div className="text-xs text-muted-foreground">
            {formatBytes(item.size)} · {new Date(item.modifiedAt).toLocaleString()}
          </div>
        </CardHeader>
        <CardContent>
          <div className={cn("relative grid place-items-center rounded-md border bg-muted/30", isImage || isVideo ? "h-48" : "h-24") }>
            {isImage ? (
              <img src={item.url} alt={item.name} className="h-full w-full object-contain" />
            ) : isVideo ? (
              <video src={item.url} controls className="h-full w-full object-contain" />
            ) : (
              <div className="text-sm text-muted-foreground">No preview</div>
            )}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <a className="text-sm underline" href={item.url} target="_blank" rel="noreferrer">Open</a>
            <Button variant="ghost" size="sm" onClick={openEditor}>Edit</Button>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigator.clipboard.writeText(location.origin + item.url)}
                >
                  Copy Link
                </Button>
              </TooltipTrigger>
              <TooltipContent>Copy public URL</TooltipContent>
            </Tooltip>
          </div>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit: {item.name}</DialogTitle>
          </DialogHeader>

          <div className="mt-2">
            {isText ? (
              loadingContent ? (
                <Skeleton className="h-48" />
              ) : (
                <textarea
                  value={content ?? ""}
                  onChange={(e) => setContent(e.target.value)}
                  className="w-full h-64 rounded-md border p-2 font-mono text-sm"
                />
              )
            ) : (
              <div className="space-y-2">
                <div className="text-sm text-muted-foreground">Replace file (will overwrite existing)</div>
                <input type="file" onChange={(e)=>setSelectedFile(e.target.files?.[0] ?? null)} />
                {selectedFile && <div className="text-sm">Selected: {selectedFile.name}</div>}
              </div>
            )}

            <div className="mt-4 flex justify-end gap-2">
              <Button variant="outline" onClick={()=>setOpen(false)}>Cancel</Button>
              <Button onClick={saveChanges}>Save</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
