import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useCart } from '../context/CartContext';

type MenuItem = {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  price: number;
};

type StockInfo = {
  menu_item_id: string;
  remaining_qty: number;
};

export default function HomePage() {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [stockMap, setStockMap] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const { addItem, totalQty, totalPrice } = useCart();

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setErrorMsg('');

      const { data: menuData, error: menuError } = await supabase
        .from('menu_items')
        .select('id, name, description, category, price')
        .eq('is_active', true)
        .order('category');

      if (menuError) {
        setErrorMsg('Gagal memuat menu: ' + menuError.message);
        setLoading(false);
        return;
      }

      // Fetch today's stock to check availability
      const today = new Date().toISOString().split('T')[0];
      const { data: stockData } = await supabase
        .from('daily_stock')
        .select('menu_item_id, remaining_qty')
        .eq('stock_date', today);

      const stocks: Record<string, number> = {};
      if (stockData) {
        (stockData as StockInfo[]).forEach((s) => {
          stocks[s.menu_item_id] = s.remaining_qty;
        });
      }

      setMenuItems(menuData as MenuItem[]);
      setStockMap(stocks);
      setLoading(false);
    };
    fetchData();
  }, []);

  // kelompokkan menu per kategori
  const grouped = menuItems.reduce((acc, item) => {
    const cat = item.category || 'Lainnya';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(item);
    return acc;
  }, {} as Record<string, MenuItem[]>);

  const isOutOfStock = (menuItemId: string): boolean => {
    // If no stock entry exists, the item is still orderable (stock not managed)
    if (!(menuItemId in stockMap)) return false;
    return stockMap[menuItemId] <= 0;
  };

  return (
    <div style={{ maxWidth: 480, margin: '0 auto', padding: 16, paddingBottom: 80 }}>
      <h1>Cafe Kamu ☕</h1>

      {errorMsg && <p style={{ color: 'red' }}>{errorMsg}</p>}

      {loading ? (
        <p>Memuat menu...</p>
      ) : Object.keys(grouped).length === 0 ? (
        <p style={{ color: '#888' }}>Menu belum tersedia saat ini.</p>
      ) : (
        Object.entries(grouped).map(([category, items]) => (
          <div key={category} style={{ marginBottom: 24 }}>
            <h3>{category}</h3>
            {items.map((item) => {
              const outOfStock = isOutOfStock(item.id);
              return (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '12px 0',
                    borderBottom: '1px solid #eee',
                    opacity: outOfStock ? 0.5 : 1,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 'bold' }}>
                      {item.name}
                      {outOfStock && <span style={{ color: 'red', fontSize: 12, marginLeft: 8 }}>Habis</span>}
                    </div>
                    {item.description && (
                      <div style={{ fontSize: 13, color: '#888' }}>{item.description}</div>
                    )}
                    <div>Rp{item.price.toLocaleString('id-ID')}</div>
                  </div>
                  <button
                    onClick={() => addItem({ menuItemId: item.id, name: item.name, price: item.price })}
                    disabled={outOfStock}
                    style={{
                      opacity: outOfStock ? 0.4 : 1,
                      cursor: outOfStock ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {outOfStock ? 'Habis' : 'Tambah'}
                  </button>
                </div>
              );
            })}
          </div>
        ))
      )}

      {totalQty > 0 && (
        <Link
          to="/cart"
          style={{
            position: 'fixed',
            bottom: 16,
            left: 16,
            right: 16,
            maxWidth: 448,
            margin: '0 auto',
            background: '#111',
            color: '#fff',
            padding: 16,
            borderRadius: 8,
            display: 'flex',
            justifyContent: 'space-between',
            textDecoration: 'none',
          }}
        >
          <span>{totalQty} item di keranjang</span>
          <span>Rp{totalPrice.toLocaleString('id-ID')}</span>
        </Link>
      )}
    </div>
  );
}