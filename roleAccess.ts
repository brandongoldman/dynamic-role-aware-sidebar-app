import { createClient } from 'contentful-management';

export type ResolvedRole = {
  id: string;
  name: string;
  description?: string;
};

type AssignedRole = {
  name: string;
  description?: string;
};

type RoleRecord = {
  id: string;
  name: string;
  description?: string;
};

type RoleResolution = {
  assignedRoles: AssignedRole[];
  resolvedRoles: ResolvedRole[];
  unresolvedRoleNames: string[];
  resolutionError?: string;
};

export function parseAllowedRoleIds(rawAllowedRoleIds?: string): string[] {
  return (rawAllowedRoleIds ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

export function hasAnyAllowedRole(
  resolvedRoles: ResolvedRole[],
  allowedRoleIds: string[]
): boolean {
  const allowedSet = new Set(allowedRoleIds);
  return resolvedRoles.some((role) => allowedSet.has(role.id));
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;

  try {
    return JSON.stringify(error);
  } catch {
    return 'Unknown error';
  }
}

export function getAllowedRoleNamesFromMappings(
  allowedRoleIds: string[],
  roleMappings: RoleRecord[]
): string[] {
  const allowedSet = new Set(allowedRoleIds);
  return roleMappings
    .filter((role) => allowedSet.has(role.id))
    .map((role) => role.name);
}

export function hasAnyAllowedRoleName(
  assignedRoles: AssignedRole[],
  allowedRoleNames: string[]
): boolean {
  const assignedNames = new Set(assignedRoles.map((role) => role.name));
  return allowedRoleNames.some((name) => assignedNames.has(name));
}

export async function resolveCurrentUserRoles(sdk: any): Promise<RoleResolution> {
  const assignedRoles: AssignedRole[] = sdk.user?.spaceMembership?.roles ?? [];
  const assignedRoleNames = assignedRoles.map((role) => role.name).filter(Boolean);

  const cma = createClient(
    { apiAdapter: sdk.cmaAdapter as any },
    {
      type: 'plain',
      defaults: {
        spaceId: sdk.ids.space
      },
    }
  );

  try {
    const roleCollection = await cma.role.getMany({});
    const resolvedRoles = roleCollection.items
      .filter((role: any) => assignedRoleNames.includes(role.name))
      .map(
        (role: any): ResolvedRole => ({
          id: role.sys.id,
          name: role.name,
          description: role.description,
        })
      );

    const resolvedRoleNames = new Set(resolvedRoles.map((role) => role.name));
    const unresolvedRoleNames = assignedRoleNames.filter(
      (name) => !resolvedRoleNames.has(name)
    );

    return {
      assignedRoles,
      resolvedRoles,
      unresolvedRoleNames,
    };
  } catch (error) {
    return {
      assignedRoles,
      resolvedRoles: [],
      unresolvedRoleNames: assignedRoleNames,
      resolutionError: getErrorMessage(error),
    };
  }
}
