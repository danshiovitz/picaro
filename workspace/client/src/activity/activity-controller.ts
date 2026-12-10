import type { ActivityNextActive } from "../types";

export function dirtyEntityIdsForResult(
  result: ActivityNextActive | null,
): string[] {
  if (!result) return [];
  switch (result.type) {
    case "encounter":
      return result.encounter.dirtyEntityIds ?? [];
    case "selection":
      return result.selection.dirtyEntityIds ?? [];
    case "notification":
      return result.notification.dirtyEntityIds ?? [];
  }
}

export interface ActivityControllerOptions {
  refresh(dirtyEntityIds: string[]): Promise<void>;
  showNext(result: ActivityNextActive | undefined): void;
  setBusy(busy: boolean): void;
  showError(message: string): void;
}

export function createActivityController(options: ActivityControllerOptions) {
  async function run(
    request: () => Promise<ActivityNextActive | null>,
    onComplete: (result: ActivityNextActive | null) => void = () => {},
    fallbackDirtyEntityIds: string[] = [],
  ) {
    options.setBusy(true);
    try {
      const result = await request();
      await options.refresh(
        result ? dirtyEntityIdsForResult(result) : fallbackDirtyEntityIds,
      );
      await onComplete(result);
      options.showNext(result ?? undefined);
    } catch (error) {
      console.error(error);
      options.showError(error instanceof Error ? error.message : String(error));
    } finally {
      options.setBusy(false);
    }
  }
  return { run };
}
