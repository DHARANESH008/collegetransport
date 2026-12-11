import React, { useState, useEffect } from 'react';
import {
  AppBar,
  Toolbar,
  Typography,
  Box,
  IconButton,
  Chip,
  Avatar,
  Menu,
  MenuItem,
  Divider,
  Button,
  Badge,
  Tooltip
} from '@mui/material';
import { Bus, LogOut, Shield, User, Clock, Menu as MenuIcon, Bell, AlertTriangle, Download, Database, CheckCircle2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { LanguageSwitcher } from './LanguageSwitcher';
import logoImg from '../assets/logo.png';

export const Navbar = ({ onToggleSidebar }) => {
  const { user, logout } = useAuth();
  const { t, currentLang } = useLanguage();
  const navigate = useNavigate();
  const [anchorEl, setAnchorEl] = useState(null);
  const [notifAnchorEl, setNotifAnchorEl] = useState(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [simulatedDays, setSimulatedDays] = useState(null);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Calculate days remaining until next 6-month scheduled purge (Jan 1 or July 1)
  const calculatePurgeCountdown = () => {
    const now = new Date();
    const curYear = now.getFullYear();
    let nextPurge = new Date(curYear, 6, 1, 0, 0, 0); // July 1
    if (now >= nextPurge) {
      nextPurge = new Date(curYear + 1, 0, 1, 0, 0, 0); // Jan 1 next year
    }
    const diffTime = nextPurge.getTime() - now.getTime();
    const days = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return { nextPurge, days };
  };

  const purgeInfo = calculatePurgeCountdown();
  const effectiveDays = simulatedDays !== null ? simulatedDays : purgeInfo.days;
  const isNoticeActive = effectiveDays <= 30; // Starts showing in the last 1 month
  const dateLocale = currentLang === 'ta' ? 'ta-IN' : currentLang === 'hi' ? 'hi-IN' : 'en-IN';
  const formattedPurgeDate = purgeInfo.nextPurge.toLocaleDateString(dateLocale, { day: 'numeric', month: 'short', year: 'numeric' });

  const handleMenuOpen = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleNotifOpen = (event) => {
    setNotifAnchorEl(event.currentTarget);
  };

  const handleNotifClose = () => {
    setNotifAnchorEl(null);
  };

  const getRoleBadgeColor = () => {
    if (!user) return 'default';
    if (user.role === 'ROLE_ADMIN') return 'primary';
    if (user.role === 'ROLE_DRIVER') return 'success';
    if (user.role === 'ROLE_SECURITY') return 'warning';
    return 'default';
  };

  const getRoleLabel = () => {
    if (!user) return '';
    if (user.role === 'ROLE_ADMIN') return 'ADMIN';
    if (user.role === 'ROLE_DRIVER') return user.assignedBusNumber ? `DRIVER • BUS #${user.assignedBusNumber}` : 'DRIVER';
    if (user.role === 'ROLE_SECURITY') return user.assignedGateName ? `SECURITY • ${user.assignedGateName.toUpperCase()}` : 'SECURITY';
    return user.role;
  };

  return (
    <AppBar
      position="sticky"
      sx={{
        backgroundColor: 'rgba(11, 19, 43, 0.85)',
        backdropFilter: 'blur(16px)',
        borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
        boxShadow: '0 4px 20px rgba(0, 0, 0, 0.3)',
        zIndex: (theme) => theme.zIndex.drawer + 1
      }}
    >
      <Toolbar sx={{ justifyContent: 'space-between', px: { xs: 2, md: 3 }, minHeight: 70 }}>
        {/* Left: Branding & Toggle */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          {onToggleSidebar && (
            <IconButton
              onClick={onToggleSidebar}
              sx={{ color: '#f8fafc', display: { xs: 'flex', md: 'none' } }}
            >
              <MenuIcon size={22} />
            </IconButton>
          )}

          <Box
            component="img"
            src={logoImg}
            alt="Shree Venkateshwara Logo"
            sx={{
              height: 48,
              width: 'auto',
              objectFit: 'contain',
              borderRadius: 1,
              filter: 'drop-shadow(0 0 6px rgba(255, 255, 255, 0.3))'
            }}
          />

          <Box>
            <Typography
              variant="h6"
              sx={{
                fontWeight: 800,
                fontSize: { xs: '1rem', md: '1.2rem' },
                letterSpacing: '-0.02em',
                background: 'linear-gradient(135deg, #ffffff 0%, #cbd5e1 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent'
              }}
            >
              {t('app.collegeName')}
            </Typography>
            <Typography
              variant="caption"
              sx={{
                color: '#60a5fa',
                fontWeight: 600,
                letterSpacing: '0.05em',
                textTransform: 'uppercase',
                display: 'block'
              }}
            >
              {t('app.title')}
            </Typography>
          </Box>
        </Box>

        {/* Right: Live Clock, Role Badge, Language Switcher, User Menu */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 2 } }}>
          {/* Live Date & Time Display */}
          <Box
            sx={{
              display: { xs: 'none', lg: 'flex' },
              alignItems: 'center',
              gap: 1,
              px: 2,
              py: 0.8,
              borderRadius: 3,
              backgroundColor: 'rgba(255, 255, 255, 0.04)',
              border: '1px solid rgba(255, 255, 255, 0.08)'
            }}
          >
            <Clock size={16} color="#94a3b8" />
            <Typography variant="caption" sx={{ color: '#cbd5e1', fontWeight: 600, fontSize: '0.8rem' }}>
              {currentTime.toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' })} • {currentTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })}
            </Typography>
          </Box>

          {/* Role Badge */}
          {user && (
            <Chip
              label={getRoleLabel()}
              color={getRoleBadgeColor()}
              size="small"
              sx={{
                fontWeight: 800,
                fontSize: '0.75rem',
                letterSpacing: '0.04em',
                px: 0.5,
                borderRadius: 2,
                boxShadow: '0 0 10px rgba(59, 130, 246, 0.2)'
              }}
            />
          )}

          {/* Admin Notification Bell */}
          {user?.role === 'ROLE_ADMIN' && (
            <>
              <Tooltip
                title={
                  isNoticeActive
                    ? (effectiveDays <= 10
                        ? t('purgeAlert.bellTooltipUrgent', { days: effectiveDays })
                        : t('purgeAlert.bellTooltipMonth', { days: effectiveDays }))
                    : t('purgeAlert.bellTooltipDefault')
                }
              >
                <IconButton
                  onClick={handleNotifOpen}
                  sx={{
                    color: isNoticeActive ? (effectiveDays <= 10 ? '#ef4444' : '#f59e0b') : '#94a3b8',
                    backgroundColor: isNoticeActive
                      ? (effectiveDays <= 10 ? 'rgba(239, 68, 68, 0.15)' : 'rgba(245, 158, 11, 0.12)')
                      : 'rgba(255, 255, 255, 0.05)',
                    border: isNoticeActive
                      ? `1px solid ${effectiveDays <= 10 ? 'rgba(239, 68, 68, 0.5)' : 'rgba(245, 158, 11, 0.4)'}`
                      : '1px solid rgba(255, 255, 255, 0.08)',
                    transition: 'all 0.2s ease',
                    position: 'relative',
                    '&:hover': {
                      backgroundColor: isNoticeActive ? 'rgba(239, 68, 68, 0.25)' : 'rgba(255, 255, 255, 0.1)',
                      transform: 'scale(1.05)'
                    }
                  }}
                >
                  <Badge
                    color={effectiveDays <= 10 ? "error" : "warning"}
                    variant={isNoticeActive ? "standard" : "dot"}
                    badgeContent={isNoticeActive ? (effectiveDays <= 10 ? "!" : "1") : 0}
                    invisible={!isNoticeActive}
                  >
                    <Bell size={20} className={isNoticeActive && effectiveDays <= 10 ? "animate-pulse" : ""} />
                  </Badge>
                </IconButton>
              </Tooltip>

              <Menu
                anchorEl={notifAnchorEl}
                open={Boolean(notifAnchorEl)}
                onClose={handleNotifClose}
                PaperProps={{
                  sx: {
                    mt: 1.5,
                    backgroundColor: '#0f172a',
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                    borderRadius: 3,
                    width: { xs: 340, sm: 420 },
                    maxWidth: '94vw',
                    boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
                    overflow: 'hidden',
                    p: 0
                  }
                }}
              >
                {/* Header */}
                <Box
                  sx={{
                    px: 2.5,
                    py: 1.8,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                    background: 'linear-gradient(135deg, rgba(30, 41, 59, 0.8) 0%, rgba(15, 23, 42, 0.95) 100%)'
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.2 }}>
                    <Bell size={18} color="#60a5fa" />
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#f8fafc', letterSpacing: '-0.01em' }}>
                      {t('purgeAlert.notificationsTitle')}
                    </Typography>
                  </Box>
                  <Chip
                    label={
                      isNoticeActive
                        ? (effectiveDays <= 10 ? t('purgeAlert.badgeUrgent') : t('purgeAlert.badgeMonthLeft'))
                        : t('purgeAlert.badgeScheduled')
                    }
                    size="small"
                    sx={{
                      fontWeight: 800,
                      fontSize: '0.7rem',
                      height: 22,
                      backgroundColor: isNoticeActive
                        ? (effectiveDays <= 10 ? 'rgba(239, 68, 68, 0.2)' : 'rgba(245, 158, 11, 0.2)')
                        : 'rgba(16, 185, 129, 0.15)',
                      color: isNoticeActive
                        ? (effectiveDays <= 10 ? '#ef4444' : '#f59e0b')
                        : '#34d399',
                      border: `1px solid ${isNoticeActive ? (effectiveDays <= 10 ? 'rgba(239, 68, 68, 0.4)' : 'rgba(245, 158, 11, 0.3)') : 'rgba(16, 185, 129, 0.3)'}`
                    }}
                  />
                </Box>

                {/* Body Content */}
                <Box sx={{ p: 2 }}>
                  {/* Alert Card */}
                  <Box
                    sx={{
                      p: 2,
                      borderRadius: 2.5,
                      backgroundColor: isNoticeActive
                        ? (effectiveDays <= 10 ? 'rgba(239, 68, 68, 0.1)' : 'rgba(245, 158, 11, 0.08)')
                        : 'rgba(59, 130, 246, 0.08)',
                      border: `1px solid ${
                        isNoticeActive
                          ? (effectiveDays <= 10 ? 'rgba(239, 68, 68, 0.35)' : 'rgba(245, 158, 11, 0.3)')
                          : 'rgba(59, 130, 246, 0.2)'
                      }`,
                      mb: 2
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                      <Box
                        sx={{
                          p: 1,
                          borderRadius: 2,
                          backgroundColor: isNoticeActive
                            ? (effectiveDays <= 10 ? 'rgba(239, 68, 68, 0.2)' : 'rgba(245, 158, 11, 0.2)')
                            : 'rgba(59, 130, 246, 0.15)',
                          color: isNoticeActive
                            ? (effectiveDays <= 10 ? '#ef4444' : '#f59e0b')
                            : '#60a5fa',
                          flexShrink: 0
                        }}
                      >
                        {isNoticeActive ? <AlertTriangle size={22} /> : <Database size={22} />}
                      </Box>

                      <Box sx={{ flex: 1 }}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#f8fafc', fontSize: '0.9rem', mb: 0.5 }}>
                          {isNoticeActive
                            ? (effectiveDays <= 0
                                ? t('purgeAlert.finalDayZeroTitle')
                                : effectiveDays === 1
                                  ? t('purgeAlert.finalDayTitle')
                                  : effectiveDays <= 10
                                    ? t('purgeAlert.navUrgentTitle', { days: effectiveDays })
                                    : t('purgeAlert.navMonthTitle', { days: effectiveDays }))
                            : t('purgeAlert.navScheduledTitle')}
                        </Typography>

                        <Typography variant="caption" sx={{ color: '#cbd5e1', display: 'block', lineHeight: 1.5, mb: 1.2 }}>
                          {isNoticeActive
                            ? t('purgeAlert.navActiveDesc', {
                                timeframe: effectiveDays <= 10
                                  ? t('purgeAlert.navActiveTimeDays', { days: effectiveDays })
                                  : t('purgeAlert.navActiveTimeMonth'),
                                date: formattedPurgeDate
                              })
                            : t('purgeAlert.navInactiveDesc', {
                                date: formattedPurgeDate,
                                days: effectiveDays
                              })}
                        </Typography>

                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 0.8, borderRadius: 1.5, backgroundColor: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
                          <CheckCircle2 size={14} color="#34d399" />
                          <Typography variant="caption" sx={{ color: '#a7f3d0', fontSize: '0.72rem', fontWeight: 600 }}>
                            {t('purgeAlert.masterSafeShort')}
                          </Typography>
                        </Box>
                      </Box>
                    </Box>

                    {/* Action CTA Buttons */}
                    <Box sx={{ display: 'flex', gap: 1, mt: 2, pt: 1.5, borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
                      <Button
                        size="small"
                        variant="contained"
                        color="primary"
                        fullWidth
                        startIcon={<Download size={14} />}
                        onClick={() => {
                          handleNotifClose();
                          navigate('/admin/reports');
                        }}
                        sx={{ fontSize: '0.75rem', fontWeight: 700, borderRadius: 2 }}
                      >
                        {t('purgeAlert.exportBackupShort')}
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        fullWidth
                        startIcon={<Database size={14} />}
                        onClick={() => {
                          handleNotifClose();
                          navigate('/admin/maintenance');
                        }}
                        sx={{ fontSize: '0.75rem', fontWeight: 700, borderRadius: 2, borderColor: 'rgba(255, 255, 255, 0.2)', color: '#cbd5e1' }}
                      >
                        {t('purgeAlert.purgeSettingsBtn')}
                      </Button>
                    </Box>
                  </Box>

                  {/* Interactive Simulation / Test Buttons */}
                  <Box sx={{ p: 1.5, borderRadius: 2, backgroundColor: 'rgba(255, 255, 255, 0.03)', border: '1px dashed rgba(255, 255, 255, 0.15)' }}>
                    <Typography variant="caption" sx={{ color: '#94a3b8', fontWeight: 700, fontSize: '0.7rem', display: 'block', mb: 1, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      {t('purgeAlert.testBellTitle')}
                    </Typography>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.8 }}>
                      <Button
                        size="small"
                        variant={simulatedDays === 28 ? 'contained' : 'outlined'}
                        color="warning"
                        onClick={() => setSimulatedDays(28)}
                        sx={{ fontSize: '0.68rem', py: 0.3, px: 1, borderRadius: 1.5, fontWeight: 700 }}
                      >
                        {t('purgeAlert.btnOneMonth')}
                      </Button>
                      <Button
                        size="small"
                        variant={simulatedDays === 10 ? 'contained' : 'outlined'}
                        color="error"
                        onClick={() => setSimulatedDays(10)}
                        sx={{ fontSize: '0.68rem', py: 0.3, px: 1, borderRadius: 1.5, fontWeight: 700 }}
                      >
                        {t('purgeAlert.btnTenDays')}
                      </Button>
                      <Button
                        size="small"
                        variant={simulatedDays === 1 ? 'contained' : 'outlined'}
                        color="error"
                        onClick={() => setSimulatedDays(1)}
                        sx={{ fontSize: '0.68rem', py: 0.3, px: 1, borderRadius: 1.5, fontWeight: 700 }}
                      >
                        {t('purgeAlert.btnOneDay')}
                      </Button>
                      {simulatedDays !== null && (
                        <Button
                          size="small"
                          variant="text"
                          onClick={() => setSimulatedDays(null)}
                          sx={{ fontSize: '0.68rem', py: 0.3, px: 1, color: '#94a3b8' }}
                        >
                          {t('purgeAlert.btnResetReal', { days: purgeInfo.days })}
                        </Button>
                      )}
                    </Box>
                  </Box>
                </Box>
              </Menu>
            </>
          )}

          {/* Multilingual Switcher */}
          <LanguageSwitcher />

          {/* User Avatar & Logout Dropdown */}
          {user && (
            <>
              <IconButton
                onClick={handleMenuOpen}
                sx={{
                  p: 0.5,
                  border: '2px solid rgba(59, 130, 246, 0.3)',
                  transition: 'border-color 0.2s',
                  '&:hover': { borderColor: '#3b82f6' }
                }}
              >
                <Avatar
                  sx={{
                    width: 36,
                    height: 36,
                    bgcolor: '#3b82f6',
                    fontSize: '0.9rem',
                    fontWeight: 700
                  }}
                >
                  {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
                </Avatar>
              </IconButton>

              <Menu
                anchorEl={anchorEl}
                open={Boolean(anchorEl)}
                onClose={handleMenuClose}
                PaperProps={{
                  sx: {
                    mt: 1.5,
                    backgroundColor: '#0f172a',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: 3,
                    minWidth: 220,
                    boxShadow: '0 20px 30px rgba(0,0,0,0.5)'
                  }
                }}
              >
                <Box sx={{ px: 2, py: 1.5 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#f8fafc' }}>
                    {user.name}
                  </Typography>
                  <Typography variant="caption" sx={{ color: '#94a3b8' }}>
                    {user.email}
                  </Typography>
                </Box>
                <Divider sx={{ borderColor: 'rgba(255, 255, 255, 0.08)' }} />
                <MenuItem
                  onClick={() => {
                    handleMenuClose();
                    logout();
                  }}
                  sx={{
                    color: '#ef4444',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.5,
                    py: 1.2,
                    '&:hover': { backgroundColor: 'rgba(239, 68, 68, 0.1)' }
                  }}
                >
                  <LogOut size={18} />
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {t('nav.logout')}
                  </Typography>
                </MenuItem>
              </Menu>
            </>
          )}
        </Box>
      </Toolbar>
    </AppBar>
  );
};
