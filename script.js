'use strict';

const $ = (id) => document.getElementById(id);

const examples = [
  { name: 'Бишкек', country: 'Кыргызстан', temp: 24, feels: 26, wind: 11, pop: 10, code: 2 },
  { name: 'Алматы', country: 'Казахстан', temp: 21, feels: 22, wind: 14, pop: 25, code: 2 },
  { name: 'Ташкент', country: 'Узбекистан', temp: 29, feels: 30, wind: 9, pop: 5, code: 0 },
  { name: 'Астана', country: 'Казахстан', temp: 17, feels: 15, wind: 24, pop: 60, code: 61 }
].map((city) => ({ ...city, demo: true }));

const storageKey = 'meteo-guide-html-comparison';
let weather = examples[0];
let compared = examples.slice(1, 3);
let activeRequest;

try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (Array.isArray(saved)) compared = saved.slice(0, 4);
} catch {
  // Сайт продолжит работать, даже если хранилище браузера недоступно.
}

const degrees = (value) => `${value < 0 ? '−' : '+'}${Math.abs(value)}°`;
const keyFor = (city) => `${city.name},${city.country}`;
const added = () => compared.some(
  (city) => keyFor(city) === keyFor(weather) && city.demo === weather.demo
);
const snowy = (code) => [71, 73, 75, 77, 85, 86].includes(code);
const message = (text) => { $('status').textContent = text; };

function condition(code) {
  if (code === 0) return ['Ясно', 'clear'];
  if (code === 1 || code === 2) return ['Переменная облачность', 'partly'];
  if (code === 3) return ['Пасмурно', 'cloud'];
  if (code <= 48) return ['Туман', 'cloud'];
  if (snowy(code)) return ['Снег', 'cloud'];
  if (code >= 95) return ['Гроза', 'rain'];
  return ['Дождь', 'rain'];
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;

  if (className) node.className = className;
  if (tag === 'button') node.type = 'button';

  return node;
}

function renderWeather() {
  const [label, kind] = condition(weather.code);

  $('forecast-label').textContent = weather.demo ? 'Пример прогноза' : 'Текущая погода';
  $('city').textContent = [weather.name, weather.country].filter(Boolean).join(', ');
  $('temperature').textContent = degrees(weather.temp);
  $('condition').textContent = label;
  $('weather-art').dataset.kind = kind;
  $('feels').textContent = `${degrees(weather.feels)}C`;
  $('wind').textContent = `${weather.wind} км/ч`;
  $('rain').textContent = `${weather.pop}%`;

  $('umbrella').textContent = snowy(weather.code)
    ? 'Ожидается снег. Пригодится капюшон.'
    : kind === 'rain' || weather.pop >= 50
      ? 'Возьмите зонт: возможен дождь.'
      : weather.pop >= 25
        ? 'На всякий случай захватите складной зонт.'
        : 'Зонт не нужен. Вероятность осадков низкая.';

  const feels = weather.feels;
  const clothes = feels <= 0
    ? 'Тёплая куртка, шапка и закрытая обувь.'
    : feels <= 10
      ? 'Демисезонная куртка, свитер и брюки.'
      : feels <= 18
        ? 'Лёгкая куртка или кардиган с джинсами.'
        : feels <= 28
          ? 'Лёгкая одежда: футболка или рубашка. На вечер — тонкая кофта.'
          : 'Свободная одежда из хлопка или льна и головной убор.';

  $('clothes').textContent = clothes + (weather.wind > 25 ? ' Учтите сильный ветер.' : '');

  for (const button of $('popular').querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.textContent === weather.name));
  }

  syncAddButton();
}

function syncAddButton() {
  $('add').textContent = added() ? 'Добавлено' : '+ К сравнению';
  $('add').disabled = added();
}

function renderCompare() {
  const list = $('compare-list');
  list.replaceChildren();

  $('count').textContent = `${compared.length} / 4`;
  $('clear').disabled = compared.length === 0;

  for (const [index, city] of compared.entries()) {
    const card = element('article', '', 'city-card');
    const remove = element('button', '×', 'plain remove');

    remove.setAttribute('aria-label', `Удалить: ${city.name}`);

    remove.addEventListener('click', () => {
      compared.splice(index, 1);
      saveCompare();
      message(`${city.name}: удалён из сравнения.`);
    });

    card.append(
      element('h3', city.name),
      remove,
      element('p', city.demo ? 'Пример прогноза' : city.country || 'Текущая погода'),
      element('strong', degrees(city.temp)),
      element('p', condition(city.code)[0]),
      element('p', `${city.pop}% осадков · ${city.wind} км/ч`)
    );

    list.append(card);
  }

  for (let i = compared.length; i < 4; i++) {
    const button = element('button', '+  Добавить город', 'empty-card');
    button.addEventListener('click', () => $('city-input').focus());
    list.append(button);
  }

  syncAddButton();
}

