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

    // Base coordinates around College Campus (Erode / Western TN region defaults)
    private static final double CAMPUS_LAT = 11.2850;
    private static final double CAMPUS_LNG = 77.5850;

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
        if (locations.isEmpty()) {
            // Seed initial simulator locations if none exist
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
        return gpsLocationRepository.findByBusNumber(busNumber).map(this::mapToLiveDTO);
    }

    public List<GpsDTO.LiveBusLocation> triggerSimulationStep() {
        List<GpsLocation> locations = gpsLocationRepository.findAll();
        if (locations.isEmpty()) {
            initSimulationData();
            locations = gpsLocationRepository.findAll();
        }

        for (GpsLocation loc : locations) {
            double currentStep = busStepMap.getOrDefault(loc.getBusNumber(), (double) loc.getBusNumber() * 5.0);
            currentStep += 0.0015; // Move slightly along route
            busStepMap.put(loc.getBusNumber(), currentStep);

            // Calculate small orbital movement towards campus
            double angle = currentStep % (2 * Math.PI);
            double radius = 0.05 + (loc.getBusNumber() % 4) * 0.02; // radius ~ 5-10km

            double newLat = CAMPUS_LAT + Math.sin(angle) * radius;
            double newLng = CAMPUS_LNG + Math.cos(angle) * radius;
            double speed = 40.0 + (Math.sin(angle * 2) * 15.0); // 25-55 km/h
            double heading = (Math.toDegrees(angle) + 90) % 360;

            loc.setLatitude(newLat);
            loc.setLongitude(newLng);
            loc.setSpeed(Math.round(speed * 10.0) / 10.0);
            loc.setHeading(Math.round(heading * 10.0) / 10.0);
            loc.setStatus(speed < 5 ? "STOPPED" : "MOVING");
            loc.setUpdatedAt(LocalDateTime.now());

            gpsLocationRepository.save(loc);
        }

        return getAllLiveLocations();
    }

    private void initSimulationData() {
        // Create demo positions for Bus 25, 42, 12, 08, 01, 150
        int[] demoBuses = {25, 42, 12, 8, 1, 150};
        for (int busNo : demoBuses) {
            if (gpsLocationRepository.findByBusNumber(busNo).isEmpty()) {
                double offset = busNo * 0.015;
                GpsLocation loc = new GpsLocation(
                    busNo,
                    "GPS-HW-" + busNo,
                    CAMPUS_LAT + (offset % 0.04) - 0.02,
                    CAMPUS_LNG + ((offset * 1.5) % 0.04) - 0.02,
                    42.5,
                    120.0,
                    "MOVING"
                );
                gpsLocationRepository.save(loc);
            }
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
