/**
 * Places the astrology tools offer in their place picker, with the
 * coordinates and time zone a panchang or kundli is computed for.
 *
 * Kept in the code rather than looked up from a geocoding service, so a
 * customer's birth place never leaves our servers except in the request to
 * the astrology provider itself. Anyone born elsewhere can enter coordinates
 * by hand.
 *
 * Coordinates are city centres to two decimals (about 1 km), which is far
 * finer than sunrise times or a birth chart can tell apart.
 */
export interface Place {
  slug: string;
  name: string;
  nameHi: string;
  /** State for India, country elsewhere. */
  region: string;
  country: string;
  lat: number;
  lng: number;
  tz: string;
}

const IN = 'India';
const IST = 'Asia/Kolkata';

/** [slug, name, nameHi, state, lat, lng] */
const INDIA: [string, string, string, string, number, number][] = [
  ['varanasi', 'Varanasi', 'वाराणसी', 'Uttar Pradesh', 25.32, 82.97],
  ['new-delhi', 'New Delhi', 'नई दिल्ली', 'Delhi', 28.61, 77.21],
  ['mumbai', 'Mumbai', 'मुंबई', 'Maharashtra', 19.08, 72.88],
  ['kolkata', 'Kolkata', 'कोलकाता', 'West Bengal', 22.57, 88.36],
  ['chennai', 'Chennai', 'चेन्नई', 'Tamil Nadu', 13.08, 80.27],
  ['bengaluru', 'Bengaluru', 'बेंगलुरु', 'Karnataka', 12.97, 77.59],
  ['hyderabad', 'Hyderabad', 'हैदराबाद', 'Telangana', 17.39, 78.49],
  ['ahmedabad', 'Ahmedabad', 'अहमदाबाद', 'Gujarat', 23.02, 72.57],
  ['pune', 'Pune', 'पुणे', 'Maharashtra', 18.52, 73.86],
  ['jaipur', 'Jaipur', 'जयपुर', 'Rajasthan', 26.91, 75.79],
  ['lucknow', 'Lucknow', 'लखनऊ', 'Uttar Pradesh', 26.85, 80.95],
  ['kanpur', 'Kanpur', 'कानपुर', 'Uttar Pradesh', 26.45, 80.33],
  ['nagpur', 'Nagpur', 'नागपुर', 'Maharashtra', 21.15, 79.09],
  ['indore', 'Indore', 'इंदौर', 'Madhya Pradesh', 22.72, 75.86],
  ['bhopal', 'Bhopal', 'भोपाल', 'Madhya Pradesh', 23.26, 77.41],
  ['ujjain', 'Ujjain', 'उज्जैन', 'Madhya Pradesh', 23.18, 75.78],
  ['patna', 'Patna', 'पटना', 'Bihar', 25.59, 85.14],
  ['gaya', 'Gaya', 'गया', 'Bihar', 24.79, 85.0],
  ['ranchi', 'Ranchi', 'रांची', 'Jharkhand', 23.34, 85.31],
  ['deoghar', 'Deoghar', 'देवघर', 'Jharkhand', 24.48, 86.69],
  ['bhubaneswar', 'Bhubaneswar', 'भुवनेश्वर', 'Odisha', 20.3, 85.82],
  ['puri', 'Puri', 'पुरी', 'Odisha', 19.81, 85.83],
  ['guwahati', 'Guwahati', 'गुवाहाटी', 'Assam', 26.14, 91.74],
  ['haridwar', 'Haridwar', 'हरिद्वार', 'Uttarakhand', 29.95, 78.16],
  ['rishikesh', 'Rishikesh', 'ऋषिकेश', 'Uttarakhand', 30.09, 78.27],
  ['dehradun', 'Dehradun', 'देहरादून', 'Uttarakhand', 30.32, 78.03],
  ['kedarnath', 'Kedarnath', 'केदारनाथ', 'Uttarakhand', 30.73, 79.07],
  ['badrinath', 'Badrinath', 'बद्रीनाथ', 'Uttarakhand', 30.74, 79.49],
  ['prayagraj', 'Prayagraj', 'प्रयागराज', 'Uttar Pradesh', 25.44, 81.85],
  ['ayodhya', 'Ayodhya', 'अयोध्या', 'Uttar Pradesh', 26.8, 82.2],
  ['mathura', 'Mathura', 'मथुरा', 'Uttar Pradesh', 27.49, 77.67],
  ['vrindavan', 'Vrindavan', 'वृंदावन', 'Uttar Pradesh', 27.58, 77.7],
  ['agra', 'Agra', 'आगरा', 'Uttar Pradesh', 27.18, 78.01],
  ['gorakhpur', 'Gorakhpur', 'गोरखपुर', 'Uttar Pradesh', 26.76, 83.37],
  ['meerut', 'Meerut', 'मेरठ', 'Uttar Pradesh', 28.98, 77.71],
  ['ghaziabad', 'Ghaziabad', 'गाज़ियाबाद', 'Uttar Pradesh', 28.67, 77.45],
  ['noida', 'Noida', 'नोएडा', 'Uttar Pradesh', 28.54, 77.39],
  ['bareilly', 'Bareilly', 'बरेली', 'Uttar Pradesh', 28.37, 79.43],
  ['aligarh', 'Aligarh', 'अलीगढ़', 'Uttar Pradesh', 27.88, 78.08],
  ['jhansi', 'Jhansi', 'झांसी', 'Uttar Pradesh', 25.45, 78.57],
  ['gurugram', 'Gurugram', 'गुरुग्राम', 'Haryana', 28.46, 77.03],
  ['faridabad', 'Faridabad', 'फरीदाबाद', 'Haryana', 28.41, 77.32],
  ['kurukshetra', 'Kurukshetra', 'कुरुक्षेत्र', 'Haryana', 29.97, 76.88],
  ['chandigarh', 'Chandigarh', 'चंडीगढ़', 'Chandigarh', 30.73, 76.78],
  ['amritsar', 'Amritsar', 'अमृतसर', 'Punjab', 31.63, 74.87],
  ['ludhiana', 'Ludhiana', 'लुधियाना', 'Punjab', 30.9, 75.86],
  ['jalandhar', 'Jalandhar', 'जालंधर', 'Punjab', 31.33, 75.58],
  ['shimla', 'Shimla', 'शिमला', 'Himachal Pradesh', 31.1, 77.17],
  ['dharamshala', 'Dharamshala', 'धर्मशाला', 'Himachal Pradesh', 32.22, 76.32],
  ['jammu', 'Jammu', 'जम्मू', 'Jammu and Kashmir', 32.73, 74.86],
  ['katra', 'Katra', 'कटरा', 'Jammu and Kashmir', 32.99, 74.93],
  ['srinagar', 'Srinagar', 'श्रीनगर', 'Jammu and Kashmir', 34.08, 74.8],
  ['jodhpur', 'Jodhpur', 'जोधपुर', 'Rajasthan', 26.24, 73.02],
  ['udaipur', 'Udaipur', 'उदयपुर', 'Rajasthan', 24.59, 73.71],
  ['ajmer', 'Ajmer', 'अजमेर', 'Rajasthan', 26.45, 74.64],
  ['pushkar', 'Pushkar', 'पुष्कर', 'Rajasthan', 26.49, 74.55],
  ['kota', 'Kota', 'कोटा', 'Rajasthan', 25.18, 75.83],
  ['bikaner', 'Bikaner', 'बीकानेर', 'Rajasthan', 28.02, 73.31],
  ['nathdwara', 'Nathdwara', 'नाथद्वारा', 'Rajasthan', 24.94, 73.82],
  ['surat', 'Surat', 'सूरत', 'Gujarat', 21.17, 72.83],
  ['vadodara', 'Vadodara', 'वडोदरा', 'Gujarat', 22.31, 73.18],
  ['rajkot', 'Rajkot', 'राजकोट', 'Gujarat', 22.3, 70.8],
  ['dwarka', 'Dwarka', 'द्वारका', 'Gujarat', 22.24, 68.97],
  ['somnath', 'Somnath', 'सोमनाथ', 'Gujarat', 20.89, 70.4],
  ['gandhinagar', 'Gandhinagar', 'गांधीनगर', 'Gujarat', 23.22, 72.65],
  ['nashik', 'Nashik', 'नासिक', 'Maharashtra', 20.0, 73.79],
  ['aurangabad', 'Chhatrapati Sambhajinagar', 'छत्रपति संभाजीनगर', 'Maharashtra', 19.88, 75.34],
  ['shirdi', 'Shirdi', 'शिरडी', 'Maharashtra', 19.77, 74.48],
  ['pandharpur', 'Pandharpur', 'पंढरपुर', 'Maharashtra', 17.68, 75.33],
  ['kolhapur', 'Kolhapur', 'कोल्हापुर', 'Maharashtra', 16.7, 74.24],
  ['thane', 'Thane', 'ठाणे', 'Maharashtra', 19.22, 72.98],
  ['navi-mumbai', 'Navi Mumbai', 'नवी मुंबई', 'Maharashtra', 19.03, 73.03],
  ['solapur', 'Solapur', 'सोलापुर', 'Maharashtra', 17.66, 75.91],
  ['jabalpur', 'Jabalpur', 'जबलपुर', 'Madhya Pradesh', 23.18, 79.95],
  ['gwalior', 'Gwalior', 'ग्वालियर', 'Madhya Pradesh', 26.22, 78.18],
  ['omkareshwar', 'Omkareshwar', 'ओंकारेश्वर', 'Madhya Pradesh', 22.24, 76.15],
  ['chitrakoot', 'Chitrakoot', 'चित्रकूट', 'Madhya Pradesh', 25.18, 80.86],
  ['raipur', 'Raipur', 'रायपुर', 'Chhattisgarh', 21.25, 81.63],
  ['bilaspur-cg', 'Bilaspur', 'बिलासपुर', 'Chhattisgarh', 22.08, 82.15],
  ['visakhapatnam', 'Visakhapatnam', 'विशाखापत्तनम', 'Andhra Pradesh', 17.69, 83.22],
  ['vijayawada', 'Vijayawada', 'विजयवाड़ा', 'Andhra Pradesh', 16.51, 80.65],
  ['tirupati', 'Tirupati', 'तिरुपति', 'Andhra Pradesh', 13.63, 79.42],
  ['srisailam', 'Srisailam', 'श्रीशैलम', 'Andhra Pradesh', 16.07, 78.87],
  ['guntur', 'Guntur', 'गुंटूर', 'Andhra Pradesh', 16.31, 80.44],
  ['warangal', 'Warangal', 'वारंगल', 'Telangana', 17.97, 79.59],
  ['mysuru', 'Mysuru', 'मैसूरु', 'Karnataka', 12.3, 76.64],
  ['mangaluru', 'Mangaluru', 'मंगलुरु', 'Karnataka', 12.91, 74.86],
  ['udupi', 'Udupi', 'उडुपी', 'Karnataka', 13.34, 74.75],
  ['hubballi', 'Hubballi', 'हुबली', 'Karnataka', 15.36, 75.12],
  ['madurai', 'Madurai', 'मदुरै', 'Tamil Nadu', 9.93, 78.12],
  ['coimbatore', 'Coimbatore', 'कोयंबटूर', 'Tamil Nadu', 11.02, 76.96],
  ['tiruchirappalli', 'Tiruchirappalli', 'तिरुचिरापल्ली', 'Tamil Nadu', 10.79, 78.7],
  ['rameswaram', 'Rameswaram', 'रामेश्वरम', 'Tamil Nadu', 9.29, 79.31],
  ['kanchipuram', 'Kanchipuram', 'कांचीपुरम', 'Tamil Nadu', 12.83, 79.7],
  ['thanjavur', 'Thanjavur', 'तंजावुर', 'Tamil Nadu', 10.79, 79.14],
  ['salem', 'Salem', 'सेलम', 'Tamil Nadu', 11.66, 78.15],
  ['kanyakumari', 'Kanyakumari', 'कन्याकुमारी', 'Tamil Nadu', 8.09, 77.54],
  ['thiruvananthapuram', 'Thiruvananthapuram', 'तिरुवनंतपुरम', 'Kerala', 8.52, 76.94],
  ['kochi', 'Kochi', 'कोच्चि', 'Kerala', 9.93, 76.27],
  ['kozhikode', 'Kozhikode', 'कोझिकोड', 'Kerala', 11.26, 75.78],
  ['thrissur', 'Thrissur', 'त्रिशूर', 'Kerala', 10.53, 76.21],
  ['guruvayur', 'Guruvayur', 'गुरुवायूर', 'Kerala', 10.59, 76.04],
  ['panaji', 'Panaji', 'पणजी', 'Goa', 15.49, 73.83],
  ['puducherry', 'Puducherry', 'पुदुच्चेरी', 'Puducherry', 11.94, 79.81],
  ['siliguri', 'Siliguri', 'सिलीगुड़ी', 'West Bengal', 26.73, 88.4],
  ['durgapur', 'Durgapur', 'दुर्गापुर', 'West Bengal', 23.52, 87.31],
  ['howrah', 'Howrah', 'हावड़ा', 'West Bengal', 22.59, 88.26],
  ['tarapith', 'Tarapith', 'तारापीठ', 'West Bengal', 24.11, 87.8],
  ['jamshedpur', 'Jamshedpur', 'जमशेदपुर', 'Jharkhand', 22.8, 86.2],
  ['dhanbad', 'Dhanbad', 'धनबाद', 'Jharkhand', 23.8, 86.43],
  ['muzaffarpur', 'Muzaffarpur', 'मुज़फ़्फ़रपुर', 'Bihar', 26.12, 85.39],
  ['bhagalpur', 'Bhagalpur', 'भागलपुर', 'Bihar', 25.24, 86.98],
  ['darbhanga', 'Darbhanga', 'दरभंगा', 'Bihar', 26.15, 85.9],
  ['cuttack', 'Cuttack', 'कटक', 'Odisha', 20.46, 85.88],
  ['shillong', 'Shillong', 'शिलांग', 'Meghalaya', 25.58, 91.89],
  ['imphal', 'Imphal', 'इंफाल', 'Manipur', 24.82, 93.94],
  ['agartala', 'Agartala', 'अगरतला', 'Tripura', 23.83, 91.29],
  ['gangtok', 'Gangtok', 'गंगटोक', 'Sikkim', 27.33, 88.61],
  ['itanagar', 'Itanagar', 'ईटानगर', 'Arunachal Pradesh', 27.08, 93.61],
  ['kohima', 'Kohima', 'कोहिमा', 'Nagaland', 25.67, 94.11],
  ['aizawl', 'Aizawl', 'आइज़ोल', 'Mizoram', 23.73, 92.72],
  ['leh', 'Leh', 'लेह', 'Ladakh', 34.15, 77.58],
  ['port-blair', 'Sri Vijaya Puram', 'श्री विजयपुरम', 'Andaman and Nicobar Islands', 11.62, 92.73],
];

