package com.college.transport.repository;

import com.college.transport.entity.GpsLocation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface GpsLocationRepository extends JpaRepository<GpsLocation, Long> {
    Optional<GpsLocation> findByBusNumber(Integer busNumber);
    Optional<GpsLocation> findByDeviceId(String deviceId);
}
