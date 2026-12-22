/**
 * @typedef {'Africa' | 'Antarctica' | 'Asia' | 'Europe' | 'Middle America' | 'North America' | 'Oceania' | 'South America'} Continent
 */

/**
 * @typedef {'red' | 'blue' | 'light_blue' | 'green' | 'yellow' | 'white' | 'black' | 'orange' | 'purple' | 'brown' | 'pink' | 'grey'} FlagColor
 */

/**
 * @typedef {Object} Flag
 * @property {string} id
 * @property {string} stateName
 * @property {Continent} continent
 * @property {FlagColor[]} colors
 * @property {boolean} has_star
 * @property {boolean} has_stripes
 * @property {boolean} has_sea
 * @property {boolean} has_cross
 * @property {boolean} has_crescent
 * @property {boolean} has_animal
 * @property {string} image
 * @property {string} [visualMarker] Footnote on the flag (e.g. * when the design matches another territory).
 */

/**
 * @typedef {Object} ColorChallenge
 * @property {'color'} type
 * @property {FlagColor} color
 */

/**
 * @typedef {Object} TraitChallenge
 * @property {'has_cross' | 'has_crescent' | 'has_animal' | 'has_star' | 'has_stripes' | 'has_sea'} type
 */

/**
 * @typedef {Object} ContinentChallenge
 * @property {'continent'} type
 * @property {Continent} continent
 */

/** @typedef {ColorChallenge | TraitChallenge | ContinentChallenge} Challenge */

export {};