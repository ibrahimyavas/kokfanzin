"use client";

export function ConfirmDelete({ action, id, label = "Sil" }: { action: (f: FormData) => Promise<void>; id: string; label?: string }) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm("Bu kayıt kalıcı olarak silinecek. Emin misiniz?")) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button className="border border-red-800 px-3 py-2 font-ui text-xs font-bold uppercase tracking-[0.12em] text-red-800 hover:bg-red-800 hover:text-white">
        {label}
      </button>
    </form>
  );
}
