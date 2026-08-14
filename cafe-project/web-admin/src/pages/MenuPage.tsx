import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';

type MenuItem = {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  price: number;
  is_active: boolean;
};

export default function MenuPage() {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // form state buat tambah menu baru
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [price, setPrice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchMenu = async () => {
    setLoading(true);
    setErrorMsg('');
    const { data, error } = await supabase
      .from('menu_items')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      setErrorMsg('Gagal memuat menu: ' + error.message);
    } else {
      setMenuItems(data as MenuItem[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchMenu();
  }, []);

  const handleAddMenu = async (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedName = name.trim();
    if (!trimmedName) {
      alert('Nama menu wajib diisi');
      return;
    }

    const priceNum = Number(price);
    if (!price || priceNum <= 0 || !Number.isFinite(priceNum)) {
      alert('Harga harus berupa angka positif');
      return;
    }

    setSubmitting(true);

    const { error } = await supabase.from('menu_items').insert({
      name: trimmedName,
      description: description.trim() || null,
      category: category.trim() || null,
      price: priceNum,
      is_active: true,
    });

    setSubmitting(false);

    if (error) {
      alert('Gagal nambah menu: ' + error.message);
      return;
    }

    // reset form
    setName('');
    setDescription('');
    setCategory('');
    setPrice('');
    fetchMenu();
  };

  const toggleActive = async (item: MenuItem) => {
    const { error } = await supabase
      .from('menu_items')
      .update({ is_active: !item.is_active })
      .eq('id', item.id);

    if (error) {
      alert('Gagal update status: ' + error.message);
      return;
    }
    fetchMenu();
  };

  const handleDelete = async (id: string) => {
    const confirmDelete = confirm('Yakin mau hapus menu ini?');
    if (!confirmDelete) return;

    const { error } = await supabase.from('menu_items').delete().eq('id', id);
    if (error) {
      alert('Gagal hapus menu: ' + error.message);
      return;
    }
    fetchMenu();
  };

  return (
    <div>
      <h2>Kelola Menu</h2>

      <form onSubmit={handleAddMenu} style={{ display: 'flex', gap: 8, marginBottom: 24, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <input placeholder="Nama menu *" value={name} onChange={(e) => setName(e.target.value)} required />
        <input placeholder="Kategori" value={category} onChange={(e) => setCategory(e.target.value)} />
        <input placeholder="Deskripsi" value={description} onChange={(e) => setDescription(e.target.value)} />
        <input placeholder="Harga *" type="number" min="1" step="500" value={price} onChange={(e) => setPrice(e.target.value)} required />
        <button type="submit" disabled={submitting}>
          {submitting ? 'Menambahkan...' : 'Tambah Menu'}
        </button>
      </form>

      {errorMsg && <p style={{ color: 'red', marginBottom: 12 }}>{errorMsg}</p>}

      {loading ? (
        <p>Memuat data...</p>
      ) : menuItems.length === 0 ? (
        <p style={{ color: '#888' }}>Belum ada menu. Gunakan form di atas untuk menambahkan menu baru.</p>
      ) : (
        <table border={1} cellPadding={8} style={{ borderCollapse: 'collapse', width: '100%' }}>
          <thead>
            <tr>
              <th>Nama</th>
              <th>Kategori</th>
              <th>Harga</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {menuItems.map((item) => (
              <tr key={item.id}>
                <td>{item.name}</td>
                <td>{item.category || '-'}</td>
                <td>Rp{item.price.toLocaleString('id-ID')}</td>
                <td>{item.is_active ? '🟢 Aktif' : '🔴 Nonaktif'}</td>
                <td>
                  <button onClick={() => toggleActive(item)}>
                    {item.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>{' '}
                  <button onClick={() => handleDelete(item.id)} style={{ color: 'red' }}>Hapus</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}