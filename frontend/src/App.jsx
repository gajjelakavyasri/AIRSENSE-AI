
import { useEffect, useState } from "react";
import axios from "axios";
import {
  Activity, Wind, Cloud, MapPin, TrendingUp,
 Factory, Car, Construction,
  Leaf, ShieldCheck, RefreshCw
} from "lucide-react";
import "./App.css";



const sourceData = [
  { name: "Transportation", value: 30, color: "#38bdf8", icon: Car },
  { name: "Industrial", value: 25, color: "#f59e0b", icon: Factory },
  { name: "Road dust", value: 20, color: "#a78bfa", icon: Construction },
  { name: "Residential", value: 15, color: "#2dd4bf", icon: Leaf },
  { name: "Other", value: 10, color: "#64748b", icon: Cloud }
]
function getAQIStatus(aqi) {
  if (aqi === null || aqi === undefined) {
    return "Unavailable";
  }

  if (aqi <= 50) return "Good";
  if (aqi <= 100) return "Moderate";
  if (aqi <= 150) return "Unhealthy for Sensitive Groups";
  if (aqi <= 200) return "Unhealthy";
  if (aqi <= 300) return "Very Unhealthy";

  return "Hazardous";
}
function getHighestMeasuredPollutant(readings) {
  if (!readings) return "Unavailable";

  const pollutants = Object.entries(readings)
    .filter(([name, value]) =>
      ["PM2.5", "PM10", "NO2", "SO2"].includes(name) &&
      value !== null &&
      value !== undefined &&
      Number.isFinite(Number(value))
    );

  if (pollutants.length === 0) return "Unavailable";

  return pollutants.reduce((highest, current) =>
    Number(current[1]) > Number(highest[1])
      ? current
      : highest
  )[0];
}

function getHotspotExplanation(aqi, pollutant) {
  const status = getAQIStatus(aqi);

  if (status === "Unavailable") {
    return "AQI data is unavailable for this location.";
  }

  if (pollutant === "Unavailable") {
    return `The estimated AQI is ${aqi} (${status}), but pollutant details are unavailable.`;
  }

  return `The estimated AQI is ${aqi} (${status}). ${pollutant} has the highest numerical reading among the available pollutants.`;
}

function App() {
  const [selectedModule, setSelectedModule] = useState("");
  const [connection, setConnection] = useState("Checking");
  const [modules, setModules] = useState([]);
  const [updated, setUpdated] = useState("Demo dataset");
  const [readings, setReadings] = useState([]);
  const [aqi, setAqi] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchCity, setSearchCity] = useState("");
  const [searchedLocation, setSearchedLocation] = useState(null);
  const [mitigationReduction, setMitigationReduction] = useState(20);
  const forecast = (searchedLocation?.forecast || []).map((item, index) => ({
  time: index === 0 ? "Now" : `+${index}h`,
  value: item.aqi
}))
const baselineAQI = searchedLocation?.aqi ?? null;
const alertLevel =
  baselineAQI === null ? "No Data" :
  baselineAQI <= 50 ? "Good" :
  baselineAQI <= 100 ? "Moderate" :
  baselineAQI <= 150 ? "Unhealthy for Sensitive Groups" :
  baselineAQI <= 200 ? "Unhealthy" :
  baselineAQI <= 300 ? "Very Unhealthy" :
  "Hazardous";

const alertRecommendation =
  baselineAQI === null
    ? "Search for a location to receive air-quality alerts."
    : baselineAQI <= 50
    ? "Air quality is good. Continue normal outdoor activities."
    : baselineAQI <= 100
    ? "Air quality is acceptable. Sensitive individuals should monitor conditions."
    : baselineAQI <= 150
    ? "Sensitive individuals should reduce prolonged outdoor exertion."
    : baselineAQI <= 200
    ? "Consider reducing prolonged outdoor activities."
    : baselineAQI <= 300
    ? "Avoid prolonged outdoor activities and follow local health guidance."
    : "Avoid outdoor exposure where possible and follow official health advisories.";

