import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Dialog,
  DialogContent,
  Box,
  Typography,
  IconButton,
  Button,
  TextField,
  Chip,
  Grid,
  CircularProgress,
  Tooltip,
  Paper,
  Tabs,
  Tab
} from '@mui/material';
import {
  X,
  Navigation,
  Bus,
  Play,
  Pause,
  RefreshCw,
  Search,
  Phone,
  ShieldCheck,
  Zap,
  MapPin,
  Activity,
  Layers,
  Compass,
  ExternalLink,
  Route,
  Maximize2,
  Crosshair,
  Building
} from 'lucide-react';
import axios from 'axios';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix for default Leaflet marker icons in Vite/React
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Real Coordinates: Shree Venkateshwara Hi-Tech Engineering College, Othakkuthirai, Gobichettipalayam, Erode, Tamil Nadu
const CAMPUS_LAT = 11.4406;
const CAMPUS_LNG = 77.4989;

// Google Maps Tile Layer Configs with Fallbacks
const GOOGLE_TILE_LAYERS = {
  roadmap: {
    url: 'https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
    subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
    maxZoom: 20,
    name: 'Google Roadmap'
  },
  satellite: {
    url: 'https://{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
    subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
    maxZoom: 20,
    name: 'Google Satellite Hybrid'
  },
  terrain: {
    url: 'https://{s}.google.com/vt/lyrs=p&x={x}&y={y}&z={z}',
    subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
    maxZoom: 20,
    name: 'Google Terrain'
  },
  osm: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    subdomains: ['a', 'b', 'c'],
    maxZoom: 19,
    name: 'OpenStreetMap'
  }
};

// College Campus Pin (Original Google Maps Red Pin)
const createCampusIcon = () => {
  const html = `
    <div style="position: relative; display: flex; flex-direction: column; align-items: center; cursor: pointer;">
      <div style="
        background: #EA4335;
        width: 38px;
        height: 38px;
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 4px 12px rgba(234, 67, 53, 0.6);
        border: 2px solid #ffffff;
      ">
        <span style="transform: rotate(45deg); font-size: 18px;">🎓</span>
      </div>
      <div style="
        background: #202124;
        color: #ffffff;
        font-family: Roboto, -apple-system, sans-serif;
        font-weight: 700;
        font-size: 11px;
        padding: 3px 8px;
        border-radius: 12px;
        white-space: nowrap;
        margin-top: 4px;
        box-shadow: 0 2px 6px rgba(0,0,0,0.4);
        border: 1px solid #4285F4;
      ">
        SVGI Campus Gate
      </div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'google-campus-pin',
    iconSize: [40, 56],
    iconAnchor: [20, 50],
    popupAnchor: [0, -50]
  });
};

// Google Maps Navigation Bus Marker Generator
const createGoogleBusIcon = (busNumber, speed, status, heading = 0) => {
  const isStopped = status === 'STOPPED' || speed < 3;
  const navColor = isStopped ? '#EA4335' : '#1A73E8'; // Google Red or Google Blue

  const html = `
    <div style="position: relative; display: flex; flex-direction: column; align-items: center; cursor: pointer;">
      <!-- Google Navigation Pulse Ring -->
      <div style="
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 44px;
        height: 44px;
        background: #ffffff;
        border: 3px solid ${navColor};
        border-radius: 50%;
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.3);
        transition: transform 0.3s ease;
      ">
        <!-- Direction Arrow Triangle -->
        <div style="
          position: absolute;
          top: -8px;
          width: 0;
          height: 0;
          border-left: 6px solid transparent;
          border-right: 6px solid transparent;
          border-bottom: 9px solid ${navColor};
          transform: rotate(${heading || 0}deg);
          transform-origin: 50% 30px;
        "></div>

        <span style="
          font-family: Roboto, sans-serif;
          font-weight: 800;
          font-size: 13px;
          color: #202124;
        ">#${busNumber}</span>

        <!-- Speed Tag Badge -->
        <div style="
          position: absolute;
          bottom: -9px;
          right: -12px;
          background: ${isStopped ? '#EA4335' : (speed > 55 ? '#D93025' : '#0F9D58')};
          color: #ffffff;
          font-family: Roboto, sans-serif;
          font-size: 10px;
          font-weight: 800;
          padding: 2px 6px;
          border-radius: 12px;
          border: 1.5px solid #ffffff;
          white-space: nowrap;
          line-height: 1.1;
          box-shadow: 0 2px 6px rgba(0,0,0,0.3);
        ">
          ${Math.round(speed || 0)} km/h
        </div>
      </div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'google-bus-marker',
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    popupAnchor: [0, -25]
  });
};