/** [slug, name, nameHi, country, lat, lng, tz] */
const WORLD: [string, string, string, string, number, number, string][] = [
  ['kathmandu', 'Kathmandu', 'काठमांडू', 'Nepal', 27.72, 85.32, 'Asia/Kathmandu'],
  ['janakpur', 'Janakpur', 'जनकपुर', 'Nepal', 26.73, 85.93, 'Asia/Kathmandu'],
  ['dhaka', 'Dhaka', 'ढाका', 'Bangladesh', 23.81, 90.41, 'Asia/Dhaka'],
  ['colombo', 'Colombo', 'कोलंबो', 'Sri Lanka', 6.93, 79.86, 'Asia/Colombo'],
  ['thimphu', 'Thimphu', 'थिंपू', 'Bhutan', 27.47, 89.64, 'Asia/Thimphu'],
  ['karachi', 'Karachi', 'कराची', 'Pakistan', 24.86, 67.01, 'Asia/Karachi'],
  ['lahore', 'Lahore', 'लाहौर', 'Pakistan', 31.55, 74.34, 'Asia/Karachi'],
  ['dubai', 'Dubai', 'दुबई', 'United Arab Emirates', 25.2, 55.27, 'Asia/Dubai'],
  ['abu-dhabi', 'Abu Dhabi', 'अबू धाबी', 'United Arab Emirates', 24.45, 54.38, 'Asia/Dubai'],
  ['doha', 'Doha', 'दोहा', 'Qatar', 25.29, 51.53, 'Asia/Qatar'],
  ['muscat', 'Muscat', 'मस्कट', 'Oman', 23.59, 58.41, 'Asia/Muscat'],
  ['riyadh', 'Riyadh', 'रियाद', 'Saudi Arabia', 24.71, 46.68, 'Asia/Riyadh'],
  ['kuwait-city', 'Kuwait City', 'कुवैत सिटी', 'Kuwait', 29.38, 47.99, 'Asia/Kuwait'],
  ['singapore', 'Singapore', 'सिंगापुर', 'Singapore', 1.35, 103.82, 'Asia/Singapore'],
  ['kuala-lumpur', 'Kuala Lumpur', 'क्वालालंपुर', 'Malaysia', 3.14, 101.69, 'Asia/Kuala_Lumpur'],
  ['bangkok', 'Bangkok', 'बैंकॉक', 'Thailand', 13.76, 100.5, 'Asia/Bangkok'],
  ['hong-kong', 'Hong Kong', 'हांगकांग', 'Hong Kong', 22.32, 114.17, 'Asia/Hong_Kong'],
  ['tokyo', 'Tokyo', 'टोक्यो', 'Japan', 35.68, 139.69, 'Asia/Tokyo'],
  ['bali', 'Denpasar (Bali)', 'देनपसार (बाली)', 'Indonesia', -8.65, 115.22, 'Asia/Makassar'],
  ['sydney', 'Sydney', 'सिडनी', 'Australia', -33.87, 151.21, 'Australia/Sydney'],
  ['melbourne', 'Melbourne', 'मेलबर्न', 'Australia', -37.81, 144.96, 'Australia/Melbourne'],
  ['perth', 'Perth', 'पर्थ', 'Australia', -31.95, 115.86, 'Australia/Perth'],
  ['auckland', 'Auckland', 'ऑकलैंड', 'New Zealand', -36.85, 174.76, 'Pacific/Auckland'],
  ['suva', 'Suva', 'सुवा', 'Fiji', -18.14, 178.44, 'Pacific/Fiji'],
  ['port-louis', 'Port Louis', 'पोर्ट लुई', 'Mauritius', -20.16, 57.5, 'Indian/Mauritius'],
  ['nairobi', 'Nairobi', 'नैरोबी', 'Kenya', -1.29, 36.82, 'Africa/Nairobi'],
  ['durban', 'Durban', 'डरबन', 'South Africa', -29.86, 31.02, 'Africa/Johannesburg'],
  ['johannesburg', 'Johannesburg', 'जोहान्सबर्ग', 'South Africa', -26.2, 28.05, 'Africa/Johannesburg'],
  ['london', 'London', 'लंदन', 'United Kingdom', 51.51, -0.13, 'Europe/London'],
  ['leicester', 'Leicester', 'लेस्टर', 'United Kingdom', 52.64, -1.13, 'Europe/London'],
  ['birmingham', 'Birmingham', 'बर्मिंघम', 'United Kingdom', 52.49, -1.89, 'Europe/London'],
  ['amsterdam', 'Amsterdam', 'एम्स्टर्डम', 'Netherlands', 52.37, 4.9, 'Europe/Amsterdam'],
  ['frankfurt', 'Frankfurt', 'फ्रैंकफर्ट', 'Germany', 50.11, 8.68, 'Europe/Berlin'],
  ['paris', 'Paris', 'पेरिस', 'France', 48.86, 2.35, 'Europe/Paris'],
  ['new-york', 'New York', 'न्यूयॉर्क', 'United States', 40.71, -74.01, 'America/New_York'],
  ['edison', 'Edison, NJ', 'एडिसन', 'United States', 40.52, -74.41, 'America/New_York'],
  ['washington-dc', 'Washington, D.C.', 'वॉशिंगटन डी.सी.', 'United States', 38.91, -77.04, 'America/New_York'],
  ['atlanta', 'Atlanta', 'अटलांटा', 'United States', 33.75, -84.39, 'America/New_York'],
  ['chicago', 'Chicago', 'शिकागो', 'United States', 41.88, -87.63, 'America/Chicago'],
  ['houston', 'Houston', 'ह्यूस्टन', 'United States', 29.76, -95.37, 'America/Chicago'],
  ['dallas', 'Dallas', 'डलास', 'United States', 32.78, -96.8, 'America/Chicago'],
  ['san-francisco', 'San Francisco', 'सैन फ्रांसिस्को', 'United States', 37.77, -122.42, 'America/Los_Angeles'],
  ['san-jose', 'San Jose', 'सैन होज़े', 'United States', 37.34, -121.89, 'America/Los_Angeles'],
  ['los-angeles', 'Los Angeles', 'लॉस एंजेलिस', 'United States', 34.05, -118.24, 'America/Los_Angeles'],
  ['seattle', 'Seattle', 'सिएटल', 'United States', 47.61, -122.33, 'America/Los_Angeles'],
  ['toronto', 'Toronto', 'टोरंटो', 'Canada', 43.65, -79.38, 'America/Toronto'],
  ['brampton', 'Brampton', 'ब्रैम्पटन', 'Canada', 43.73, -79.76, 'America/Toronto'],
  ['vancouver', 'Vancouver', 'वैंकूवर', 'Canada', 49.28, -123.12, 'America/Vancouver'],
  ['calgary', 'Calgary', 'कैलगरी', 'Canada', 51.05, -114.07, 'America/Edmonton'],
  ['port-of-spain', 'Port of Spain', 'पोर्ट ऑफ़ स्पेन', 'Trinidad and Tobago', 10.66, -61.51, 'America/Port_of_Spain'],
  ['georgetown', 'Georgetown', 'जॉर्जटाउन', 'Guyana', 6.8, -58.16, 'America/Guyana'],
  ['paramaribo', 'Paramaribo', 'पारामारिबो', 'Suriname', 5.85, -55.2, 'America/Paramaribo'],
];

