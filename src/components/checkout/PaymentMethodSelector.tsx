import { Capacitor } from "@capacitor/core";
import { Smartphone, CreditCard, Landmark, Wallet } from "lucide-react";

export type RazorpayMethod = "upi" | "card" | "netbanking" | "wallet";

const METHODS: {
  id: RazorpayMethod;
  label: string;
  Icon: typeof Smartphone;
}[] = [
  { id: "upi", label: "UPI (GPay, PhonePe, Paytm)", Icon: Smartphone },
  { id: "card", label: "Credit / Debit Card", Icon: CreditCard },
  { id: "netbanking", label: "Net Banking", Icon: Landmark },
  { id: "wallet", label: "Wallets", Icon: Wallet },
];

export function buildRazorpayDisplayConfig(method?: RazorpayMethod) {
  if (!method) return undefined;
  const labels: Record<RazorpayMethod, string> = {
    upi: "UPI",
    card: "Credit / Debit Card",
    netbanking: "Net Banking",
    wallet: "Wallets",
  };
  return {
    display: {
      blocks: {
        preferred: {
          name: `Pay via ${labels[method]}`,
          instruments: [{ method }],
        },
      },
      sequence: ["block.preferred"],
      preferences: { show_default_blocks: true },
    },
  };
}

interface PaymentMethodSelectorProps {
  value: RazorpayMethod;
  onChange: (method: RazorpayMethod) => void;
  visible?: boolean;
}

export function PaymentMethodSelector({
  value,
  onChange,
  visible = true,
}: PaymentMethodSelectorProps) {
  // Native capacitor-razorpay Checkout.open does not guarantee config.display preselect
  if (!visible || Capacitor.isNativePlatform()) {
    return null;
  }

  return (
    <div className="space-y-2.5 pt-2">
      <p className="text-xs font-bold uppercase tracking-wider text-vybhz-ink">
        Pay Using
      </p>
      <div className="space-y-2" role="radiogroup" aria-label="Payment method">
        {METHODS.map(({ id, label, Icon }) => {
          const selected = value === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl border text-left transition cursor-pointer ${
                selected
                  ? "border-vybhz-purple bg-vybhz-mist/80 text-vybhz-ink shadow-2xs"
                  : "border-vybhz-line bg-white hover:border-vybhz-purple/40 text-vybhz-slate"
              }`}
            >
              <span
                className={`h-4 w-4 rounded-full border flex items-center justify-center shrink-0 ${
                  selected
                    ? "border-vybhz-purple"
                    : "border-vybhz-slate/40"
                }`}
              >
                {selected && (
                  <span className="h-2 w-2 rounded-full bg-vybhz-purple" />
                )}
              </span>
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  selected ? "text-vybhz-purple" : "text-vybhz-slate"
                }`}
              />
              <span
                className={`text-xs sm:text-sm font-semibold ${
                  selected ? "text-vybhz-ink" : "text-vybhz-slate"
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