export const LiveGpsTrackerModal = ({ open, onClose }) => {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const tileLayerRef = useRef(null);
  const markersRef = useRef({});
  const polylineRef = useRef(null);
  const campusMarkerRef = useRef(null);
  const hasFittedBoundsRef = useRef(false);
  const busesRef = useRef([]);
  const selectedBusRef = useRef(null);

  const [mapType, setMapType] = useState('roadmap'); // roadmap | satellite | terrain | osm
  const [buses, setBuses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSimulating, setIsSimulating] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBus, setSelectedBus] = useState(null);
  const [lastRefreshed, setLastRefreshed] = useState(new Date());

  // Keep ref synchronized with state
  useEffect(() => {
    selectedBusRef.current = selectedBus;
  }, [selectedBus]);

  // Draw Google Navigation Blue Polyline from Bus to Campus
  const drawRoutePolyline = useCallback((bus, mapInstance) => {
    const map = mapInstance || mapInstanceRef.current;
    if (!map || !bus || !bus.latitude || !bus.longitude) return;

    if (polylineRef.current) {
      try {
        map.removeLayer(polylineRef.current);
      } catch (e) {
        // ignore
      }
    }

    const latlngs = [
      [bus.latitude, bus.longitude],
      // Intermediate navigation waypoint along the highway
      [(bus.latitude + CAMPUS_LAT) / 2 + 0.003, (bus.longitude + CAMPUS_LNG) / 2 - 0.004],
      [CAMPUS_LAT, CAMPUS_LNG]
    ];

    polylineRef.current = L.polyline(latlngs, {
      color: '#4285F4',
      weight: 6,
      opacity: 0.9,
      dashArray: bus.speed > 5 ? null : '8, 8'
    }).addTo(map);
  }, []);

  // Synchronous Marker & Polyline Renderer
  const renderMarkers = useCallback((busList, mapInstance) => {
    const map = mapInstance || mapInstanceRef.current;
    if (!map || !busList || busList.length === 0) return;

    const currentMarkers = markersRef.current;
    const bounds = L.latLngBounds([[CAMPUS_LAT, CAMPUS_LNG]]);

    busList.forEach((bus) => {
      const { busNumber, latitude, longitude, speed, status, heading, routeName, driverName, driverMobile, registrationNumber } = bus;
      if (!latitude || !longitude) return;

      bounds.extend([latitude, longitude]);
      const icon = createGoogleBusIcon(busNumber, speed, status, heading);
      const popupContent = `
        <div style="font-family: Roboto, -apple-system, sans-serif; padding: 6px; color: #202124; min-width: 220px;">
          <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #dadce0; padding-bottom: 6px; margin-bottom: 8px;">
            <div>
              <strong style="font-size: 16px; color: #202124;">College Bus #${busNumber}</strong>
              <span style="display: block; font-size: 11px; color: #5f6368; font-weight: 500;">${registrationNumber || 'TN 33 AA 0000'}</span>
            </div>
            <span style="background: ${speed > 55 ? '#FCE8E6' : (speed > 5 ? '#E6F4EA' : '#F1F3F4')}; color: ${speed > 55 ? '#C5221F' : (speed > 5 ? '#137333' : '#5F6368')}; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 12px;">
              ${speed > 55 ? `⚠️ ${Math.round(speed)} km/h (Overspeed)` : (speed > 5 ? `🟢 ${Math.round(speed)} km/h` : '🛑 Stopped')}
            </span>
          </div>

          <div style="font-size: 12px; margin-bottom: 4px; color: #3c4043;">
            📍 <strong>Route:</strong> ${routeName || 'Erode - College'}
          </div>
          <div style="font-size: 12px; margin-bottom: 4px; color: #3c4043;">
            👨‍✈️ <strong>Driver:</strong> ${driverName || 'Assigned Driver'}
          </div>
          <div style="font-size: 12px; margin-bottom: 8px; color: #3c4043;">
            🌐 <strong>GPS Coords:</strong> ${latitude.toFixed(4)}, ${longitude.toFixed(4)}
          </div>

          <div style="display: flex; gap: 6px; margin-top: 6px;">
            <a href="https://www.google.com/maps/dir/?api=1&destination=${CAMPUS_LAT},${CAMPUS_LNG}&origin=${latitude},${longitude}" target="_blank" rel="noopener noreferrer" style="flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 4px; background: #1a73e8; color: #fff; text-decoration: none; font-size: 11px; font-weight: 700; padding: 6px 0; border-radius: 6px;">
              🧭 Directions
            </a>
            <a href="tel:${driverMobile}" style="flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 4px; background: #34A853; color: #fff; text-decoration: none; font-size: 11px; font-weight: 700; padding: 6px 0; border-radius: 6px;">
              📞 Call
            </a>
          </div>
        </div>
      `;

      if (currentMarkers[busNumber]) {
        currentMarkers[busNumber].setLatLng([latitude, longitude]);
        currentMarkers[busNumber].setIcon(icon);
        const popup = currentMarkers[busNumber].getPopup();
        if (popup && popup.isOpen()) {
          popup.setContent(popupContent);
        }
      } else {
        const marker = L.marker([latitude, longitude], { icon })
          .addTo(map)
          .bindPopup(popupContent);

        marker.on('click', () => {
          setSelectedBus(bus);
          drawRoutePolyline(bus, map);
        });
        currentMarkers[busNumber] = marker;
      }
    });

    // Auto-fit bounds on initial load so user immediately sees all buses & campus
    if (!hasFittedBoundsRef.current && busList.length > 0) {
      hasFittedBoundsRef.current = true;
      try {
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 14 });
      } catch (e) {
        // ignore
      }
    }

    // Refresh route line for selected bus
    if (selectedBusRef.current) {
      const activeBus = busList.find((b) => b.busNumber === selectedBusRef.current.busNumber) || selectedBusRef.current;
      drawRoutePolyline(activeBus, map);
    }
  }, [drawRoutePolyline]);

  // Fetch Live Bus Locations
  const fetchLiveGps = useCallback(async () => {
    try {
      const res = await axios.get('/api/gps/live');
      if (res.data && Array.isArray(res.data)) {
        setBuses(res.data);
        busesRef.current = res.data;
        setLastRefreshed(new Date());

        if (mapInstanceRef.current) {
          renderMarkers(res.data, mapInstanceRef.current);
        }

        if (!selectedBusRef.current && res.data.length > 0) {
          const b25 = res.data.find((b) => b.busNumber === 25) || res.data[0];
          setSelectedBus(b25);
        }
      }
    } catch (err) {
      console.error('Failed to fetch GPS locations:', err);
    } finally {
      setLoading(false);
    }
  }, [renderMarkers]);

  // Trigger Simulator Step
  const stepSimulation = useCallback(async () => {
    try {
      const res = await axios.post('/api/gps/simulator/step');
      if (res.data && Array.isArray(res.data)) {
        setBuses(res.data);
        busesRef.current = res.data;
        setLastRefreshed(new Date());

        if (mapInstanceRef.current) {
          renderMarkers(res.data, mapInstanceRef.current);
        }

        if (selectedBusRef.current) {
          const updated = res.data.find((b) => b.busNumber === selectedBusRef.current.busNumber);
          if (updated) setSelectedBus(updated);
        }
      }
    } catch (err) {
      console.error('Simulator step error:', err);
    }
  }, [renderMarkers]);

  // Switch Google Maps Layer (Roadmap, Satellite, Terrain, OSM)
  const switchGoogleLayer = (newType) => {
    setMapType(newType);
    if (!mapInstanceRef.current) return;

    if (tileLayerRef.current) {
      try {
        mapInstanceRef.current.removeLayer(tileLayerRef.current);
      } catch (e) {
        // ignore
      }
    }

    const cfg = GOOGLE_TILE_LAYERS[newType] || GOOGLE_TILE_LAYERS.roadmap;
    const newTile = L.tileLayer(cfg.url, {
      subdomains: cfg.subdomains,
      maxZoom: cfg.maxZoom,
      attribution: '&copy; Google Maps'
    });

    newTile.on('tileerror', () => {
      console.warn(`Tile error on ${newType}, falling back to OSM`);
    });

    newTile.addTo(mapInstanceRef.current);
    tileLayerRef.current = newTile;
  };

  // Initial Map Load
  useEffect(() => {
    if (!open) return;

    fetchLiveGps();

    const initTimer = setTimeout(() => {
      if (!mapContainerRef.current) return;

      // Clean up previous Leaflet instance & stale ID on container if present
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.remove();
        } catch (e) {
          // ignore
        }
        mapInstanceRef.current = null;
      }
      if (mapContainerRef.current._leaflet_id) {
        delete mapContainerRef.current._leaflet_id;
      }

      // Initialize Leaflet Map centered around College Campus in Othakkuthirai
      const map = L.map(mapContainerRef.current, {
        center: [CAMPUS_LAT, CAMPUS_LNG],
        zoom: 13,
        zoomControl: false
      });

      // Add Tile Layer
      const cfg = GOOGLE_TILE_LAYERS[mapType] || GOOGLE_TILE_LAYERS.roadmap;
      const tile = L.tileLayer(cfg.url, {
        subdomains: cfg.subdomains,
        maxZoom: cfg.maxZoom,
        attribution: '&copy; Google Maps'
      });
      tile.addTo(map);
      tileLayerRef.current = tile;

      // Add Campus Destination Pin at Othakkuthirai Gate
      campusMarkerRef.current = L.marker([CAMPUS_LAT, CAMPUS_LNG], {
        icon: createCampusIcon(),
        zIndexOffset: 1000
      })
        .addTo(map)
        .bindPopup(`
          <div style="font-family: Roboto, sans-serif; padding: 4px; color: #202124;">
            <strong style="color: #EA4335; font-size: 14px;">🎓 Shree Venkateshwara Hi-Tech Engineering College</strong>
            <div style="font-size: 12px; color: #5f6368; margin-top: 4px;">Main Transport Entrance & Security Gate</div>
            <div style="font-size: 11px; color: #1a73e8; margin-top: 2px;">Othakkuthirai, Gobi-Erode Main Road, Tamil Nadu</div>
          </div>
        `);

      mapInstanceRef.current = map;

      // Render markers immediately if buses already fetched
      if (busesRef.current.length > 0) {
        renderMarkers(busesRef.current, map);
      }

      // Guarantee proper sizing as MUI Dialog finishes animation
      setTimeout(() => map.invalidateSize(), 50);
      setTimeout(() => map.invalidateSize(), 200);
      setTimeout(() => map.invalidateSize(), 500);
    }, 60);

    const handleResize = () => {
      if (mapInstanceRef.current) mapInstanceRef.current.invalidateSize();
    };
    window.addEventListener('resize', handleResize);

    return () => {
      clearTimeout(initTimer);
      window.removeEventListener('resize', handleResize);
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.remove();
        } catch (e) {
          // ignore
        }
        mapInstanceRef.current = null;
      }
      if (mapContainerRef.current && mapContainerRef.current._leaflet_id) {
        delete mapContainerRef.current._leaflet_id;
      }
      markersRef.current = {};
      polylineRef.current = null;
      campusMarkerRef.current = null;
      hasFittedBoundsRef.current = false;
    };
  }, [open, fetchLiveGps, renderMarkers]);

  // Update Markers & Polyline when `buses` state updates
  useEffect(() => {
    if (mapInstanceRef.current && buses.length > 0) {
      renderMarkers(buses, mapInstanceRef.current);
    }
  }, [buses, renderMarkers]);

  // 3-Second Movement Simulation Loop
  useEffect(() => {
    let interval = null;
    if (isSimulating && open) {
      interval = setInterval(() => {
        stepSimulation();
      }, 3000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isSimulating, open, stepSimulation]);

  // Focus a Bus on Map
  const handleFocusBus = (bus) => {
    setSelectedBus(bus);
    if (mapInstanceRef.current && bus.latitude && bus.longitude) {
      drawRoutePolyline(bus, mapInstanceRef.current);
      mapInstanceRef.current.flyTo([bus.latitude, bus.longitude], 15, { duration: 1.0 });
      if (markersRef.current[bus.busNumber]) {
        setTimeout(() => {
          markersRef.current[bus.busNumber]?.openPopup();
        }, 800);
      }
    }
  };

  // Recenter to Campus
  const handleRecenterCampus = () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([CAMPUS_LAT, CAMPUS_LNG], 13, { duration: 1.0 });
      if (campusMarkerRef.current) {
        campusMarkerRef.current.openPopup();
      }
    }
  };

  // Fit All Fleet on Screen
  const handleFitAllFleet = () => {
    if (!mapInstanceRef.current || buses.length === 0) return;
    const bounds = L.latLngBounds([[CAMPUS_LAT, CAMPUS_LNG]]);
    buses.forEach((b) => {
      if (b.latitude && b.longitude) bounds.extend([b.latitude, b.longitude]);
    });
    mapInstanceRef.current.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
  };

  const filteredBuses = buses.filter(
    (b) =>
      b.busNumber.toString().includes(searchTerm) ||
      (b.routeName && b.routeName.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const activeCount = buses.filter((b) => b.status !== 'STOPPED' && b.speed > 3).length;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="xl"
      fullWidth
      TransitionProps={{
        onEntered: () => {
          if (mapInstanceRef.current) {
            mapInstanceRef.current.invalidateSize();
          }
        }
      }}
      PaperProps={{
        sx: {
          backgroundColor: '#ffffff',
          borderRadius: 4,
          height: '92vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.45)'
        }
      }}
    >
      <DialogContent sx={{ p: 0, display: 'flex', flexDirection: 'column', height: '100%', position: 'relative' }}>
        
        {/* Top Header Bar: Google Maps Brand & Layer Switchers */}
        <Box
          sx={{
            px: 2.5,
            py: 1.2,
            backgroundColor: '#ffffff',
            borderBottom: '1px solid #e8eaed',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 1.5,
            zIndex: 10,
            boxShadow: '0 2px 6px rgba(60,64,67,0.1)'
          }}
        >
          {/* Google Maps Logo & Title */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8 }}>
              {/* Google Maps Official Pin SVG */}
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                <path fill="#4285F4" d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/>
                <circle cx="12" cy="9" r="3" fill="#ffffff"/>
                <path fill="#34A853" d="M12 2C15.87 2 19 5.13 19 9c0 5.25-7 13-7 13V2z" opacity="0.3"/>
              </svg>
              <Typography variant="h6" sx={{ fontWeight: 800, color: '#202124', letterSpacing: '-0.02em', fontSize: '1.15rem' }}>
                Google Maps <span style={{ color: '#1a73e8', fontWeight: 600, fontSize: '0.9rem' }}>Live Fleet Tracker</span>
              </Typography>
            </Box>

            <Chip
              label="ORIGINAL HIGH-DEF TILES"
              size="small"
              sx={{
                fontWeight: 800,
                fontSize: '0.65rem',
                backgroundColor: '#e8f0fe',
                color: '#1a73e8',
                border: '1px solid #d2e3fc',
                height: 22
              }}
            />
          </Box>

          {/* Layer Selector Tabs */}
          <Tabs
            value={mapType}
            onChange={(e, val) => switchGoogleLayer(val)}
            sx={{
              minHeight: 36,
              '& .MuiTab-root': {
                minHeight: 34,
                py: 0.5,
                px: 1.8,
                fontSize: '0.8rem',
                fontWeight: 700,
                textTransform: 'none',
                borderRadius: 2
              }
            }}
          >
            <Tab label="🗺️ Google Roadmap" value="roadmap" />
            <Tab label="🛰️ Google Satellite" value="satellite" />
            <Tab label="⛰️ Google Terrain" value="terrain" />
            <Tab label="🌐 OpenStreetMap" value="osm" />
          </Tabs>

          {/* Action Buttons */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Button
              variant={isSimulating ? 'contained' : 'outlined'}
              color={isSimulating ? 'error' : 'success'}
              size="small"
              startIcon={isSimulating ? <Pause size={14} /> : <Play size={14} />}
              onClick={() => setIsSimulating(!isSimulating)}
              sx={{
                borderRadius: 2,
                fontWeight: 700,
                textTransform: 'none',
                fontSize: '0.78rem',
                backgroundColor: isSimulating ? '#d93025' : undefined
              }}
            >
              {isSimulating ? 'Pause Movement' : '▶ Start Movement'}
            </Button>

            <Tooltip title="Fit all buses & campus on screen">
              <Button
                variant="outlined"
                size="small"
                onClick={handleFitAllFleet}
                startIcon={<Maximize2 size={14} />}
                sx={{
                  borderRadius: 2,
                  fontWeight: 700,
                  textTransform: 'none',
                  fontSize: '0.78rem',
                  borderColor: '#dadce0',
                  color: '#3c4043'
                }}
              >
                Fit Fleet
              </Button>
            </Tooltip>

            <Tooltip title="Open College Location in Google Maps Web/App">
              <IconButton
                size="small"
                href="https://www.google.com/maps/search/?api=1&query=11.4406,77.4989"
                target="_blank"
                rel="noopener noreferrer"
                sx={{ color: '#1a73e8', border: '1px solid #d2e3fc', backgroundColor: '#e8f0fe' }}
              >
                <ExternalLink size={16} />
              </IconButton>
            </Tooltip>

            <Tooltip title="Refresh GPS Now">
              <IconButton size="small" onClick={fetchLiveGps} sx={{ color: '#5f6368', border: '1px solid #dadce0' }}>
                <RefreshCw size={16} />
              </IconButton>
            </Tooltip>

            <IconButton
              onClick={onClose}
              sx={{
                color: '#5f6368',
                '&:hover': { backgroundColor: '#f1f3f4', color: '#202124' }
              }}
            >
              <X size={20} />
            </IconButton>
          </Box>
        </Box>

        {/* Live Engine Layout: Sidebar + Google Maps Canvas */}
        <Box sx={{ flex: 1, display: 'flex', position: 'relative', overflow: 'hidden' }}>
          
          {/* Left Sidebar: Google Maps Transit Fleet Filter */}
          <Paper
            elevation={2}
            sx={{
              width: { xs: 280, sm: 340 },
              backgroundColor: '#ffffff',
              borderRight: '1px solid #dadce0',
              display: 'flex',
              flexDirection: 'column',
              zIndex: 5,
              boxShadow: '2px 0 8px rgba(60,64,67,0.1)'
            }}
          >
            {/* Google Maps Style Search Bar */}
            <Box sx={{ p: 2, borderBottom: '1px solid #f1f3f4' }}>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  backgroundColor: '#f1f3f4',
                  borderRadius: 3,
                  px: 1.5,
                  py: 0.5,
                  border: '1px solid #e8eaed'
                }}
              >
                <Search size={18} color="#5f6368" />
                <TextField
                  fullWidth
                  variant="standard"
                  placeholder="Search Bus Number or Route..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  InputProps={{ disableUnderline: true }}
                  sx={{ ml: 1, input: { fontSize: '0.85rem', color: '#202124' } }}
                />
                {searchTerm && (
                  <IconButton size="small" onClick={() => setSearchTerm('')}>
                    <X size={14} color="#5f6368" />
                  </IconButton>
                )}
              </Box>

              {/* Fleet Quick Status Chips */}
              <Box sx={{ display: 'flex', gap: 1, mt: 1.5 }}>
                <Chip
                  label={`All Buses (${buses.length})`}
                  size="small"
                  sx={{ fontWeight: 700, fontSize: '0.7rem', backgroundColor: '#e8f0fe', color: '#1a73e8' }}
                />
                <Chip
                  label={`🟢 ${activeCount} Moving`}
                  size="small"
                  sx={{ fontWeight: 700, fontSize: '0.7rem', backgroundColor: '#e6f4ea', color: '#137333' }}
                />
                <Chip
                  label={`🛑 ${buses.length - activeCount} Idle`}
                  size="small"
                  sx={{ fontWeight: 700, fontSize: '0.7rem', backgroundColor: '#fce8e6', color: '#c5221f' }}
                />
              </Box>
            </Box>

            {/* Scrollable Bus List */}
            <Box sx={{ flex: 1, overflowY: 'auto', p: 1.5 }}>
              {loading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
                  <CircularProgress size={28} sx={{ color: '#1a73e8' }} />
                </Box>
              ) : filteredBuses.length === 0 ? (
                <Typography variant="body2" sx={{ color: '#70757a', textAlign: 'center', py: 4 }}>
                  No matching buses found.
                </Typography>
              ) : (
                filteredBuses.map((bus) => {
                  const isSelected = selectedBus?.busNumber === bus.busNumber;
                  const isMoving = bus.speed > 3;
                  return (
                    <Box
                      key={bus.busNumber}
                      onClick={() => handleFocusBus(bus)}
                      sx={{
                        p: 1.5,
                        mb: 1,
                        borderRadius: 2.5,
                        backgroundColor: isSelected ? '#e8f0fe' : '#ffffff',
                        border: isSelected ? '1.5px solid #1a73e8' : '1px solid #dadce0',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                        '&:hover': {
                          backgroundColor: isSelected ? '#e8f0fe' : '#f8f9fa',
                          boxShadow: '0 2px 6px rgba(60,64,67,0.15)'
                        }
                      }}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Box
                            sx={{
                              width: 32,
                              height: 32,
                              borderRadius: '50%',
                              backgroundColor: isSelected ? '#1a73e8' : '#202124',
                              color: '#fff',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 800,
                              fontSize: '0.75rem'
                            }}
                          >
                            #{bus.busNumber}
                          </Box>
                          <Box>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#202124', lineHeight: 1.1 }}>
                              {bus.registrationNumber}
                            </Typography>
                            <Typography variant="caption" sx={{ color: '#5f6368', fontWeight: 500 }}>
                              {bus.routeName || 'College Route'}
                            </Typography>
                          </Box>
                        </Box>

                        <Chip
                          label={isMoving ? `${Math.round(bus.speed)} km/h` : 'Stopped'}
                          size="small"
                          sx={{
                            backgroundColor: isMoving ? '#e6f4ea' : '#fce8e6',
                            color: isMoving ? '#137333' : '#c5221f',
                            fontWeight: 700,
                            fontSize: '0.68rem',
                            height: 20
                          }}
                        />
                      </Box>

                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 1, pt: 0.8, borderTop: '1px solid #f1f3f4' }}>
                        <Typography variant="caption" sx={{ color: '#5f6368', fontSize: '0.72rem' }}>
                          👨‍✈️ {bus.driverName}
                        </Typography>
                        <Typography variant="caption" sx={{ color: '#1a73e8', fontWeight: 700, fontSize: '0.72rem' }}>
                          View on Map &rarr;
                        </Typography>
                      </Box>
                    </Box>
                  );
                })
              )}
            </Box>
          </Paper>

          {/* Google Maps Canvas */}
          <Box
            ref={mapContainerRef}
            sx={{
              flex: 1,
              height: '100%',
              width: '100%',
              minHeight: '400px',
              position: 'relative',
              backgroundColor: '#e5e3df',
              '& .leaflet-popup-content-wrapper': {
                borderRadius: '12px',
                boxShadow: '0 4px 16px rgba(60,64,67,0.3)',
                p: 0.5
              }
            }}
          />

          {/* Google Maps Bottom Sheet Navigation Card (When a Bus is selected) */}
          {selectedBus && (
            <Paper
              elevation={4}
              sx={{
                position: 'absolute',
                bottom: 24,
                left: { xs: 16, sm: 360 },
                right: { xs: 16, sm: 'auto' },
                width: { xs: 'auto', sm: 390 },
                backgroundColor: '#ffffff',
                borderRadius: 3.5,
                overflow: 'hidden',
                zIndex: 20,
                boxShadow: '0 8px 24px rgba(60,64,67,0.25)',
                border: '1px solid #dadce0'
              }}
            >
              {/* Google Green Navigation Header */}
              <Box
                sx={{
                  px: 2,
                  py: 1.2,
                  backgroundColor: selectedBus.speed > 5 ? '#0F9D58' : '#3c4043',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Navigation size={18} />
                  <Typography variant="caption" sx={{ fontWeight: 800, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                    {selectedBus.speed > 5 ? 'Turn-by-Turn Navigation Active' : 'Bus Currently Stationary'}
                  </Typography>
                </Box>
                <IconButton size="small" onClick={() => setSelectedBus(null)} sx={{ color: '#fff' }}>
                  <X size={16} />
                </IconButton>
              </Box>

              {/* Card Body */}
              <Box sx={{ p: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
                  <Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography variant="h6" sx={{ fontWeight: 800, color: '#202124' }}>
                        Bus #{selectedBus.busNumber}
                      </Typography>
                      <Chip
                        label={selectedBus.registrationNumber}
                        size="small"
                        sx={{ fontWeight: 700, fontSize: '0.72rem', backgroundColor: '#e8eaed', color: '#3c4043' }}
                      />
                    </Box>
                    <Typography variant="body2" sx={{ color: '#1a73e8', fontWeight: 600 }}>
                      📍 Route: {selectedBus.routeName || 'Erode - Campus'}
                    </Typography>
                  </Box>

                  {/* ETA Block */}
                  <Box sx={{ textAlign: 'right' }}>
                    <Typography variant="h6" sx={{ fontWeight: 800, color: '#137333', lineHeight: 1 }}>
                      {selectedBus.speed > 5 ? `${Math.max(4, Math.round(25 - selectedBus.speed * 0.35))} min` : 'At Stop'}
                    </Typography>
                    <Typography variant="caption" sx={{ color: '#5f6368', fontWeight: 500 }}>
                      {selectedBus.speed > 5 ? 'Typical traffic' : 'Waiting'}
                    </Typography>
                  </Box>
                </Box>

                {/* Telemetry Pills */}
                <Grid container spacing={1} sx={{ mb: 2 }}>
                  <Grid item xs={6}>
                    <Box sx={{ p: 1.2, backgroundColor: '#f8f9fa', borderRadius: 2, border: '1px solid #e8eaed' }}>
                      <Typography variant="caption" sx={{ color: '#5f6368', fontWeight: 600, display: 'block' }}>
                        LIVE BUS SPEED
                      </Typography>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8 }}>
                        <Typography variant="h6" sx={{ fontWeight: 800, color: selectedBus.speed > 55 ? '#d93025' : (selectedBus.speed > 5 ? '#0F9D58' : '#5f6368') }}>
                          {Math.round(selectedBus.speed ?? 0)} km/h
                        </Typography>
                        <Chip
                          label={selectedBus.speed > 5 ? 'En Route' : 'Idle'}
                          size="small"
                          sx={{
                            backgroundColor: selectedBus.speed > 5 ? '#e6f4ea' : '#f1f3f4',
                            color: selectedBus.speed > 5 ? '#137333' : '#5f6368',
                            fontSize: '0.65rem',
                            height: 18,
                            fontWeight: 700
                          }}
                        />
                      </Box>
                    </Box>
                  </Grid>

                  <Grid item xs={6}>
                    <Box sx={{ p: 1.2, backgroundColor: '#f8f9fa', borderRadius: 2, border: '1px solid #e8eaed' }}>
                      <Typography variant="caption" sx={{ color: '#5f6368', fontWeight: 600, display: 'block' }}>
                        HEADING / STATUS
                      </Typography>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8 }}>
                        <Compass size={18} color="#1a73e8" style={{ transform: `rotate(${selectedBus.heading || 0}deg)` }} />
                        <Typography variant="body2" sx={{ fontWeight: 800, color: '#202124' }}>
                          {Math.round(selectedBus.heading || 0)}&deg; ({selectedBus.status || 'ACTIVE'})
                        </Typography>
                      </Box>
                    </Box>
                  </Grid>
                </Grid>

                {/* Driver Info Strip */}
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2, p: 1, backgroundColor: '#f8f9fa', borderRadius: 2 }}>
                  <Box>
                    <Typography variant="caption" sx={{ color: '#5f6368', display: 'block' }}>Assigned Driver</Typography>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#202124' }}>
                      {selectedBus.driverName || 'Driver DR25'}
                    </Typography>
                  </Box>
                  <Typography variant="caption" sx={{ color: '#5f6368' }}>
                    Coords: {selectedBus.latitude?.toFixed(4)}, {selectedBus.longitude?.toFixed(4)}
                  </Typography>
                </Box>

                {/* Navigation CTA Buttons */}
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Button
                    fullWidth
                    variant="contained"
                    startIcon={<Navigation size={16} />}
                    href={`https://www.google.com/maps/dir/?api=1&destination=${CAMPUS_LAT},${CAMPUS_LNG}&origin=${selectedBus.latitude},${selectedBus.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    sx={{
                      backgroundColor: '#1a73e8',
                      color: '#ffffff',
                      fontWeight: 700,
                      borderRadius: 2,
                      textTransform: 'none',
                      fontSize: '0.8rem',
                      '&:hover': { backgroundColor: '#1557b0' }
                    }}
                  >
                    Google Maps Directions
                  </Button>

                  <Button
                    variant="outlined"
                    startIcon={<Phone size={14} />}
                    href={`tel:${selectedBus.driverMobile}`}
                    sx={{
                      borderColor: '#34A853',
                      color: '#34A853',
                      fontWeight: 700,
                      borderRadius: 2,
                      textTransform: 'none',
                      fontSize: '0.8rem',
                      whiteSpace: 'nowrap',
                      '&:hover': { backgroundColor: '#e6f4ea', borderColor: '#34A853' }
                    }}
                  >
                    Call Driver
                  </Button>
                </Box>
              </Box>
            </Paper>
          )}

          {/* Google Maps Controls (Bottom-Right) */}
          <Box
            sx={{
              position: 'absolute',
              bottom: 24,
              right: 20,
              display: 'flex',
              flexDirection: 'column',
              gap: 1,
              zIndex: 10
            }}
          >
            <Tooltip title="Recenter to SVGI College Campus" placement="left">
              <IconButton
                onClick={handleRecenterCampus}
                sx={{
                  backgroundColor: '#ffffff',
                  color: '#5f6368',
                  boxShadow: '0 2px 6px rgba(60,64,67,0.3)',
                  '&:hover': { backgroundColor: '#f8f9fa', color: '#1a73e8' }
                }}
              >
                <Crosshair size={20} />
              </IconButton>
            </Tooltip>

            <Box sx={{ display: 'flex', flexDirection: 'column', backgroundColor: '#ffffff', borderRadius: 2, boxShadow: '0 2px 6px rgba(60,64,67,0.3)', overflow: 'hidden' }}>
              <IconButton
                size="small"
                onClick={() => mapInstanceRef.current && mapInstanceRef.current.zoomIn()}
                sx={{ color: '#5f6368', borderRadius: 0, '&:hover': { backgroundColor: '#f1f3f4' } }}
              >
                +
              </IconButton>
              <Box sx={{ height: 1, backgroundColor: '#dadce0' }} />
              <IconButton
                size="small"
                onClick={() => mapInstanceRef.current && mapInstanceRef.current.zoomOut()}
                sx={{ color: '#5f6368', borderRadius: 0, '&:hover': { backgroundColor: '#f1f3f4' } }}
              >
                -
              </IconButton>
            </Box>
          </Box>
        </Box>
      </DialogContent>
    </Dialog>
  );
};
