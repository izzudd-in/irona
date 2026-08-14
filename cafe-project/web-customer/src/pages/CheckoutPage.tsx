import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useCart } from '../context/CartContext';
import LocationPicker from '../components/LocationPicker';

export default function CheckoutPage() {
  const { items, totalPrice, clearCart } = useCart();
  const navigate = useNavigate();

  const [orderType] = useState<'online' | 'offline'>('online');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [addressNote, setAddressNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const orderComplete = useRef(false);

  // Guard: redirect to home if cart is empty
  useEffect(() => {
    if (items.length === 0 && !orderComplete.current) {
      navigate('/', { replace: true });
    }
  }, [items.length, navigate]);

  const validatePhone = (phone: string): boolean => {
    // Indonesian phone: starts with 0 or +62, digits only after
    const cleaned = phone.replace(/[\s\-()]/g, '');
    return /^(\+62|62|0)[0-9]{8,13}$/.test(cleaned);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedName) {
      setErrorMsg('Nama wajib diisi');
      return;
    }

    if (!trimmedPhone) {
      setErrorMsg('Nomor WA wajib diisi');
      return;
    }

    if (!validatePhone(trimmedPhone)) {
      setErrorMsg('Format nomor telepon tidak valid. Gunakan format 08xx atau +62xx');
      return;
    }

    if (!lat || !lng) {
      setErrorMsg('Pilih titik lokasi pengantaran di peta dulu');
      return;
    }

    if (items.length === 0) {
      setErrorMsg('Keranjang kosong. Silakan tambah menu terlebih dahulu.');
      return;
    }

    setSubmitting(true);

    try {
      const { data, error } = await supabase.rpc('create_order', {
        p_type: orderType,
        p_customer_name: trimmedName,
        p_customer_phone: trimmedPhone,
        p_customer_email: email.trim() || null,
        p_items: items.map((i) => ({ menu_item_id: i.menuItemId, qty: i.qty })),
        p_delivery_lat: lat,
        p_delivery_lng: lng,
        p_delivery_address: addressNote.trim() || null,
      });

      setSubmitting(false);

      if (error) {
        setErrorMsg('Gagal membuat pesanan: ' + error.message);
        return;
      }

      // Handle both array and single object response from RPC
      let order;
      if (Array.isArray(data)) {
        order = data[0];
      } else {
        order = data;
      }

      if (!order || !order.order_id) {
        setErrorMsg('Gagal membuat pesanan: response tidak valid');
        return;
      }

      orderComplete.current = true;
      clearCart();
      navigate(`/payment/${order.order_id}`);
    } catch (err) {
      setSubmitting(false);
      setErrorMsg('Terjadi kesalahan: ' + (err instanceof Error ? err.message : String(err)));
    }
  };

  if (items.length === 0) {
    return null; // Will redirect via useEffect
  }

  return (
    <div style={{ maxWidth: 480, margin: '0 auto', padding: 16 }}>
      <h2>Checkout</h2>

      <div style={{ marginBottom: 16 }}>
        <strong>Total: Rp{totalPrice.toLocaleString('id-ID')}</strong>
        <span style={{ color: '#888', marginLeft: 8 }}>({items.length} item)</span>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <label>
          Nama Lengkap *
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={{ width: '100%' }}
            disabled={submitting}
            required
          />
        </label>
        <label>
          Nomor WA *
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            style={{ width: '100%' }}
            placeholder="08xxxxxxxxxx"
            disabled={submitting}
            required
          />
        </label>
        <label>
          Email (untuk notifikasi pesanan)
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={{ width: '100%' }}
            disabled={submitting}
          />
        </label>

        <div>
          <label style={{ display: 'block', marginBottom: 6 }}>Titik Lokasi Pengantaran *</label>
          <LocationPicker
            onChange={(newLat, newLng) => {
              setLat(newLat);
              setLng(newLng);
            }}
          />
          {lat && lng && (
            <p style={{ fontSize: 12, color: '#888', marginTop: 4 }}>
              📍 {lat.toFixed(6)}, {lng.toFixed(6)}
            </p>
          )}
        </div>

        <label>
          Detail Alamat (patokan, no. rumah, dll)
          <input
            value={addressNote}
            onChange={(e) => setAddressNote(e.target.value)}
            style={{ width: '100%' }}
            disabled={submitting}
          />
        </label>

        {errorMsg && <p style={{ color: 'red' }}>{errorMsg}</p>}

        <button type="submit" disabled={submitting} style={{ padding: '12px', fontWeight: 'bold' }}>
          {submitting ? 'Memproses...' : 'Buat Pesanan & Lanjut Bayar'}
        </button>
      </form>
    </div>
  );
}