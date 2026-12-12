export const staffRoles = ['manager', 'admin'] as const;

export class OfficeError extends Error {
  constructor(
    message: string,
    readonly reload = false,
    readonly field?: string
  ) {
    super(message);
  }
}

export type OfficeCommandResult = {
  id: number;
  nextContactAt?: string | null;
  path?: string;
  replayed?: boolean;
  ownRoleChanged?: boolean;
  affectedAssignments?: number;
};
