/**
 * Types digits and gets "MM/YY": "0929" becomes "09/29"; a first digit above 1 gets a leading zero ("9" becomes "09").
 * The slash appears only once a third digit is typed, so backspacing over it never gets stuck.
 */
export function formatExpiry(raw: string): string {
  let digits = raw.replace(/\D/g, "").slice(0, 4);
  if (digits.length === 1 && Number(digits) > 1) digits = `0${digits}`;
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}
