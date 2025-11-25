import { Link, NavLink, Outlet } from "react-router-dom";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  Bell,
  BarChart3,
  Boxes,
  Home,
  Package,
  Settings,
  ShoppingCart,
  Truck,
  User,
  FileUp,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useState } from "react";
import { cn } from "@/lib/utils";

const navItems = [
  { to: "/", label: "Dashboard", icon: Home },
  { to: "/inventory", label: "Inventory", icon: Boxes },
  { to: "/orders", label: "Orders", icon: ShoppingCart },
  { to: "/vendors", label: "Vendors", icon: Truck },
  { to: "/reports", label: "Reports", icon: BarChart3 },
  { to: "/files", label: "Uploads", icon: FileUp },
  { to: "/settings", label: "Settings", icon: Settings },
  { to: "/profile", label: "Profile", icon: User },
];

export default function AppLayout() {
  const [file, setFile] = useState<File | null>(null);

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarHeader>
          <Link to="/" className="flex items-center gap-2 px-2 py-1.5">
            <div className="h-8 px-3 rounded-md bg-primary text-primary-foreground grid place-items-center font-semibold shadow-sm">
              <span className="hidden group-data-[state=collapsed]:inline">C</span>
              <span className="inline group-data-[state=collapsed]:hidden">Curate</span>
            </div>
          </Link>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Navigation</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {navItems.map((item) => (
                  <SidebarMenuItem key={item.to}>
                    <SidebarMenuButton asChild>
                      <NavLink to={item.to} className={({ isActive }) => cn(isActive && "data-[active=true]", "flex items-center gap-2")}> 
                        <item.icon />
                        <span>{item.label}</span>
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarSeparator />
        <SidebarFooter>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline" className="w-full justify-start gap-2">
                <FileUp className="size-4" /> Upload File
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Upload a file</DialogTitle>
              </DialogHeader>
              <div className="grid gap-3">
                <input
                  type="file"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="block w-full text-sm"
                />
                {file ? (
                  <div className="text-sm text-muted-foreground">Selected: {file.name}</div>
                ) : null}
                <Button disabled={!file} onClick={async()=>{
                  if(!file) return;
                  const fd = new FormData();
                  fd.append('file', file);
                  const res = await fetch('/api/upload', { method: 'POST', body: fd });
                  const json = await res.json();
                  if(res.ok){
                    alert(`Uploaded to ${json.url}`);
                    setFile(null);
                  }else{
                    alert(json.error || 'Upload failed');
                  }
                }}>Upload</Button>
              </div>
            </DialogContent>
          </Dialog>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

      <SidebarInset>
        <Header />
        <main className="p-4 md:p-6">
          <Outlet />
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}

function Header() {
  return (
    <div className="sticky top-0 z-20 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex items-center gap-2 px-4 py-3 md:px-6">
        <SidebarTrigger />
        <Separator orientation="vertical" className="mx-2 h-5" />
        <div className="relative ml-auto flex w-full max-w-xl items-center gap-2">
          <Input placeholder="Search modules, orders, vendors..." className="h-9" />
          <Button variant="outline" size="sm" className="hidden md:inline" onClick={async ()=>{
            try{
              const url = "https://cdn.builder.io/o/assets%2Fb75c651d7af84fa9a5409e2761cb0c77%2F48613ba954644ce28ccfcc601aeb5aa3?alt=media&token=fd3d22f0-81a2-4867-acd7-5d3d42ee79bf&apiKey=b75c651d7af84fa9a5409e2761cb0c77";
              const res = await fetch('/api/import-xlsb', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }) });
              const json = await res.json();
              if(!res.ok) throw new Error(json.error || 'Import failed');
              alert(`Import complete: ${JSON.stringify(json.results)}`);
              window.location.reload();
            }catch(err:any){
              alert('Import error: '+(err.message||err));
              console.error(err);
            }
          }}>Import XLSB</Button>
          <Button variant="ghost" size="icon" aria-label="Notifications">
            <Bell className="size-5" />
          </Button>
          <UserMenu />
        </div>
      </div>
      <Separator />
    </div>
  );
}

function UserMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-9 gap-2 px-2">
          <Avatar className="size-6">
            <AvatarFallback>AP</AvatarFallback>
          </Avatar>
          <span className="hidden text-sm font-medium md:inline">Aishik</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>My Account</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/profile">Profile</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/settings">Settings</Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem>Logout</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
