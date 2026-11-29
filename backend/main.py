from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import requests

app = FastAPI(
    title="AIRWISE AI",
    description="AI-Powered Smart Air Pollution Intelligence System",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def home():
    return {
        "project": "AIRWISE AI",
        "message": "Backend is running successfully!"
    }


@app.get("/api/health")
def health():
    return {
        "status": "healthy",
        "backend": "connected"
    }


@app.get("/api/modules")
def modules():
    return {
        "modules": [
            "Air Quality Monitoring",
            "Pollution Source Identification",
            "Source Contribution Estimation",
            "Hotspot Detection",
            "Pollution Forecasting",
            "Mitigation Simulation",
            "Intelligent Alerts"
        ]
    }


@app.get("/api/air-quality")
def get_air_quality():

    url = "https://air-quality-api.open-meteo.com/v1/air-quality"

    params = {
        "latitude": 17.3850,
        "longitude": 78.4867,
        "current": "pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,us_aqi",
        "timezone": "Asia/Kolkata"
    }

    try:
        response = requests.get(url, params=params, timeout=20)
        response.raise_for_status()
        data = response.json()

        current = data.get("current", {})

        if not current:
            raise HTTPException(
                status_code=502,
                detail="Air quality data unavailable"
            )

        return {
            "location": "Hyderabad, India",
            "updated_at": current.get("time"),
            "aqi": current.get("us_aqi"),
            "readings": [
                {
                    "name": "PM2.5",
                    "value": current.get("pm2_5"),
                    "unit": "µg/m³"
                },
                {
                    "name": "PM10",
                    "value": current.get("pm10"),
                    "unit": "µg/m³"
                },
                {
                    "name": "NO2",
                    "value": current.get("nitrogen_dioxide"),
                    "unit": "µg/m³"
                },
                {
                    "name": "SO2",
                    "value": current.get("sulphur_dioxide"),
                    "unit": "µg/m³"
                }
            ],
            "source": "Open-Meteo",
            "data_type": "Model-based estimate"
        }

    except requests.RequestException as error:
        raise HTTPException(
            status_code=502,
            detail=f"Unable to fetch data: {str(error)}"
        )


@app.get("/api/location-air-quality")
def get_location_air_quality(city: str):

    try:
        # Step 1: Find location coordinates
        geo_url = "https://geocoding-api.open-meteo.com/v1/search"

        geo_params = {
            "name": city,
            "count": 1,
            "language": "en",
            "format": "json"
        }

        geo_response = requests.get(
            geo_url,
            params=geo_params,
            timeout=20
        )

        geo_response.raise_for_status()
        geo_data = geo_response.json()

        results = geo_data.get("results", [])

        if not results:
            raise HTTPException(
                status_code=404,
                detail="Location not found"
            )

        location = results[0]

        latitude = location["latitude"]
        longitude = location["longitude"]

        # Step 2: Get current and hourly air-quality estimates
        air_url = "https://air-quality-api.open-meteo.com/v1/air-quality"

        air_params = {
            "latitude": latitude,
            "longitude": longitude,
            "current": "pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,us_aqi",
            "hourly": "pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,us_aqi",
            "forecast_days": 2,
            "timezone": "Asia/Kolkata"
        }

        air_response = requests.get(
            air_url,
            params=air_params,
            timeout=20
        )

        air_response.raise_for_status()
        air_data = air_response.json()

        current = air_data.get("current", {})
        hourly = air_data.get("hourly", {})

        if not current:
            raise HTTPException(
                status_code=502,
                detail="Air-quality data unavailable"
            )

        # Step 3: Prepare six hourly forecast points
        forecast_data = []

        times = hourly.get("time", [])
        aqi_values = hourly.get("us_aqi", [])

        current_time = current.get("time")

        if current_time in times:
            start_index = times.index(current_time)
        else:
            start_index = 0

        end_index = min(
            start_index + 6,
            len(times),
            len(aqi_values)
        )

        for index in range(start_index, end_index):
            forecast_data.append({
                "time": times[index],
                "aqi": aqi_values[index]
            })

        # Step 4: Return air-quality information
        return {
            "location": location.get("name"),
            "country": location.get("country"),
            "latitude": latitude,
            "longitude": longitude,
            "aqi": current.get("us_aqi"),
            "updated_at": current.get("time"),
            "forecast": forecast_data,
            "readings": {
                "PM2.5": current.get("pm2_5"),
                "PM10": current.get("pm10"),
                "NO2": current.get("nitrogen_dioxide"),
                "SO2": current.get("sulphur_dioxide")
            },
            "data_type": "Model-based estimate",
            "source": "Open-Meteo"
        }

    except requests.RequestException:
        raise HTTPException(
            status_code=502,
            detail="Unable to retrieve location or air-quality data"
        )


@app.get("/api/source-analysis")
def source_analysis(city: str):

    try:
        air_data = get_location_air_quality(city)
        readings = air_data.get("readings", {})

        pm25 = readings.get("PM2.5")
        pm10 = readings.get("PM10")
        no2 = readings.get("NO2")
        so2 = readings.get("SO2")

        possible_sources = []

        scores = {
            "Transportation": 0,
            "Industrial": 0,
            "Road dust": 0,
            "Other": 0
        }

        # Rule-based pollutant screening
        if pm25 is not None and pm25 > 35:
            scores["Other"] += (float(pm25) / 35) - 1

            possible_sources.append({
                "source": "Fine-particle combustion sources",
                "evidence": "PM2.5 is elevated",
                "confidence": "Screening indicator"
            })

        if pm10 is not None and pm10 > 50:
            scores["Road dust"] += (float(pm10) / 50) - 1

            possible_sources.append({
                "source": "Dust and coarse-particle sources",
                "evidence": "PM10 is elevated",
                "confidence": "Screening indicator"
            })

        if no2 is not None and no2 > 25:
            scores["Transportation"] += (float(no2) / 25) - 1

            possible_sources.append({
                "source": "Traffic and combustion-related sources",
                "evidence": "NO2 is elevated",
                "confidence": "Screening indicator"
            })

        if so2 is not None and so2 > 20:
            scores["Industrial"] += (float(so2) / 20) - 1

            possible_sources.append({
                "source": "Fuel combustion and possible industrial sources",
                "evidence": "SO2 is elevated",
                "confidence": "Screening indicator"
            })

        # Calculate normalized screening percentages
        total_score = sum(scores.values())

        if total_score > 0:

            source_percentages = {
                name: round((score / total_score) * 100, 1)
                for name, score in scores.items()
            }

            difference = round(
                100 - sum(source_percentages.values()), 1
            )

            highest_source = max(
                source_percentages,
                key=source_percentages.get
            )

            source_percentages[highest_source] = round(
                source_percentages[highest_source] + difference,
                1
            )

        else:
            source_percentages = None

        if not possible_sources:
            possible_sources.append({
                "source": "No elevated indicator detected by these rules",
                "evidence": "Available readings did not cross screening thresholds",
                "confidence": "Limited assessment"
            })

        return {
            "location": air_data.get("location"),
            "possible_sources": possible_sources,
            "source_percentages": source_percentages,
            "method": "Normalized rule-based screening indicators",
            "important_note": (
                "Percentages are illustrative screening scores, not "
                "measured or scientifically validated source contributions."
            )
        }

    except requests.RequestException:
        raise HTTPException(
            status_code=502,
            detail="Unable to retrieve air-quality data"
        )


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)