"use client";

/*
 * File Overview:
 * Use Case: Plan upgrade modal shell with pricing content show karta hai.
 * Project Role: Insufficient credits / upsell scenarios me conversion prompt deta hai.
 * Trigger: Credit-gated actions par modal open hone par.
 * File Path: components/UpgradeModal.jsx
 */
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import PricingSection from "./PricingSection";
import { AlertCircle } from "lucide-react";

export default function UpgradeModal({ open, onOpenChange, reason }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-amber-200/10 min-w-[70vw] max-h-[90vh] overflow-y-scroll">
        <DialogHeader>
          <div className="flex items-start gap-2 mb-2">
            <AlertCircle className="text-amber-400 ml-2 mt-1" />
            <div>
              <DialogTitle className="font-serif text-2xl">
                Your credits & plans
              </DialogTitle>
              {reason && (
                <DialogDescription className="text-amber-400 mt-1">
                  {reason}
                </DialogDescription>
              )}
            </div>
          </div>
        </DialogHeader>

        {/* PricingSection or any children slot in here */}
        <div className="px-2 pb-6">
          <PricingSection />
        </div>
      </DialogContent>
    </Dialog>
  );
}
