package com.college.transport.dto;

import java.time.LocalDateTime;

public class GpsDTO {

    public static class LocationUpdate {
        private Integer busNumber;
        private String deviceId;
        private Double latitude;
        private Double longitude;
        private Double speed;
        private Double heading;
        private String status;

        public LocationUpdate() {}

        public Integer getBusNumber() { return busNumber; }
        public void setBusNumber(Integer busNumber) { this.busNumber = busNumber; }

        public String getDeviceId() { return deviceId; }
        public void setDeviceId(String deviceId) { this.deviceId = deviceId; }

        public Double getLatitude() { return latitude; }
        public void setLatitude(Double latitude) { this.latitude = latitude; }

        public Double getLongitude() { return longitude; }
        public void setLongitude(Double longitude) { this.longitude = longitude; }

        public Double getSpeed() { return speed; }
        public void setSpeed(Double speed) { this.speed = speed; }

        public Double getHeading() { return heading; }
        public void setHeading(Double heading) { this.heading = heading; }

        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }
    }

    public static class LiveBusLocation {
        private Integer busNumber;
        private String registrationNumber;
        private String routeName;
        private String driverName;
        private String driverMobile;
        private Double latitude;
        private Double longitude;
        private Double speed;
        private Double heading;
        private String status;
        private LocalDateTime updatedAt;

        public LiveBusLocation() {}

        public Integer getBusNumber() { return busNumber; }
        public void setBusNumber(Integer busNumber) { this.busNumber = busNumber; }

        public String getRegistrationNumber() { return registrationNumber; }
        public void setRegistrationNumber(String registrationNumber) { this.registrationNumber = registrationNumber; }

        public String getRouteName() { return routeName; }
        public void setRouteName(String routeName) { this.routeName = routeName; }

        public String getDriverName() { return driverName; }
        public void setDriverName(String driverName) { this.driverName = driverName; }

        public String getDriverMobile() { return driverMobile; }
        public void setDriverMobile(String driverMobile) { this.driverMobile = driverMobile; }

        public Double getLatitude() { return latitude; }
        public void setLatitude(Double latitude) { this.latitude = latitude; }

        public Double getLongitude() { return longitude; }
        public void setLongitude(Double longitude) { this.longitude = longitude; }

        public Double getSpeed() { return speed; }
        public void setSpeed(Double speed) { this.speed = speed; }

        public Double getHeading() { return heading; }
        public void setHeading(Double heading) { this.heading = heading; }

        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }

        public LocalDateTime getUpdatedAt() { return updatedAt; }
        public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
    }
}
