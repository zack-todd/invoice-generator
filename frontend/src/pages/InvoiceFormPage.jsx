import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Stack, Title, Button, Group, TextInput, Select, Switch,
  NumberInput, Textarea, ActionIcon, Text, Paper, Divider
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { createInvoice, updateInvoice, getInvoice, saveDraft, updateDraft, getUploadUrl } from '../api/invoiceApi';

const EMPTY_LINE_ITEM = () => ({ description: '', quantity: 1, unit_price: 0 });
const EMPTY_EXPENSE = () => ({ date: '', category: 'Travel', description: '', amount: 0, currency: 'GBP' });

export default function InvoiceFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [draftId, setDraftId] = useState(id || null);
  const [receipts, setReceipts] = useState([]);
  const autosaveRef = useRef(null);

  const form = useForm({
    initialValues: {
      client_name: '', client_email: '', client_address: '',
      currency: 'GBP', vat_enabled: true, notes: '',
      invoice_date: new Date().toISOString().slice(0, 10),
      line_items: [EMPTY_LINE_ITEM()],
      expenses: [],
    },
  });

  useEffect(() => {
    if (id) {
      getInvoice(id).then(data => {
        form.setValues({
          client_name: data.clientName || '',
          client_email: data.clientEmail || '',
          client_address: data.clientAddress || '',
          currency: data.currency || 'GBP',
          vat_enabled: data.vatEnabled ?? true,
          notes: data.notes || '',
          invoice_date: data.invoiceDate || new Date().toISOString().slice(0, 10),
          line_items: data.lineItems?.length ? data.lineItems : [EMPTY_LINE_ITEM()],
          expenses: data.expenses || [],
        });
        setReceipts(data.receiptKeys || []);
      });
    }
  }, [id]);

  // Autosave draft every 30s
  useEffect(() => {
    autosaveRef.current = setInterval(async () => {
      try {
        const values = { ...form.values, receipt_keys: receipts };
        if (draftId) {
          await updateDraft(draftId, values);
        } else {
          const res = await saveDraft(values);
          setDraftId(res.invoiceId);
        }
        notifications.show({ message: 'Draft saved', color: 'teal', autoClose: 1500 });
      } catch (_) {}
    }, 30000);
    return () => clearInterval(autosaveRef.current);
  }, [form.values, draftId, receipts]);

  async function handleReceiptUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    const { url, fields, key } = await getUploadUrl(file.type);
    const fd = new FormData();
    Object.entries(fields).forEach(([k, v]) => fd.append(k, v));
    fd.append('file', file);
    await fetch(url, { method: 'POST', body: fd });
    setReceipts(prev => [...prev, key]);
    notifications.show({ message: 'Receipt uploaded', color: 'teal' });
  }

  async function handleSaveDraft() {
    setLoading(true);
    try {
      const values = { ...form.values, receipt_keys: receipts };
      if (draftId) {
        await updateDraft(draftId, values);
      } else {
        const res = await saveDraft(values);
        setDraftId(res.invoiceId);
      }
      notifications.show({ message: 'Draft saved', color: 'teal' });
    } finally {
      setLoading(false);
    }
  }

  async function handleGenerate() {
    setLoading(true);
    try {
      const values = { ...form.values, receipt_keys: receipts };
      let res;
      if (id && form.values.status !== 'draft') {
        res = await updateInvoice(id, values);
      } else {
        res = await createInvoice(values);
      }
      notifications.show({ message: `Invoice ${res.number} generated`, color: 'green' });
      navigate(`/invoices/${res.invoiceId}`);
    } finally {
      setLoading(false);
    }
  }

  const subtotal = form.values.line_items.reduce((s, i) => s + (i.quantity || 0) * (i.unit_price || 0), 0);
  const vat = form.values.vat_enabled ? subtotal * 0.2 : 0;
  const total = subtotal + vat;

  return (
    <Stack p="md" maw={900} mx="auto">
      <Title order={2}>{id ? 'Edit Invoice' : 'New Invoice'}</Title>

      <Paper p="md" withBorder>
        <Title order={4} mb="sm">Client Details</Title>
        <Group grow>
          <TextInput label="Client Name" required {...form.getInputProps('client_name')} />
          <TextInput label="Client Email" required {...form.getInputProps('client_email')} />
        </Group>
        <TextInput label="Client Address" mt="sm" {...form.getInputProps('client_address')} />
        <Group mt="sm">
          <Select label="Currency" data={['GBP', 'USD', 'EUR']} {...form.getInputProps('currency')} />
          <Switch label="VAT (20%)" mt="xl" {...form.getInputProps('vat_enabled', { type: 'checkbox' })} />
          <TextInput label="Invoice Date" type="date" {...form.getInputProps('invoice_date')} />
        </Group>
      </Paper>

      <Paper p="md" withBorder>
        <Title order={4} mb="sm">Line Items</Title>
        {form.values.line_items.map((_, i) => (
          <Group key={i} mb="xs" align="flex-end">
            <TextInput label={i === 0 ? 'Description' : ''} style={{ flex: 3 }} {...form.getInputProps(`line_items.${i}.description`)} />
            <NumberInput label={i === 0 ? 'Qty' : ''} style={{ flex: 1 }} min={1} {...form.getInputProps(`line_items.${i}.quantity`)} />
            <NumberInput label={i === 0 ? 'Unit Price' : ''} style={{ flex: 1 }} min={0} decimalScale={2} {...form.getInputProps(`line_items.${i}.unit_price`)} />
            <Text style={{ flex: 1 }} pt={i === 0 ? 24 : 0}>
              {((form.values.line_items[i].quantity || 0) * (form.values.line_items[i].unit_price || 0)).toFixed(2)}
            </Text>
            <ActionIcon color="red" variant="subtle" onClick={() => form.removeListItem('line_items', i)}>✕</ActionIcon>
          </Group>
        ))}
        <Button variant="subtle" size="xs" onClick={() => form.insertListItem('line_items', EMPTY_LINE_ITEM())}>+ Add Line Item</Button>
        <Divider my="sm" />
        <Stack align="flex-end" gap={4}>
          <Text>Subtotal: {form.values.currency} {subtotal.toFixed(2)}</Text>
          {form.values.vat_enabled && <Text>VAT (20%): {form.values.currency} {vat.toFixed(2)}</Text>}
          <Text fw="bold" size="lg">Total: {form.values.currency} {total.toFixed(2)}</Text>
        </Stack>
      </Paper>

      <Paper p="md" withBorder>
        <Title order={4} mb="sm">Expenses</Title>
        {form.values.expenses.map((_, i) => (
          <Group key={i} mb="xs" align="flex-end">
            <TextInput label={i === 0 ? 'Date' : ''} type="date" style={{ flex: 1 }} {...form.getInputProps(`expenses.${i}.date`)} />
            <Select label={i === 0 ? 'Category' : ''} style={{ flex: 1 }} data={['Travel', 'Meals', 'Accommodation', 'Other']} {...form.getInputProps(`expenses.${i}.category`)} />
            <TextInput label={i === 0 ? 'Description' : ''} style={{ flex: 2 }} {...form.getInputProps(`expenses.${i}.description`)} />
            <NumberInput label={i === 0 ? 'Amount' : ''} style={{ flex: 1 }} min={0} decimalScale={2} {...form.getInputProps(`expenses.${i}.amount`)} />
            <Select label={i === 0 ? 'Currency' : ''} style={{ flex: 1 }} data={['GBP', 'USD', 'EUR']} {...form.getInputProps(`expenses.${i}.currency`)} />
            <ActionIcon color="red" variant="subtle" onClick={() => form.removeListItem('expenses', i)}>✕</ActionIcon>
          </Group>
        ))}
        <Button variant="subtle" size="xs" onClick={() => form.insertListItem('expenses', EMPTY_EXPENSE())}>+ Add Expense</Button>
      </Paper>

      <Paper p="md" withBorder>
        <Title order={4} mb="sm">Receipts</Title>
        <input type="file" accept="image/jpeg,image/png,application/pdf" onChange={handleReceiptUpload} />
        {receipts.map((r, i) => <Text key={i} size="sm" c="dimmed">{r}</Text>)}
      </Paper>

      <Textarea label="Notes" {...form.getInputProps('notes')} />

      <Group justify="flex-end">
        <Button variant="outline" onClick={handleSaveDraft} loading={loading}>Save Draft</Button>
        <Button onClick={handleGenerate} loading={loading}>Generate Invoice</Button>
      </Group>
    </Stack>
  );
}
