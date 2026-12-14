
// ====================================
// GLOBAL VARIABLES
// ====================================

let latitude = 33.6844;
let longitude = 73.0479;
let currentUnit = "C";
let weatherData = null;

const $ = id => document.getElementById(id);

const weatherCodes = {
    0: ["Clear Sky", "☀️"],
    1: ["Mainly Clear", "🌤️"],
    2: ["Partly Cloudy", "⛅"],
    3: ["Overcast", "☁️"],
    45: ["Foggy", "🌫️"],
    48: ["Depositing Rime Fog", "🌫️"],
    51: ["Light Drizzle", "🌦️"],
    53: ["Moderate Drizzle", "🌦️"],
    55: ["Dense Drizzle", "🌧️"],
    56: ["Freezing Drizzle", "🌧️"],
    57: ["Freezing Drizzle", "🌧️"],
    61: ["Slight Rain", "🌧️"],
    63: ["Moderate Rain", "🌧️"],
    65: ["Heavy Rain", "🌧️"],
    66: ["Freezing Rain", "🌧️"],
    67: ["Freezing Rain", "🌧️"],
    71: ["Slight Snow", "🌨️"],
    73: ["Moderate Snow", "❄️"],
    75: ["Heavy Snow", "❄️"],
    77: ["Snow Grains", "❄️"],
    80: ["Rain Showers", "🌦️"],
    81: ["Moderate Showers", "🌧️"],
    82: ["Violent Showers", "⛈️"],
    85: ["Snow Showers", "🌨️"],
    86: ["Heavy Snow Showers", "❄️"],
    95: ["Thunderstorm", "⛈️"],
    96: ["Thunderstorm with Hail", "⛈️"],
    99: ["Thunderstorm with Hail", "⛈️"]
};

// ====================================
// WEATHER HELPERS
// ====================================

function getWeatherInfo(code) {
    return weatherCodes[code] || ["Unknown", "🌡️"];
}

function toFahrenheit(celsius) {
    return (celsius * 9/5) + 32;
}

function temperature(value) {
    if (value === null || value === undefined) return "--";
    let result = currentUnit === "C"
        ? value
        : toFahrenheit(value);
    return Math.round(result) + "°" + currentUnit;
}

function showMessage(message) {
    $("message").textContent = message;
}

function getAqiStatus(value) {
    if (value === null || value === undefined) return "Unavailable";
    if (value <= 20) return "Good";
    if (value <= 40) return "Fair";
    if (value <= 60) return "Moderate";
    if (value <= 80) return "Poor";
    if (value <= 100) return "Very Poor";
    return "Extremely Poor";
}

function windDirection(degrees) {
    const directions = [
        "N","NE","E","SE","S","SW","W","NW"
    ];
    return directions[Math.round(degrees / 45) % 8];
}

function formatTime(value) {
    if (!value) return "--:--";
    return value.split("T")[1] || "--:--";
}

// ====================================
// SEARCH CITY
// ====================================

$("searchForm").addEventListener("submit", async function(e) {
    e.preventDefault();

    const city = $("cityInput").value.trim();

    if (!city) {
        showMessage("Please enter a city name.");
        return;
    }

    try {
        showMessage("Searching for " + city + "...");

        const response = await fetch(
            `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`
        );

        if (!response.ok) throw new Error("Location search failed.");

        const data = await response.json();

        if (!data.results || !data.results.length) {
            throw new Error("City not found. Please try another city.");
        }

        const place = data.results[0];

        latitude = place.latitude;
        longitude = place.longitude;

        const locationName = [
            place.name,
            place.admin1,
            place.country
        ].filter(Boolean).join(", ");

        await loadWeather(locationName);

    } catch(error) {
        showMessage(error.message);
    }
});

// ====================================
// FETCH WEATHER DATA
// ====================================

async function loadWeather(cityName) {

    showMessage("Loading weather information...");

    try {

        const weatherURL =
        `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,visibility&hourly=temperature_2m,precipitation_probability,weather_code,uv_index&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max,wind_speed_10m_max&timezone=auto&forecast_days=7`;

        const response = await fetch(weatherURL);

        if (!response.ok) throw new Error("Weather service unavailable.");

        const data = await response.json();

        weatherData = data;

        renderCurrentWeather(cityName);
        renderHourlyForecast();
        renderWeeklyForecast();
        renderSunDetails();
        renderWindDetails();

        await loadAirQuality();

        showMessage("Weather successfully updated.");

    } catch(error) {

        console.error(error);
        showMessage(error.message || "Unable to load weather data.");

    }
}

// ====================================
// CURRENT WEATHER DISPLAY
// ====================================

function renderCurrentWeather(cityName) {

    const current = weatherData.current;
    const daily = weatherData.daily;

    const info = getWeatherInfo(current.weather_code);

    $("cityName").textContent = cityName;

    $("dateText").textContent =
        new Date(current.time).toLocaleString("en-US", {
            weekday: "long",
            day: "numeric",
            month: "long",
            hour: "2-digit",
            minute: "2-digit"
        });

    $("temperature").textContent =
        temperature(current.temperature_2m);

    $("condition").textContent = info[0];

    $("mainIcon").textContent = info[1];

    $("feels").textContent =
        temperature(current.apparent_temperature);

    $("humidity").textContent =
        current.relative_humidity_2m + "%";

    $("pressure").textContent =
        Math.round(current.pressure_msl) + " hPa";

    $("visibility").textContent =
        (current.visibility / 1000).toFixed(1) + " km";

    $("rain").textContent =
        current.rain + " mm";

    $("currentWind").textContent =
        current.wind_speed_10m + " km/h";

    $("clouds").textContent =
        current.cloud_cover + "%";

    $("highLow").textContent =
        "High: " + temperature(daily.temperature_2m_max[0]) +
        " / Low: " + temperature(daily.temperature_2m_min[0]);

    $("dayNight").textContent =
        current.is_day ? "Daytime" : "Nighttime";
}

