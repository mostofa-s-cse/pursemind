"use client";

import { useEditorState, type Editor } from "@tiptap/react";
import { useT } from "next-i18next/client";
import {
  BoldIcon,
  Heading2Icon,
  ItalicIcon,
  ListChecksIcon,
  ListIcon,
  ListOrderedIcon,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export function EditorToolbar({ editor }: { editor: Editor }) {
  const { t } = useT("notes");
  const active = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      heading: e.isActive("heading", { level: 2 }),
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      bulletList: e.isActive("bulletList"),
      orderedList: e.isActive("orderedList"),
      checklist: e.isActive("taskList"),
    }),
  });

  const items: {
    key: keyof typeof active;
    icon: LucideIcon;
    run: () => void;
  }[] = [
    {
      key: "heading",
      icon: Heading2Icon,
      run: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      key: "bold",
      icon: BoldIcon,
      run: () => editor.chain().focus().toggleBold().run(),
    },
    {
      key: "italic",
      icon: ItalicIcon,
      run: () => editor.chain().focus().toggleItalic().run(),
    },
    {
      key: "bulletList",
      icon: ListIcon,
      run: () => editor.chain().focus().toggleBulletList().run(),
    },
    {
      key: "orderedList",
      icon: ListOrderedIcon,
      run: () => editor.chain().focus().toggleOrderedList().run(),
    },
    {
      key: "checklist",
      icon: ListChecksIcon,
      run: () => editor.chain().focus().toggleTaskList().run(),
    },
  ];

  return (
    <div className="border-b">
      <div
        role="toolbar"
        aria-label={t("toolbar.label")}
        className="mx-auto flex w-full max-w-[72ch] flex-wrap items-center gap-1 px-2 py-2 sm:px-4"
      >
        {items.map(({ key, icon: Icon, run }) => (
          <button
            key={key}
            type="button"
            // mouse down would steal the editor's selection before the command runs
            onMouseDown={(e) => e.preventDefault()}
            onClick={run}
            aria-label={t(`toolbar.${key}`)}
            aria-pressed={active[key]}
            title={t(`toolbar.${key}`)}
            className={cn(
              "grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              active[key] && "bg-muted text-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  );
}
