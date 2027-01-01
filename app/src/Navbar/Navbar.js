import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { History, LogOut, Menu, MessageSquarePlus, Moon, Sun, User, X } from 'lucide-react';
import './Navbar.css';
import { AuthContext } from '../Login/AuthContext';
import Avatar from '../Profile/Avatar';
import { ThemeContext } from '../Theme/ThemeContext';
import { ADMIN_ROLE } from '../api/users';
import { apiUrl } from '../config';

// 주 메뉴. 메뉴를 늘리려면 항목만 더하면 된다.
const LINKS = [
  { to: '/exchange', label: '거래소' },
  { to: '/history', label: '투자내역' },
  { to: '/leaderboard', label: '랭킹' },
  { to: '/community', label: '커뮤니티' },
];

const ADMIN_LINK = { to: '/admin', label: '관리자' };

// 프로필 사진을 누르면 펼쳐지는 계정 메뉴의 이동 항목. 로그아웃은 그 아래에 따로 둔다.
const PROFILE_LINKS = [
  { to: '/me', label: '내 정보', Icon: User },
  { to: '/history', label: '투자내역', Icon: History },
  { to: '/suggestions', label: '건의하기', Icon: MessageSquarePlus },
];

// 로그인한 사용자의 프로필 사진과 계정 메뉴. 바깥을 누르면 닫힌다 (Esc와 화면 이동은 Navbar가 닫는다).
const ProfileMenu = ({ profile, open, onToggle, onClose, onLogout }) => {
  const root = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleDown = (event) => {
      if (root.current && !root.current.contains(event.target)) onClose();
    };
    document.addEventListener('mousedown', handleDown);
    return () => document.removeEventListener('mousedown', handleDown);
  }, [open, onClose]);

  return (
    <div className="nav-profile" ref={root}>
      <button
        type="button"
        className="nav-avatar"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="profile-menu"
        aria-label="내 메뉴"
        title="내 메뉴"
        onClick={onToggle}
      >
        <Avatar user={profile} size={30} />
      </button>
      {open && (
        <ul id="profile-menu" className="nav-profile-menu" role="menu">
          {PROFILE_LINKS.map(({ to, label, Icon }) => (
            <li key={to} role="none">
              <Link to={to} role="menuitem" className="nav-profile-item" onClick={onClose}>
                <Icon size={16} aria-hidden="true" />
                {label}
              </Link>
            </li>
          ))}
          <li role="none" className="nav-profile-divider">
            <button type="button" role="menuitem" className="nav-profile-item" onClick={onLogout}>
              <LogOut size={16} aria-hidden="true" />
              로그아웃
            </button>
          </li>
        </ul>
      )}
    </div>
  );
};

const Navbar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isLoggedIn, setIsLoggedIn, profile } = useContext(AuthContext);
  const { theme, toggleTheme } = useContext(ThemeContext);
  // 관리자 메뉴는 관리자에게만 보인다.
  const links = profile && profile.role === ADMIN_ROLE ? [...LINKS, ADMIN_LINK] : LINKS;
  const themeToggleLabel = theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환';
  // 좁은 화면에서 펼치는 메뉴가 열려 있는지
  const [menuOpen, setMenuOpen] = useState(false);
  // 프로필 사진 아래의 계정 메뉴가 열려 있는지. 두 메뉴는 한 번에 하나만 연다.
  const [profileOpen, setProfileOpen] = useState(false);
  const closeProfile = useCallback(() => setProfileOpen(false), []);

  // 다른 화면으로 옮기면 메뉴를 닫는다.
  useEffect(() => {
    setMenuOpen(false);
    setProfileOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!menuOpen && !profileOpen) return undefined;
    const handleKey = (event) => {
      if (event.key !== 'Escape') return;
      setMenuOpen(false);
      setProfileOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [menuOpen, profileOpen]);

  const toggleMenu = () => {
    setProfileOpen(false);
    setMenuOpen((open) => !open);
  };

  const toggleProfile = () => {
    setMenuOpen(false);
    setProfileOpen((open) => !open);
  };

  const handleLogout = async () => {
    setProfileOpen(false);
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
        {links.map((link) => (
          <NavLink key={link.to} to={link.to} className="nav-link">
            {link.label}
          </NavLink>
        ))}
        {/* 좁은 화면의 펼침 메뉴에만 보이는 항목. 로그인한 뒤의 계정 항목은 프로필 사진의 메뉴에 있다. */}
        {!isLoggedIn && (
          <div className="nav-account">
            <NavLink to="/signup" className="nav-link">회원가입</NavLink>
          </div>
        )}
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
          <ProfileMenu
            profile={profile}
            open={profileOpen}
            onToggle={toggleProfile}
            onClose={closeProfile}
            onLogout={handleLogout}
          />
        ) : (
          <Link to="/login" className="nav-login">로그인</Link>
        )}

        <button
          type="button"
          className="nav-icon-button menu-toggle"
          aria-label={menuOpen ? '메뉴 닫기' : '메뉴 열기'}
          aria-expanded={menuOpen}
          aria-controls="main-menu"
          onClick={toggleMenu}
        >
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
    </header>
  );
};

export default Navbar;
