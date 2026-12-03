export function formatCurrency(amount: number): string {
  return `₱${Number(amount || 0).toLocaleString('en-US')}`;
}

export function getStatusTone(status: string): 'green' | 'amber' | 'red' | 'neutral' {
  const normalized = status.trim().toLowerCase();
  if (
    [
      'scheduled',
      'confirmed',
      'active',
      'available',
      'completed',
      'boarded',
      'paid',
      'issued',
      'loaded',
      'arrived',
      'claimed',
    ].includes(normalized)
  ) {
    return 'green';
  }
  if (
    [
      'delayed',
      'pending',
      'boarding',
      'in transit',
      'maintenance',
      'not boarded',
      'occupied',
      'on leave',
    ].includes(normalized)
  ) {
    return 'amber';
  }
  if (
    ['cancelled', 'failed', 'denied', 'closed', 'retired', 'refunded', 'void', 'inactive'].includes(
      normalized,
    )
  ) {
    return 'red';
  }
  return 'neutral';
}
