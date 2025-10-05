import requests
import pandas as pd
from datetime import datetime
import numpy as np

class NASAAPI:
    def __init__(self):
        self.giovanni_base_url = "https://giovanni.gsfc.nasa.gov/giovanni"
        self.ges_disc_url = "https://disc.gsfc.nasa.gov/opendap"
        
    def fetch_historical_data(self, lat, lon, start_year, end_year):
        """
        Fetch historical weather data from NASA APIs
        This is a simplified implementation that would be expanded
        to use actual NASA data services
        """
        
        # For demonstration, we'll generate synthetic data
        # In a real implementation, this would call:
        # - Giovanni API for time series data
        # - GES DISC for specific variables
        # - Data Rods for hydrological data
        
        data = {
            'temperature': self.generate_temperature_data(lat, lon, start_year, end_year),
            'precipitation': self.generate_precipitation_data(lat, lon, start_year, end_year),
            'wind_speed': self.generate_wind_data(lat, lon, start_year, end_year),
            'humidity': self.generate_humidity_data(lat, lon, start_year, end_year)
        }
        
        return data
    
    def generate_temperature_data(self, lat, lon, start_year, end_year):
        """Generate synthetic temperature data based on latitude"""
        years = range(start_year, end_year + 1)
        data = {}
        
        for year in years:
            # Base temperature varies with latitude
            base_temp = 25 - (abs(lat) * 0.7)
            
            # Add some year-to-year variation
            year_variation = np.random.normal(0, 2)
            
            # Generate daily temperatures with seasonal variation
            daily_temps = {}
            for month in range(1, 13):
                for day in range(1, 29):  # Simplified - all months have 28 days
                    date_key = f"{year}-{month:02d}-{day:02d}"
                    # Seasonal variation (sinusoidal)
                    day_of_year = (month - 1) * 28 + day
                    seasonal_variation = 15 * np.sin(2 * np.pi * (day_of_year - 80) / 365)
                    
                    # Daily variation
                    daily_variation = np.random.normal(0, 5)
                    
                    temp = base_temp + seasonal_variation + year_variation + daily_variation
                    daily_temps[date_key] = max(-30, min(50, temp))  # Reasonable bounds
                    
            data[year] = daily_temps
            
        return data
    
    def generate_precipitation_data(self, lat, lon, start_year, end_year):
        """Generate synthetic precipitation data"""
        years = range(start_year, end_year + 1)
        data = {}
        
        for year in years:
            daily_precip = {}
            for month in range(1, 13):
                for day in range(1, 29):
                    date_key = f"{year}-{month:02d}-{day:02d}"
                    # Higher precipitation near equator and coastal areas
                    base_prob = 0.3 - (abs(lat) * 0.005) + (abs(lon) * 0.001)
                    
                    if np.random.random() < base_prob:
                        # Generate precipitation amount (mm)
                        precip = np.random.gamma(2, 2)  # Skewed distribution for rainfall
                        daily_precip[date_key] = precip
                    else:
                        daily_precip[date_key] = 0
                        
            data[year] = daily_precip
            
        return data
    
    def generate_wind_data(self, lat, lon, start_year, end_year):
        """Generate synthetic wind speed data"""
        years = range(start_year, end_year + 1)
        data = {}
        
        for year in years:
            daily_wind = {}
            for month in range(1, 13):
                for day in range(1, 29):
                    date_key = f"{year}-{month:02d}-{day:02d}"
                    # Base wind speed with some seasonal and random variation
                    base_wind = 5 + (abs(lat) * 0.1)  # Generally windier at higher latitudes
                    seasonal_variation = 3 * np.sin(2 * np.pi * (month - 1) / 12)
                    daily_variation = np.random.normal(0, 2)
                    
                    wind_speed = max(0, base_wind + seasonal_variation + daily_variation)
                    daily_wind[date_key] = wind_speed
                    
            data[year] = daily_wind
            
        return data
    
    def generate_humidity_data(self, lat, lon, start_year, end_year):
        """Generate synthetic humidity data"""
        years = range(start_year, end_year + 1)
        data = {}
        
        for year in years:
            daily_humidity = {}
            for month in range(1, 13):
                for day in range(1, 29):
                    date_key = f"{year}-{month:02d}-{day:02d}"
                    # Higher humidity in summer, near coasts
                    base_humidity = 60 + (abs(lat) * 0.5)
                    seasonal_variation = 20 * np.sin(2 * np.pi * (month - 7) / 12)
                    daily_variation = np.random.normal(0, 10)
                    
                    humidity = max(10, min(100, base_humidity + seasonal_variation + daily_variation))
                    daily_humidity[date_key] = humidity
                    
            data[year] = daily_humidity
            
        return data