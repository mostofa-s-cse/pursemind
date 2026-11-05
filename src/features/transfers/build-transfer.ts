import { sealAmount } from "@/lib/data/seal";

export type TransferInput = {
  userId: string;
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  fee: number;
  date: string;
  description: string | null;
  requestId: string | null;
  feeCategoryId: string | null;
  newId: () => string;
};

/**
 * The rows for one transfer: the transfer itself, a leg out of the source, a leg into the destination, and an expense
 * leg for the fee when there is one (only the fee is a real expense). Same rules the old create_transfer SQL function had.
 * Amounts come out encrypted; ids are generated here because they are part of each ciphertext's authenticated data.
 */
export function buildTransfer(i: TransferInput, key?: string) {
  if (i.fromAccountId === i.toAccountId) throw new Error("source and destination must differ");
  if (!(i.amount > 0)) throw new Error("amount must be positive");
  if (i.fee < 0) throw new Error("fee cannot be negative");

  const transferId = i.newId();
  const transfer = {
    id: transferId,
    user_id: i.userId,
    from_account_id: i.fromAccountId,
    to_account_id: i.toAccountId,
    amount_enc: sealAmount("transfers", "amount_enc", transferId, i.userId, i.amount, key),
    fee_enc: sealAmount("transfers", "fee_enc", transferId, i.userId, i.fee, key),
    transfer_date: i.date,
    description: i.description,
    client_request_id: i.requestId,
  };

  const leg = (account_id: string, type: "transfer" | "expense", amount: number, is_outflow: boolean, category_id: string | null, description: string | null) => {
    const id = i.newId();
    return {
      id,
      user_id: i.userId,
      account_id,
      type,
      amount_enc: sealAmount("transactions", "amount_enc", id, i.userId, amount, key),
      is_outflow,
      category_id,
      description,
      transaction_date: i.date,
      transfer_id: transferId,
    };
  };
  const transactions = [
    leg(i.fromAccountId, "transfer", i.amount, true, null, i.description),
    leg(i.toAccountId, "transfer", i.amount, false, null, i.description),
  ];
  if (i.fee > 0) transactions.push(leg(i.fromAccountId, "expense", i.fee, false, i.feeCategoryId, "Transfer fee"));
  return { transfer, transactions };
}
