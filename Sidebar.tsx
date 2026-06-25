import React, { useEffect, useState } from 'react';
import { Note, Paragraph, List, ListItem, Spinner } from '@contentful/f36-components';
import { SidebarAppSDK } from '@contentful/app-sdk';
import { useSDK } from '@contentful/react-apps-toolkit';
import {
  hasAnyAllowedRole,
  hasAnyAllowedRoleName,
  parseAllowedRoleIds,
  resolveCurrentUserRoles,
  getAllowedRoleNamesFromMappings,
  type ResolvedRole,
} from '../utils/roleAccess';

type RoleMapping = {
  id: string;
  name: string;
  description?: string;
};

type LoadState =
  | { status: 'loading' }
  | { status: 'hidden' }
  | {
      status: 'visible';
      allowedRoleIds: string[];
      resolvedRoles: ResolvedRole[];
      matchedBy: 'id' | 'name-fallback';
      resolutionError?: string;
    }
  | { status: 'error'; message: string };

export default function Sidebar() {
  const sdk = useSDK<SidebarAppSDK>();
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  useEffect(() => {
    let mounted = true;

    async function load() {
      const rawAllowedRoleIds = sdk.parameters.installation?.allowedRoleIds as
        | string
        | undefined;
      const allowedRoleIds = parseAllowedRoleIds(rawAllowedRoleIds);
      const roleMappings = (sdk.parameters.installation?.roleMappings ??
        []) as RoleMapping[];

      if (allowedRoleIds.length === 0) {
        if (mounted) {
          setState({
            status: 'error',
            message:
              'No allowed role IDs are configured for this app. Open the app configuration screen and save one or more role IDs.',
          });
        }
        return;
      }

      const resolution = await resolveCurrentUserRoles(sdk);

      const matchedById = hasAnyAllowedRole(
        resolution.resolvedRoles,
        allowedRoleIds
      );

      if (matchedById) {
        if (mounted) {
          setState({
            status: 'visible',
            allowedRoleIds,
            resolvedRoles: resolution.resolvedRoles,
            matchedBy: 'id',
            resolutionError: resolution.resolutionError,
          });
        }
        return;
      }

      const allowedRoleNames = getAllowedRoleNamesFromMappings(
        allowedRoleIds,
        roleMappings
      );

      const matchedByNameFallback = hasAnyAllowedRoleName(
        resolution.assignedRoles,
        allowedRoleNames
      );

      if (matchedByNameFallback) {
        if (mounted) {
          setState({
            status: 'visible',
            allowedRoleIds,
            resolvedRoles: resolution.resolvedRoles,
            matchedBy: 'name-fallback',
            resolutionError: resolution.resolutionError,
          });
        }
        return;
      }

      if (mounted) {
        setState({ status: 'hidden' });
      }
    }

    load();
    sdk.window.startAutoResizer();

    return () => {
      mounted = false;
      sdk.window.stopAutoResizer();
    };
  }, [sdk]);

  if (state.status === 'loading') {
    return (
      <div style={{ padding: '12px' }}>
        <Spinner />
        <Paragraph style={{ marginTop: '8px' }}>Checking role access...</Paragraph>
      </div>
    );
  }

  if (state.status === 'hidden') {
    return null;
  }

  if (state.status === 'error') {
    return (
      <div style={{ padding: '12px' }}>
        <Note variant="warning" title="Role access configuration issue">
          <Paragraph>{state.message}</Paragraph>
        </Note>
      </div>
    );
  }

  const shouldShowResolutionWarning =
    !!state.resolutionError &&
    !state.resolutionError.includes('"code":"NotFound"') &&
    !state.resolutionError.includes('The resource could not be found.');

  return (
    <div style={{ padding: '12px' }}>
      <Note variant="positive" title="Role access granted">
        <Paragraph>
          This app is visible because the current user matched an allowed role.
        </Paragraph>
        <Paragraph>
          Match mode:{' '}
          <strong>
            {state.matchedBy === 'id' ? 'Role ID' : 'Saved role-name fallback'}
          </strong>
        </Paragraph>
      </Note>

      {shouldShowResolutionWarning && (
        <div style={{ marginTop: '12px' }}>
          <Note variant="warning" title="Runtime role lookup warning">
            <Paragraph>
              Full role resolution via CMA failed, so the app used the saved
              role-name fallback.
            </Paragraph>
            <Paragraph>Details: {state.resolutionError}</Paragraph>
          </Note>
        </div>
      )}

      <div style={{ marginTop: '16px' }}>
        <Paragraph>
          <strong>Configured role IDs</strong>
        </Paragraph>
        <List>
          {state.allowedRoleIds.map((roleId) => (
            <ListItem key={roleId}>{roleId}</ListItem>
          ))}
        </List>
      </div>

      {state.resolvedRoles.length > 0 && (
        <div style={{ marginTop: '16px' }}>
          <Paragraph>
            <strong>Resolved current user roles</strong>
          </Paragraph>
          <List>
            {state.resolvedRoles.map((role) => (
              <ListItem key={role.id}>
                {role.name} ({role.id})
              </ListItem>
            ))}
          </List>
        </div>
      )}
    </div>
  );
}
