"use client";

import { useEffect, useState } from "react";
import { guard } from "@/lib/net/guard";
import type { AccountOption } from "@/lib/data/accounts";
import { getAccountOptions } from "./actions";

/**
 * The account list for a dialog's dropdown. Use it inside the dialog's body, which mounts only when the dialog opens,
 * so the request is made on open and never with the page. `enabled` false skips the request (a form variant without the dropdown). `null` means still loading (or failed: the dropdown then
 * only offers "no account", which is always a valid choice).
 */
export function useAccountOptions(enabled = true) {
  const [accounts, setAccounts] = useState<AccountOption[] | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let stale = false;
    void guard(() => getAccountOptions()).then((res) => {
      if (!stale) setAccounts(res.ok && res.data ? res.data.accounts : []);
    });
    return () => {
      stale = true;
    };
  }, [enabled]);
  return accounts;
}
