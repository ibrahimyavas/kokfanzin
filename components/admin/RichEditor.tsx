"use client";

import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useRef, useState } from "react";
import { hasVisibleText, plainTextToHtml, stripHtml } from "@/lib/text";
import { labelCls, uploadFile } from "./ui";

/**
 * Zengin metin editörü. Ayrıca .txt / .md dosyasından ya da panodan düz metin aktarılabilir
 * (boş satırlar paragraf olur).
 */
export default function RichEditor({
  name,
  label,
  defaultValue = "",
  originalText,
}: {
  name: string;
  label: string;
  defaultValue?: string;
  originalText?: string;
}) {
  const [html, setHtml] = useState(defaultValue);
  const txtRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLInputElement>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [plain, setPlain] = useState("");

  const editor = useEditor({
    extensions: [StarterKit.configure({ heading: { levels: [2, 3] } }), Link.configure({ openOnClick: false }), Image],
    content: defaultValue,
    immediatelyRender: false,
    editorProps: { attributes: { class: "prose-kok min-h-[320px] px-5 py-4 focus:outline-none" } },
    onUpdate: ({ editor }) => setHtml(editor.getHTML()),
  });

  const importPlain = (text: string, replace: boolean) => {
    if (!editor) return;
    const h = plainTextToHtml(text);
    if (replace) editor.commands.setContent(h);
    else editor.commands.insertContent(h);
    setHtml(editor.getHTML());
  };

  function closePaste() {
    setPlain("");
    setPasteOpen(false);
  }

  return (
    <div>
      <span className={labelCls}>{label}</span>
      <input type="hidden" name={name} value={html} />
      {originalText && !hasVisibleText(stripHtml(html)) ? (
        <button type="button" disabled={!editor} className="mb-2 border border-jet px-3 py-1 font-ui text-xs font-bold disabled:opacity-50" onClick={() => importPlain(originalText, true)}>
          Gönderiden metni geri getir
        </button>
      ) : null}
      <div className="border border-jet bg-paper">
        <Toolbar editor={editor} onTxt={() => txtRef.current?.click()} onImg={() => imgRef.current?.click()} onPaste={() => setPasteOpen(true)} />
        {pasteOpen ? (
          <div className="border-b border-jet bg-ivory-dim p-3">
            <textarea
              value={plain}
              onChange={(e) => {
                const text = e.currentTarget.value;
                setPlain(text);
                e.currentTarget.setCustomValidity(text.trim() ? "Kaydetmeden önce metni editöre aktarın veya yapıştırmayı iptal edin." : "");
              }}
              rows={8}
              placeholder="Düz metni buraya yapıştırın. Boş satırla ayrılan bölümler paragraf olur."
              className="w-full border border-jet bg-paper p-2 font-text text-base focus:outline-none"
            />
            <div className="mt-2 flex gap-2">
              <button type="button" className="border border-jet px-3 py-1 font-ui text-xs font-bold uppercase" onClick={() => { importPlain(plain, true); closePaste(); }}>
                Metni değiştir
              </button>
              <button type="button" className="border border-jet px-3 py-1 font-ui text-xs font-bold uppercase" onClick={() => { importPlain(plain, false); closePaste(); }}>
                İmlece ekle
              </button>
              <button type="button" className="px-3 py-1 font-ui text-xs font-bold uppercase" onClick={closePaste}>
                İptal
              </button>
            </div>
          </div>
        ) : null}
        <EditorContent editor={editor} />
      </div>
      <input
        ref={txtRef}
        type="file"
        accept=".txt,.md,text/plain,text/markdown"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) importPlain(await f.text(), !editor?.getText().trim());
          e.target.value = "";
        }}
      />
      <input
        ref={imgRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f && editor) {
            try {
              const src = await uploadFile(f, "image");
              editor.chain().focus().setImage({ src }).run();
            } catch (x) {
              alert((x as Error).message);
            }
          }
          e.target.value = "";
        }}
      />
    </div>
  );
}

function Toolbar({ editor, onTxt, onImg, onPaste }: { editor: Editor | null; onTxt: () => void; onImg: () => void; onPaste: () => void }) {
  if (!editor) return <div className="h-11 border-b border-jet" />;
  const b = (active: boolean) =>
    `min-w-8 border border-jet px-2 py-1 font-ui text-xs font-bold ${active ? "bg-jet text-ivory" : "hover:bg-ivory-dim"}`;
  const c = () => editor.chain().focus();
  return (
    <div className="flex flex-wrap gap-1 border-b border-jet bg-ivory p-2">
      <button type="button" className={b(editor.isActive("bold"))} onClick={() => c().toggleBold().run()}>B</button>
      <button type="button" className={`${b(editor.isActive("italic"))} italic`} onClick={() => c().toggleItalic().run()}>i</button>
      <button type="button" className={b(editor.isActive("strike"))} onClick={() => c().toggleStrike().run()}><s>S</s></button>
      <button type="button" className={b(editor.isActive("heading", { level: 2 }))} onClick={() => c().toggleHeading({ level: 2 }).run()}>H2</button>
      <button type="button" className={b(editor.isActive("heading", { level: 3 }))} onClick={() => c().toggleHeading({ level: 3 }).run()}>H3</button>
      <button type="button" className={b(editor.isActive("blockquote"))} onClick={() => c().toggleBlockquote().run()}>❝</button>
      <button type="button" className={b(editor.isActive("bulletList"))} onClick={() => c().toggleBulletList().run()}>• Liste</button>
      <button type="button" className={b(editor.isActive("orderedList"))} onClick={() => c().toggleOrderedList().run()}>1. Liste</button>
      <button type="button" className={b(false)} onClick={() => c().setHorizontalRule().run()}>―</button>
      <button
        type="button"
        className={b(editor.isActive("link"))}
        onClick={() => {
          const prev = editor.getAttributes("link").href as string | undefined;
          const url = prompt("Bağlantı adresi", prev ?? "https://");
          if (url === null) return;
          if (!url) c().unsetLink().run();
          else c().extendMarkRange("link").setLink({ href: url }).run();
        }}
      >
        Bağlantı
      </button>
      <button type="button" className={b(false)} onClick={onImg}>Görsel</button>
      <span className="mx-1 w-px bg-jet/30" />
      <button type="button" className={b(false)} onClick={onPaste}>Düz metin yapıştır</button>
      <button type="button" className={b(false)} onClick={onTxt}>.txt yükle</button>
      <span className="ml-auto flex gap-1">
        <button type="button" className={b(false)} onClick={() => c().undo().run()} aria-label="Geri al">↶</button>
        <button type="button" className={b(false)} onClick={() => c().redo().run()} aria-label="Yinele">↷</button>
      </span>
    </div>
  );
}
