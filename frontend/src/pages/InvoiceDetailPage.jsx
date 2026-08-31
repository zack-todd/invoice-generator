import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Stack, Title, Group, Button, Text, Badge, Modal, TextInput, Textarea, Paper } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { getInvoice, sendInvoice } from '../api/invoiceApi';

const STATUS_COLORS = { draft: 'gray', finalised: 'blue', sent: 'green' };

export default function InvoiceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [invoice, setInvoice] = useState(null);
  const [sendOpen, setSendOpen] = useState(false);
  const [sendTo, setSendTo] = useState('');
  const [sendMsg, setSendMsg] = useState('Please find your invoice attached.');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    getInvoice(id).then(data => {
      setInvoice(data);
      setSendTo(data.clientEmail || '');
    });
  }, [id]);

  async function handleSend() {
    setSending(true);
    try {
      await sendInvoice(id, { to: sendTo, message: sendMsg });
      notifications.show({ message: 'Invoice sent!', color: 'green' });
      setSendOpen(false);
      getInvoice(id).then(setInvoice);
    } finally {
      setSending(false);
    }
  }

  if (!invoice) return <Text p="md">Loading...</Text>;

  return (
    <Stack p="md" maw={800} mx="auto">
      <Group justify="space-between">
        <Title order={2}>{invoice.number || 'Draft'}</Title>
        <Badge size="lg" color={STATUS_COLORS[invoice.status] || 'gray'}>{invoice.status}</Badge>
      </Group>

      <Paper p="md" withBorder>
        <Group>
          <Stack gap={2} style={{ flex: 1 }}>
            <Text fw="bold">Client</Text>
            <Text>{invoice.clientName}</Text>
            <Text size="sm" c="dimmed">{invoice.clientEmail}</Text>
            <Text size="sm" c="dimmed">{invoice.clientAddress}</Text>
          </Stack>
          <Stack gap={2} align="flex-end">
            <Text size="sm">Date: {invoice.invoiceDate}</Text>
            <Text size="sm">Due: {invoice.dueDate}</Text>
            <Text fw="bold" size="lg">{invoice.currency} {invoice.total}</Text>
          </Stack>
        </Group>
      </Paper>

      {invoice.pdfUrl && (
        <Paper p="md" withBorder>
          <Title order={4} mb="sm">PDF</Title>
          <Button component="a" href={invoice.pdfUrl} target="_blank" variant="outline">
            Open PDF
          </Button>
        </Paper>
      )}

      <Group>
        <Button variant="outline" onClick={() => navigate(`/invoices/${id}/edit`)}>Edit</Button>
        <Button onClick={() => setSendOpen(true)} disabled={invoice.status === 'sent'}>
          {invoice.status === 'sent' ? 'Already Sent' : 'Send to Client'}
        </Button>
        <Button variant="subtle" onClick={() => navigate('/invoices')}>Back</Button>
      </Group>

      <Modal opened={sendOpen} onClose={() => setSendOpen(false)} title="Send Invoice">
        <Stack>
          <TextInput label="To" value={sendTo} onChange={e => setSendTo(e.target.value)} />
          <Textarea label="Message" value={sendMsg} onChange={e => setSendMsg(e.target.value)} rows={4} />
          <Button onClick={handleSend} loading={sending}>Send</Button>
        </Stack>
      </Modal>
    </Stack>
  );
}
