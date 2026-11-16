import { fetchWithTimeout } from '../utils/fetch.js'
import { timeoutWithinDeadline } from '../utils/deadline.js'

const WEATHER_API_URL = 'https://api.open-meteo.com/v1/forecast'
const WEATHER_TIMEOUT_MS = 10000

export const getWeather = async (latitude, longitude, { signal, deadline } = {}) => {
  if (
    typeof latitude !== 'number' ||
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90 ||
    typeof longitude !== 'number' ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new Error('Valid location coordinates are required.')
  }

  const url = new URL(WEATHER_API_URL)

  url.searchParams.set('latitude', latitude)
  url.searchParams.set('longitude', longitude)
  url.searchParams.set(
    'current',
    'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,weather_code,wind_speed_10m'
  )
  url.searchParams.set(
    'daily',
    'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max'
  )
  url.searchParams.set('timezone', 'auto')
  url.searchParams.set('forecast_days', '3')

  const response = await fetchWithTimeout(url, {
    signal,
    timeoutMs: timeoutWithinDeadline(deadline, WEATHER_TIMEOUT_MS),
  })

  if (!response.ok) {
    throw new Error('Unable to retrieve weather information.')
  }

  const data = await response.json()

  if (!data.current || !data.daily?.time?.length) {
    throw new Error('Weather information is incomplete.')
  }

  return data
}

// Convert Open-Meteo weather codes into readable descriptions
export const getWeatherDescription = (code) => {
  const weatherCodes = {
    0: 'Clear sky',
    1: 'Mainly clear',
    2: 'Partly cloudy',
    3: 'Overcast',
    45: 'Foggy',
    48: 'Depositing rime fog',
    51: 'Light drizzle',
    53: 'Moderate drizzle',
    55: 'Dense drizzle',
    61: 'Slight rain',
    63: 'Moderate rain',
    65: 'Heavy rain',
    71: 'Slight snowfall',
    73: 'Moderate snowfall',
    75: 'Heavy snowfall',
    80: 'Rain showers',
    81: 'Moderate rain showers',
    82: 'Violent rain showers',
    95: 'Thunderstorm',
    96: 'Thunderstorm with hail',
    99: 'Severe thunderstorm with hail',
  }

  return weatherCodes[code] || 'Unknown weather conditions'
}

const valueAt = (array, index) =>
  Array.isArray(array) && index < array.length ? array[index] : null

export const buildWeatherContext = (location, weatherData) => {
  if (!location || !weatherData?.current || !weatherData?.daily) {
    throw new Error('Weather location and weather data are required.')
  }

  const daily = weatherData.daily

  return {
    city: location.name || 'Selected location',
    country: location.country || '',
    timezone: weatherData.timezone || 'auto',
    currentTemp: weatherData.current.temperature_2m,
    feelsLike: weatherData.current.apparent_temperature,
    humidity: weatherData.current.relative_humidity_2m,
    windSpeed: weatherData.current.wind_speed_10m,
    description: getWeatherDescription(weatherData.current.weather_code),
    highTemp: valueAt(daily.temperature_2m_max, 0),
    lowTemp: valueAt(daily.temperature_2m_min, 0),
    precipitation: valueAt(daily.precipitation_probability_max, 0),
    dailyForecast: (daily.time || []).slice(0, 3).map((date, index) => ({
      date,
      description: getWeatherDescription(valueAt(daily.weather_code, index)),
      highTemp: valueAt(daily.temperature_2m_max, index),
      lowTemp: valueAt(daily.temperature_2m_min, index),
      precipitation: valueAt(daily.precipitation_probability_max, index),
    })),
  }
}
