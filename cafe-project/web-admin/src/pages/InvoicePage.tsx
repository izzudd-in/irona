import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import * as XLSX from 'xlsx';

type OrderRow = {
  id: string;
  invoice_no: string;
  type: 'online' | 'offline';
  customer_name: string | null;
  status: string;
  total: number;
  created_at: string;
  payments: { method: string; status: string }[];
  order_items: { qty: number; price_at_order: number; menu_items: { name: string } | null }[];
};

function toExcelRows(orders: OrderRow[]) {
  const rows: Record<string, string | number>[] = [];
  orders.forEach((order) => {
    const payment = order.payments?.[0];
    const items = order.order_items || [];

    if (items.length === 0) {
      // Order with no items (edge case) — still include it
      rows.push({
        Tanggal: new Date(order.created_at).toLocaleString('id-ID'),
        'No. Invoice': order.invoice_no,
        Pembeli: order.customer_name || '-',
        Item: '-',
        Qty: 0,
        'Harga Satuan': 0,
        Subtotal: 0,
        'Total Invoice': order.total ?? 0,
        'Metode Bayar': payment?.method || '-',
        Status: order.status,
      });
    } else {
      items.forEach((item) => {
        rows.push({
          Tanggal: new Date(order.created_at).toLocaleString('id-ID'),
          'No. Invoice': order.invoice_no,
          Pembeli: order.customer_name || '-',
          Item: item.menu_items?.name || '-',
          Qty: item.qty,
          'Harga Satuan': item.price_at_order,
          Subtotal: item.qty * item.price_at_order,
          'Total Invoice': order.total ?? 0,
          'Metode Bayar': payment?.method || '-',
          Status: order.status,
        });
      });
    }
  });
  return rows;
}

export default function InvoicePage() {
  const firstDayOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
    .toISOString()
    .split('T')[0];
  const todayStr = new Date().toISOString().split('T')[0];

  const [fromDate, setFromDate] = useState(firstDayOfMonth);
  const [toDate, setToDate] = useState(todayStr);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchOrders = async () => {
    setLoading(true);
    setErrorMsg('');

    if (fromDate > toDate) {
      setErrorMsg('Tanggal "Dari" tidak boleh lebih besar dari "Sampai"');
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from('orders')
      .select(
        `id, invoice_no, type, customer_name, status, total, created_at,
         payments ( method, status ),
         order_items ( qty, price_at_order, menu_items ( name ) )`
      )
      .gte('created_at', fromDate)
      .lte('created_at', toDate + 'T23:59:59')
      .neq('status', 'pending')
      .neq('status', 'menunggu_bayar')
      .order('created_at', { ascending: false });

    if (error) {
      setErrorMsg('Gagal ambil data: ' + error.message);
      setLoading(false);
      return;
    }

    setOrders(data as unknown as OrderRow[]);
    setLoading(false);
  };

  // Auto-fetch on page load
  useEffect(() => {
    fetchOrders();
  }, []);

  const handleExport = () => {
    if (orders.length === 0) {
      alert('Tidak ada data untuk di-export.');
      return;
    }

    const onlineOrders = orders.filter((o) => o.type === 'online');
    const offlineOrders = orders.filter((o) => o.type === 'offline');

    const wb = XLSX.utils.book_new();

    if (onlineOrders.length > 0) {
      const wsOnline = XLSX.utils.json_to_sheet(toExcelRows(onlineOrders));
      XLSX.utils.book_append_sheet(wb, wsOnline, 'Online');
    }

    if (offlineOrders.length > 0) {
      const wsOffline = XLSX.utils.json_to_sheet(toExcelRows(offlineOrders));
      XLSX.utils.book_append_sheet(wb, wsOffline, 'Offline');
    }

    // If both are empty (shouldn't happen since we check above), add an empty sheet
    if (onlineOrders.length === 0 && offlineOrders.length === 0) {
      const wsEmpty = XLSX.utils.json_to_sheet([]);
      XLSX.utils.book_append_sheet(wb, wsEmpty, 'Data');
    }

    XLSX.writeFile(wb, `invoice-${fromDate}_sampai_${toDate}.xlsx`);
  };

  // Calculate summary
  const totalRevenue = orders.reduce((sum, o) => sum + (o.total ?? 0), 0);
  const onlineCount = orders.filter((o) => o.type === 'online').length;
  const offlineCount = orders.filter((o) => o.type === 'offline').length;

  return (
    <div>
      <h2>Riwayat Invoice</h2>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 16, flexWrap: 'wrap' }}>
        <label>
          Dari:{' '}
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
        </label>
        <label>
          Sampai:{' '}
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
        </label>
        <button onClick={fetchOrders} disabled={loading}>
          {loading ? 'Memuat...' : 'Tampilkan'}
        </button>
        <button onClick={handleExport} disabled={loading || orders.length === 0}>
          Export Excel
        </button>
      </div>

      {errorMsg && <p style={{ color: 'red', marginBottom: 12 }}>{errorMsg}</p>}

      {!loading && orders.length > 0 && (
        <div style={{ marginBottom: 16, padding: 12, background: '#f5f5f5', borderRadius: 6 }}>
          <strong>Ringkasan:</strong> {orders.length} pesanan
          ({onlineCount} online, {offlineCount} offline)
          — Total: Rp{totalRevenue.toLocaleString('id-ID')}
        </div>
      )}

      {loading ? (
        <p>Memuat data...</p>
      ) : orders.length === 0 ? (
        <p style={{ color: '#888' }}>Belum ada pesanan pada rentang tanggal ini.</p>
      ) : (
        <table border={1} cellPadding={8} style={{ borderCollapse: 'collapse', width: '100%' }}>
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>No. Invoice</th>
              <th>Tipe</th>
              <th>Pembeli</th>
              <th>Total</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id}>
                <td>{new Date(order.created_at).toLocaleString('id-ID')}</td>
                <td>{order.invoice_no}</td>
                <td>{order.type}</td>
                <td>{order.customer_name || '-'}</td>
                <td>Rp{(order.total ?? 0).toLocaleString('id-ID')}</td>
                <td>{order.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}