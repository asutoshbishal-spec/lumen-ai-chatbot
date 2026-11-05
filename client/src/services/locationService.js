
const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search'

// Method 1: Get the user's current browser location
export const getCurrentLocation = () => {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Location detection is not supported by this browser.'))
      return
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          name: 'Current location',
          source: 'automatic',
        })
      },
      (error) => {
        let message = 'Unable to detect your location.'

        if (error.code === error.PERMISSION_DENIED) {
          message = 'Location permission denied. Please search for a city instead.'
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          message = 'Your current location is unavailable.'
        } else if (error.code === error.TIMEOUT) {
          message = 'Location request timed out. Please try again.'
        }

        reject(new Error(message))
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 300000,
      }
    )
  })
}

// Method 2: Find coordinates using a manually entered city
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
