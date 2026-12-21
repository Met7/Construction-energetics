
function numberWithCommas(x) {
    return x.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function formatNumber(number) {
  return numberWithCommas(Number(Number(number).toFixed(2)));
}

// Enough digits to redo a calculation by hand: 4 significant digits for small numbers
// (0.089, 0.6127), 2 decimals for large ones (252,384).
function formatPrecise(number) {
  number = Number(number);
  if (!Number.isFinite(number))
    return "?";
  const rounded = Math.abs(number) >= 1000 ? Number(number.toFixed(2)) : Number(number.toPrecision(4));
  return rounded.toLocaleString("en-US", { maximumFractionDigits: 10 });
}

function formatEnergy(energy) {
  if (typeof(energy) != "number") // energy.isNaN()
    return energy;
  if (energy > 1000)
    energy = Math.round(energy);
  return formatNumber(energy) + " MH";
}

// a range of man-hours with the unit once: "1,200 – 1,800 MH" (unit = false: "1,200 – 1,800")
function formatEnergyRange(low, high, unit = true) {
  const number = (e) => formatNumber(e > 1000 ? Math.round(e) : e);
  return number(low) + " – " + number(high) + (unit ? " MH" : "");
}

function unformatEnergy(energyStr) {
  energyStr = energyStr.split(" ")[0];
  energyStr = energyStr.replace(/\,/g, "");
  return Number(energyStr);
}

function formatUnit(unit) {
  if (unit == "m2")
    return "m<sup>2</sup>";
  if (unit == "m3")
    return "m<sup>3</sup>";
  return unit;
}

// case insensitive; this may change.
// usually used to compare strings in FE with those in JSON.
function strEq(str1, str2) {
  return !str1.localeCompare(str2, undefined, { sensitivity: 'accent' });
}

export {
  formatNumber,
  formatPrecise,
  formatEnergy,
  formatEnergyRange,
  unformatEnergy,
  formatUnit,
  strEq
};