// ====================================
// HOURLY FORECAST
// ====================================

function renderHourlyForecast() {

    const hourly = weatherData.hourly;
    const container = $("hourlyData");

    container.innerHTML = "";

    const now = new Date(weatherData.current.time).getTime();

    const startIndex = hourly.time.findIndex(
        time => new Date(time).getTime() >= now
    );

    const start = startIndex === -1 ? 0 : startIndex;

    for (let i = start; i < Math.min(start + 24, hourly.time.length); i++) {

        const info = getWeatherInfo(hourly.weather_code[i]);

        const time = new Date(hourly.time[i]).toLocaleTimeString(
            "en-US",
            {hour: "2-digit", minute: "2-digit"}
        );

        container.innerHTML += `
        <div class="hourly-item">
            <p>${time}</p>
            <div class="symbol">${info[1]}</div>
            <h6>${temperature(hourly.temperature_2m[i])}</h6>
            <p><i class="fa-solid fa-droplet"></i>
            ${hourly.precipitation_probability[i] ?? 0}%</p>
            <p>UV ${hourly.uv_index[i] ?? "--"}</p>
        </div>`;
    }
}

// ====================================
// WEEKLY FORECAST
// ====================================

function renderWeeklyForecast() {

    const daily = weatherData.daily;
    const container = $("weeklyData");

    container.innerHTML = "";

    daily.time.forEach((date, i) => {

        const info = getWeatherInfo(daily.weather_code[i]);

        const day = new Date(date + "T12:00:00")
            .toLocaleDateString("en-US", {weekday: "short"});

        container.innerHTML += `
        <div class="col-6 col-md-4 col-lg">
            <div class="forecast-item">
                <h6>${i === 0 ? "Today" : day}</h6>
                <p>${date}</p>
                <div class="symbol">${info[1]}</div>
                <p>${info[0]}</p>
                <h6>
                    ${temperature(daily.temperature_2m_max[i])}
                </h6>
                <p>
                    Low ${temperature(daily.temperature_2m_min[i])}
                </p>
                <p><i class="fa-solid fa-cloud-rain"></i>
                ${daily.precipitation_probability_max[i] ?? 0}%</p>
            </div>
        </div>`;
    });
}

// ====================================
// SUNRISE AND UV
// ====================================

function renderSunDetails() {

    const daily = weatherData.daily;

    $("sunrise").textContent =
        formatTime(daily.sunrise[0]);

    $("sunset").textContent =
        formatTime(daily.sunset[0]);

    $("uv").textContent =
        daily.uv_index_max[0];

    $("uvLevel").textContent =
        daily.uv_index_max[0];

    $("rainChance").textContent =
        (daily.precipitation_probability_max[0] ?? 0) + "%";
}

// ====================================
// WIND INFORMATION
// ====================================

function renderWindDetails() {

    const current = weatherData.current;

    $("windDirection").textContent =
        windDirection(current.wind_direction_10m);

    $("gust").textContent =
        current.wind_gusts_10m + " km/h";

    $("precipitation").textContent =
        current.precipitation + " mm";
}

// ====================================
// AIR QUALITY API
// ====================================

async function loadAirQuality() {

    try {

        const url =
        `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${latitude}&longitude=${longitude}&current=us_aqi,european_aqi,pm2_5,pm10,carbon_monoxide,nitrogen_dioxide,ozone&timezone=auto`;

        const response = await fetch(url);

        if (!response.ok) throw new Error("Air quality unavailable");

        const data = await response.json();

        const air = data.current;

        $("aqi").textContent =
            air.european_aqi ?? "--";

        $("aqiStatus").textContent =
            getAqiStatus(air.european_aqi);

        $("pm25").textContent =
            air.pm2_5 != null ? air.pm2_5 + " µg/m³" : "--";

        $("pm10").textContent =
            air.pm10 != null ? air.pm10 + " µg/m³" : "--";

        $("co").textContent =
            air.carbon_monoxide != null
            ? air.carbon_monoxide + " µg/m³" : "--";

        $("no2").textContent =
            air.nitrogen_dioxide != null
            ? air.nitrogen_dioxide + " µg/m³" : "--";

        $("ozone").textContent =
            air.ozone != null
            ? air.ozone + " µg/m³" : "--";

    } catch(error) {

        console.error("Air quality:", error);

        $("aqiStatus").textContent = "Unavailable";

    }
}

// ====================================
// CELSIUS / FAHRENHEIT
// ====================================

function setUnit(unit) {

    currentUnit = unit;

    $("cBtn").classList.toggle("active", unit === "C");
    $("fBtn").classList.toggle("active", unit === "F");

    if (weatherData) {
        renderCurrentWeather($("cityName").textContent);
        renderHourlyForecast();
        renderWeeklyForecast();
    }
}

// ====================================
// CURRENT LOCATION
// ====================================

function getLocation() {

    if (!navigator.geolocation) {
        showMessage("Your browser does not support location.");
        return;
    }

    showMessage("Getting your current location...");

    navigator.geolocation.getCurrentPosition(

        async function(position) {

            latitude = position.coords.latitude;
            longitude = position.coords.longitude;

            await loadWeather("Your Current Location");

        },

        function(error) {

            if (error.code === 1) {
                showMessage("Please allow location permission.");
            } else {
                showMessage("Unable to get your location.");
            }

        },

        {
            enableHighAccuracy: true,
            timeout: 10000
        }

    );
}

// ====================================
// DEFAULT WEATHER
// ====================================

loadWeather("Islamabad, Pakistan");

