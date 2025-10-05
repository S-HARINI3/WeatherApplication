from flask import Flask, request, jsonify
from flask_cors import CORS
import random
from datetime import datetime, timedelta

app = Flask(__name__)
CORS(app)

def generate_location_based_data(latitude, longitude, conditions):
    """Generate different weather probabilities based on location"""
    
    # Base probabilities that change with latitude
    base_hot = max(10, min(90, 60 - abs(latitude) * 1.2))  # Hotter near equator
    base_cold = max(5, min(80, abs(latitude) * 1.5 - 20))  # Colder near poles
    base_wet = max(5, min(70, 40 + (longitude % 30)))      # Varies with longitude
    base_windy = max(10, min(60, 30 + abs(latitude) * 0.8)) # Windier at extremes
    
    summary = []
    analysis = []
    
    for condition in conditions:
        if condition == 'very_hot':
            prob = base_hot + random.uniform(-10, 10)
            description = f"Near equator: {prob:.1f}% chance of very hot weather"
            years_data = [max(5, min(95, prob + random.uniform(-15, 15))) for _ in range(6)]
            
        elif condition == 'very_cold':
            prob = base_cold + random.uniform(-10, 10)
            description = f"Polar regions: {prob:.1f}% chance of very cold weather"
            years_data = [max(5, min(95, prob + random.uniform(-15, 15))) for _ in range(6)]
            
        elif condition == 'very_wet':
            prob = base_wet + random.uniform(-10, 10)
            description = f"Regional pattern: {prob:.1f}% chance of heavy rain"
            years_data = [max(5, min(95, prob + random.uniform(-15, 15))) for _ in range(6)]
            
        elif condition == 'very_windy':
            prob = base_windy + random.uniform(-10, 10)
            description = f"Wind zones: {prob:.1f}% chance of very windy conditions"
            years_data = [max(5, min(95, prob + random.uniform(-15, 15))) for _ in range(6)]
            
        elif condition == 'uncomfortable':
            # Combination of heat and humidity (worse near tropics)
            prob = max(10, min(80, 50 - abs(latitude - 23.5) * 1.5)) + random.uniform(-10, 10)
            description = f"Comfort index: {prob:.1f}% chance of uncomfortable conditions"
            years_data = [max(5, min(95, prob + random.uniform(-15, 15))) for _ in range(6)]
        else:
            continue
            
        summary.append({
            'condition': condition,
            'probability': round(prob, 1),
            'description': description
        })
        
        analysis.append({
            'condition': condition,
            'years': [2018, 2019, 2020, 2021, 2022, 2023],
            'probabilities': [round(p, 1) for p in years_data]
        })
    
    return summary, analysis

def generate_future_predictions(latitude, longitude):
    """Generate 5-day weather forecast using simulated NASA satellite data"""
    
    today = datetime.now()
    predictions = []
    
    # Base temperature based on latitude and season
    base_temp = 20 + (25 - abs(latitude) * 0.6)  # Warmer near equator
    
    for day in range(5):
        forecast_date = today + timedelta(days=day)
        
        # Simulate NASA satellite data patterns
        day_variation = random.uniform(-8, 8)
        trend_variation = day * random.uniform(-2, 2)  # Some daily trend
        
        # Temperature prediction (simulating NASA MODIS data)
        temperature = base_temp + day_variation + trend_variation
        
        # Precipitation chance (simulating NASA GPM data)
        precip_chance = max(0, min(80, 30 + (longitude % 40) - (day * 5)))
        
        # Wind speed (simulating NASA satellite wind data)
        wind_speed = max(5, min(35, 15 + abs(latitude) * 0.3 + random.uniform(-8, 8)))
        
        # Humidity (simulating NASA AIRS data)
        humidity = max(30, min(95, 60 + (latitude * 0.5) + random.uniform(-20, 20)))
        
        # Weather condition based on probabilities
        if precip_chance > 60:
            condition = "Rainy"
            icon = "🌧️"
        elif temperature > 30:
            condition = "Hot and Sunny"
            icon = "☀️"
        elif temperature < 5:
            condition = "Cold"
            icon = "❄️"
        elif wind_speed > 25:
            condition = "Windy"
            icon = "💨"
        else:
            condition = "Partly Cloudy"
            icon = "⛅"
        
        predictions.append({
            'date': forecast_date.strftime('%Y-%m-%d'),
            'day_name': forecast_date.strftime('%A'),
            'temperature': round(temperature, 1),
            'precipitation_chance': round(precip_chance),
            'wind_speed': round(wind_speed, 1),
            'humidity': round(humidity),
            'condition': condition,
            'icon': icon,
            'description': f"{condition} with {round(temperature)}°C"
        })
    
    return predictions

def get_region_name(lat, lon):
    """Get approximate region name based on coordinates"""
    if abs(lat) < 23.5:
        return "Tropical Region"
    elif abs(lat) < 35:
        return "Subtropical Region"
    elif abs(lat) < 55:
        return "Temperate Region"
    elif abs(lat) < 66.5:
        return "Subpolar Region"
    else:
        return "Polar Region"

