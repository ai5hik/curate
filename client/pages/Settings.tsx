import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { useTheme } from "next-themes";

interface Role { name: string; permissions: string[] }

export default function Settings() {
  const { theme: currentTheme, setTheme: setAppTheme } = useTheme();
  const [theme, setTheme] = useState("light");
  const [notifications, setNotifications] = useState(true);
  const [roles, setRoles] = useState<Role[]>([]);
  const [newRole, setNewRole] = useState("");
  const [newPerms, setNewPerms] = useState("");

  useEffect(() => {
    fetch('/api/settings/preferences').then(r=>r.json()).then(p=>{ setTheme(p.theme); setNotifications(!!p.notifications); setAppTheme(p.theme); });
    fetch('/api/settings/roles').then(r=>r.json()).then(setRoles);
  }, [setAppTheme]);

  const savePrefs = async () => {
    await fetch('/api/settings/preferences', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ theme, notifications }) });
  };

  const addRole = () => {
    if (!newRole) return;
    const next = [...roles, { name: newRole, permissions: newPerms.split(',').map(s=>s.trim()).filter(Boolean) }];
    setRoles(next);
  };
  const saveRoles = async () => {
    await fetch('/api/settings/roles', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(roles) });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle>Preferences</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label>Theme</Label>
            <Select value={theme} onValueChange={(v)=>{ setTheme(v); setAppTheme(v); }}>
              <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="light">Light</SelectItem>
                <SelectItem value="dark">Dark</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label>Notifications</Label>
            <div>
              <Switch checked={notifications} onCheckedChange={setNotifications} />
            </div>
          </div>
          <div className="sm:col-span-2">
            <Button onClick={savePrefs}>Save Preferences</Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Roles & Permissions</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <Input placeholder="Role name" value={newRole} onChange={(e)=>setNewRole(e.target.value)} />
            <Input placeholder="Permissions (comma separated)" value={newPerms} onChange={(e)=>setNewPerms(e.target.value)} />
            <Button onClick={addRole}>Add Role</Button>
          </div>
          <ul className="space-y-2">
            {roles.map((r, idx) => (
              <li key={idx} className="rounded border p-3">
                <div className="font-medium">{r.name}</div>
                <div className="text-sm text-muted-foreground">{r.permissions.join(', ') || 'No permissions'}</div>
              </li>
            ))}
          </ul>
          <Button onClick={saveRoles}>Save Roles</Button>
        </CardContent>
      </Card>
    </div>
  );
}
