import { getData } from "./data-loader.js";

const studiesData = (await getData()).studies; // from data/studies.csv

function getStudyCitation(author, year) {
  if (!(author in studiesData) || !(year in studiesData[author])) {
    console.log("Helpers: study for (" + author + ", " + year + ") not found.");
    return "";
  }
  return studiesData[author][year];
}

export {
  getStudyCitation
};
