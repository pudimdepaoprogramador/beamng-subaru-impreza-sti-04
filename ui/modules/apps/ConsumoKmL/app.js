angular.module('beamng.apps')
.directive('consumoKmL', [function () {
  return {
    template:
      '<div style="width:100%;height:100%;background:rgba(12,15,22,0.84);border:1px solid rgba(255,60,60,0.45);border-radius:8px;padding:8px 10px;box-sizing:border-box;color:#f2f4f8;font-family:sans-serif;display:flex;flex-direction:column;justify-content:space-between;">' +
        '<div style="font-size:11px;font-weight:700;letter-spacing:0.6px;color:#ff5252;text-transform:uppercase;">Consumo km/L &amp; Boost</div>' +
        '<div style="display:flex;justify-content:space-between;align-items:baseline;">' +
          '<span style="font-size:11px;color:#aab4c4;">Instantaneo</span>' +
          '<span style="font-size:18px;font-weight:700;color:#4ef0a8;">{{ instKmL }} <small style="font-size:10px;color:#aab4c4;">km/L</small></span>' +
        '</div>' +
        '<div style="display:flex;justify-content:space-between;align-items:baseline;">' +
          '<span style="font-size:11px;color:#aab4c4;">Media</span>' +
          '<span style="font-size:14px;font-weight:600;color:#e5ebf5;">{{ avgKmL }} <small style="font-size:10px;color:#aab4c4;">km/L</small></span>' +
        '</div>' +
        '<div style="display:flex;justify-content:space-between;align-items:baseline;border-top:1px solid rgba(255,255,255,0.1);padding-top:3px;">' +
          '<span style="font-size:11px;color:#aab4c4;">Turbo</span>' +
          '<span style="font-size:14px;font-weight:700;color:#ff944d;">{{ boostBar }} <small style="font-size:10px;color:#aab4c4;">BAR</small></span>' +
        '</div>' +
      '</div>',
    replace: true,
    restrict: 'EA',
    link: function (scope) {
      var streamsList = ['electrics', 'engineInfo'];
      StreamsManager.add(streamsList);
      scope.$on('$destroy', function () { StreamsManager.remove(streamsList); });

      scope.instKmL = '--.-';
      scope.avgKmL = '--.-';
      scope.boostBar = '0.00';

      var lastFuel = null;
      var totalDistKm = 0;
      var totalFuelL = 0;
      var lastTime = Date.now();
      var smoothKmL = null;

      scope.$on('streamsUpdate', function (event, streams) {
        if (!streams || !streams.electrics) return;
        var el = streams.electrics;
        var now = Date.now();
        var dt = (now - lastTime) / 1000.0;
        if (dt < 0.12) return;
        lastTime = now;

        var speedMs = Math.abs(el.wheelspeed || el.airspeed || 0);
        var boostPsi = (el.turboBoost !== undefined) ? el.turboBoost : 0;
        var boostB = boostPsi * 0.0689476;

        // Fuel volume in liters (engineInfo[11] = currentFuel, [12] = fuelCapacity in BeamNG)
        var fuelL = null;
        if (streams.engineInfo && streams.engineInfo[11] !== undefined) {
          fuelL = streams.engineInfo[11];
        } else if (el.fuelVolume !== undefined) {
          fuelL = el.fuelVolume;
        }

        var instStr = '--.-';
        var avgStr = '--.-';
        if (fuelL !== null) {
          if (lastFuel !== null && fuelL <= lastFuel) {
            var dFuel = lastFuel - fuelL;
            var dKm = (speedMs * dt) / 1000.0;
            if (dKm > 0.00001 && dFuel > 0.0000005) {
              var rawKmL = Math.min(99.9, dKm / dFuel);
              smoothKmL = (smoothKmL === null) ? rawKmL : (smoothKmL * 0.82 + rawKmL * 0.18);
              totalDistKm += dKm;
              totalFuelL += dFuel;
            } else if (speedMs < 0.5) {
              smoothKmL = 0;
            }
          } else if (lastFuel !== null && fuelL > lastFuel + 0.5) {
            // Reset average on vehicle reset / refuel
            totalDistKm = 0;
            totalFuelL = 0;
            smoothKmL = null;
          }
          lastFuel = fuelL;
        }

        if (smoothKmL !== null) instStr = smoothKmL.toFixed(1);
        if (totalFuelL > 0.001) avgStr = Math.min(99.9, totalDistKm / totalFuelL).toFixed(1);

        scope.$evalAsync(function () {
          scope.instKmL = instStr;
          scope.avgKmL = avgStr;
          scope.boostBar = boostB.toFixed(2);
        });
      });
    }
  };
}]);