function saveCompare() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(compared));
  } catch {
    // Если браузер запрещает сохранение, сравнение останется до перезагрузки страницы.
  }

  renderCompare();
}

async function json(url, signal) {
  const response = await fetch(url, { signal });

  if (!response.ok) {
    throw new Error('Не удалось получить данные. Проверьте подключение к интернету.');
  }

  return response.json();
}

async function forecast(place, signal) {
  const params = new URLSearchParams({
    latitude: place.latitude,
    longitude: place.longitude,
    timezone: 'auto',
    forecast_days: '1',
    current: 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m',
    hourly: 'precipitation_probability'
  });

  const data = await json(`https://api.open-meteo.com/v1/forecast?${params}`, signal);
  const { current, hourly } = data;
  const hour = hourly.time.indexOf(`${current.time.slice(0, 13)}:00`);
  const precipitation = hour >= 0
    ? (hourly.precipitation_probability[hour] ?? 0)
    : 0;

  return {
    name: place.name,
    country: place.country || '',
    demo: false,
    temp: Math.round(current.temperature_2m),
    feels: Math.round(current.apparent_temperature),
    wind: Math.round(current.wind_speed_10m),
    pop: precipitation,
    code: current.weather_code
  };
}

async function request(task, fallback) {
  activeRequest?.abort();

  const controller = new AbortController();
  activeRequest = controller;

  $('weather').setAttribute('aria-busy', 'true');
  message('Обновляем погоду…');

  try {
    const result = await task(controller.signal);

    if (controller.signal.aborted) return;

    weather = result;
    renderWeather();
    message('');
  } catch (error) {
    if (controller.signal.aborted) return;

    if (fallback) {
      weather = fallback;
      renderWeather();
    }

    message(error.message || (
      fallback
        ? 'Не удалось загрузить прогноз. Показан пример.'
        : 'Не удалось загрузить прогноз. Попробуйте ещё раз.'
    ));
  } finally {
    if (!controller.signal.aborted) {
      $('weather').setAttribute('aria-busy', 'false');
    }
  }
}

function search(value) {
  const name = value.trim();

  if (!name) {
    $('city-input').focus();
    return;
  }

  $('city-input').value = name;

  const fallback = examples.find(
    (city) => city.name.toLowerCase() === name.toLowerCase()
  );

  request(async (signal) => {
    const params = new URLSearchParams({ name, count: '1', language: 'ru' });
    const data = await json(
      `https://geocoding-api.open-meteo.com/v1/search?${params}`,
      signal
    );

    if (!data.results?.length) {
      throw new Error('Город не найден. Проверьте название.');
    }

    return forecast(data.results[0], signal);
  }, fallback);
}

$('search-form').addEventListener('submit', (event) => {
  event.preventDefault();
  search($('city-input').value);
});

$('location').addEventListener('click', () => {
  request(async (signal) => {
    if (!navigator.geolocation) {
      throw new Error('Геолокация недоступна. Введите город вручную.');
    }

    const position = await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        resolve,
        () => reject(new Error(
          'Не удалось определить местоположение. Разрешите доступ или введите город вручную.'
        )),
        { timeout: 8000 }
      );
    });

    const { latitude, longitude } = position.coords;

    return forecast({
      name: 'Моё местоположение',
      latitude,
      longitude
    }, signal);
  });
});

$('add').addEventListener('click', () => {
  if (added()) return;

  const index = compared.findIndex(
    (city) => keyFor(city) === keyFor(weather)
  );

  if (index !== -1) {
    compared[index] = weather;
  } else if (compared.length < 4) {
    compared.push(weather);
  } else {
    message('В сравнении уже четыре города. Сначала удалите один.');
    return;
  }

  saveCompare();
  message(`${weather.name}: добавлено к сравнению.`);
});

$('clear').addEventListener('click', () => {
  compared = [];
  saveCompare();
  message('Список сравнения очищен.');
});

$('today').textContent = new Intl.DateTimeFormat('ru-RU', {
  weekday: 'long',
  day: 'numeric',
  month: 'long'
}).format(new Date());

for (const city of examples) {
  const button = element('button', '');
  button.append(element('span', city.name));
  button.addEventListener('click', () => search(city.name));
  $('popular').append(button);
}

renderWeather();
renderCompare();
