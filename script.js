// https://github.com/Dave2ooo/oebb-monitor.git

/* URL parameters
departure_station (required) ... ID of the departure station
destination_station (optional) ... ID of the destination station
products_filter (optional) ... filtering the mean of transportation (Train, Bus,...)
num_journeys (optional) ... number of connections to show (default: 6)
additional_time (optional) ... lead time in minutes (default: 0)
update_interval (optional) ... Updates the data every X second(s) (default: 30)
show_clock (optional) ... if true: displays a digital clock
show_header (optional) ... if true: displays the table header
show_line (optional) ... if true: displays the name of the line
show_direction (optional) ... if false: hides the terminal station
font_size (optional) ... defines the font size of every element
*/

// #region Set default parameters
const DEFAULT_PRODUCTS_FILTER = "1011111111011";
var departure_station;
var destination_station = "";
var products_filter = DEFAULT_PRODUCTS_FILTER;
var set_num_journeys = 6;
var set_additional_time = 0; // minutes
var update_interval = 30000;
var show_clock = false;
var show_header = true;
var show_line = false;
var show_direction = true;
var show_platform = false;
var font_size;
var eq_stops = false;
var background_color;
var font_color;
var board_type = "dep";
// #endregion

// #region Read configuration (URL parameters or saved localStorage) */
const STORAGE_KEY = "oebb_monitor_config";
const ONLY_TRAINS_KEY = "oebb_monitor_only_trains";
const NON_TRAIN_INDICES = [6, 7, 8, 9, 10];
const queryString = window.location.search;
const urlParams = new URLSearchParams(queryString);

function loadSavedConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function applyConfig(source) {
  const getVal = (key) => {
    const val = source(key);
    return val !== null && val !== undefined && val !== "" ? String(val) : null;
  };
  const getBool = (key) => {
    const val = source(key);
    if (val === true || val === "true") return true;
    if (val === false || val === "false") return false;
    return null;
  };

  if (getVal("departure_station")) departure_station = getVal("departure_station");
  const dest = source("destination_station");
  if (dest !== null && dest !== undefined) destination_station = String(dest);
  if (getVal("products_filter")) products_filter = getVal("products_filter");
  if (getVal("num_journeys")) set_num_journeys = getVal("num_journeys");
  if (getVal("additional_time")) set_additional_time = getVal("additional_time");
  if (getVal("update_interval")) {
    const interval = Number(getVal("update_interval"));
    if (Number.isFinite(interval) && interval >= 1) update_interval = interval * 1000;
  }
  if (getBool("show_clock") !== null) show_clock = getBool("show_clock");
  if (getBool("show_header") !== null) show_header = getBool("show_header");
  if (getBool("show_line") !== null) show_line = getBool("show_line");
  if (getBool("show_direction") !== null) show_direction = getBool("show_direction");
  if (getBool("show_platform") !== null) show_platform = getBool("show_platform");
  if (getVal("font_size")) font_size = getVal("font_size");
  if (getVal("eq_stops")) eq_stops = getVal("eq_stops");
  if (getVal("background_color")) background_color = getVal("background_color");
  if (getVal("font_color")) font_color = getVal("font_color");
  if (getVal("board_type")) board_type = getVal("board_type");
}

const urlDepStation = urlParams.get("departure_station");
if (urlDepStation !== null && urlDepStation !== "") {
  applyConfig((key) => urlParams.get(key));
} else {
  const savedConfig = loadSavedConfig();
  if (savedConfig && typeof savedConfig === "object") {
    applyConfig((key) => (Object.prototype.hasOwnProperty.call(savedConfig, key) ? savedConfig[key] : null));
  }
}
// #endregion

// #region Variables
const configured_products_filter = String(products_filter);

function isTrainOnlyFilter(filterStr) {
  const s = String(filterStr);
  return s.length === 13 && NON_TRAIN_INDICES.every((i) => s[i] === "0");
}

