/**
 * Haversine formula: calculates the great-circle distance between two points
 * on Earth given their latitude and longitude in decimal degrees.
 * Returns distance in meters.
 */
export declare function haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number;
/**
 * Checks whether a student's GPS accuracy is acceptable.
 * Returns true if accuracy is within the threshold.
 */
export declare function isAccuracyAcceptable(accuracy: number, threshold: number): boolean;
/**
 * Validates location coordinates are reasonable.
 */
export declare function isValidCoordinate(lat: number, lon: number): boolean;
//# sourceMappingURL=haversine.d.ts.map