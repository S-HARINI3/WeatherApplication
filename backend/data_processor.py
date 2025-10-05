import numpy as np
from datetime import datetime

class DataProcessor:
    def __init__(self):
        self.thresholds = {
            'very_hot': {'temp': 32},  # 32°C = 89.6°F
            'very_cold': {'temp': 0},   # 0°C = 32°F
            'very_windy': {'wind_speed': 11},  # 11 m/s = ~25 mph
            'very_wet': {'precip': 25},  # 25 mm = ~1 inch
            'uncomfortable': {'humidity': 80, 'temp': 27}  # 80% humidity and 27°C+
        }
    
    def calculate_probabilities(self, historical_data, conditions, target_month, target_day):
        """
        Calculate probabilities for specified weather conditions
        """
        results = {
            'summary': [],
            'analysis': []
        }
        
        for condition in conditions:
            probability, description, analysis_data = self._calculate_condition_probability(
                historical_data, condition, target_month, target_day
            )
            
            results['summary'].append({
                'condition': condition,
                'probability': probability,
                'description': description
            })
            
            results['analysis'].append(analysis_data)
            
        return results
    
    def _calculate_condition_probability(self, data, condition, target_month, target_day):
        """
        Calculate probability for a specific condition
        """
        threshold = self.thresholds[condition]
        years = list(data['temperature'].keys())
        occurrences = 0
        yearly_probabilities = []
        
        for year in years:
            # Check if condition occurred on target date across years
            date_key = f"{year}-{target_month:02d}-{target_day:02d}"
            
            if self._check_condition(data, condition, date_key, threshold):
                occurrences += 1
                
            # Calculate yearly probability for trend analysis
            yearly_prob = self._calculate_yearly_probability(data, condition, threshold, year, target_month)
            yearly_probabilities.append(yearly_prob)
        
        total_years = len(years)
        probability = round((occurrences / total_years) * 100, 1) if total_years > 0 else 0
        
        description = self._generate_description(condition, probability, total_years)
        
        analysis_data = {
            'condition': condition,
            'years': years,
            'probabilities': yearly_probabilities,
            'threshold': threshold
        }
        
        return probability, description, analysis_data
    
    def _check_condition(self, data, condition, date_key, threshold):
        """
        Check if specific condition occurred on given date
        """
        try:
            if condition == 'very_hot':
                temp = data['temperature'][int(date_key[:4])][date_key]
                return temp >= threshold['temp']
                
            elif condition == 'very_cold':
                temp = data['temperature'][int(date_key[:4])][date_key]
                return temp <= threshold['temp']
                
            elif condition == 'very_windy':
                wind_speed = data['wind_speed'][int(date_key[:4])][date_key]
                return wind_speed >= threshold['wind_speed']
                
            elif condition == 'very_wet':
                precip = data['precipitation'][int(date_key[:4])][date_key]
                return precip >= threshold['precip']
                
            elif condition == 'uncomfortable':
                temp = data['temperature'][int(date_key[:4])][date_key]
                humidity = data['humidity'][int(date_key[:4])][date_key]
                return (temp >= threshold['temp'] and humidity >= threshold['humidity'])
                
        except KeyError:
            return False
            
        return False
    
    def _calculate_yearly_probability(self, data, condition, threshold, year, target_month):
        """
        Calculate probability for a condition in a specific year and month
        """
        # For simplicity, we'll calculate for the target month across all years
        # In a full implementation, this would analyze the specific month across days
        monthly_occurrences = 0
        total_days = 0
        
        year_data = data['temperature'][year]
        for date_key, temp in year_data.items():
            date_month = int(date_key[5:7])
            if date_month == target_month:
                total_days += 1
                if self._check_condition(data, condition, date_key, threshold):
                    monthly_occurrences += 1
        
        probability = round((monthly_occurrences / total_days) * 100, 1) if total_days > 0 else 0
        return probability
    
    def _generate_description(self, condition, probability, total_years):
        """
        Generate human-readable description of the probability
        """
        condition_names = {
            'very_hot': 'very hot temperatures (above 32°C/90°F)',
            'very_cold': 'very cold temperatures (below 0°C/32°F)', 
            'very_windy': 'very windy conditions (above 25 mph)',
            'very_wet': 'very wet conditions (above 1 inch rain)',
            'uncomfortable': 'very uncomfortable conditions (high heat and humidity)'
        }
        
        if probability < 10:
            likelihood = "very unlikely"
        elif probability < 30:
            likelihood = "unlikely"
        elif probability < 50:
            likelihood = "somewhat likely"
        elif probability < 70:
            likelihood = "likely"
        else:
            likelihood = "very likely"
        
        return f"Based on {total_years} years of historical data, {condition_names[condition]} are {likelihood} on this date."