function applyOnlyTrains(enabled) {
  if (enabled) {
    if (configured_products_filter.length === 13) {
      const chars = configured_products_filter.split("");
      NON_TRAIN_INDICES.forEach((i) => {
        chars[i] = "0";
      });
      products_filter = chars.join("");
    } else {
      products_filter = "1011110000011";
    }
  } else {
    products_filter = isTrainOnlyFilter(configured_products_filter)
      ? DEFAULT_PRODUCTS_FILTER
      : configured_products_filter;
  }
}

function getScottyUrl() {
  return (
    "https://fahrplan.oebb.at/bin/stboard.exe/dn?L=vs_scotty.vs_liveticker&tickerID=dep&start=yes&eqstops=" +
    encodeURIComponent(eq_stops) +
    "&evaId=" +
    encodeURIComponent(departure_station) +
    "&dirInput=" +
    encodeURIComponent(destination_station) +
    "&showJourneys=" +
    encodeURIComponent(set_num_journeys) +
    "&maxJourneys=" +
    encodeURIComponent(set_num_journeys) +
    "&additionalTime=" +
    encodeURIComponent(set_additional_time) +
    "&productsFilter=" +
    encodeURIComponent(products_filter) +
    "&boardType=" +
    encodeURIComponent(board_type) +
    "&outputMode=tickerDataOnly"
  );
}

const error_msg_departure_station_missing =
  "No departure station is configured yet. Open the Link Creator to choose a station, or pass ?departure_station=... in the URL.";

const error_msg_departure_station_not_edited =
  "Replace <YOUR_STATION_ID> in the URL with your ÖBB station ID, or configure it in the Link Creator.";

const error_msg_no_journeys = "No journeys found";

var loadedFlag = false;

var journeysObj;
var last_response = null;
var last_minutes = null;
var apiTimer = null;
var activeRequestId = 0;

var root = document.querySelector(":root");
// #endregion

window.addEventListener("load", (event) => {
  if (font_size !== undefined) document.body.style.setProperty("font-size", font_size);

  if (background_color !== undefined) root.style.setProperty("--background-color", ConvertHEX(background_color));
  if (font_color !== undefined) root.style.setProperty("--font-color", ConvertHEX(font_color));

  document.getElementById("current_time").textContent = "";

  if (!departure_station) {
    ShowSetupMessage("Station Monitor", error_msg_departure_station_missing);
    console.error(error_msg_departure_station_missing);
    return;
  }
  if (departure_station == "<YOUR_STATION_ID>") {
    ShowSetupMessage("Station Monitor", error_msg_departure_station_not_edited);
    console.error(error_msg_departure_station_not_edited);
    return;
  }

  const topControls = document.getElementById("top_controls");
  const onlyTrainsCheckbox = document.getElementById("only_trains_checkbox");
  if (window.self === window.top) {
    if (topControls) topControls.style.display = "flex";
    if (onlyTrainsCheckbox) {
      let savedOnlyTrains = null;
      try {
        savedOnlyTrains = localStorage.getItem(ONLY_TRAINS_KEY);
      } catch (e) {}

      if (savedOnlyTrains === "true" || savedOnlyTrains === "false") {
        const enabled = savedOnlyTrains === "true";
        onlyTrainsCheckbox.checked = enabled;
        applyOnlyTrains(enabled);
      } else {
        onlyTrainsCheckbox.checked = isTrainOnlyFilter(configured_products_filter);
      }

      onlyTrainsCheckbox.addEventListener("change", () => {
        const enabled = onlyTrainsCheckbox.checked;
        applyOnlyTrains(enabled);
        try {
          localStorage.setItem(ONLY_TRAINS_KEY, String(enabled));
        } catch (e) {}
        last_response = null;
        CallAPI();
      });
    }
  }

  setInterval(GetLatestTime, 5000);
  CallAPI();
});

function ShowSetupMessage(titleText, bodyText) {
  const container = document.getElementById("tableContainer");
  container.textContent = "";

  const card = document.createElement("div");
  card.className = "setup-card";

  const title = document.createElement("h1");
  title.className = "setup-title";
  title.textContent = titleText;

  const text = document.createElement("p");
  text.className = "setup-text";
  text.textContent = bodyText;

  const link = document.createElement("a");
  link.className = "setup-button";
  link.href = "./creator/";
  link.textContent = "Open Link Creator";

  card.appendChild(title);
  card.appendChild(text);
  card.appendChild(link);
  container.appendChild(card);
}