const simulatedAQI =
  baselineAQI !== null
    ? Math.round(baselineAQI * (1 - mitigationReduction / 100))
    : null;
  const [sourceAnalysis, setSourceAnalysis] = useState(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [comparisonInput, setComparisonInput] = useState("");
  const [comparisonResults, setComparisonResults] = useState([]);
  const [comparisonLoading, setComparisonLoading] = useState(false);
  const [comparisonError, setComparisonError] = useState("");

  useEffect(() => {
  const fetchDashboard = async () => {
    try {
      const health = await axios.get(
        "http://127.0.0.1:8001/api/health"
      );
      setConnection(health.data.status);

      const moduleData = await axios.get(
        "http://127.0.0.1:8001/api/modules"
      );
      setModules(moduleData.data.modules);

      const airData = await axios.get(
        "http://127.0.0.1:8001/api/air-quality"
      );

      setReadings(airData.data.readings);
      setAqi(airData.data.aqi);
      setUpdated(airData.data.updated_at);
      setError("");

    } catch (err) {
      setError("Unable to load dashboard data.");
      setConnection("Disconnected");
    } finally {
      setLoading(false);
    }
  };

  fetchDashboard();

  const interval = setInterval(fetchDashboard, 15 * 60 * 1000);

  return () => clearInterval(interval);
}, []);

  const maxForecast = Math.max(...forecast.map(item => item.value));
  const handleLocationSearch = async () => {
  if (!searchCity.trim()) {
    setSearchError("Please enter a location.");
    return;
  }

  try {
    setSearchLoading(true);
    setSearchError("");

    const response = await axios.get(
      "http://127.0.0.1:8001/api/location-air-quality",
      {
        params: { city: searchCity }
      }
    );

    setSearchedLocation(response.data);
    const sourceResponse = await axios.get(
  "http://127.0.0.1:8001/api/source-analysis",
  {
    params: { city: searchCity }
  }
);

setSourceAnalysis(sourceResponse.data);

  } catch (error) {
    setSearchError(
      error.response?.data?.detail || "Unable to find this location."
    );
    setSearchedLocation(null);

  } finally {
    setSearchLoading(false);
  }
};
const handleCompareLocations = async () => {
  const cities = [
    ...new Set(
      comparisonInput
        .split(",")
        .map(city => city.trim())
        .filter(city => city.length > 0)
    )
  ];

  if (cities.length < 2) {
    setComparisonError("Please enter at least two locations.");
    return;
  }

  if (cities.length > 5) {
    setComparisonError("Please compare a maximum of five locations.");
    return;
  }

  try {
    setComparisonLoading(true);
    setComparisonError("");
    setComparisonResults([]);

    const responses = await Promise.allSettled(
      cities.map(city =>
        axios.get(
          "http://127.0.0.1:8001/api/location-air-quality",
          { params: { city } }
        )
      )
    );

    const successfulResults = responses
      .filter(result => result.status === "fulfilled")
      .map(result => result.value.data);

    const failedCities = responses
      .map((result, index) =>
        result.status === "rejected" ? cities[index] : null
      )
      .filter(Boolean);

    setComparisonResults(successfulResults);

    if (successfulResults.length === 0) {
      setComparisonError(
        "No locations could be found. Please check the names."
      );
    } else if (failedCities.length > 0) {
      setComparisonError(
        "Could not retrieve: " + failedCities.join(", ")
      );
    }

  } catch (error) {
    setComparisonError("Something went wrong. Please try again.");

  } finally {
    setComparisonLoading(false);
  }
};
const pollutantNames = ["PM2.5", "PM10", "NO2", "SO2"];

const validComparisonResults = comparisonResults.filter(
  item =>
    item.aqi !== null &&
    item.aqi !== undefined &&
    Number.isFinite(Number(item.aqi))
);

const maxComparisonAQI = Math.max(
  1,
  ...validComparisonResults.map(item => Number(item.aqi))
);

const highestComparisonAQI =
  validComparisonResults.length > 0
    ? Math.max(...validComparisonResults.map(item => Number(item.aqi)))
    : null;

const highestAQILocations = validComparisonResults.filter(
  item => Number(item.aqi) === highestComparisonAQI
);

const isAQITie = highestAQILocations.length > 1;
const hotspotResults = [...comparisonResults]
  .filter(item =>
    item.aqi !== null &&
    item.aqi !== undefined &&
    Number.isFinite(Number(item.aqi))
  )
  .sort((a, b) => Number(b.aqi) - Number(a.aqi))
  .map((item, index) => {
    const dominantPollutant = getHighestMeasuredPollutant(
      item.readings
    );

    return {
      ...item,
      rank: index + 1,
      dominantPollutant,
      explanation: getHotspotExplanation(
        item.aqi,
        dominantPollutant
      )
    };
  });
  return (
    <div className="dashboard">
      <aside className="sidebar">
        <div className="logo">
          <div className="logo-symbol"><Wind size={25} /></div>
          <div>
            <h2>AIRWISE<span> AI</span></h2>
            <small>ENVIRONMENTAL INTELLIGENCE</small>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>
        <nav>
          <a className="nav-link active"><Activity size={18}/> Overview</a>
          <a className="nav-link"><MapPin size={18}/> Pollution hotspots</a>
          <a className="nav-link"><Factory size={18}/> Source intelligence</a>
          <a className="nav-link"><TrendingUp size={18}/> Forecasting</a>
          <a className="nav-link"><ShieldCheck size={18}/> Mitigation lab</a>
        </nav>

        <div className="sidebar-bottom">
          <div className="connection-dot"></div>
          <div>
            <strong>Backend connection</strong>
            <small>{connection}</small>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <div className="breadcrumb">AIRWISE AI / OVERVIEW</div>
            <h1>Environmental Command Center</h1>
            <p>Understand pollution. Identify its sources. Make better decisions.</p>
          </div>
          <div className="location-pill"><MapPin size={16}/> Hyderabad, India</div>
        </header>

        <div className="demo-banner">
        <Activity size={17}/>
        <span>MODEL-BASED AIR QUALITY ESTIMATES — Hyderabad, India</span>
        </div>
        <section className="location-search-section">

  <div className="search-heading">
    <MapPin size={20} />
    <h2>Explore Air Quality by Location</h2>
  </div>

  <p>Search any city or area to check its air-quality estimates.</p>

  <form
    className="location-search-form"
    onSubmit={(e) => {
      e.preventDefault();
      handleLocationSearch();
    }}
  >
    <input
      type="text"
      placeholder="Enter a city or area..."
      value={searchCity}
      onChange={(e) => setSearchCity(e.target.value)}
    />

    <button type="submit" disabled={searchLoading}>
      {searchLoading ? "Searching..." : "Search"}
    </button>
  </form>

  {searchError && (
    <p className="search-error">{searchError}</p>
  )}

  {searchedLocation && (
    <div className="location-result">

      <h3>
        {searchedLocation.location}, {searchedLocation.country}
      </h3>

      <div className="location-aqi">
        <span>US AQI</span>
        <strong>{searchedLocation.aqi ?? "--"}</strong>
        <span>
          {getAQIStatus(searchedLocation.aqi)}
        </span>
      </div>

      <h4>Pollutant Readings</h4>

      <div className="location-readings">
        {Object.entries(searchedLocation.readings).map(
          ([name, value]) => (
            <div className="location-reading" key={name}>
              <span>{name}</span>
              <strong>
                {value == null ? "Unavailable" : `${value} µg/m³`}
              </strong>
            </div>
          )
        )}
      </div>

      <small>
        Model-based estimates · Source: Open-Meteo
      </small>

    </div>
  )}

</section>
<section className="comparison-section">

  <div className="comparison-heading">
    <MapPin size={20} />
    <h2>Compare Multiple Locations</h2>
  </div>

  <p>
    Compare air-quality estimates across different cities and areas.
  </p>

  <div className="comparison-form">

    <input
      type="text"
      placeholder="Example: Hyderabad, Gachibowli, Madhapur"
      value={comparisonInput}
      onChange={(e) => setComparisonInput(e.target.value)}
    />

    <button
      onClick={handleCompareLocations}
      disabled={comparisonLoading}
    >
      {comparisonLoading ? "Comparing..." : "Compare Locations"}
    </button>

  </div>

  {comparisonError && (
    <p className="comparison-error">{comparisonError}</p>
  )}

  {comparisonResults.length > 0 && (
    <div className="comparison-results">

      <h3>Location Comparison Results</h3>
     {highestAQILocations.length > 0 && (
  <div className="highest-aqi-card">
    <span>
      {isAQITie ? "Highest estimated AQI – Tie" : "Highest estimated AQI"}
    </span>

    <strong>
      {highestAQILocations.map(item => item.location).join(", ")}
    </strong>

    <span>
      US AQI: {highestComparisonAQI}
      {" · "}
      {getAQIStatus(highestComparisonAQI)}
    </span>
  </div>
)}
<div className="comparison-chart-section">
  <h4>US AQI Comparison</h4>

  {comparisonResults.map((item, index) => {
    const value = Number(item.aqi);
    const valid = item.aqi !== null &&
      item.aqi !== undefined &&
      Number.isFinite(value);

    return (
      <div className="chart-row" key={index}>
        <div className="chart-label">
          <span>{item.location}</span>
          <strong>{valid ? value : "Unavailable"}</strong>
        </div>

        <div className="chart-track">
          <div
            className="chart-fill aqi-fill"
            style={{
              width: valid
                ? `${(value / maxComparisonAQI) * 100}%`
                : "0%"
            }}
          />
        </div>
      </div>
    );
  })}
</div>
<div className="comparison-chart-section">
  <h4>Pollutant Comparison</h4>

  {pollutantNames.map(name => {
    const values = comparisonResults.map(item =>
      Number(item.readings?.[name])
    );

    const maxValue = Math.max(
      1,
      ...values.filter(value => Number.isFinite(value))
    );

    return (
      <div className="pollutant-chart" key={name}>
        <h5>{name} <small>(µg/m³)</small></h5>

        {comparisonResults.map((item, index) => {
          const value = Number(item.readings?.[name]);
          const valid = item.readings?.[name] != null &&
            Number.isFinite(value);

          return (
            <div className="chart-row" key={index}>
              <div className="chart-label">
                <span>{item.location}</span>
                <strong>
                  {valid ? value.toFixed(2) : "Unavailable"}
                </strong>
              </div>

              <div className="chart-track">
                <div
                  className="chart-fill pollutant-fill"
                  style={{
                    width: valid
                      ? `${(value / maxValue) * 100}%`
                      : "0%"
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    );
  })}
</div>

      {comparisonResults.map((item, index) => (
        <div className="comparison-card" key={index}>

          <div>
            <h4>{item.location}</h4>
            <span>{item.country}</span>
          </div>

          <div className="comparison-aqi">
            <strong>{item.aqi ?? "--"}</strong>
            <span>{getAQIStatus(item.aqi)}</span>
          </div>

        </div>
      ))}

      <p className="comparison-note">
        Results are model-based estimates from Open-Meteo.
        Higher AQI indicates poorer air quality on the US AQI scale.
      </p>

    </div>
  )}

</section>
<section className="hotspot-section">

  <div className="hotspot-heading">
    <div>
      <h2>AI Pollution Hotspot Detection</h2>
      <p>
        Locations ranked by their estimated US Air Quality Index.
      </p>
    </div>

    <span>HOTSPOT INTELLIGENCE</span>
  </div>

  {hotspotResults.length === 0 ? (
    <div className="hotspot-empty">
      <MapPin size={24} />
      <h3>No hotspot data available</h3>
      <p>
        Compare at least two locations to identify pollution hotspots.
      </p>
    </div>
  ) :
  <div className="hotspot-visuals">

  <div className="hotspot-chart-panel">
    <h3>Pollution Hotspot Ranking</h3>
    <p>Locations ranked by estimated US AQI</p>

    {hotspotResults.map(item => (
      <div className="chart-row" key={item.location}>
        <div className="chart-label">
          <span>{item.location}</span>
          <strong>{item.aqi}</strong>
        </div>

        <div className="chart-track">
          <div
            className="chart-fill aqi-fill"
            style={{
              width: `${Math.min(Number(item.aqi) / 300 * 100, 100)}%`
            }}
          />
        </div>
      </div>
    ))}
  </div>

  <div className="hotspot-chart-panel">
    <h3>Pollutant Level Comparison</h3>
    <p>Estimated pollutant concentrations (µg/m³)</p>

    {pollutantNames.map(name => {
      const values = hotspotResults
        .map(item => Number(item.readings?.[name]))
        .filter(Number.isFinite);

      const maxValue = Math.max(1, ...values);

      return (
        <div className="pollutant-chart" key={name}>
          <h4>{name}</h4>

          {hotspotResults.map(item => {
            const value = Number(item.readings?.[name]);
            const valid = item.readings?.[name] != null &&
              Number.isFinite(value);

            return (
              <div className="chart-row" key={item.location}>
                <div className="chart-label">
                  <span>{item.location}</span>
                  <strong>
                    {valid ? value.toFixed(2) : "--"}
                  </strong>
                </div>

                <div className="chart-track">
                  <div
                    className="chart-fill pollutant-fill"
                    style={{
                      width: valid
                        ? `${(value / maxValue) * 100}%`
                        : "0%"
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      );
    })}
  </div>

</div>
  
  }
    <div className="hotspot-grid">

      {hotspotResults.map(item => (
        <div className="hotspot-card" key={item.location}>

          <div className="hotspot-card-top">
            <span>RANK #{item.rank}</span>
            <span>{getAQIStatus(item.aqi)}</span>
          </div>

          <h3>{item.location}</h3>

          <div className="hotspot-aqi">
            <strong>{item.aqi}</strong>
            <span>US AQI</span>
          </div>

          <div className="hotspot-detail">
            <span>Highest numerical pollutant reading</span>
            <strong>{item.dominantPollutant}</strong>
          </div>

          <p>{item.explanation}</p>

        </div>
      ))}

    </div>
  

  <div className="hotspot-note">
    Analysis uses Open-Meteo model-based estimates. Rankings are
    based on AQI, not direct pollution-source measurements.
  </div>

</section>

        <section className="section-heading">
          <div>
            <h2>Air quality overview</h2>
            <p>Illustrative pollutant measurements for the prototype</p>
          </div>
          <span className="timestamp"><RefreshCw size={14}/> {updated}</span>
        </section>
        <section className="panel" style={{
  marginBottom: "24px",
  padding: "24px"
}}>
  <div className="panel-heading">
    <div>
      <h3>Current Air Quality Index</h3>
      <p>Hyderabad, India · Open-Meteo estimate</p>
    </div>
    <Wind size={24} />
  </div>

  <div style={{
    display: "flex",
    alignItems: "center",
    gap: "20px",
    marginTop: "20px"
  }}>
    <h1 style={{ fontSize: "48px", margin: 0 }}>
      {aqi ?? "--"}
    </h1>

    <div>
      <h3>{getAQIStatus(aqi)}</h3>
      <p>US Air Quality Index</p>
    </div>
  </div>
</section>

        <section className="metric-grid">
          {readings.map((item) => (
            <div className="metric-card" key={item.name}>
              <div className="metric-top">
                <span>{item.name}</span>
                <Activity size={18}/>
              </div>
              <div className="metric-value">{item.value}<small>{item.unit}</small></div>
              <span className="metric-status">
          {item.value == null ? "Data unavailable" : "Latest reading"}
            </span>
            </div>
          ))}
        </section>

        <section className="content-grid">
          <div className="panel source-panel">
  <div className="panel-heading">
    <div>
      <h3>Pollution source intelligence</h3>
      <p>Illustrative pollution source distribution</p>
    </div>
    <Factory size={20}/>
  </div>

  <div className="source-list">
    {sourceData.map((source) => {
      const Icon = source.icon;

      return (
        <div className="source-row" key={source.name}>
          <div className="source-name">
            <Icon size={17}/>
            <span>{source.name}</span>
          </div>

          <div className="source-bar">
            <div
              style={{
                width: `${source.value}%`,
                background: source.color
              }}
            />
          </div>

          <strong>{source.value}%</strong>
        </div>
      );
    })}
  </div>

  <div className="info-note">
    Illustrative source contribution values for demonstration.
    These are not measured or validated pollution contributions.
  </div>
</div>

          <div className="panel forecast-panel">
            <div className="panel-heading">
              <div>
                <h3>Pollution trend preview</h3>
                <p>Model-based AQI forecast for the next six hours</p>
              </div>
              <TrendingUp size={20}/>
            </div>

            <div className="forecast-chart">
              {forecast.map((item) => (
                <div className="forecast-column" key={item.time}>
                  <strong>{item.value}</strong>
                  <div className="forecast-track">
                    <div
                      className="forecast-bar"
                      style={{ height: `${(item.value / maxForecast) * 100}%` }}
                    />
                  </div>
                  <small>{item.time}</small>
                </div>
              ))}
            </div>
            <div className="info-note">
              Forecast values are model-based estimates from Open-Meteo, not direct sensor measurements.
          </div>
          </div>
        </section>

        <section className="section-heading second-heading">
          <div>
            <h2>Intelligence modules</h2>
            <p>Our complete pollution source-to-solution workflow</p>
          </div>
        </section>

        <section className="module-grid">
  {(modules.length ? modules : [
    "Air Quality Monitoring",
    "Pollution Source Identification",
    "Source Contribution Estimation",
    "Hotspot Detection",
    "Pollution Forecasting",
    "Mitigation Simulation",
    "Intelligent Alerts"
  ]).map((module, index) => (
    <div
      className="module-card"
      key={module}
      onClick={() => setSelectedModule(module)}
      style={{ cursor: "pointer" }}
    >
      <span className="module-number">
        0{index + 1}
      </span>

      <h4>{module}</h4>

      <span className="module-arrow">→</span>
    </div>
  ))}
</section>
        
        {selectedModule && (
  <div className="module-card" style={{ marginTop: "15px" }}>
    <h3>{selectedModule}</h3>

    {selectedModule === "Air Quality Monitoring" ? (
      <>
        <h4>Current Air Quality</h4>
        <p>Location: {searchedLocation?.location || "Not searched"}</p>
        <p>AQI: <strong>{searchedLocation?.aqi ?? "Not available"}</strong></p>
        {searchedLocation?.readings &&
          Object.entries(searchedLocation.readings).map(([name, value]) => (
            <p key={name}>{name}: <strong>{value ?? "N/A"}</strong></p>
          ))}
        <p>Source: Open-Meteo model-based estimates.</p>
      </>
    ) : selectedModule === "Pollution Source Identification" ? (
      <>
        <h4>Possible Pollution Sources</h4>
        {sourceAnalysis?.possible_sources?.length ? (
          sourceAnalysis.possible_sources.map((item, index) => (
            <p key={index}>
              <strong>{item.source}</strong><br />
              Evidence: {item.evidence}
            </p>
          ))
        ) : (
          <p>Search for a location to view possible pollution sources.</p>
        )}
        <div className="info-note">
          Sources are identified using rule-based pollutant screening.
        </div>
      </>
    ) : selectedModule === "Source Contribution Estimation" ? (
      <>
        <h4>Estimated Source Contributions</h4>
        {sourceAnalysis?.source_percentages ? (
          Object.entries(sourceAnalysis.source_percentages).map(([name, value]) => (
            <p key={name}>
              {name}: <strong>{value}%</strong>
            </p>
          ))
        ) : (
          <p>
  No elevated pollutant indicators were detected.
  Contribution percentages cannot be estimated from the available readings.
</p>
        )}
        <div className="info-note">
          These are illustrative screening scores, not scientifically
          validated measurements of actual source contributions.
        </div>
      </>
    ) : selectedModule === "Hotspot Detection" ? (
      <>
        <h4>Pollution Hotspot Monitoring</h4>
        <p>
          Selected location: {searchedLocation?.location || "Not searched"}
        </p>
        <p>
          Current AQI: <strong>{searchedLocation?.aqi ?? "Not available"}</strong>
        </p>
        <p>
          The dashboard's Hotspot Detection panel provides the ranked
          locations and their estimated AQI values.
        </p>
        <div className="info-note">
          Hotspot rankings use model-based estimates, not direct monitoring
          station measurements.
        </div>
      </>
    ) : selectedModule === "Pollution Forecasting" ? (
      <>
        <h4>Six-Point AQI Forecast</h4>
        {forecast.length ? (
          forecast.map((item) => (
            <p key={item.time}>
              {item.time}: <strong>{item.value ?? "N/A"}</strong> AQI
            </p>
          ))
        ) : (
          <p>Search for a location to view its forecast.</p>
        )}
        <div className="info-note">
          Forecast values are model-based estimates from Open-Meteo.
        </div>
      </>
    ) : selectedModule === "Mitigation Simulation" ? (
      <>
        <p>Explore a hypothetical reduction in air pollution.</p>
        <label>
          Pollution reduction scenario: {mitigationReduction}%
        </label>
        <input
          type="range"
          min="0"
          max="50"
          step="5"
          value={mitigationReduction}
          onChange={(event) =>
            setMitigationReduction(Number(event.target.value))
          }
        />
        {baselineAQI !== null ? (
          <>
            <p>Current baseline AQI: <strong>{baselineAQI}</strong></p>
            <p>Simulated AQI: <strong>{simulatedAQI}</strong></p>
            <p>
              Estimated AQI improvement:{" "}
              <strong>{baselineAQI - simulatedAQI}</strong>
            </p>
          </>
        ) : (
          <p>Search for a location to start the simulation.</p>
        )}
        <div className="info-note">
          This is an illustrative scenario, not a validated prediction.
        </div>
      </>
    ) : selectedModule === "Intelligent Alerts" ? (
      <>
        <h4>Current Air Quality Alert</h4>
        <p>AQI: <strong>{baselineAQI ?? "Not available"}</strong></p>
        <p>Alert Level: <strong>{alertLevel}</strong></p>
        <p>Recommendation: {alertRecommendation}</p>
        <div className="info-note">
          Alerts use rule-based AQI categories. Follow official local
          air-quality and health advisories.
        </div>
      </>
    ) : (
      <p>Module information is unavailable.</p>
    )}
  </div>
)}
        <footer>
          AIRWISE AI · Pollution Source Intelligence & Mitigation System
          <span>Prototype version 1.0</span>
        </footer>
      </main>
    </div>
  );
}

export default App;