export const PLACES: Place[] = [
  ...INDIA.map(([slug, name, nameHi, region, lat, lng]) => ({
    slug,
    name,
    nameHi,
    region,
    country: IN,
    lat,
    lng,
    tz: IST,
  })),
  ...WORLD.map(([slug, name, nameHi, country, lat, lng, tz]) => ({
    slug,
    name,
    nameHi,
    region: country,
    country,
    lat,
    lng,
    tz,
  })),
];

/** Where the panchang opens when the reader hasn't picked a place. */
export const DEFAULT_PLACE_SLUG = 'varanasi';

const bySlug = new Map(PLACES.map((p) => [p.slug, p]));

export function findPlace(slug: string | null | undefined): Place | undefined {
  return slug ? bySlug.get(slug) : undefined;
}

export function defaultPlace(): Place {
  return bySlug.get(DEFAULT_PLACE_SLUG) as Place;
}

/** Case-insensitive prefix-then-substring match on English and Hindi names. */
export function searchPlaces(query: string, limit = 8): Place[] {
  const q = query.trim().toLowerCase();
  if (!q) return PLACES.slice(0, limit);
  const starts: Place[] = [];
  const contains: Place[] = [];
  for (const p of PLACES) {
    const hay = [p.name.toLowerCase(), p.nameHi, p.region.toLowerCase()];
    if (hay.some((h) => h.startsWith(q))) starts.push(p);
    else if (hay.some((h) => h.includes(q))) contains.push(p);
  }
  return [...starts, ...contains].slice(0, limit);
}

