// Based on https://github.com/Dave2ooo/oebb-link-creator (mode1)

// #region Define global variables */
const ELEM_TOGGLE_CHECKBOX = document.querySelector(".toggle-checkbox");

const ELEM_DEPARTURE_STATION_SEARCH = document.getElementById("input-departure-station-search");
const ELEM_DESTINATION_STATION_SEARCH = document.getElementById("input-destination-station-search");

const ELEM_DEPARTURE_SUGGESTIONS_CONTAINER = document.getElementById("departure-suggestions");
const ELEM_DESTINATION_SUGGESTIONS_CONTAINER = document.getElementById("destination-suggestions");

let ELEM_DEPARTURE_SUGGESTIONS_LIST = [];
let ELEM_DESTINATION_SUGGESTIONS_LIST = [];

let ELEM_SUGGESTIONS_LIST = [ELEM_DEPARTURE_SUGGESTIONS_LIST, ELEM_DESTINATION_SUGGESTIONS_LIST];

const ELEM_INPUT_DEPARTURE_STATION_ID = document.getElementById("input-departure-station-id");
const ELEM_INPUT_DESTINATION_STATION_ID = document.getElementById("input-destination-station-id");

const ELEM_INPUT_ADDITIONAL_TIME = document.getElementById("input-additional-time");
const ELEM_INPUT_NUMBER_JOURNEYS = document.getElementById("input-number-of-journeys");

const ELEM_RADIO_DEPARTURE = document.getElementById("departure");
const ELEM_RADIO_ARRIVAL = document.getElementById("arrival");

const ELEM_CHECKBOX_PRODUCTS_FILTER_0 = document.getElementById("products-filter-0");
const ELEM_CHECKBOX_PRODUCTS_FILTER_1 = document.getElementById("products-filter-1");
const ELEM_CHECKBOX_PRODUCTS_FILTER_2 = document.getElementById("products-filter-2");
const ELEM_CHECKBOX_PRODUCTS_FILTER_3 = document.getElementById("products-filter-3");
const ELEM_CHECKBOX_PRODUCTS_FILTER_4 = document.getElementById("products-filter-4");
const ELEM_CHECKBOX_PRODUCTS_FILTER_5 = document.getElementById("products-filter-5");
const ELEM_CHECKBOX_PRODUCTS_FILTER_6 = document.getElementById("products-filter-6");
const ELEM_CHECKBOX_PRODUCTS_FILTER_7 = document.getElementById("products-filter-7");
const ELEM_CHECKBOX_PRODUCTS_FILTER_8 = document.getElementById("products-filter-8");
const ELEM_CHECKBOX_PRODUCTS_FILTER_9 = document.getElementById("products-filter-9");
const ELEM_CHECKBOX_PRODUCTS_FILTER_10 = document.getElementById("products-filter-10");
const ELEM_CHECKBOX_PRODUCTS_FILTER_11 = document.getElementById("products-filter-11");
const ELEM_CHECKBOX_PRODUCTS_FILTER_12 = document.getElementById("products-filter-12");

const ELEM_CHECKBOX_PRODUCTS_FILTER_LIST = [
  ELEM_CHECKBOX_PRODUCTS_FILTER_0,
  ELEM_CHECKBOX_PRODUCTS_FILTER_1,
  ELEM_CHECKBOX_PRODUCTS_FILTER_2,
  ELEM_CHECKBOX_PRODUCTS_FILTER_3,
  ELEM_CHECKBOX_PRODUCTS_FILTER_4,
  ELEM_CHECKBOX_PRODUCTS_FILTER_5,
  ELEM_CHECKBOX_PRODUCTS_FILTER_6,
  ELEM_CHECKBOX_PRODUCTS_FILTER_7,
  ELEM_CHECKBOX_PRODUCTS_FILTER_8,
  ELEM_CHECKBOX_PRODUCTS_FILTER_9,
  ELEM_CHECKBOX_PRODUCTS_FILTER_10,
  ELEM_CHECKBOX_PRODUCTS_FILTER_11,
  ELEM_CHECKBOX_PRODUCTS_FILTER_12,
];

