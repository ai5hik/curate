import { useEffect, useState } from "react";
import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

interface Activity { id: string; type: string; message: string; at: string }

export default function Profile() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [activities, setActivities] = useState<Activity[]>([]);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [msg, setMsg] = useState<string>("");

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/profile');
        if (!res.ok) {
          console.error('Profile fetch error', res.status);
          return;
        }
        const d = await res.json();
        setName(d.name);
        setEmail(d.email);
        setActivities(d.activities || []);
      } catch (err) {
        console.error('Profile fetch failed', err);
      }
    })();
  }, []);

  const change = async () => {
    setMsg("");
    if (newPassword !== confirmPassword) { setMsg("Passwords do not match"); return; }
    const res = await fetch('/api/profile/password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ currentPassword, newPassword }) });
    const json = await res.json();
    if (!res.ok) { setMsg(json.error || 'Error changing password'); return; }
    setMsg('Password updated');
    setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
    const prof = await fetch('/api/profile').then(r=>r.json());
    setActivities(prof.activities || []);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle>Profile</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2"><Label>Name</Label><Input value={name} readOnly /></div>
          <div className="grid gap-2"><Label>Email</Label><Input value={email} readOnly /></div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Change Password</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:max-w-md">
          <div className="grid gap-2"><Label>Current Password</Label><Input type="password" value={currentPassword} onChange={(e)=>setCurrentPassword(e.target.value)} /></div>
          <div className="grid gap-2"><Label>New Password</Label><Input type="password" value={newPassword} onChange={(e)=>setNewPassword(e.target.value)} /></div>
          <div className="grid gap-2"><Label>Confirm Password</Label><Input type="password" value={confirmPassword} onChange={(e)=>setConfirmPassword(e.target.value)} /></div>
          {msg && <div className="text-sm text-muted-foreground">{msg}</div>}
          <Button onClick={change}>Update Password</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Activity</CardTitle></CardHeader>
        <CardContent>
          <ul className="space-y-2">
            {activities.map((a)=> (
              <li key={a.id} className="flex items-center justify-between rounded border p-2 text-sm">
                <span>{a.message}</span>
                <span className="text-muted-foreground">{new Date(a.at).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
