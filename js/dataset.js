/**
 * CityMETER · Land for Sale — what belongs to this dataset. The rest of js/ is the code of the demo kind (a register of
 * listings by district, carried from CityMETER · Shophouse for Sale) and reads its words from here.
 */

/**
 * Identity and vocabulary. `key` is the dataset's name in the address (`d=`), a proposal until the dataset registry
 * declares it. The words name what a row is — a plot offered for sale on a listing site, never a vacant plot nor a deed —
 * and what an amount is: the amount a seller asks, never a contract, a transaction or a valuation. `price…` is the whole
 * amount of an offer; `perUnit…` and `unitPrice…` the amount divided by its square wah (ตารางวา, 4 sq m), the measure every
 * area and offer is compared by.
 */
export const DATASET = Object.freeze({
  key: "landSale",
  nameEn: "Land for Sale",
  nameTh: "ที่ดินประกาศขาย",
  offer: "sale",
  registryId: "research.TH.land_for_sale",
  repository: "https://github.com/montri-th/landsale",
  nounTh: "ประกาศขายที่ดิน",
  nounEn: "land listing",
  nounEnPlural: "land listings",
  priceTh: "ราคาที่ขอ",
  priceEn: "asking price",
  priceShortTh: "ราคา",
  priceShortEn: "Price",
  priceUnitTh: "บาท",
  priceUnitEn: "THB",
  perUnitTh: "บาท/ตร.ว.",
  perUnitEn: "THB per sq wah",
  unitPriceTh: "ราคาที่ขอต่อตารางวา",
  unitPriceEn: "asking price per square wah",
  medianTh: "ค่ากลางราคาที่ขอต่อตารางวา",
  medianEn: "median asking price per square wah",
  questionTh: "ที่ดินประกาศขายแต่ละอำเภอ ขอราคาเท่าไรต่อตารางวา",
  questionEn: "What do land listings ask per square wah, district by district?",
});

/**
 * The area context the overview and a district read from CityMETER · Administrative Area (js/trend-view.js): people in
 * the civil register, by month. Context for the area — never a number of buyers.
 */
export const CONTEXT = Object.freeze({"kind": "pack", "measure": "population", "th": "คนในทะเบียนราษฎร", "en": "People in the civil register", "sourceTh": "ทะเบียนราษฎร (CityMETER production)", "sourceEn": "civil register (CityMETER production)", "path": "../administrativearea/data/trend/population-pack/<CODE>.json"});
