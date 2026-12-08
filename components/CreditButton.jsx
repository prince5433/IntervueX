"use client";

/*
 * File Overview:
 * Use Case: Credits/Earned indicator button with upgrade/dashboard routing behavior.
 * Project Role: Credit awareness + monetization CTA surface provide karta hai.
 * Trigger: Header me signed-in state par render.
 * File Path: components/CreditButton.jsx
 */
import { useState } from "react";
import { Coins } from "lucide-react";
import UpgradeModal from "./UpgradeModal";
import { Button } from "./ui/button";
import { useBilling } from "./BillingProvider";

export default function CreditButton({ role, credits }) {
  const [open, setOpen] = useState(false);
  const billing = useBilling();
  const balance = billing?.error ? "Unavailable" : billing?.loading ? "…" :
    (role === "INTERVIEWER" ? billing?.earnedCredits : billing?.credits) ?? credits;

  const handleClick = () => {
    if (role === "INTERVIEWER") {
      window.location.href = "/dashboard";
    } else {
      setOpen(true);
    }
  };
  return (
    <>
      <Button
        variant="outline"
        className="border-amber-400/20 text-amber-400 cursor-pointer"
        onClick={handleClick}
      >
        <Coins size={14} />
        <span className=" opacity-70">
          {balance} {role === "INTERVIEWER" ? "Earned" : "Credits"}
        </span>
      </Button>

      <UpgradeModal open={open} onOpenChange={setOpen} />
    </>
  );
}
