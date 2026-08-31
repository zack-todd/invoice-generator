import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { AppShell, Group, Button, Text } from '@mantine/core';
import { useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import InvoiceListPage from './pages/InvoiceListPage';
import InvoiceFormPage from './pages/InvoiceFormPage';
import InvoiceDetailPage from './pages/InvoiceDetailPage';

function ProtectedRoute({ children }) {
  const { userId } = useAuth();
  if (!userId) return <Navigate to="/login" replace />;
  return children;
}

function NavBar() {
  const { userId, logout } = useAuth();
  const navigate = useNavigate();
  if (!userId) return null;
  return (
    <AppShell.Header p="sm">
      <Group justify="space-between">
        <Text fw="bold" style={{ cursor: 'pointer' }} onClick={() => navigate('/invoices')}>
          Invoice Generator
        </Text>
        <Group>
          <Text size="sm" c="dimmed">{userId}</Text>
          <Button size="xs" variant="subtle" onClick={logout}>Logout</Button>
        </Group>
      </Group>
    </AppShell.Header>
  );
}

export default function App() {
  const { userId } = useAuth();
  return (
    <AppShell header={userId ? { height: 50 } : undefined}>
      <NavBar />
      <AppShell.Main>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/invoices" element={<ProtectedRoute><InvoiceListPage /></ProtectedRoute>} />
          <Route path="/invoices/new" element={<ProtectedRoute><InvoiceFormPage /></ProtectedRoute>} />
          <Route path="/invoices/:id" element={<ProtectedRoute><InvoiceDetailPage /></ProtectedRoute>} />
          <Route path="/invoices/:id/edit" element={<ProtectedRoute><InvoiceFormPage /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to={userId ? "/invoices" : "/login"} replace />} />
        </Routes>
      </AppShell.Main>
    </AppShell>
  );
}