function RemoveScottyScript() {
  const oldScript = document.querySelector("script[data-id='scotty_jsonp']");
  if (oldScript) oldScript.remove();
}

function HandleResponse(requestId) {
  if (requestId !== activeRequestId) return;
  apiTimer = setTimeout(CallAPI, update_interval);

  if (typeof journeysObj === "undefined") {
    document.getElementById("info").textContent = "update failed";
    RemoveScottyScript();
    return;
  }

  document.getElementById("info").textContent = "";

  if (JSON.stringify(journeysObj) !== JSON.stringify(last_response)) {
    UpdateTable(journeysObj);
    last_response = journeysObj;
  }

  journeysObj = undefined;
  RemoveScottyScript();
}

function HandleRequestError(requestId) {
  if (requestId !== activeRequestId) return;
  document.getElementById("info").textContent = "update failed";
  RemoveScottyScript();
  apiTimer = setTimeout(CallAPI, update_interval);
}

function CallAPI() {
  clearTimeout(apiTimer);
  RemoveScottyScript();
  const requestId = ++activeRequestId;
  var scriptElt = document.createElement("script");
  scriptElt.setAttribute("data-id", "scotty_jsonp");
  scriptElt.onload = () => HandleResponse(requestId);
  scriptElt.onerror = () => HandleRequestError(requestId);
  scriptElt.src = getScottyUrl();
  document.body.appendChild(scriptElt);

  document.getElementById("info").textContent = "updating";
}

function CalculateTimeLeft(_dep_time) {
  const _dep_hours = parseInt(_dep_time.slice(0, 2));
  const _dep_minutes = parseInt(_dep_time.slice(3));

  const date = new Date();
  let _minutes_left = _dep_hours * 60 + _dep_minutes - (date.getHours() * 60 + date.getMinutes());
  // Departure times are same-day HH:MM; a large negative gap means the departure is after midnight
  if (_minutes_left < -12 * 60) _minutes_left += 24 * 60;

  return _minutes_left;
}

function GetCurrentTimeInHH_MMFormat() {
  const timestamp = Date.now();
  const date = new Date(timestamp);
  var _current_hours = date.getHours();
  var _current_minutes = date.getMinutes();

  if (_current_hours < 10) _current_hours = "0" + _current_hours;
  if (_current_minutes < 10) _current_minutes = "0" + _current_minutes;

  return _current_hours + ":" + _current_minutes;
}

let htmlDecoder = null;
function decodeHtmlEntities(text) {
  if (text === null || text === undefined) return "";
  if (!htmlDecoder) htmlDecoder = document.createElement("textarea");
  htmlDecoder.innerHTML = String(text);
  return htmlDecoder.value;
}

