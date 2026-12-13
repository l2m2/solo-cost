import { create } from "zustand";
import { call } from "@/lib/ipc";
import type { ContractPayment, PaymentInput, ReceiptInput } from "@/types";
import { useFinancialStore } from "./financial";

interface S {
  byProject: Record<number, ContractPayment[]>;
  loadFor: (projectId: number) => Promise<void>;
  create: (projectId: number, input: PaymentInput) => Promise<void>;
  update: (id: number, input: PaymentInput, projectId: number) => Promise<void>;
  softDelete: (id: number, projectId: number) => Promise<void>;
  addReceipt: (paymentId: number, input: ReceiptInput, projectId: number) => Promise<void>;
  updateReceipt: (receiptId: number, input: ReceiptInput, projectId: number) => Promise<void>;
  deleteReceipt: (receiptId: number, projectId: number) => Promise<void>;
  settle: (id: number, projectId: number) => Promise<void>;
  unsettle: (id: number, projectId: number) => Promise<void>;
  reset: () => void;
}

export const usePaymentsStore = create<S>((set, get) => {
  // Every mutation changes collection figures, so reload the list and the financial summary.
  async function refreshAfter(projectId: number) {
    try {
      await get().loadFor(projectId);
    } finally {
      await useFinancialStore.getState().refresh(projectId);
    }
  }

  return {
    byProject: {},
    async loadFor(projectId) {
      const list = await call<ContractPayment[]>("list_payments", { projectId });
      set({ byProject: { ...get().byProject, [projectId]: list } });
    },
    async create(projectId, input) {
      await call<ContractPayment>("create_payment", { projectId, input });
      await refreshAfter(projectId);
    },
    async update(id, input, projectId) {
      await call<ContractPayment>("update_payment", { id, input });
      await refreshAfter(projectId);
    },
    async softDelete(id, projectId) {
      await call<void>("delete_payment", { id });
      await refreshAfter(projectId);
    },
    async addReceipt(paymentId, input, projectId) {
      await call<ContractPayment>("add_payment_receipt", { paymentId, input });
      await refreshAfter(projectId);
    },
    async updateReceipt(receiptId, input, projectId) {
      await call<ContractPayment>("update_payment_receipt", { id: receiptId, input });
      await refreshAfter(projectId);
    },
    async deleteReceipt(receiptId, projectId) {
      await call<ContractPayment>("delete_payment_receipt", { id: receiptId });
      await refreshAfter(projectId);
    },
    async settle(id, projectId) {
      await call<ContractPayment>("settle_payment", { id });
      await refreshAfter(projectId);
    },
    async unsettle(id, projectId) {
      await call<ContractPayment>("unsettle_payment", { id });
      await refreshAfter(projectId);
    },
    reset() {
      set({ byProject: {} });
    },
  };
});
