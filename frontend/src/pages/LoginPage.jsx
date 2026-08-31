import { Select, Button, Title, Paper, Center, Stack } from '@mantine/core';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login, users } = useAuth();
  const [selected, setSelected] = useState(users[0]);
  const navigate = useNavigate();

  function handleLogin() {
    login(selected);
    navigate('/invoices');
  }

  return (
    <Center h="100vh">
      <Paper shadow="md" p="xl" w={320}>
        <Stack>
          <Title order={2} ta="center">Invoice Generator</Title>
          <Select
            label="Select User"
            data={users}
            value={selected}
            onChange={setSelected}
          />
          <Button onClick={handleLogin} fullWidth>
            Login
          </Button>
        </Stack>
      </Paper>
    </Center>
  );
}
