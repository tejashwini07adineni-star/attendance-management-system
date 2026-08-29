"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.haversineDistance = haversineDistance;
exports.isAccuracyAcceptable = isAccuracyAcceptable;
exports.isValidCoordinate = isValidCoordinate;
/**
 * Haversine formula: calculates the great-circle distance between two points
 * on Earth given their latitude and longitude in decimal degrees.
 * Returns distance in meters.
 */
function haversineDistance(lat1, lon1, lat2, lon2) {
    const R = 6371000; // Earth's radius in meters
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) *
            Math.cos(toRad(lat2)) *
            Math.sin(dLon / 2) *
            Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c; // distance in meters
}
/**
 * Checks whether a student's GPS accuracy is acceptable.
 * Returns true if accuracy is within the threshold.
 */
function isAccuracyAcceptable(accuracy, threshold) {
    return accuracy > 0 && accuracy <= threshold;
}
/**
 * Validates location coordinates are reasonable.
 */
function isValidCoordinate(lat, lon) {
    return (typeof lat === 'number' &&
        typeof lon === 'number' &&
        lat >= -90 &&
        lat <= 90 &&
        lon >= -180 &&
        lon <= 180 &&
        !isNaN(lat) &&
        !isNaN(lon));
}
//# sourceMappingURL=haversine.js.map