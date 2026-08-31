import { useEffect, useState } from 'react';
import { Table, Button, Badge, Group, TextInput, Select, Stack, Title, Text } from '@mantine/core';
import { useNavigate } from 'react-router-dom';
import { listInvoices } from '../api/invoiceApi';

const STATUS_COLORS = { draft: 'gray', finalised: 'blue', sent: 'green' };

export default function InvoiceListPage() {
  const [invoices, setInvoices] = useState([]);
  const [clientFilter, setClientFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    listInvoices({ clientName: clientFilter || undefined, status: statusFilter || undefined })
      .then(data => setInvoices(data.items || []));
  }, [clientFilter, statusFilter]);

  return (
    <Stack p="md">
      <Group justify="space-between">
        <Title order={2}>Invoices</Title>
        <Group>
          <Button variant="outline" onClick={() => window.open('/api/export/csv', '_blank')}>Export CSV</Button>
          <Button onClick={() => navigate('/invoices/new')}>New Invoice</Button>
        </Group>
      </Group>

      <Group>
        <TextInput placeholder="Filter by client" value={clientFilter} onChange={e => setClientFilter(e.target.value)} />
        <Select placeholder="Filter by status" data={['draft', 'finalised', 'sent']} value={statusFilter} onChange={setStatusFilter} clearable />
      </Group>

      {invoices.length === 0 ? (
        <Text c="dimmed">No invoices yet.</Text>
      ) : (
        <Table striped highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Invoice #</Table.Th>
              <Table.Th>Date</Table.Th>
              <Table.Th>Client</Table.Th>
              <Table.Th>Status</Table.Th>
              <Table.Th>Total</Table.Th>
              <Table.Th></Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {invoices.map(inv => (
              <Table.Tr key={inv.invoiceId}>
                <Table.Td>{inv.number || '—'}</Table.Td>
                <Table.Td>{inv.invoiceDate}</Table.Td>
                <Table.Td>{inv.clientName}</Table.Td>
                <Table.Td><Badge color={STATUS_COLORS[inv.status] || 'gray'}>{inv.status}</Badge></Table.Td>
                <Table.Td>{inv.currency} {inv.total}</Table.Td>
                <Table.Td>
                  <Button size="xs" variant="subtle" onClick={() => navigate(`/invoices/${inv.invoiceId}`)}>View</Button>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
    </Stack>
  );
}
