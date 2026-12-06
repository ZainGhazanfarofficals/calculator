import { expect, test } from "vitest";
import { formatDecimal } from "./display";

test.each([
  { amount: "0.00", prefix: "$", suffix: "", displayed: "$0.00" },
  { amount: "-0.01", prefix: "$", suffix: "", displayed: "−$0.01" },
  {
    amount: "10010001000000.00",
    prefix: "$",
    suffix: "",
    displayed: "$10,010,001,000,000.00",
  },
  {
    amount: "100100010000000000.00",
    prefix: "",
    suffix: "%",
    displayed: "100,100,010,000,000,000.00%",
  },
])(
  "formats $amount as $displayed without losing precision",
  ({ amount, prefix, suffix, displayed }) => {
    expect(formatDecimal(amount, prefix, suffix)).toBe(displayed);
  },
);
