
const WEATHER_API_URL = 'https://api.open-meteo.com/v1/forecast'

export const getWeather = async (latitude, longitude) => {
  if (
    typeof latitude !== 'number' ||
    typeof longitude !== 'number'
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

  const response = await fetch(url)

  if (!response.ok) {
    throw new Error('Unable to retrieve weather information.')
  }

  const data = await response.json()

  if (!data.current || !data.daily) {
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