const ELEM_INPUT_UPDATE_INTERVAL = document.getElementById("input-update-interval");

const ELEM_CHECKBOX_SHOW_CLOCK = document.getElementById("show-clock");
const ELEM_CHECKBOX_SHOW_HEADER = document.getElementById("show-header");
const ELEM_CHECKBOX_SHOW_LINE = document.getElementById("show-line");
const ELEM_CHECKBOX_SHOW_DIRECTION = document.getElementById("show-direction");
const ELEM_CHECKBOX_SHOW_PLATFORM = document.getElementById("show-platform");
const ELEM_CHECKBOX_BACKGROUND_COLOR = document.getElementById("checkbox-background-color");
const ELEM_INPUT_BACKGROUND_COLOR = document.getElementById("input-background-color");
const ELEM_CHECKBOX_TEXT_COLOR = document.getElementById("checkbox-text-color");
const ELEM_INPUT_TEXT_COLOR = document.getElementById("input-text-color");
const ELEM_CHECKBOX_TEXT_SIZE = document.getElementById("checkbox-text-size");
const ELEM_INPUT_TEXT_SIZE = document.getElementById("input-text-size");

const ELEM_INPUT_URL = document.getElementById("input-url");
const ELEM_IFRAME_PREVIEW = document.getElementById("iframe-preview");

const ELEM_LOADING_SPINNER = document.querySelector(".lds-dual-ring");
const ELEM_SAVE_STATUS = document.getElementById("save-status");

const STORAGE_KEY = "oebb_monitor_config";
const ONLY_TRAINS_KEY = "oebb_monitor_only_trains";

const colorPickers = {};

let statusTimeout;
let busy = false;
let queue = false;

let fetchTimeout;

const miniSearch = new MiniSearch({
  fields: ["Name"], // fields to index for full-text search
  storeFields: ["Name", "Value"], // fields to return with search results
});
miniSearch.addAll(StopPlaces);

// global variable where fetched station list is stored
// DO NOT RENAME this variable, since it is used by the response of fahrplan.oebb.at
let SLs = {
  // result of fetch
  // DO NOT RENAME this variable, since it is used by the response of fahrplan.oebb.at
  sls: [],

  // callback when fetch is successful
  showSuggestion: handleSuccessfulStationFetch,

  // stored parameters
  inputStationSearch: null,
  selectStation: null,
  suggestionsList: null,
  inputStationID: null,
};

function getMonitorBaseUrl() {
  const currentUrl = new URL(window.location.href);
  currentUrl.search = "";
  currentUrl.hash = "";
  if (!currentUrl.pathname.endsWith("/") && !currentUrl.pathname.endsWith("/index.html")) {
    currentUrl.pathname += "/";
  }
  return new URL("../", currentUrl).href;
}

function selectListentry(selectedEntryIndex, suggestionsList, inputStationID) {
  for (let i = 0; i < ELEM_SUGGESTIONS_LIST[suggestionsList].length; i++) {
    ELEM_SUGGESTIONS_LIST[suggestionsList][i].classList.remove("background-selected");
  }
  ELEM_SUGGESTIONS_LIST[suggestionsList][selectedEntryIndex].classList.add("background-selected");
  inputStationID.value = ELEM_SUGGESTIONS_LIST[suggestionsList][selectedEntryIndex].id;
  generateURL();
}
// #endregion

// #region Functions
function searchStation(dep_arr) {
  let inputStationSearch;
  let selectStation;
  let inputStationID;
  let suggestionsList;

  if (dep_arr == "dep") {
    inputStationSearch = ELEM_DEPARTURE_STATION_SEARCH;
    selectStation = ELEM_DEPARTURE_SUGGESTIONS_CONTAINER;
    suggestionsList = 0;
    inputStationID = ELEM_INPUT_DEPARTURE_STATION_ID;
  } else if (dep_arr == "arr") {
    inputStationSearch = ELEM_DESTINATION_STATION_SEARCH;
    selectStation = ELEM_DESTINATION_SUGGESTIONS_CONTAINER;
    suggestionsList = 1;
    inputStationID = ELEM_INPUT_DESTINATION_STATION_ID;
  }

  if (ELEM_TOGGLE_CHECKBOX.checked) {
    searchStationFetch(inputStationSearch, selectStation, suggestionsList, inputStationID);
  } else {
    searchStationLocal(inputStationSearch, selectStation, suggestionsList, inputStationID);
  }
}

