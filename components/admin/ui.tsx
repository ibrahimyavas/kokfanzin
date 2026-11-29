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
  const fd = new FormData();
  fd.append("file", file);
  fd.append("kind", kind);
  const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
  const json = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !json.url) throw new Error(json.error ?? "Yükleme başarısız");
  return json.url;
}
