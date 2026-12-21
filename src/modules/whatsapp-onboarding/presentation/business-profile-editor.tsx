"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { META_VERTICALS } from "../domain/types";

interface ProfileState {
  about: string;
  description: string;
  vertical: string;
  address: string;
  email: string;
  websites: string[];
  profilePictureUrl: string | null;
}

const EMPTY: ProfileState = {
  about: "",
  description: "",
  vertical: "OTHER",
  address: "",
  email: "",
  websites: ["", ""],
  profilePictureUrl: null,
};

export function BusinessProfileEditor({ connected }: { connected: boolean }) {
  const [profile, setProfile] = useState<ProfileState>(EMPTY);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function sync() {
    setError(null);
    const response = await fetch("/api/whatsapp/business-profile");
    const data = (await response.json()) as ProfileState & { error?: string; websites?: string[] };
    if (!response.ok) {
      setError(data.error ?? "Could not sync the Business Profile.");
      return;
    }
    setProfile({
      about: data.about ?? "",
      description: data.description ?? "",
      vertical: data.vertical ?? "OTHER",
      address: data.address ?? "",
      email: data.email ?? "",
      websites: [data.websites?.[0] ?? "", data.websites?.[1] ?? ""],
      profilePictureUrl: data.profilePictureUrl ?? null,
    });
    setMessage("Synced from Meta.");
  }

  useEffect(() => {
    if (!connected) return;
    let cancelled = false;
    void fetch("/api/whatsapp/business-profile")
      .then(async (response) => {
        const data = (await response.json()) as ProfileState & { error?: string; websites?: string[] };
        if (cancelled) return;
        if (!response.ok) {
          setError(data.error ?? "Could not sync the Business Profile.");
          return;
        }
        setProfile({
          about: data.about ?? "",
          description: data.description ?? "",
          vertical: data.vertical ?? "OTHER",
          address: data.address ?? "",
          email: data.email ?? "",
          websites: [data.websites?.[0] ?? "", data.websites?.[1] ?? ""],
          profilePictureUrl: data.profilePictureUrl ?? null,
        });
      })
      .catch(() => {
        if (!cancelled) setError("Could not sync the Business Profile.");
      });
    return () => {
      cancelled = true;
    };
  }, [connected]);

  async function save(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const response = await fetch("/api/whatsapp/business-profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        about: profile.about,
        description: profile.description,
        vertical: profile.vertical,
        address: profile.address,
        email: profile.email,
        websites: profile.websites.filter(Boolean),
      }),
    });
    const data = (await response.json()) as { error?: string };
    setPending(false);
    if (!response.ok) {
      setError(data.error ?? "Could not save the Business Profile.");
      return;
    }
    setMessage("Saved to WhatsApp.");
    await sync();
  }

  async function upload(file: File) {
    const form = new FormData();
    form.set("file", file);
    const response = await fetch("/api/whatsapp/business-profile/photo", { method: "POST", body: form });
    const data = (await response.json()) as { error?: string; profilePictureUrl?: string };
    if (!response.ok) {
      setError(data.error ?? "Photo upload failed.");
      return;
    }
    setMessage("Profile photo updated.");
    await sync();
  }

  if (!connected) {
    return <p className="text-sm text-muted-foreground">Connect WhatsApp to edit the Business Profile.</p>;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <form className="space-y-4" onSubmit={save}>
        <div className="space-y-2">
          <Label htmlFor="about">About ({profile.about.length}/139)</Label>
          <Input
            id="about"
            maxLength={139}
            value={profile.about}
            onChange={(e) => setProfile({ ...profile, about: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="description">Description ({profile.description.length}/512)</Label>
          <Textarea
            id="description"
            maxLength={512}
            value={profile.description}
            onChange={(e) => setProfile({ ...profile, description: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="vertical">Business category</Label>
          <select
            id="vertical"
            className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
            value={profile.vertical}
            onChange={(e) => setProfile({ ...profile, vertical: e.target.value })}
          >
            {META_VERTICALS.map((vertical) => (
              <option key={vertical} value={vertical}>
                {vertical}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="address">Address</Label>
          <Input
            id="address"
            maxLength={256}
            value={profile.address}
            onChange={(e) => setProfile({ ...profile, address: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            maxLength={128}
            value={profile.email}
            onChange={(e) => setProfile({ ...profile, email: e.target.value })}
          />
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="site1">Website 1 (HTTPS)</Label>
            <Input
              id="site1"
              value={profile.websites[0] ?? ""}
              onChange={(e) => setProfile({ ...profile, websites: [e.target.value, profile.websites[1] ?? ""] })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="site2">Website 2 (HTTPS)</Label>
            <Input
              id="site2"
              value={profile.websites[1] ?? ""}
              onChange={(e) => setProfile({ ...profile, websites: [profile.websites[0] ?? "", e.target.value] })}
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="photo">Profile photo (JPEG/PNG, ≤ 5 MB, 640×640 recommended)</Label>
          <Input
            id="photo"
            type="file"
            accept="image/jpeg,image/png"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void upload(file);
            }}
          />
        </div>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        {message ? <p className="text-sm text-[var(--nx-action)]">{message}</p> : null}
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={() => void sync()}>
            Sync from Meta
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save to WhatsApp"}
          </Button>
        </div>
      </form>
      <Card>
        <CardHeader>
          <CardTitle>Live preview</CardTitle>
          <CardDescription>How customers see this WhatsApp Business Profile.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex size-20 items-center justify-center overflow-hidden rounded-full bg-[#2C3F5E] text-white">
            {profile.profilePictureUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.profilePictureUrl} alt="Business profile" className="size-full object-cover" />
            ) : (
              "WA"
            )}
          </div>
          <p className="font-medium">{profile.about || "About text"}</p>
          <p className="text-sm text-muted-foreground">{profile.description || "Business description"}</p>
          <p className="text-xs uppercase tracking-wide text-[var(--nx-action)]">{profile.vertical}</p>
          <p className="text-sm">{profile.address}</p>
          <p className="text-sm">{profile.email}</p>
          {profile.websites.filter(Boolean).map((site) => (
            <p key={site} className="text-sm text-[var(--nx-action)]">
              {site}
            </p>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
