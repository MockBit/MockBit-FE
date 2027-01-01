import React, { useContext, useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Menu, Moon, Sun, X } from 'lucide-react';
import './Navbar.css';
import { AuthContext } from '../Login/AuthContext';
import Avatar from '../Profile/Avatar';
import { ThemeContext } from '../Theme/ThemeContext';
import { apiUrl } from '../config';

// 주 메뉴. 메뉴를 늘리려면 항목만 더하면 된다.
const LINKS = [
  { to: '/exchange', label: '거래소' },
  { to: '/history', label: '투자내역' },
  { to: '/leaderboard', label: '랭킹' },
  { to: '/community', label: '커뮤니티' },
];

const Navbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isLoggedIn, setIsLoggedIn, profile } = useContext(AuthContext);
  const { theme, toggleTheme } = useContext(ThemeContext);
  const themeToggleLabel = theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환';
  // 좁은 화면에서 펼치는 메뉴가 열려 있는지
  const [menuOpen, setMenuOpen] = useState(false);

  // 다른 화면으로 옮기면 메뉴를 닫는다.
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleKey = (event) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [menuOpen]);

  const handleLogout = async () => {
    try {
      await fetch(apiUrl('/api/users/logout'), {
        method: 'POST',
        credentials: 'include',
      });

      setIsLoggedIn(false);
      navigate('/');
      window.location.reload();
    } catch (error) {
      console.error("로그아웃 중 오류 발생:", error);
    }
  };

  return (
    <header className={`header ${menuOpen ? 'menu-open' : ''}`}>
      <h1 className="logo">
        <Link to="/">MockBit</Link>
      </h1>

      <nav id="main-menu" className="nav" aria-label="주 메뉴">
        {LINKS.map((link) => (
          <NavLink key={link.to} to={link.to} className="nav-link">
            {link.label}
          </NavLink>
        ))}
        {/* 좁은 화면의 펼침 메뉴에만 보이는 계정 항목 */}
        <div className="nav-account">
          {isLoggedIn ? (
            <>
              <NavLink to="/me" className="nav-link">내 정보</NavLink>
              <button type="button" className="nav-link" onClick={handleLogout}>로그아웃</button>
            </>
          ) : (
            <NavLink to="/signup" className="nav-link">회원가입</NavLink>
          )}
        </div>
      </nav>

      <div className="nav-actions">
        <button
          type="button"
          className="nav-icon-button"
          onClick={toggleTheme}
          aria-label={themeToggleLabel}
          title={themeToggleLabel}
        >
          {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
        </button>

        {isLoggedIn ? (
          <>
            <NavLink to="/me" className="nav-avatar" aria-label="내 정보" title="내 정보">
              <Avatar user={profile} size={30} />
            </NavLink>
            <button type="button" className="nav-link nav-logout" onClick={handleLogout}>로그아웃</button>
          </>
        ) : (
          <Link to="/login" className="nav-login">로그인</Link>
        )}

        <button
          type="button"
          className="nav-icon-button menu-toggle"
          aria-label={menuOpen ? '메뉴 닫기' : '메뉴 열기'}
          aria-expanded={menuOpen}
          aria-controls="main-menu"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
    </header>
  );
};

export default Navbar;