export function placeLabel(p: Place, lang: 'en' | 'hi' = 'en'): string {
  return `${lang === 'hi' ? p.nameHi : p.name}, ${p.region}`;
}

/** Lower-case ASCII without accents or extra spaces, as typed into a search box. */
export function placeSearchKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * One result of the place search (`GET /astrology/places`): a GeoNames place,
 * or one of the built-in cities above when the full list isn't loaded.
 */
export interface PlaceMatch {
  /** "gn:<GeoNames id>" or the built-in city's slug. */
  id: string;
  /** Set only for built-in cities, which the panchang can link to by slug. */
  slug?: string;
  name: string;
  nameHi: string;
  district: string;
  state: string;
  country: string;
  countryCode: string;
  lat: number;
  lng: number;
  tz: string;
}

export function placeMatchFromListed(p: Place): PlaceMatch {
  const india = p.country === IN;
  return {
    id: p.slug,
    slug: p.slug,
    name: p.name,
    nameHi: p.nameHi,
    district: '',
    state: india ? p.region : '',
    country: p.country,
    countryCode: india ? 'IN' : '',
    lat: p.lat,
    lng: p.lng,
    tz: p.tz,
  };
}

/** "Sakaldiha, Chandauli, Uttar Pradesh" in India; "Leicester, England, United Kingdom" elsewhere. */
export function placeMatchLabel(p: PlaceMatch, lang: string = 'en'): string {
  const name = lang === 'hi' && p.nameHi ? p.nameHi : p.name;
  const parts = [name];
  if (p.district && p.district !== p.name) parts.push(p.district);
  if (p.state && p.state !== p.name) parts.push(p.state);
  if (p.countryCode !== 'IN' && p.country) parts.push(p.country);
  return parts.join(', ');
}
