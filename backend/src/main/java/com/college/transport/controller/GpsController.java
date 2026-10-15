package com.college.transport.controller;

import com.college.transport.dto.GpsDTO;
import com.college.transport.service.GpsService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/gps")
@CrossOrigin(origins = "*", maxAge = 3600)
public class GpsController {

    @Autowired
    private GpsService gpsService;

    @PostMapping("/update")
    public ResponseEntity<GpsDTO.LiveBusLocation> updateLocation(@RequestBody GpsDTO.LocationUpdate updateRequest) {
        GpsDTO.LiveBusLocation updated = gpsService.updateLocation(updateRequest);
        return ResponseEntity.ok(updated);
    }

    // Hardware GPS Vendor Webhook integration endpoint (Accepts JSON telemetry)
    @PostMapping("/webhook")
    public ResponseEntity<GpsDTO.LiveBusLocation> vendorGpsWebhook(@RequestBody GpsDTO.LocationUpdate webhookPayload) {
        GpsDTO.LiveBusLocation updated = gpsService.updateLocation(webhookPayload);
        return ResponseEntity.ok(updated);
    }

    @GetMapping("/live")
    public ResponseEntity<List<GpsDTO.LiveBusLocation>> getAllLiveLocations() {
        List<GpsDTO.LiveBusLocation> locations = gpsService.getAllLiveLocations();
        return ResponseEntity.ok(locations);
    }

    @GetMapping("/bus/{busNumber}")
    public ResponseEntity<?> getBusLocation(@PathVariable Integer busNumber) {
        return gpsService.getLiveLocationForBus(busNumber)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/simulator/step")
    public ResponseEntity<List<GpsDTO.LiveBusLocation>> triggerSimulatorStep() {
        List<GpsDTO.LiveBusLocation> simulated = gpsService.triggerSimulationStep();
        return ResponseEntity.ok(simulated);
    }
}
