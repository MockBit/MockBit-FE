import { Route, Routes } from 'react-router-dom';
import Navbar from './Navbar/Navbar';
import Home from './Home';
import Login from './Login/Login';
import Signup from './SignUp/SignUp';
import Exchange from './Exchange/Exchange';
import Leaderboard from './Leaderboard/Leaderboard';
import TradeHistory from './History/TradeHistory';
import MyAccount from './Account/MyAccount';
import ChangePassword from './Account/ChangePassword';
import SuggestionPage from './Suggestion/SuggestionPage';
import Community from './Community/Community';
import PostDetail from './Community/PostDetail';
import { CommunityLayout } from './Community/SuspensionContext';
import UserProfile from './Community/UserProfile';
import AdminPage from './Admin/AdminPage';
import AdminReportDetail from './Admin/AdminReportDetail';
import { AuthProvider } from './Login/AuthContext';
import SessionExpiryWatcher from './Login/SessionExpiryWatcher';
import { MarketProvider } from './Market/MarketContext';
import { ThemeProvider } from './Theme/ThemeContext';
import { ToastProvider } from './Toast/ToastContext';

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <MarketProvider>
          <ToastProvider>
            <SessionExpiryWatcher />
            <Navbar />
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/exchange/:symbol?" element={<Exchange />} />
              <Route path="/history" element={<TradeHistory />} />
              <Route path="/leaderboard" element={<Leaderboard />} />
              <Route path="/me" element={<MyAccount />} />
              <Route path="/me/password" element={<ChangePassword />} />
              <Route path="/suggestions" element={<SuggestionPage />} />
              {/* 커뮤니티 화면들은 내 이용 정지 상태를 함께 쓴다 */}
              <Route element={<CommunityLayout />}>
                <Route path="/community" element={<Community />} />
                <Route path="/community/posts/:postId" element={<PostDetail />} />
                <Route path="/community/users/:userId" element={<UserProfile />} />
              </Route>
              <Route path="/admin" element={<AdminPage />} />
              <Route path="/admin/reports/:reportId" element={<AdminReportDetail />} />
            </Routes>
          </ToastProvider>
        </MarketProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
