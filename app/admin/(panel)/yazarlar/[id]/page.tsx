import { notFound } from "next/navigation";
import { deleteAuthor } from "@/app/admin/actions";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { AuthorForm } from "@/components/admin/Forms";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export default async function EditAuthor({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("authors");
  const { id } = await params;
  if (id === "yeni") {
    return (
      <div>
        <h1 className="mb-6 font-text text-4xl">Yeni yazar</h1>
        <AuthorForm />
      </div>
    );
  }
  const author = await db.author.findUnique({ where: { id } });
  if (!author) notFound();
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-text text-4xl">{author.name}</h1>
        <ConfirmDelete action={deleteAuthor} id={author.id} label="Yazarı sil" />
      </div>
      <AuthorForm value={author} />
    </div>
  );
}