function UpdateTable(response) {
  const json_data = response;
  // Use JSON data
  if (!json_data.journey || json_data.journey.length === 0) {
    const myTable = document.getElementById("table");
    if (myTable != null) myTable.remove();
    document.getElementById("current_time").textContent = error_msg_no_journeys;
    return;
  }
  const num_journeys = json_data.journey.length;

  if (show_clock == true) {
    document.getElementById("current_time").textContent = GetCurrentTimeInHH_MMFormat();
  } else {
    document.getElementById("current_time").textContent = "";
  }
  // create table element
  var table = document.createElement("table");
  table.setAttribute("id", "table");

  // create table body with data rows
  var tableBody = document.createElement("tbody");

  // Table Header
  if (show_header) {
    var headerRow = document.createElement("tr");
    var headerCell0 = document.createElement("th");
    var headerCell1 = document.createElement("th");
    var headerCell2 = document.createElement("th");
    var headerCell3 = document.createElement("th");
    var headerCell4 = document.createElement("th");
    var headerCell5 = document.createElement("th");
    headerCell0.classList.add("minutes-left");
    headerCell1.classList.add("actual-departure-time");
    headerCell2.classList.add("scheduled-departure-time");
    headerCell3.classList.add("line");
    headerCell4.classList.add("direction");
    headerCell5.classList.add("platform");
    headerRow.appendChild(headerCell0);
    headerRow.appendChild(headerCell1);
    headerRow.appendChild(headerCell2);
    if (show_line) headerRow.appendChild(headerCell3);
    if (show_direction) headerRow.appendChild(headerCell4);
    if (show_platform) headerRow.appendChild(headerCell5);
    headerRow.classList.add("header");
    tableBody.appendChild(headerRow);

    if (board_type == "dep") {
      headerCell0.textContent = "Dep";
      headerCell4.textContent = "To";
    } else {
      headerCell0.textContent = "Arr";
      headerCell4.textContent = "From";
    }
    headerCell1.textContent = "Current";
    headerCell2.textContent = "Time";
    headerCell3.textContent = "Line";
    headerCell5.textContent = "Pt.";
  }

  for (let i = 0; i < num_journeys; i++) {
    // Get data from JSON
    const scheduled_departure_time = decodeHtmlEntities(json_data.journey[i].ti);
    const actual_departure_time =
      json_data.journey[i].rt?.dlt != undefined ? decodeHtmlEntities(json_data.journey[i].rt.dlt) : undefined;
    const status = json_data.journey[i].rt?.status;
    const line = decodeHtmlEntities(json_data.journey[i].pr);
    const direction = decodeHtmlEntities(json_data.journey[i].st);
    const platform = decodeHtmlEntities(json_data.journey[i].tr);

    // Table
    var dataRow = document.createElement("tr");
    var dataCell0 = document.createElement("td");
    var dataCell1 = document.createElement("td");
    var dataCell2 = document.createElement("td");
    var dataCell3 = document.createElement("td");
    var dataCell4 = document.createElement("td");
    var dataCell5 = document.createElement("td");
    dataRow.appendChild(dataCell0);
    dataRow.appendChild(dataCell1);
    dataRow.appendChild(dataCell2);
    if (show_line) dataRow.appendChild(dataCell3);
    if (show_direction) dataRow.appendChild(dataCell4);
    if (show_platform) dataRow.appendChild(dataCell5);
    dataRow.classList.add("row");
    dataCell0.classList.add("cell", "minutes-left");
    dataCell1.classList.add("cell", "actual-departure-time");
    dataCell2.classList.add("cell", "scheduled-departure-time");
    dataCell3.classList.add("cell", "line");
    dataCell4.classList.add("cell", "direction");
    dataCell5.classList.add("cell", "platform");
    tableBody.appendChild(dataRow);

    let minutes_left;

    // Check if train is late
    if (actual_departure_time != undefined) {
      if (status == "Ausfall") {
        // Train cancelled
        dataCell1.textContent = "Ausfall";
        dataCell2.style.textDecoration = "line-through solid";
        dataCell3.style.textDecoration = "line-through solid";
        dataCell4.style.textDecoration = "line-through solid";
        dataCell5.style.textDecoration = "line-through solid";
        minutes_left = CalculateTimeLeft(scheduled_departure_time);
      } else {
        // Train late
        dataCell1.textContent = actual_departure_time;
        minutes_left = CalculateTimeLeft(actual_departure_time);
      }
    } else {
      // Train on time
      minutes_left = CalculateTimeLeft(scheduled_departure_time);
    }
    dataCell0.textContent = minutes_left;
    dataCell2.textContent = scheduled_departure_time;
    dataCell3.textContent = line;
    dataCell4.textContent = direction;
    dataCell5.textContent = platform;
  }
  table.appendChild(tableBody);
  // Delete old table
  const myTable = document.getElementById("table");
  if (myTable != null) myTable.remove();
  // Add new table
  document.getElementById("tableContainer").appendChild(table);
  last_minutes = new Date().getMinutes();
  loadedFlag = 1;
}

function GetLatestTime() {
  const date = new Date();
  const _current_minutes = date.getMinutes();

  if (_current_minutes !== last_minutes && last_response !== null) {
    UpdateTable(last_response);
    last_minutes = _current_minutes;
  }
}

function ConvertHEX(input) {
  const regex = /^[0-9A-Fa-f]{6}$/;
  if (regex.test(input)) {
    return "#" + input;
  } else {
    return input;
  }
}
