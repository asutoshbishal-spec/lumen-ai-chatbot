const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search'

// Find coordinates using a manually entered city
export const searchCity = async (cityName) => {
  const city = cityName.trim()

  if (!city) {
    throw new Error('Please enter a city name.')
  }

  const url = new URL(GEOCODING_URL)

  url.searchParams.set('name', city)
  url.searchParams.set('count', '5')
  url.searchParams.set('language', 'en')
  url.searchParams.set('format', 'json')

  const response = await fetch(url)

  if (!response.ok) {
    throw new Error('Unable to search for this city. Please try again.')
  }

  const result = await response.json()

  if (!result.results || result.results.length === 0) {
    throw new Error('City not found. Please check the city name.')
  }

  return result.results.map((place) => ({
    latitude: place.latitude,
    longitude: place.longitude,
    name: place.name,
    country: place.country,
    admin1: place.admin1 || '',
    source: 'manual',
  }))
}
