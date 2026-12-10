import type { QualityState } from "../core/quality/model";
import type { QualityRepository } from "../infrastructure/storage/qualityRepository";
export interface QualityAccess {
  state: QualityState | null;
  error: string;
  repository: QualityRepository;
  busy: boolean;
  run: (task: () => Promise<QualityState>) => Promise<void>;
  editingChanged: (editing: boolean) => void;
}