function searchStationLocal(inputStationSearch, selectStation, suggestionsList, inputStationID) {
  const searchText = inputStationSearch.value.trim();
  clearList(selectStation, suggestionsList);
  if (!searchText) return;

  const results = miniSearch.search(searchText, { prefix: true, fuzzy: 0.2 });
  if (results.length) {
    fillList(selectStation, convertLocal(results), suggestionsList, inputStationID);
  } else {
    addText(selectStation, "No station found");
  }
}

function searchStationFetch(inputStationSearch, selectStation, suggestionsList, inputStationID) {
  clearTimeout(fetchTimeout);

  fetchTimeout = setTimeout(() => {
    searchStationFetchDelayed(inputStationSearch, selectStation, suggestionsList, inputStationID);
  }, 500);
}

function searchStationFetchDelayed(inputStationSearch, selectStation, suggestionsList, inputStationID) {
  const searchText = inputStationSearch.value.trim();
  if (searchText.length < 2) {
    if (!busy) clearList(selectStation, suggestionsList);
    return;
  }

  if (busy) {
    queue = true;
  } else {
    // save params for later use
    SLs.inputStationSearch = inputStationSearch;
    SLs.selectStation = selectStation;
    SLs.suggestionsList = suggestionsList;
    SLs.inputStationID = inputStationID;

    // remove old script tags
    const oldScripts = document.querySelector("script[data-id='scotty_jsonp']");
    if (oldScripts) {
      oldScripts.remove();
    }

    clearList(selectStation, suggestionsList);
    addText(selectStation, "searching...");
    busy = true;
    const searchURL =
      "https://fahrplan.oebb.at/bin/ajax-getstop.exe/en?REQ0JourneyStopsS0A=&REQ0JourneyStopsB=20&S=" +
      encodeURIComponent(searchText) +
      "?&js=true&";

    let scriptElt = document.createElement("script");
    scriptElt.setAttribute("data-id", "scotty_jsonp");
    scriptElt.src = searchURL;
    scriptElt.onerror = () => {
      clearList(selectStation, suggestionsList);
      addText(selectStation, "Search failed");
      busy = false;
    };
    document.body.appendChild(scriptElt);
  }
}

function handleSuccessfulStationFetch() {
  let selectStation = SLs.selectStation;
  let suggestionsList = SLs.suggestionsList;
  let inputStationID = SLs.inputStationID;
  let inputStationSearch = SLs.inputStationSearch;

  clearList(selectStation, suggestionsList);
  fillList(selectStation, convertFetched(SLs.sls), suggestionsList, inputStationID);

  busy = false;
  if (queue) {
    queue = false;
    searchStationFetch(inputStationSearch, selectStation, suggestionsList, inputStationID);
  }
}

function convertLocal(data) {
  let list = [];
  for (let i = 0; i < data.length; i++) {
    list.push({ name: data[i].Name, id: data[i].Value });
  }
  return list;
}

function convertFetched(outputJSON) {
  const STATIONS_LIST = outputJSON.suggestions || [];
  let list = [];
  for (let i = 0; i < STATIONS_LIST.length; i++) {
    list.push({ name: STATIONS_LIST[i].value, id: STATIONS_LIST[i].extId.slice(2) });
  }
  return list;
}

function fillList(selectStation, data, suggestionsList, inputStationID) {
  for (let i = 0; i < data.length; i++) {
    const ELEM_LISTENTRY = document.createElement("div");
    ELEM_SUGGESTIONS_LIST[suggestionsList][i] = ELEM_LISTENTRY;
    ELEM_LISTENTRY.innerText = data[i].name;
    ELEM_LISTENTRY.classList.add("listentry");
    ELEM_LISTENTRY.id = data[i].id;
    ELEM_LISTENTRY.onclick = function () {
      selectListentry(i, suggestionsList, inputStationID);
    };
    selectStation.appendChild(ELEM_LISTENTRY);
  }
}