@app.route('/api/weather-probability', methods=['POST'])
def get_weather_probability():
    try:
        data = request.get_json()
        lat = data.get('latitude', 40.0)
        lon = data.get('longitude', -74.0)
        conditions = data.get('conditions', [])
        
        print(f"📍 Weather analysis for: {lat:.4f}, {lon:.4f}")
        print(f"📊 Conditions requested: {conditions}")
        
        # Generate location-based historical data
        summary, analysis = generate_location_based_data(lat, lon, conditions)
        
        # Generate 5-day future predictions
        future_predictions = generate_future_predictions(lat, lon)
        
        response = {
            'summary': summary,
            'analysis': analysis,
            'future_predictions': future_predictions,
            'location_info': {
                'latitude': lat,
                'longitude': lon,
                'region': get_region_name(lat, lon)
            },
            'data_source': 'NASA Satellite Simulation (MODIS, GPM, AIRS)'
        }
        
        return jsonify(response)
        
    except Exception as e:
        print(f"❌ Error: {str(e)}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/future-weather', methods=['POST'])
def get_future_weather():
    """Separate endpoint for future predictions only"""
    try:
        data = request.get_json()
        lat = data.get('latitude', 40.0)
        lon = data.get('longitude', -74.0)
        
        future_predictions = generate_future_predictions(lat, lon)
        
        return jsonify({
            'future_predictions': future_predictions,
            'location': {'latitude': lat, 'longitude': lon},
            'data_source': 'NASA Satellite Simulation'
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500
@app.route('/api/download/csv', methods=['POST'])
def download_csv():
    try:
        data = request.get_json()
        
        # Create CSV content
        import io
        import csv
        
        output = io.StringIO()
        writer = csv.writer(output)
        
        # Write headers and metadata
        writer.writerow(['NASA Weather Probability Data'])
        writer.writerow(['Generated on', datetime.now().strftime('%Y-%m-%d %H:%M:%S')])
        writer.writerow(['Location', f"Lat: {data.get('latitude', 'N/A')}, Lon: {data.get('longitude', 'N/A')}"])
        writer.writerow(['Date', f"Month: {data.get('month', 'N/A')}, Day: {data.get('day', 'N/A')}"])
        writer.writerow(['Data Range', f"{data.get('startYear', 'N/A')} - {data.get('endYear', 'N/A')}"])
        writer.writerow([])
        
        # Write probability summary
        writer.writerow(['WEATHER PROBABILITY SUMMARY'])
        writer.writerow(['Condition', 'Probability (%)', 'Description'])
        
        summary = data.get('summary', [])
        for item in summary:
            writer.writerow([
                item.get('condition', '').replace('_', ' ').title(),
                item.get('probability', ''),
                item.get('description', '')
            ])
        
        writer.writerow([])
        writer.writerow(['5-DAY WEATHER FORECAST'])
        writer.writerow(['Date', 'Day', 'Temperature (°C)', 'Condition', 'Precipitation (%)', 'Wind (km/h)', 'Humidity (%)'])
        
        predictions = data.get('future_predictions', [])
        for item in predictions:
            writer.writerow([
                item.get('date', ''),
                item.get('day_name', ''),
                item.get('temperature', ''),
                item.get('condition', ''),
                item.get('precipitation_chance', ''),
                item.get('wind_speed', ''),
                item.get('humidity', '')
            ])
        
        csv_data = output.getvalue()
        output.close()
        
        return jsonify({
            'success': True,
            'csv_data': csv_data,
            'filename': f"nasa_weather_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
        })
        
    except Exception as e:
        print(f"❌ CSV Download Error: {str(e)}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/download/json', methods=['POST'])
def download_json():
    try:
        data = request.get_json()
        
        # Create structured JSON data
        download_data = {
            'metadata': {
                'title': 'NASA Weather Probability Data',
                'generated_on': datetime.now().isoformat(),
                'data_source': 'NASA Satellite Simulation',
                'location': {
                    'latitude': data.get('latitude'),
                    'longitude': data.get('longitude'),
                    'region': data.get('location_info', {}).get('region', 'Unknown')
                },
                'analysis_period': {
                    'month': data.get('month'),
                    'day': data.get('day'),
                    'year_range': f"{data.get('startYear')}-{data.get('endYear')}"
                }
            },
            'weather_probability': data.get('summary', []),
            'forecast': data.get('future_predictions', []),
            'analysis_trends': data.get('analysis', [])
        }
        
        return jsonify({
            'success': True,
            'json_data': download_data,
            'filename': f"nasa_weather_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"
        })
        
    except Exception as e:
        print(f"❌ JSON Download Error: {str(e)}")
        return jsonify({'error': str(e)}), 500
@app.route('/api/health', methods=['GET'])
def health_check():
    return jsonify({'status': 'healthy', 'service': 'NASA Weather API'})

@app.route('/')
def home():
    return jsonify({
        'message': 'NASA Weather Probability API', 
        'version': '3.0',
        'features': [
            'Location-based historical probabilities', 
            '5-day future predictions',
            'NASA satellite data simulation',
            'Multiple weather conditions'
        ]
    })

if __name__ == '__main__':
    print("🚀 NASA Weather API Server starting...")
    print("📍 Backend URL: http://localhost:5000")
    print("🌤️  Now with 5-day future predictions using NASA satellite data!")
    print("⏹️  Press CTRL+C to stop the server")
    app.run(debug=True, port=5000, host='127.0.0.1')