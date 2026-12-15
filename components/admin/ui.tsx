"use client";

import { useFormStatus } from "react-dom";
import type { FormState } from "@/app/admin/actions";

import { btnPrimary, labelCls } from "./styles";
export { btnCls, btnPrimary, inputCls, labelCls } from "./styles";

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className={labelCls}>{label}</span>
      {children}
      {hint ? <span className="mt-1 block font-ui text-xs text-jet/50">{hint}</span> : null}
    </label>
  );
}

export function SubmitButton({
  children = "Kaydet", pendingLabel = "Kaydediliyor…", formAction, onClick, className = btnPrimary,
}: {
  children?: React.ReactNode;
  pendingLabel?: string;
  formAction?: (form: FormData) => void;
  onClick?: () => void;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} formAction={formAction} onClick={onClick} className={className}>
      {pending ? pendingLabel : children}
    </button>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (!state) return null;
  return (
    <p className={`border-l-2 px-3 py-2 font-ui text-sm ${state.ok ? "border-kok bg-kok/10" : "border-red-700 bg-red-50 text-red-900"}`} role="status">
      {state.message}
    </p>
  );
}

export async function uploadFile(file: File, kind: "image" | "pdf"): Promise<string> {
  if (kind === "pdf") {
    if (file.size > 60 * 1024 * 1024) throw new Error("PDF en fazla 60 MB olabilir.");
    const response = await fetch("/api/admin/pdf-upload", { method: "POST" });
    const upload = await response.json() as { local?: boolean; clientToken?: string; pathname?: string; url?: string; error?: string };
    if (!response.ok) throw new Error(upload.error ?? "PDF yükleme başarısız.");
    if (!upload.local) {
      if (!upload.clientToken || !upload.pathname || !upload.url) throw new Error("PDF yükleme başlatılamadı.");
      const { put } = await import("@vercel/blob/client");
      await put(upload.pathname, file, {
        access: "private", token: upload.clientToken, contentType: "application/pdf", multipart: file.size > 5 * 1024 * 1024,
      });
      const check = await fetch(upload.url, { method: "HEAD" });
      if (!check.ok) throw new Error("Geçerli bir PDF yükleyin.");
      return upload.url;
    }
  }
  const fd = new FormData();
  fd.append("file", file);
  fd.append("kind", kind);
  const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
  const json = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !json.url) throw new Error(json.error ?? "Yükleme başarısız");
  return json.url;
}
