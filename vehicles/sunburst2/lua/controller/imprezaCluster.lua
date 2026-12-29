local M = {}
M.type = "auxiliary"

local htmlTexture = require("htmlTexture")
local clusterMat = "@imp04_sti_cluster"
local clusterUri = "local://local/vehicles/sunburst2/impreza_sti_04/sti_cluster.html"
local defiMat    = "@imp04_defi_boost"
local defiUri    = "local://local/vehicles/sunburst2/impreza_sti_04/defi_boost.html"

local ready = false
local timer = 0
local odoKm = 12345.6
local tripKm = 0.0
local maxRpm = 6700

local function init(jbeamData)
  ready = false
  timer = 0
  tripKm = 0.0
  local eng = powertrain.getDevice("mainEngine")
  if eng and eng.maxRPM then
    maxRpm = eng.maxRPM
  elseif v and v.data and v.data.mainEngine and v.data.mainEngine.revLimiterRPM then
    maxRpm = tonumber(v.data.mainEngine.revLimiterRPM) or 6700
  end
  local ok, err = pcall(function()
    if htmlTexture and htmlTexture.create then
      htmlTexture.create(clusterMat, clusterUri, 1600, 660, 60, "automatic")
      htmlTexture.create(defiMat,    defiUri,    512,  512, 60, "automatic")
      ready = true
    end
  end)
  if not ok then
    log("W", "imprezaCluster", "htmlTexture init warning: " .. tostring(err))
  end
end

local function updateGFX(dt)
  if not ready then return end
  local el = electrics.values
  local spdMs = math.abs(el.wheelspeed or el.airspeed or 0)
  local dKm = (spdMs * dt) / 1000.0
  odoKm = odoKm + dKm
  tripKm = tripKm + dKm

  timer = timer + dt
  if timer < 0.025 then return end -- ~40 Hz push, smooth 60 FPS JS interpolation
  timer = 0

  local rpm = el.rpm or 0
  local kmh = spdMs * 3.6
  local fuel = el.fuel or 0
  local temp = el.watertemp or 85
  local boostPsi = el.turboBoost or -8.5
  local boostBar = boostPsi * 0.0689476
  local ign = el.ignitionLevel
  if ign == nil then ign = 2 end

  local g = el.gear
  if g == nil then g = el.gear_M end
  local gearStr = "N"
  if g ~= nil then
    local gs = tostring(g)
    if gs == "0" then gearStr = "N"
    elseif gs == "-1" or (type(g) == "number" and g < 0) then gearStr = "R"
    else gearStr = gs end
  end

  local payload = {
    rpm = rpm,
    maxRpm = maxRpm,
    kmh = kmh,
    fuel = fuel,
    temp = temp,
    boostBar = boostBar,
    gear = gearStr,
    ign = ign,
    lights = (el.lowbeam or 0) + (el.lights or 0),
    highbeam = el.highbeam or 0,
    parkingbrake = el.parkingbrake or 0,
    checkEngine = (el.checkengine or 0) + ((temp > 112) and 1 or 0),
    oilWarn = (el.oil or 0),
    odoKm = odoKm,
    tripKm = tripKm
  }

  pcall(function()
    htmlTexture.call(clusterMat, "updateCluster", payload)
    htmlTexture.call(defiMat, "updateDefi", { boostBar = boostBar, ign = ign })
  end)
end

M.init = init
M.reset = init
M.updateGFX = updateGFX
return M