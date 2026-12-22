export interface VesselDeletionSteps {
  /** Crew account ids to remove, or null when they cannot be read. */
  crewIds(): Promise<string[] | null>;
  /** Stored file paths belonging to the vessel, or null when they cannot be read. */
  filePaths(): Promise<string[] | null>;
  /** Removes every vessel record in one all-or-nothing step. */
  deleteData(): Promise<boolean>;
  removeFiles(paths: string[]): Promise<boolean>;
  deleteAccount(id: string): Promise<boolean>;
}

/**
 * Permanently deletes a vessel. Nothing is removed unless the vessel's records go first,
 * so a failed deletion leaves the vessel fully intact instead of half-deleted.
 */
export async function deleteVessel(steps: VesselDeletionSteps): Promise<'ok' | 'failed' | 'incomplete'> {
  const ids = await steps.crewIds();
  const paths = await steps.filePaths();
  if (!ids || !paths) return 'failed';
  if (!(await steps.deleteData())) return 'failed';
  let clean = true;
  for (let i = 0; i < paths.length; i += 100) clean = (await steps.removeFiles(paths.slice(i, i + 100))) && clean;
  for (const id of ids) clean = (await steps.deleteAccount(id)) && clean;
  return clean ? 'ok' : 'incomplete';
}