function clearList(selectStation, suggestionsList) {
  ELEM_SUGGESTIONS_LIST[suggestionsList] = [];
  while (selectStation.firstChild) {
    selectStation.removeChild(selectStation.firstChild);
  }
}

function addText(selectStation, text) {
  const ELEM_LISTENTRY = document.createElement("div");
  ELEM_LISTENTRY.innerText = text;
  ELEM_LISTENTRY.classList.add("listentry");
  selectStation.appendChild(ELEM_LISTENTRY);
}

function collectConfig() {
  let productsFilter = "";
  for (let i = ELEM_CHECKBOX_PRODUCTS_FILTER_LIST.length - 1; i >= 0; i--) {
    productsFilter += ELEM_CHECKBOX_PRODUCTS_FILTER_LIST[i].checked ? "1" : "0";
  }

  return {
    departure_station: ELEM_INPUT_DEPARTURE_STATION_ID.value.trim(),
    destination_station: ELEM_INPUT_DESTINATION_STATION_ID.value.trim(),
    additional_time: ELEM_INPUT_ADDITIONAL_TIME.value.trim(),
    num_journeys: ELEM_INPUT_NUMBER_JOURNEYS.value.trim(),
    board_type: ELEM_RADIO_DEPARTURE.checked ? "dep" : "arr",
    products_filter: productsFilter,
    update_interval: ELEM_INPUT_UPDATE_INTERVAL.value.trim(),
    font_color: ELEM_CHECKBOX_TEXT_COLOR.checked ? normalizeHexColor(ELEM_INPUT_TEXT_COLOR.value)?.slice(1) || "" : "",
    background_color: ELEM_CHECKBOX_BACKGROUND_COLOR.checked
      ? normalizeHexColor(ELEM_INPUT_BACKGROUND_COLOR.value)?.slice(1) || ""
      : "",
    font_size: ELEM_CHECKBOX_TEXT_SIZE.checked ? ELEM_INPUT_TEXT_SIZE.value.trim() : "",
    show_clock: ELEM_CHECKBOX_SHOW_CLOCK.checked,
    show_header: ELEM_CHECKBOX_SHOW_HEADER.checked,
    show_line: ELEM_CHECKBOX_SHOW_LINE.checked,
    show_direction: ELEM_CHECKBOX_SHOW_DIRECTION.checked,
    show_platform: ELEM_CHECKBOX_SHOW_PLATFORM.checked,
  };
}

