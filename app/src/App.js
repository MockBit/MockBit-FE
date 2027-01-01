import { Route, Routes } from 'react-router-dom';
import Navbar from './Navbar/Navbar';
import Home from './Home';
import Login from './Login/Login';
import Signup from './SignUp/SignUp';
import Exchange from './Exchange/Exchange';
import Leaderboard from './Leaderboard/Leaderboard';
import TradeHistory from './History/TradeHistory';
import MyAccount from './Account/MyAccount';
import Community from './Community/Community';
import PostDetail from './Community/PostDetail';
import UserProfile from './Community/UserProfile';
import { AuthProvider } from './Login/AuthContext';
import { MarketProvider } from './Market/MarketContext';
import { ThemeProvider } from './Theme/ThemeContext';
import { ToastProvider } from './Toast/ToastContext';

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <MarketProvider>
          <ToastProvider>
            <Navbar />
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/exchange/:symbol?" element={<Exchange />} />
              <Route path="/history" element={<TradeHistory />} />
              <Route path="/leaderboard" element={<Leaderboard />} />
              <Route path="/me" element={<MyAccount />} />
              <Route path="/community" element={<Community />} />
              <Route path="/community/posts/:postId" element={<PostDetail />} />
              <Route path="/community/users/:userId" element={<UserProfile />} />
            </Routes>
          </ToastProvider>
        </MarketProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
