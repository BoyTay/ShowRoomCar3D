/** Amounts written out in words, which the data never does. Not "tỷ lệ", a share. */
const IN_WORDS =
  /(?<!\p{L})(tỷ|tỉ|triệu|billions?|millions?|bn|usd|eur|dollars?|euros?)(?!\p{L})(?!\s+(lệ|số|giá))|[$€]/iu;

const NUMBERS = /(?<!\d)\d{1,3}(?:[.,\s]\d{3})+(?!\d)|\d{5,}/gu;
const SHARES = /\d+(?:[.,]\d+)?(?=\s*%)/gu;

const numbers = (text: string) =>
  (text.match(NUMBERS) ?? []).map((n) => n.replace(/\D/g, ""));
const shares = (text: string) =>
  (text.match(SHARES) ?? []).map((n) => n.replace(",", "."));

/**
 * Whether every amount and percentage in an answer is one from the data. The
 * model is told to copy them; whatever it was talked into, a price or a
 * discount of its own never reaches the customer.
 */
export function onlyKnownAmounts(answer: string, facts: string): boolean {
  const text = answer.normalize("NFC");
  if (IN_WORDS.test(text)) return false;
  const amounts = new Set(numbers(facts));
  const percents = new Set(shares(facts));
  return (
    numbers(text).every((n) => amounts.has(n)) &&
    shares(text).every((n) => percents.has(n))
  );
}
