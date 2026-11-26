import { z } from "zod";

export const NOTE_TITLE_MAX = 200;
export const NOTE_BODY_MAX = 200_000;
export const FOLDER_NAME_MAX = 60;

/** A Tiptap document. The structure inside is the editor's business; only the root and the total size are checked. */
const docSchema = z
  .looseObject({ type: z.literal("doc") })
  .refine((d) => JSON.stringify(d).length <= NOTE_BODY_MAX, { message: "validation.noteTooLong" });

export const noteCreateSchema = z.object({ folderId: z.uuid().nullable() });

export const noteSaveSchema = z.object({
  id: z.uuid(),
  version: z.number().int().min(1),
  title: z.string().max(NOTE_TITLE_MAX, "validation.tooLong"),
  body: docSchema,
});

export const folderSchema = z.object({
  name: z.string().trim().min(1, "validation.nameRequired").max(FOLDER_NAME_MAX, "validation.tooLong"),
});

export type NoteSaveInput = z.input<typeof noteSaveSchema>;
export type FolderFormInput = z.input<typeof folderSchema>;
export const EMPTY_DOC = { type: "doc", content: [] } as const;
