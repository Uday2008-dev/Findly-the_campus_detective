"""Geospatial utilities for distance calculation and bounding-box filtering.

Uses Haversine formula in Python (works identically with SQLite and PostgreSQL).
When deployed with PostgreSQL + PostGIS, swap query filtering to ST_DWithin on
a GEOGRAPHY(Point, 4326) column using the SQL reference helper below.
"""
import math

EARTH_RADIUS_KM = 6371.0088


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Great-circle distance between two WGS84 points in kilometers."""
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)
    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    return EARTH_RADIUS_KM * c


def bounding_box(lat: float, lon: float, radius_km: float) -> tuple[float, float, float, float]:
    """Return (min_lat, max_lat, min_lon, max_lon) around a point for fast pre-filtering."""
    lat_delta = radius_km / 111.045
    cos_lat = max(0.01, abs(math.cos(math.radians(lat))))
    lon_delta = radius_km / (111.045 * cos_lat)
    return (lat - lat_delta, lat + lat_delta, lon - lon_delta, lon + lon_delta)


POSTGIS_SCHEMA_SQL = """
-- Optional PostGIS acceleration when DATABASE_URL points to PostgreSQL + PostGIS:
CREATE EXTENSION IF NOT EXISTS postgis;
ALTER TABLE items ADD COLUMN IF NOT EXISTS geom geography(Point, 4326);
UPDATE items SET geom = ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)::geography WHERE geom IS NULL;
CREATE INDEX IF NOT EXISTS idx_items_geom ON items USING GIST (geom);
-- Query example:
-- SELECT id FROM items WHERE ST_DWithin(geom, ST_MakePoint(:lng, :lat)::geography, :radius_meters);
"""
