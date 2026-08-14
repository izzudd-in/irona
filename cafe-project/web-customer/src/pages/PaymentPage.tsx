import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';

type Order = {
  id: string;
  invoice_no: string;
  tracking_token: string;
  total: number;
  status: string;
};

export default function PaymentPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!orderId) {
      setLoading(false);
      return;
    }

    const fetchOrder = async () => {
      try {
        const { data, error } = await supabase.rpc('get_order_by_id', { p_order_id: orderId });

        if (error) {
          console.error('Fetch order error:', error);
          setLoading(false);
          return;
        }

        // Handle both array and single object response
        let orderData: Order | null = null;
        if (Array.isArray(data) && data.length > 0) {
          orderData = data[0] as Order;
        } else if (data && !Array.isArray(data)) {
          orderData = data as Order;
        }

        setOrder(orderData);
      } catch (err) {
        console.error('Fetch order exception:', err);
      }
      setLoading(false);
    };
    fetchOrder();
  }, [orderId]);

  const handlePay = async () => {
    if (!orderId || !order) return;

    // Prevent double-payment
    if (order.status === 'dibayar' || order.status === 'disiapkan') {
      // Already paid — go to tracking
      navigate(`/track/${order.tracking_token}`);
      return;
    }

    setPaying(true);
    setErrorMsg('');

    try {
      const { error } = await supabase.rpc('simulate_payment', { p_order_id: orderId });

      if (error) {
        setErrorMsg('Gagal memproses pembayaran: ' + error.message);
        setPaying(false);
        return;
      }

      navigate(`/track/${order.tracking_token}`);
    } catch (err) {
      setErrorMsg('Terjadi kesalahan: ' + (err instanceof Error ? err.message : String(err)));
      setPaying(false);
    }
  };

  if (loading) return <p style={{ padding: 16 }}>Memuat...</p>;
  if (!order) {
    return (
      <div style={{ maxWidth: 480, margin: '0 auto', padding: 16, textAlign: 'center' }}>
        <p>Pesanan tidak ditemukan.</p>
        <Link to="/">Kembali ke Menu</Link>
      </div>
    );
  }

  const alreadyPaid = order.status !== 'pending' && order.status !== 'menunggu_bayar';

  return (
    <div style={{ maxWidth: 480, margin: '0 auto', padding: 16, textAlign: 'center' }}>
      <h2>Pembayaran</h2>
      <p>No. Invoice: <strong>{order.invoice_no}</strong></p>
      <p style={{ fontSize: 24, fontWeight: 'bold' }}>Rp{order.total.toLocaleString('id-ID')}</p>

      {alreadyPaid ? (
        <div style={{ margin: '24px 0' }}>
          <p style={{ color: '#22c55e', fontWeight: 'bold', marginBottom: 16 }}>
            ✅ Pembayaran berhasil!
          </p>
          <button
            onClick={() => navigate(`/track/${order.tracking_token}`)}
            style={{ padding: '12px 24px' }}
          >
            Lacak Pesanan
          </button>
        </div>
      ) : (
        <>
          <div
            style={{
              border: '1px dashed #888',
              borderRadius: 8,
              padding: 24,
              margin: '24px 0',
              color: '#888',
            }}
          >
            (Simulasi Payment Gateway — belum terhubung ke provider asli)
          </div>

          {errorMsg && <p style={{ color: 'red', marginBottom: 12 }}>{errorMsg}</p>}

          <button onClick={handlePay} disabled={paying} style={{ padding: '12px 24px' }}>
            {paying ? 'Memproses...' : 'Bayar Sekarang'}
          </button>
        </>
      )}
    </div>
  );
}