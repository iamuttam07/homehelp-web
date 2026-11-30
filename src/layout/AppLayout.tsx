import {
  AppShell,
  Avatar,
  Burger,
  Button,
  Center,
  Container,
  Group,
  Loader,
  Menu,
  NavLink as MantineNavLink,
  Stack,
  Text,
  UnstyledButton,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { IconHome2, IconLogout, IconUser } from '@tabler/icons-react'
import { Suspense } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'

import { NotificationBell } from '../notifications/NotificationBell'
import { useSession } from '../session/useSession'
import { PageErrorBoundary } from './PageErrorBoundary'
import { navItemsFor, ROLE_LABELS } from './navigation'

/** Header with role-based links, a user menu, and a burger menu on small screens. */
export function AppLayout() {
  const { user, logOut: endSession } = useSession()
  const navigate = useNavigate()
  const location = useLocation()
  const [opened, { toggle, close }] = useDisclosure(false)
  const items = navItemsFor(user?.role ?? null)

  const logOut = async () => {
    close()
    // The session remembers this was a deliberate logout, so a guarded page sends the
    // user home (not to the login page) whatever order these finish in.
    await endSession()
    await navigate('/')
  }

  return (
    <AppShell
      header={{ height: 60 }}
      navbar={{ width: 260, breakpoint: 'sm', collapsed: { mobile: !opened, desktop: true } }}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Group gap="lg" wrap="nowrap">
            <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" aria-label="Menu" />
            <UnstyledButton component={Link} to="/" aria-label="HomeHelp home">
              <Group gap={6} wrap="nowrap">
                <IconHome2 size={24} color="var(--mantine-primary-color-filled)" />
                <Text fw={700} size="lg">
                  HomeHelp
                </Text>
              </Group>
            </UnstyledButton>
            <Group gap={4} visibleFrom="sm" component="nav" aria-label="Main">
              {items.map((item) => (
                <Button
                  key={item.to}
                  component={NavLink}
                  to={item.to}
                  variant="subtle"
                  size="sm"
                  className="nav-link"
                >
                  {item.label}
                </Button>
              ))}
            </Group>
          </Group>

          {user ? (
            <Group gap="xs" wrap="nowrap">
              <NotificationBell />
              <Menu position="bottom-end" width={220}>
                <Menu.Target>
                  <UnstyledButton aria-label="Account menu">
                    <Avatar color="initials" name={user.fullName} radius="xl" size="md" />
                  </UnstyledButton>
                </Menu.Target>
                <Menu.Dropdown>
                  <Menu.Label>
                    {user.fullName} · {ROLE_LABELS[user.role]}
                  </Menu.Label>
                  <Menu.Item component={Link} to="/account" leftSection={<IconUser size={16} />}>
                    Account
                  </Menu.Item>
                  <Menu.Item onClick={logOut} leftSection={<IconLogout size={16} />}>
                    Log out
                  </Menu.Item>
                </Menu.Dropdown>
              </Menu>
            </Group>
          ) : (
            <Group gap="xs" wrap="nowrap" visibleFrom="sm">
              <Button component={Link} to="/login" variant="default">
                Log in
              </Button>
              <Button component={Link} to="/register">
                Sign up
              </Button>
            </Group>
          )}
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="md" aria-label="Mobile menu">
        <Stack gap={4}>
          {items.map((item) => (
            <MantineNavLink
              key={item.to}
              component={NavLink}
              to={item.to}
              label={item.label}
              onClick={close}
            />
          ))}
          {!user && (
            <>
              <MantineNavLink component={NavLink} to="/login" label="Log in" onClick={close} />
              <MantineNavLink component={NavLink} to="/register" label="Sign up" onClick={close} />
            </>
          )}
        </Stack>
      </AppShell.Navbar>

      <AppShell.Main>
        <Container size="lg">
          <PageErrorBoundary key={location.pathname}>
            <Suspense
              fallback={
                <Center py="xl">
                  <Loader aria-label="Loading page" />
                </Center>
              }
            >
              <Outlet />
            </Suspense>
          </PageErrorBoundary>
        </Container>
      </AppShell.Main>
    </AppShell>
  )
}
