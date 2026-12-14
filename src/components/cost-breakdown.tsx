import { calculateCurrentSpend, formatCost } from "@/lib/cost-engine";
import type { Workload } from "@/lib/workload";

export function CostBreakdown({ lines }: { lines: Workload[] }) {
  const spend = calculateCurrentSpend(lines);
  return (
    <div className="mt-5">
      <h4 className="text-sm font-semibold">Monthly list-price estimate</h4>
      <div className="mt-3 overflow-x-auto rounded-lg border border-emerald-900/15 bg-white">
        <table className="w-full text-left text-xs">
          <caption className="sr-only">
            Monthly input and output costs by workload, in USD
          </caption>
          <thead className="border-b border-stone-200 text-stone-500">
            <tr>
              <th scope="col" className="px-3 py-3 font-medium">
                Workload
              </th>
              <th scope="col" className="px-3 py-3 text-right font-medium">
                Input
              </th>
              <th scope="col" className="px-3 py-3 text-right font-medium">
                Output
              </th>
              <th scope="col" className="px-3 py-3 text-right font-medium">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {spend.quotes.map(({ id, quote }, index) => (
              <tr key={id} className="border-b border-stone-100 last:border-0">
                <th scope="row" className="max-w-56 px-3 py-3 font-medium">
                  <span className="block break-words">
                    {lines[index].name || `Workload ${index + 1}`}
                  </span>
                  <span className="mt-1 block font-normal text-stone-500">
                    {quote.status === "priced"
                      ? quote.model.name
                      : quote.reason}
                  </span>
                </th>
                {quote.status === "priced" ? (
                  <>
                    <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums">
                      {formatCost(quote.inputNanodollars)}
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums">
                      {formatCost(quote.outputNanodollars)}
                    </td>
                    <td className="px-3 py-3 text-right font-medium whitespace-nowrap tabular-nums">
                      {formatCost(quote.totalNanodollars)}
                    </td>
                  </>
                ) : (
                  <td
                    colSpan={3}
                    className="px-3 py-3 text-right text-stone-500"
                  >
                    Price unavailable
                  </td>
                )}
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t border-stone-200">
            <tr>
              <th scope="row" colSpan={3} className="px-3 py-3 font-medium">
                {spend.complete ? "Total / month" : "Priced subtotal"}
              </th>
              <td className="px-3 py-3 text-right font-semibold whitespace-nowrap tabular-nums">
                {formatCost(spend.subtotalNanodollars)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      {!spend.complete && (
        <p className="mt-2 text-xs leading-5 text-amber-900">
          {lines.length - spend.pricedCount} workload(s) excluded from the
          subtotal because a verified price is unavailable.
        </p>
      )}
      <p className="mt-3 text-xs leading-5 text-stone-600">
        Requests × (input tokens × input rate + output tokens × output rate) ÷
        1,000,000. Assumes uncached text at standard global rates. Include
        billed reasoning tokens in your output count. Tool fees, taxes, regional
        premiums, and discounts are excluded. Estimates use average token
        lengths; mixed prompt lengths near a pricing threshold can change the
        bill.
      </p>
    </div>
  );
}
