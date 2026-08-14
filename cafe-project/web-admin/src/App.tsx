import { BrowserRouter, Routes, Route, NavLink, useNavigate } from 'react-router-dom';
import MenuPage from './pages/MenuPage';
import StockPage from './pages/StockPage';
import InvoicePage from './pages/InvoicePage';
import LoginPage from './pages/LoginPage';
import AuthGuard from './lib/AuthGuard';
import { supabase } from './lib/supabaseClient';

function Sidebar() {
  const navigate = useNavigate();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/login');
  };

  return (
    <nav style={{
      width: 220,
      borderRight: '1px solid var(--border, #ddd)',
      padding: 20,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
    }}>
      <div>
        <h3 style={{ marginBottom: 20 }}>☕ Cafe Admin</h3>
        <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <li><NavLink to="/menu">📋 Kelola Menu</NavLink></li>
          <li><NavLink to="/stock">📦 Stok Harian</NavLink></li>
          <li><NavLink to="/invoice">🧾 Riwayat Invoice</NavLink></li>
        </ul>
      </div>
      <button
        onClick={handleLogout}
        style={{
          background: 'none',
          border: '1px solid #ccc',
          borderRadius: 6,
          padding: '8px 12px',
          cursor: 'pointer',
          marginTop: 24,
        }}
      >
        🚪 Logout
      </button>
    </nav>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/*"
          element={
            <AuthGuard>
              <div style={{ display: 'flex', minHeight: '100vh' }}>
                <Sidebar />
                <main style={{ flex: 1, padding: 24, textAlign: 'left' }}>
                  <Routes>
                    <Route path="/menu" element={<MenuPage />} />
                    <Route path="/stock" element={<StockPage />} />
                    <Route path="/invoice" element={<InvoicePage />} />
                    <Route path="/" element={<MenuPage />} />
                  </Routes>
                </main>
              </div>
            </AuthGuard>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;