package com.college.transport.service;

import com.college.transport.dto.GpsDTO;
import com.college.transport.entity.Bus;
import com.college.transport.entity.DriverAssignment;
import com.college.transport.entity.GpsLocation;
import com.college.transport.repository.BusRepository;
import com.college.transport.repository.DriverAssignmentRepository;
import com.college.transport.repository.GpsLocationRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class GpsService {

    @Autowired
    private GpsLocationRepository gpsLocationRepository;

    @Autowired
    private BusRepository busRepository;

    @Autowired
    private DriverAssignmentRepository driverAssignmentRepository;

    // Simulation offset storage for demo bus movement
    private final Map<Integer, Double> busStepMap = new ConcurrentHashMap<>();

    // Real Coordinates of Shree Venkateshwara Hi-Tech Engineering College, Othakkuthirai, Gobichettipalayam, Tamil Nadu
    public static final double CAMPUS_LAT = 11.4406;
    public static final double CAMPUS_LNG = 77.4989;

    public GpsDTO.LiveBusLocation updateLocation(GpsDTO.LocationUpdate update) {
        if (update.getBusNumber() == null && update.getDeviceId() == null) {
            throw new IllegalArgumentException("Bus Number or Device ID is required");
        }

        GpsLocation location = null;
        if (update.getBusNumber() != null) {
            location = gpsLocationRepository.findByBusNumber(update.getBusNumber()).orElse(null);
        } else if (update.getDeviceId() != null) {
            location = gpsLocationRepository.findByDeviceId(update.getDeviceId()).orElse(null);
        }

        if (location == null) {
            location = new GpsLocation();
            location.setBusNumber(update.getBusNumber() != null ? update.getBusNumber() : 0);
            location.setDeviceId(update.getDeviceId() != null ? update.getDeviceId() : "DEV-" + update.getBusNumber());
        }

        if (update.getLatitude() != null) location.setLatitude(update.getLatitude());
        if (update.getLongitude() != null) location.setLongitude(update.getLongitude());
        if (update.getSpeed() != null) location.setSpeed(update.getSpeed());
        if (update.getHeading() != null) location.setHeading(update.getHeading());
        if (update.getStatus() != null) location.setStatus(update.getStatus());
        location.setUpdatedAt(LocalDateTime.now());

        GpsLocation saved = gpsLocationRepository.save(location);
        return mapToLiveDTO(saved);
    }

    public List<GpsDTO.LiveBusLocation> getAllLiveLocations() {
        List<GpsLocation> locations = gpsLocationRepository.findAll();
        boolean needsReset = locations.size() < 12 || locations.stream().anyMatch(l -> l.getLatitude() < 11.35 || l.getLatitude() > 11.65);
        if (needsReset) {
            initSimulationData();
            locations = gpsLocationRepository.findAll();
        }

        List<GpsDTO.LiveBusLocation> dtos = new ArrayList<>();
        for (GpsLocation loc : locations) {
            dtos.add(mapToLiveDTO(loc));
        }
        return dtos;
    }

    public Optional<GpsDTO.LiveBusLocation> getLiveLocationForBus(Integer busNumber) {
        if (busNumber == null) return Optional.empty();
        GpsLocation loc = getOrCreateBusLocation(busNumber);
        return Optional.ofNullable(loc).map(this::mapToLiveDTO);
    }

    public GpsLocation getOrCreateBusLocation(Integer busNumber) {
        if (busNumber == null) return null;
        return gpsLocationRepository.findByBusNumber(busNumber).orElseGet(() -> {
            GpsLocation loc = new GpsLocation();
            loc.setBusNumber(busNumber);
            loc.setDeviceId("GPS-HW-" + busNumber);

            // 8 authentic highway corridors converging on SVGI Campus (11.4406, 77.4989)
            double[][] corridors = {
                {11.4120, 77.5350, 42.0, 315.0}, // SH-15 Erode route
                {11.4550, 77.4350, 38.0, 100.0}, // Gobi Town route
                {11.4440, 77.5850, 45.0, 270.0}, // Bhavani route
                {11.3720, 77.5250, 40.0, 340.0}, // Perundurai route
                {11.5100, 77.5450, 44.0, 210.0}, // Anthiyur route
                {11.4650, 77.3750, 48.0, 105.0}, // Sathyamangalam route
                {11.3850, 77.4550, 39.0, 40.0},  // Kunnathur / Tiruppur route
                {11.4720, 77.5120, 41.0, 195.0}  // Nambiyur route
            };
            int idx = Math.abs(busNumber) % corridors.length;
            double[] c = corridors[idx];
            // slight route offset so buses on the same route do not completely overlap
            double offsetLat = ((busNumber % 5) - 2) * 0.0025;
            double offsetLng = (((busNumber * 2) % 5) - 2) * 0.0025;

            loc.setLatitude(Math.round((c[0] + offsetLat) * 10000.0) / 10000.0);
            loc.setLongitude(Math.round((c[1] + offsetLng) * 10000.0) / 10000.0);
            loc.setSpeed(c[2] + (busNumber % 6));
            loc.setHeading(c[3]);
            loc.setStatus("MOVING");
            loc.setUpdatedAt(LocalDateTime.now());
            return gpsLocationRepository.save(loc);
        });
    }

    public List<GpsDTO.LiveBusLocation> triggerSimulationStep() {
        List<GpsLocation> locations = gpsLocationRepository.findAll();
        boolean needsReset = locations.size() < 12 || locations.stream().anyMatch(l -> l.getLatitude() < 11.35 || l.getLatitude() > 11.65);
        if (needsReset) {
            initSimulationData();
            locations = gpsLocationRepository.findAll();
        }

        for (GpsLocation loc : locations) {
            // Calculate movement vector along actual highway towards SVGI Campus (11.4406, 77.4989)
            double dLat = CAMPUS_LAT - loc.getLatitude();
            double dLng = CAMPUS_LNG - loc.getLongitude();
            double dist = Math.sqrt(dLat * dLat + dLng * dLng);

            if (dist < 0.003) {
                // Bus reached campus gate!
                loc.setStatus("ARRIVED_GATE");
                loc.setSpeed(0.0);
            } else {
                double step = 0.0012; // ~120 meters per step along highway
                loc.setLatitude(loc.getLatitude() + (dLat / dist) * step);
                loc.setLongitude(loc.getLongitude() + (dLng / dist) * step);
                double heading = (Math.toDegrees(Math.atan2(dLng, dLat)) + 360) % 360;
                loc.setHeading(Math.round(heading * 10.0) / 10.0);
                loc.setSpeed(35.0 + (loc.getBusNumber() % 4) * 4.5);
                loc.setStatus("MOVING");
            }
            loc.setUpdatedAt(LocalDateTime.now());
            gpsLocationRepository.save(loc);
        }

        return getAllLiveLocations();
    }

    private void initSimulationData() {
        // Seed real-world positions on actual Tamil Nadu bus corridors towards Othakkuthirai (11.4406, 77.4989)
        Map<Integer, double[]> busRouteMap = Map.ofEntries(
            Map.entry(25, new double[]{11.4120, 77.5350, 42.5, 315.0}), // Bus 25: Erode Route (SH-15)
            Map.entry(42, new double[]{11.4485, 77.4680, 38.0, 100.0}), // Bus 42: Gobichettipalayam Route
            Map.entry(12, new double[]{11.4440, 77.5850, 45.0, 270.0}), // Bus 12: Bhavani Route
            Map.entry(8,  new double[]{11.3720, 77.5250, 40.0, 340.0}), // Bus 8: Perundurai Route
            Map.entry(1,  new double[]{11.5100, 77.5450, 44.0, 210.0}), // Bus 1: Anthiyur Route
            Map.entry(150, new double[]{11.4650, 77.3750, 48.0, 105.0}), // Bus 150: Sathyamangalam Route
            Map.entry(18, new double[]{11.4280, 77.5180, 41.0, 330.0}), // Bus 18: Modachur / Gobi
            Map.entry(7,  new double[]{11.4510, 77.5620, 39.5, 260.0}), // Bus 7: Kalingarayanpalayam
            Map.entry(55, new double[]{11.3910, 77.4720, 43.0, 45.0}),  // Bus 55: Kunnathur
            Map.entry(88, new double[]{11.4820, 77.4810, 37.0, 175.0}), // Bus 88: Kolappalur
            Map.entry(105, new double[]{11.4010, 77.5510, 46.0, 310.0}), // Bus 105: Chithode
            Map.entry(0,  new double[]{11.4390, 77.4995, 0.0, 0.0})     // Bus 0: Campus Depot / Standby
        );

        for (Map.Entry<Integer, double[]> entry : busRouteMap.entrySet()) {
            int busNo = entry.getKey();
            double[] data = entry.getValue();

            GpsLocation loc = gpsLocationRepository.findByBusNumber(busNo).orElseGet(() -> {
                GpsLocation newLoc = new GpsLocation();
                newLoc.setBusNumber(busNo);
                newLoc.setDeviceId("GPS-HW-" + busNo);
                return newLoc;
            });

            loc.setLatitude(data[0]);
            loc.setLongitude(data[1]);
            loc.setSpeed(data[2]);
            loc.setHeading(data[3]);
            loc.setStatus(data[2] > 0 ? "MOVING" : "STOPPED");
            loc.setUpdatedAt(LocalDateTime.now());
            gpsLocationRepository.save(loc);
        }
    }

    private GpsDTO.LiveBusLocation mapToLiveDTO(GpsLocation loc) {
        GpsDTO.LiveBusLocation dto = new GpsDTO.LiveBusLocation();
        dto.setBusNumber(loc.getBusNumber());
        dto.setLatitude(loc.getLatitude());
        dto.setLongitude(loc.getLongitude());
        dto.setSpeed(loc.getSpeed());
        dto.setHeading(loc.getHeading());
        dto.setStatus(loc.getStatus());
        dto.setUpdatedAt(loc.getUpdatedAt());

        // Enrich with Bus registration & Route details
        Optional<Bus> busOpt = busRepository.findByBusNumber(loc.getBusNumber());
        if (busOpt.isPresent()) {
            Bus bus = busOpt.get();
            dto.setRegistrationNumber(bus.getRegistrationNumber());
            if (bus.getRoute() != null) {
                dto.setRouteName(bus.getRoute().getRouteName());
            }
        } else {
            dto.setRegistrationNumber("TN 33 AA " + String.format("%04d", loc.getBusNumber()));
            dto.setRouteName("College Route #" + loc.getBusNumber());
        }

        // Enrich with Driver details if assigned
        Optional<DriverAssignment> daOpt = driverAssignmentRepository.findActiveByBusNumber(loc.getBusNumber());
        if (daOpt.isPresent() && daOpt.get().getDriver() != null) {
            dto.setDriverName(daOpt.get().getDriver().getName());
            dto.setDriverMobile(daOpt.get().getDriver().getMobileNumber());
        } else {
            dto.setDriverName("Driver #" + loc.getBusNumber());
            dto.setDriverMobile("+91 98765 43210");
        }

        return dto;
    }
}