function normalizeHexColor(value) {
  const color = String(value).trim().replace(/^#/, "");
  return /^[0-9A-Fa-f]{6}$/.test(color) ? "#" + color : "";
}

function updateColorPreview(input, pickerName) {
  const color = normalizeHexColor(input.value);
  if (color && colorPickers[pickerName]) colorPickers[pickerName].setColor(color, true);
}

function initColorPickers() {
  const swatches = [
    "#000000",
    "#ffffff",
    "#2b2e33",
    "#f3f4f6",
    "#ef4444",
    "#f97316",
    "#eab308",
    "#22c55e",
    "#14b8a6",
    "#3b82f6",
    "#6366f1",
    "#ec4899",
  ];
  const options = {
    theme: "classic",
    appClass: "monitor-color-picker",
    lockOpacity: true,
    comparison: false,
    swatches,
    components: {
      preview: true,
      opacity: false,
      hue: true,
      interaction: {
        hex: true,
        input: true,
        save: true,
      },
    },
  };

  colorPickers.background = Pickr.create({
    ...options,
    el: "#background-color-picker",
    default: ELEM_INPUT_BACKGROUND_COLOR.value,
  });
  colorPickers.text = Pickr.create({
    ...options,
    el: "#text-color-picker",
    default: ELEM_INPUT_TEXT_COLOR.value,
  });

  colorPickers.background.on("change", (color) => {
    ELEM_INPUT_BACKGROUND_COLOR.value = color.toHEXA().toString().slice(0, 7);
    generateURL(false);
  });
  colorPickers.text.on("change", (color) => {
    ELEM_INPUT_TEXT_COLOR.value = color.toHEXA().toString().slice(0, 7);
    generateURL(false);
  });
  colorPickers.background.on("save", () => colorPickers.background.hide());
  colorPickers.text.on("save", () => colorPickers.text.hide());
  colorPickers.background.on("hide", () => generateURL());
  colorPickers.text.on("hide", () => generateURL());
}

function generateURL(updatePreview = true) {
  const config = collectConfig();

  const params = new URLSearchParams();
  if (config.departure_station) params.set("departure_station", config.departure_station);
  if (config.destination_station) params.set("destination_station", config.destination_station);
  if (config.additional_time) params.set("additional_time", config.additional_time);
  if (config.num_journeys) params.set("num_journeys", config.num_journeys);
  params.set("board_type", config.board_type);
  params.set("products_filter", config.products_filter);
  if (config.update_interval) params.set("update_interval", config.update_interval);
  if (config.font_color) params.set("font_color", config.font_color);
  if (config.background_color) params.set("background_color", config.background_color);
  if (config.font_size) params.set("font_size", config.font_size);
  params.set("show_clock", String(config.show_clock));
  params.set("show_header", String(config.show_header));
  params.set("show_line", String(config.show_line));
  params.set("show_direction", String(config.show_direction));
  params.set("show_platform", String(config.show_platform));

  const urlScotty = getMonitorBaseUrl() + "?" + params.toString();
  ELEM_INPUT_URL.value = urlScotty;

  if (!updatePreview) return;

  if (config.departure_station) {
    ELEM_IFRAME_PREVIEW.src = urlScotty;
    showLoadingScreen();
  } else {
    ELEM_IFRAME_PREVIEW.removeAttribute("src");
    hideLoadingScreen();
  }
}

function showSaveStatus(message, isError = false) {
  if (!ELEM_SAVE_STATUS) return;
  clearTimeout(statusTimeout);
  ELEM_SAVE_STATUS.textContent = message;
  ELEM_SAVE_STATUS.classList.toggle("save-status--error", isError);
  statusTimeout = setTimeout(() => {
    ELEM_SAVE_STATUS.textContent = "";
    ELEM_SAVE_STATUS.classList.remove("save-status--error");
  }, 4000);
}

function applySavedConfig(config) {
  if (!config || typeof config !== "object") return;

  if (config.departure_station !== undefined) ELEM_INPUT_DEPARTURE_STATION_ID.value = config.departure_station;
  if (config.destination_station !== undefined) ELEM_INPUT_DESTINATION_STATION_ID.value = config.destination_station;
  if (config.additional_time !== undefined && config.additional_time !== "") {
    ELEM_INPUT_ADDITIONAL_TIME.value = config.additional_time;
  }
  if (config.num_journeys !== undefined && config.num_journeys !== "") {
    ELEM_INPUT_NUMBER_JOURNEYS.value = config.num_journeys;
  }
  if (config.board_type === "arr") {
    ELEM_RADIO_ARRIVAL.checked = true;
  } else {
    ELEM_RADIO_DEPARTURE.checked = true;
  }

  if (
    typeof config.products_filter === "string" &&
    config.products_filter.length === ELEM_CHECKBOX_PRODUCTS_FILTER_LIST.length
  ) {
    for (let k = 0; k < ELEM_CHECKBOX_PRODUCTS_FILTER_LIST.length; k++) {
      const idx = ELEM_CHECKBOX_PRODUCTS_FILTER_LIST.length - 1 - k;
      ELEM_CHECKBOX_PRODUCTS_FILTER_LIST[idx].checked = config.products_filter[k] === "1";
    }
  }

  if (config.update_interval !== undefined && config.update_interval !== "") {
    ELEM_INPUT_UPDATE_INTERVAL.value = config.update_interval;
  }

  if (typeof config.show_clock === "boolean") ELEM_CHECKBOX_SHOW_CLOCK.checked = config.show_clock;
  if (typeof config.show_header === "boolean") ELEM_CHECKBOX_SHOW_HEADER.checked = config.show_header;
  if (typeof config.show_line === "boolean") ELEM_CHECKBOX_SHOW_LINE.checked = config.show_line;
  if (typeof config.show_direction === "boolean") ELEM_CHECKBOX_SHOW_DIRECTION.checked = config.show_direction;
  if (typeof config.show_platform === "boolean") ELEM_CHECKBOX_SHOW_PLATFORM.checked = config.show_platform;

  if (config.background_color) {
    ELEM_CHECKBOX_BACKGROUND_COLOR.checked = true;
    const cleanBg = normalizeHexColor(config.background_color);
    if (cleanBg) ELEM_INPUT_BACKGROUND_COLOR.value = cleanBg;
  } else {
    ELEM_CHECKBOX_BACKGROUND_COLOR.checked = false;
  }
  updateColorPreview(ELEM_INPUT_BACKGROUND_COLOR, "background");

  if (config.font_color) {
    ELEM_CHECKBOX_TEXT_COLOR.checked = true;
    const cleanFg = normalizeHexColor(config.font_color);
    if (cleanFg) ELEM_INPUT_TEXT_COLOR.value = cleanFg;
  } else {
    ELEM_CHECKBOX_TEXT_COLOR.checked = false;
  }
  updateColorPreview(ELEM_INPUT_TEXT_COLOR, "text");

  if (config.font_size) {
    ELEM_CHECKBOX_TEXT_SIZE.checked = true;
    ELEM_INPUT_TEXT_SIZE.value = config.font_size;
  } else {
    ELEM_CHECKBOX_TEXT_SIZE.checked = false;
  }
}

function saveConfig({ redirect = false } = {}) {
  const config = collectConfig();
  if (!config.departure_station) {
    showSaveStatus("Enter a departure station ID first", true);
    ELEM_INPUT_DEPARTURE_STATION_ID.focus();
    return false;
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    localStorage.removeItem(ONLY_TRAINS_KEY);
  } catch (err) {
    console.error("Failed to save config:", err);
    showSaveStatus("Could not save to this browser", true);
    return false;
  }

  if (redirect) {
    window.location.href = "../index.html";
    return true;
  }

  showSaveStatus("Saved on this device");
  return true;
}

function clearSavedConfig() {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(ONLY_TRAINS_KEY);
    showSaveStatus("Saved settings cleared");
  } catch (err) {
    console.error("Failed to clear saved config:", err);
    showSaveStatus("Could not clear saved settings", true);
  }
}

window.addEventListener("load", () => {
  initColorPickers();
  updateColorPreview(ELEM_INPUT_BACKGROUND_COLOR, "background");
  updateColorPreview(ELEM_INPUT_TEXT_COLOR, "text");
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      applySavedConfig(saved);
      generateURL();
      showSaveStatus("Loaded saved settings");
    }
  } catch (err) {
    console.error("Failed to load saved config:", err);
  }
});

function refreshIframe() {
  if (!ELEM_IFRAME_PREVIEW.getAttribute("src")) return;
  ELEM_IFRAME_PREVIEW.src = ELEM_IFRAME_PREVIEW.src;
  showLoadingScreen();
}

async function copyURLToClipboard() {
  try {
    await navigator.clipboard.writeText(ELEM_INPUT_URL.value);
    console.log("Content copied to clipboard");
  } catch (err) {
    console.error("Failed to copy: ", err);
  }
}

function clearDestinationID() {
  ELEM_INPUT_DESTINATION_STATION_ID.value = "";
  generateURL();
}

function showLoadingScreen() {
  ELEM_LOADING_SPINNER.classList.remove("display-none");
}

function hideLoadingScreen() {
  ELEM_LOADING_SPINNER.classList.add("display-none");
}
// #endregion
