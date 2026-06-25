import React, { useEffect, useState } from 'react';
import {
  Checkbox,
  Form,
  Heading,
  Note,
  Paragraph,
  Stack,
  Table,
} from '@contentful/f36-components';
import { useSDK } from '@contentful/react-apps-toolkit';
import { createClient } from 'contentful-management';

type RoleRecord = {
  id: string;
  name: string;
  description?: string;
};

export default function ConfigScreen() {
  const sdk = useSDK<any>();
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);
  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    sdk.app.onConfigure(async () => {
      const currentState = await sdk.app.getCurrentState();

      const parameters = {
        allowedRoleIds: selectedRoleIds.join(','),
        roleMappings: roles,
      };

      return currentState
        ? { parameters, targetState: currentState }
        : { parameters };
    });

    sdk.app.setReady();
  }, [sdk, selectedRoleIds, roles]);

  useEffect(() => {
    let mounted = true;

    async function load() {
      try {
        const existingParameters = await sdk.app.getParameters();
        const existingSelectedRoleIds = (existingParameters?.allowedRoleIds ?? '')
          .split(',')
          .map((item: string) => item.trim())
          .filter(Boolean);

        if (mounted) {
          setSelectedRoleIds(existingSelectedRoleIds);
        }

        const cma = createClient(
          { apiAdapter: sdk.cmaAdapter as any },
          {
            type: 'plain',
            defaults: {
              spaceId: sdk.ids.space,
            },
          }
        );

        const response = await cma.role.getMany({});
        const nextRoles = response.items.map((role: any) => ({
          id: role.sys.id,
          name: role.name,
          description: role.description,
        }));

        if (mounted) {
          setRoles(nextRoles);
        }
      } catch (error) {
        if (mounted) {
          sdk.notifier.error(
            error instanceof Error
              ? error.message
              : 'Unable to load roles for configuration.'
          );
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    }

    load();

    return () => {
      mounted = false;
    };
  }, [sdk]);

  function toggleRole(roleId: string) {
    setSelectedRoleIds((current) =>
      current.includes(roleId)
        ? current.filter((id) => id !== roleId)
        : [...current, roleId]
    );
  }

  return (
    <Form>
      <div style={{ width: '80%', margin: '0 auto', paddingBottom: '24px' }}>
        <Stack flexDirection="column" spacing="spacingL">
          <div>
            <Heading>Role ID sidebar access</Heading>
            <Paragraph>
              Select the roles that should be allowed to see the sidebar app.
            </Paragraph>
            <Paragraph>
              The app stores the selected role IDs and matching role-name mappings
              for runtime fallback.
            </Paragraph>
          </div>

          <Note variant="primary" title="How to use this screen">
            <Paragraph>
              Check the roles you want this app to appear for, then save the app
              configuration.
            </Paragraph>
            <Paragraph>
              After saving, add the app to a content type sidebar and open an entry
              to test it.
            </Paragraph>
          </Note>

          <div>
            <Paragraph>
              <strong>Selected roles:</strong> {selectedRoleIds.length}
            </Paragraph>
          </div>

          <div>
            <Heading as="h2">Available roles in this space</Heading>

            {isLoading ? (
              <Paragraph>Loading roles...</Paragraph>
            ) : roles.length === 0 ? (
              <Paragraph>No roles were returned for this space.</Paragraph>
            ) : (
              <Table>
                <Table.Head>
                  <Table.Row>
                    <Table.Cell>Select</Table.Cell>
                    <Table.Cell>Name</Table.Cell>
                    <Table.Cell>Role ID</Table.Cell>
                    <Table.Cell>Description</Table.Cell>
                  </Table.Row>
                </Table.Head>
                <Table.Body>
                  {roles.map((role) => {
                    const isChecked = selectedRoleIds.includes(role.id);

                    return (
                      <Table.Row key={role.id}>
                        <Table.Cell>
                          <Checkbox
                            isChecked={isChecked}
                            onChange={() => toggleRole(role.id)}
                            aria-label={`Select role ${role.name}`}
                          />
                        </Table.Cell>
                        <Table.Cell>{role.name}</Table.Cell>
                        <Table.Cell>
                          <code>{role.id}</code>
                        </Table.Cell>
                        <Table.Cell>{role.description || '-'}</Table.Cell>
                      </Table.Row>
                    );
                  })}
                </Table.Body>
              </Table>
            )}
          </div>
        </Stack>
      </div>
    </Form>
  );
}
