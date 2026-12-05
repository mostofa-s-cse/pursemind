import { Fragment, type ReactNode } from "react";

/** The placeholder to put in a translation where an amount goes: `t("key", { a0: amountMark(0) })`. */
export const amountMark = (i: number) => `⟦${i}⟧`;

/**
 * Renders a translated sentence with its amounts as components instead of text, so they stay hidden until tapped like
 * every other amount. Put `amountMark(0)`, `amountMark(1)`… in the translation and pass the matching nodes.
 */
export function withAmounts(text: string, nodes: ReactNode[]): ReactNode {
  return text.split(/(⟦\d+⟧)/).map((part, i) => {
    const m = /^⟦(\d+)⟧$/.exec(part);
    return <Fragment key={i}>{m ? nodes[Number(m[1])] : part}</Fragment>;
  });
}
