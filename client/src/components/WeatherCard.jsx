
import { getWeatherDescription } from '../services/weatherService'

const WeatherCard = ({ location, weather, loading, error }) => {
  if (!location) return null

  if (loading) {
    return (
      <div className="weather-card">
        <p>Loading weather for {location.name}...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="weather-card weather-error">
        <p>{error}</p>
      </div>
    )
  }

  if (!weather?.current || !weather?.daily) return null

  const current = weather.current
  const today = weather.daily

  return (
    <div className="weather-card">
      <div className="weather-card-header">
        <div>
          <span className="weather-location-name">
            {location.name}
          </span>
          <h2>{getWeatherDescription(current.weather_code)}</h2>
        </div>

        <div className="weather-temperature">
          {Math.round(current.temperature_2m)}°C
        </div>
      </div>

      <p className="weather-feels-like">
        Feels like {Math.round(current.apparent_temperature)}°C
      </p>

      <div className="weather-details">
        <div>
          <span>Humidity</span>
          <strong>{current.relative_humidity_2m}%</strong>
        </div>

        <div>
          <span>Wind speed</span>
          <strong>{current.wind_speed_10m} km/h</strong>
        </div>

        <div>
          <span>Today's high</span>
          <strong>{Math.round(today.temperature_2m_max[0])}°C</strong>
        </div>

        <div>
          <span>Today's low</span>
          <strong>{Math.round(today.temperature_2m_min[0])}°C</strong>
        </div>

        <div>
          <span>Rain probability</span>
          <strong>{today.precipitation_probability_max[0]}%</strong>
        </div>
      </div>

      <p className="weather-updated">
        Live weather · {weather.timezone}
      </p>
    </div>
  )
}

export default WeatherCard
