import { Route, Routes } from 'react-router-dom';
import Navbar from './Navbar/Navbar';
import Home from './Home';
import Login from './Login/Login';
import Signup from './SignUp/SignUp';
import Exchange from './Exchange/Exchange';
import Leaderboard from './Leaderboard/Leaderboard';
import TradeHistory from './History/TradeHistory';
import { AuthProvider } from './Login/AuthContext';
import { ThemeProvider } from './Theme/ThemeContext';
import { ToastProvider } from './Toast/ToastContext';

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ToastProvider>
        <Navbar />
        <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/exchange" element={<Exchange />} />
            <Route path="/history" element={<TradeHistory />} />
            <Route path="/leaderboard" element={<Leaderboard />} />
        </Routes>
        </ToastProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
