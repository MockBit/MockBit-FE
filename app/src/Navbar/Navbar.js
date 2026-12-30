import React, { useContext } from 'react';
import { motion } from 'framer-motion';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Github, Moon, Sun } from 'lucide-react';
import './Navbar.css';
import { AuthContext } from '../Login/AuthContext';
import { ThemeContext } from '../Theme/ThemeContext';
import { apiUrl } from '../config';

const Navbar = () => {
  const navigate = useNavigate();
  const authContext = useContext(AuthContext);
  const { isLoggedIn, setIsLoggedIn } = authContext;
  const { theme, toggleTheme } = useContext(ThemeContext);
  const themeToggleLabel = theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환';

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
    <header className="header">
      <h1 className="logo" onClick={() => navigate('/')}>MockBit</h1>
      <nav className="nav">
        <NavLink to="/exchange" className="nav-link">거래소</NavLink>
        <NavLink to="/history" className="nav-link">투자내역</NavLink>
        <NavLink to="/leaderboard" className="nav-link">랭킹</NavLink>

        {isLoggedIn ? (
          <button className="nav-link" onClick={handleLogout}>로그아웃</button>
        ) : (
          <Link to="/login" className="nav-link">로그인</Link>
        )}

        <button
          type="button"
          className="theme-toggle"
          onClick={toggleTheme}
          aria-label={themeToggleLabel}
          title={themeToggleLabel}
        >
          {theme === 'dark' ? <Sun size={22} /> : <Moon size={22} />}
        </button>

        <motion.a 
          href="https://github.com/MockBit"
          target="_blank"
          rel="noopener noreferrer"
          className="github-link"
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.95 }}
        >
          <Github size={24} />
        </motion.a>
      </nav>
    </header>
  );
};

export default Navbar;
