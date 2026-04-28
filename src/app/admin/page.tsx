"use client";

import { ChangeEvent, useState } from "react";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";
const IS_ADMIN = process.env.NEXT_PUBLIC_IS_ADMIN === "true";
const ADMIN_TOKEN = process.env.NEXT_PUBLIC_ADMIN_TOKEN ?? "";

export default function AdminPage() {
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");

  const handleUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setMessage("");
    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/upload`, {
        method: "POST",
        headers: { "x-admin-token": ADMIN_TOKEN },
        body: formData,
      });

      const result = (await response.json()) as { message?: string };
      if (!response.ok) {
        throw new Error(result.message ?? "Upload failed.");
      }
      setMessage(result.message ?? "Upload successful.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  if (!IS_ADMIN) {
    return (
      <main className="min-h-screen bg-white px-5 py-8 text-zinc-900">
        <div className="mx-auto max-w-2xl rounded-xl border border-zinc-200 bg-zinc-50 p-6">
          <h1 className="text-xl font-semibold">Admin Access Required</h1>
          <p className="mt-2 text-sm text-zinc-600">
            Enable `NEXT_PUBLIC_IS_ADMIN=true` in your environment to access Excel
            upload.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-white px-5 py-8 text-zinc-900">
      <div className="mx-auto max-w-2xl rounded-xl border border-zinc-200 bg-zinc-50 p-6">
        <h1 className="text-xl font-semibold">Admin Excel Upload</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Upload `.xlsx`, `.xls`, or `.csv` to replace election data.
        </p>

        <label className="mt-4 inline-flex cursor-pointer rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white">
          {uploading ? "Uploading..." : "Upload File"}
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={handleUpload}
            disabled={uploading}
          />
        </label>

        {message ? <p className="mt-3 text-sm text-zinc-700">{message}</p> : null}
      </div>
    </main>
  );
}
