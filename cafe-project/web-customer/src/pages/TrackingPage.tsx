import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import LiveTrackingMap from '../components/LiveTrackingMap';

type Order = {
  id: string;
  invoice_no: string;
  status: string;
  total: number;
  customer_name: string;
  created_at: string;
  delivery_lat: number | null;
  delivery_lng: number | null;
};

const statusSteps = [
  { key: 'dibayar', label: 'Pesanan Diterima' },
  { key: 'disiapkan', label: 'Sedang Disiapkan' },
  { key: 'siap_diantar', label: 'Siap Diantar' },
  { key: 'diambil_driver', label: 'Driver Mengambil Pesanan' },
  { key: 'dalam_perjalanan', label: 'Dalam Perjalanan' },
  { key: 'selesai', label: 'Selesai' },
];

export default function TrackingPage() {
  const { token } = useParams();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchOrder = async () => {
    if (!token) {
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase.rpc('get_order_by_token', { token });
      if (error) {
        setErrorMsg('Gagal memuat pesanan: ' + error.message);
      } else if (data && Array.isArray(data) && data.length > 0) {
        setOrder(data[0] as Order);
      } else if (data && !Array.isArray(data)) {
        setOrder(data as Order);
      }
    } catch (err) {
      setErrorMsg('Terjadi kesalahan: ' + (err instanceof Error ? err.message : String(err)));
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchOrder();

    // subscribe realtime: filter to only the specific order using tracking_token
    // We listen for changes on the orders table and filter client-side
    const channel = supabase
      .channel(`order-tracking-${token}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'orders' },
        (payload) => {
          // Only update if it's the order we're tracking
          setOrder((prev) => {
            if (prev && payload.new && payload.new.id === prev.id) {
              return { ...prev, ...payload.new } as Order;
            }
            return prev;
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [token]);

  if (loading) return <p style={{ padding: 16 }}>Memuat...</p>;

  if (errorMsg) {
    return (
      <div style={{ maxWidth: 480, margin: '0 auto', padding: 16 }}>
        <p style={{ color: 'red' }}>{errorMsg}</p>
        <Link to="/">Kembali ke Menu</Link>
      </div>
    );
  }

  if (!order) {
    return (
      <div style={{ maxWidth: 480, margin: '0 auto', padding: 16 }}>
        <p>Pesanan tidak ditemukan.</p>
        <Link to="/">Kembali ke Menu</Link>
      </div>
    );
  }

  const currentStepIndex = statusSteps.findIndex((s) => s.key === order.status);
  const isCompleted = order.status === 'selesai';

  return (
    <div style={{ maxWidth: 480, margin: '0 auto', padding: 16 }}>
      <h2>Lacak Pesanan</h2>
      <p>No. Invoice: <strong>{order.invoice_no}</strong></p>
      <p>Total: Rp{order.total.toLocaleString('id-ID')}</p>

      {isCompleted && (
        <div style={{
          background: '#f0fdf4',
          border: '1px solid #22c55e',
          borderRadius: 8,
          padding: 16,
          marginTop: 16,
          textAlign: 'center',
        }}>
          <p style={{ fontSize: 24, margin: 0 }}>✅</p>
          <p style={{ fontWeight: 'bold', color: '#16a34a', margin: '8px 0 4px' }}>Pesanan Selesai!</p>
          <p style={{ color: '#888', fontSize: 14 }}>Terima kasih sudah memesan di Cafe Kamu</p>
        </div>
      )}

      <div style={{ marginTop: 24 }}>
        {statusSteps.map((step, index) => {
          const isDone = currentStepIndex >= index;
          const isCurrent = currentStepIndex === index;
          return (
            <div key={step.key} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <div
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  background: isDone ? '#22c55e' : '#e5e7eb',
                  border: isCurrent ? '3px solid #16a34a' : 'none',
                  flexShrink: 0,
                  transition: 'all 0.3s ease',
                }}
              />
              <span style={{
                color: isDone ? undefined : '#888',
                fontWeight: isCurrent ? 'bold' : isDone ? 600 : undefined,
              }}>
                {step.label}
              </span>
            </div>
          );
        })}
      </div>

      {(order.status === 'diambil_driver' || order.status === 'dalam_perjalanan') &&
        order.delivery_lat &&
        order.delivery_lng && (
          <div style={{ marginTop: 16 }}>
            <h4>Lokasi Driver</h4>
            <LiveTrackingMap
              token={token!}
              destLat={order.delivery_lat}
              destLng={order.delivery_lng}
            />
          </div>
        )}
    </div>
  );
}