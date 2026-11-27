import type {
  AppData,
  InventoryItem,
  MovementPayload,
  MovementResponse,
  OutputRecord,
  PrintCheckSession,
  ViewKey,
} from "../_lib/types";

export type ToastTone = "success" | "error" | "info";

export interface SharedViewProps {
  data: AppData;
  recorder: string;
  setRecorder: (name: string) => void;
  submitMovement: (payload: MovementPayload) => Promise<MovementResponse>;
  refresh: (showLoading?: boolean) => Promise<void>;
  refreshing: boolean;
  onNavigate: (view: ViewKey) => void;
  onSelectItem: (item: InventoryItem) => void;
  onPrintSession: (session: PrintCheckSession) => void;
  onPrintTicket: (output: OutputRecord) => void;
  onToast: (message: string, tone?: ToastTone) => void;
  onOpenSetup: () => void;
  prefill: { view: ViewKey; code: string; nonce: number } | null;
}
