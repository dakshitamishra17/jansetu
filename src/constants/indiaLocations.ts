export interface IndiaLocationEntry {
  name: string;
  code: string;
  kind: 'state' | 'ut';
  color: string;
  cities: readonly string[];
}

export const INDIA_LOCATIONS: readonly IndiaLocationEntry[] = [
  // 28 States
  {
    name: 'Andhra Pradesh',
    code: 'AP',
    kind: 'state',
    color: '#1F4E3D',
    cities: ['Visakhapatnam', 'Vijayawada', 'Guntur', 'Nellore', 'Kurnool', 'Tirupati', 'Rajahmundry', 'Kakinada'],
  },
  {
    name: 'Arunachal Pradesh',
    code: 'AR',
    kind: 'state',
    color: '#2D5F4C',
    cities: ['Itanagar', 'Naharlagun', 'Pasighat', 'Tawang', 'Ziro', 'Bomdila', 'Tezu'],
  },
  {
    name: 'Assam',
    code: 'AS',
    kind: 'state',
    color: '#9A4A2E',
    cities: ['Guwahati', 'Silchar', 'Dibrugarh', 'Jorhat', 'Nagaon', 'Tinsukia', 'Tezpur'],
  },
  {
    name: 'Bihar',
    code: 'BR',
    kind: 'state',
    color: '#2B5B6C',
    cities: ['Patna', 'Gaya', 'Bhagalpur', 'Muzaffarpur', 'Purnia', 'Darbhanga', 'Bihar Sharif', 'Arrah'],
  },
  {
    name: 'Chhattisgarh',
    code: 'CG',
    kind: 'state',
    color: '#4D5E2A',
    cities: ['Raipur', 'Bhilai', 'Bilaspur', 'Korba', 'Durg', 'Rajnandgaon', 'Jagdalpur', 'Raigarh'],
  },
  {
    name: 'Goa',
    code: 'GA',
    kind: 'state',
    color: '#6D4C3D',
    cities: ['Panaji', 'Margao', 'Vasco da Gama', 'Mapusa', 'Ponda', 'Bicholim', 'Curchorem'],
  },
  {
    name: 'Gujarat',
    code: 'GJ',
    kind: 'state',
    color: '#8A5A2B',
    cities: ['Ahmedabad', 'Surat', 'Vadodara', 'Rajkot', 'Bhavnagar', 'Jamnagar', 'Junagadh', 'Gandhinagar'],
  },
  {
    name: 'Haryana',
    code: 'HR',
    kind: 'state',
    color: '#1F4E3D',
    cities: ['Gurugram', 'Faridabad', 'Panipat', 'Ambala', 'Karnal', 'Hisar', 'Rohtak', 'Sonipat'],
  },
  {
    name: 'Himachal Pradesh',
    code: 'HP',
    kind: 'state',
    color: '#2B5B6C',
    cities: ['Shimla', 'Dharamshala', 'Solan', 'Mandi', 'Kullu', 'Hamirpur', 'Una', 'Bilaspur'],
  },
  {
    name: 'Jharkhand',
    code: 'JH',
    kind: 'state',
    color: '#4D5E2A',
    cities: ['Ranchi', 'Jamshedpur', 'Dhanbad', 'Bokaro Steel City', 'Deoghar', 'Hazaribagh', 'Giridih'],
  },
  {
    name: 'Karnataka',
    code: 'KA',
    kind: 'state',
    color: '#9A4A2E',
    cities: ['Bengaluru', 'Mysuru', 'Hubballi-Dharwad', 'Mangaluru', 'Belagavi', 'Kalaburagi', 'Shivamogga', 'Tumakuru'],
  },
  {
    name: 'Kerala',
    code: 'KL',
    kind: 'state',
    color: '#2D5F4C',
    cities: ['Thiruvananthapuram', 'Kochi', 'Kozhikode', 'Thrissur', 'Kollam', 'Kannur', 'Alappuzha', 'Palakkad'],
  },
  {
    name: 'Madhya Pradesh',
    code: 'MP',
    kind: 'state',
    color: '#1F4E3D',
    cities: ['Bhopal', 'Indore', 'Jabalpur', 'Gwalior', 'Ujjain', 'Sagar', 'Rewa', 'Satna'],
  },
  {
    name: 'Maharashtra',
    code: 'MH',
    kind: 'state',
    color: '#8A5A2B',
    cities: ['Mumbai', 'Pune', 'Nagpur', 'Nashik', 'Thane', 'Chhatrapati Sambhajinagar', 'Solapur', 'Kolhapur'],
  },
  {
    name: 'Manipur',
    code: 'MN',
    kind: 'state',
    color: '#2B5B6C',
    cities: ['Imphal', 'Thoubal', 'Bishnupur', 'Churachandpur', 'Kakching', 'Ukhrul'],
  },
  {
    name: 'Meghalaya',
    code: 'ML',
    kind: 'state',
    color: '#4D5E2A',
    cities: ['Shillong', 'Tura', 'Jowai', 'Nongstoin', 'Williamnagar', 'Nongpoh'],
  },
  {
    name: 'Mizoram',
    code: 'MZ',
    kind: 'state',
    color: '#6D4C3D',
    cities: ['Aizawl', 'Lunglei', 'Champhai', 'Serchhip', 'Kolasib', 'Saiha'],
  },
  {
    name: 'Nagaland',
    code: 'NL',
    kind: 'state',
    color: '#9A4A2E',
    cities: ['Kohima', 'Dimapur', 'Mokokchung', 'Tuensang', 'Wokha', 'Zunheboto'],
  },
  {
    name: 'Odisha',
    code: 'OD',
    kind: 'state',
    color: '#2D5F4C',
    cities: ['Bhubaneswar', 'Cuttack', 'Rourkela', 'Berhampur', 'Sambalpur', 'Puri', 'Balasore'],
  },
  {
    name: 'Punjab',
    code: 'PB',
    kind: 'state',
    color: '#8A5A2B',
    cities: ['Ludhiana', 'Amritsar', 'Jalandhar', 'Patiala', 'Bathinda', 'Mohali', 'Hoshiarpur', 'Pathankot'],
  },
  {
    name: 'Rajasthan',
    code: 'RJ',
    kind: 'state',
    color: '#9A4A2E',
    cities: ['Jaipur', 'Jodhpur', 'Kota', 'Udaipur', 'Bikaner', 'Ajmer', 'Bhilwara', 'Alwar'],
  },
  {
    name: 'Sikkim',
    code: 'SK',
    kind: 'state',
    color: '#2B5B6C',
    cities: ['Gangtok', 'Namchi', 'Gyalshing', 'Mangan', 'Rangpo', 'Singtam'],
  },
  {
    name: 'Tamil Nadu',
    code: 'TN',
    kind: 'state',
    color: '#1F4E3D',
    cities: ['Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem', 'Tirunelveli', 'Erode', 'Vellore'],
  },
  {
    name: 'Telangana',
    code: 'TS',
    kind: 'state',
    color: '#4D5E2A',
    cities: ['Hyderabad', 'Warangal', 'Nizamabad', 'Karimnagar', 'Khammam', 'Ramagundam', 'Mahbubnagar'],
  },
  {
    name: 'Tripura',
    code: 'TR',
    kind: 'state',
    color: '#6D4C3D',
    cities: ['Agartala', 'Udaipur', 'Dharmanagar', 'Kailashahar', 'Belonia', 'Khowai'],
  },
  {
    name: 'Uttar Pradesh',
    code: 'UP',
    kind: 'state',
    color: '#2D5F4C',
    cities: ['Lucknow', 'Kanpur', 'Varanasi', 'Agra', 'Prayagraj', 'Noida', 'Ghaziabad', 'Meerut', 'Gorakhpur'],
  },
  {
    name: 'Uttarakhand',
    code: 'UK',
    kind: 'state',
    color: '#2B5B6C',
    cities: ['Dehradun', 'Haridwar', 'Roorkee', 'Haldwani', 'Rudrapur', 'Rishikesh', 'Nainital'],
  },
  {
    name: 'West Bengal',
    code: 'WB',
    kind: 'state',
    color: '#8A5A2B',
    cities: ['Kolkata', 'Howrah', 'Siliguri', 'Durgapur', 'Asansol', 'Kharagpur', 'Darjeeling', 'Bardhaman'],
  },

  // 8 Union Territories
  {
    name: 'Andaman and Nicobar Islands',
    code: 'AN',
    kind: 'ut',
    color: '#2B5B6C',
    cities: ['Sri Vijaya Puram', 'Bambooflat', 'Prothrapur', 'Garacharma', 'Rangat', 'Diglipur'],
  },
  {
    name: 'Chandigarh',
    code: 'CH',
    kind: 'ut',
    color: '#1F4E3D',
    cities: ['Chandigarh', 'Manimajra', 'Daria', 'Burail', 'Dhanas', 'Maloya'],
  },
  {
    name: 'Dadra and Nagar Haveli and Daman and Diu',
    code: 'DN',
    kind: 'ut',
    color: '#6D4C3D',
    cities: ['Daman', 'Diu', 'Silvassa', 'Amli', 'Naroli', 'Varkund'],
  },
  {
    name: 'Delhi',
    code: 'DL',
    kind: 'ut',
    color: '#9A4A2E',
    cities: ['New Delhi', 'North Delhi', 'South Delhi', 'East Delhi', 'West Delhi', 'Dwarka', 'Rohini', 'Karol Bagh'],
  },
  {
    name: 'Jammu and Kashmir',
    code: 'JK',
    kind: 'ut',
    color: '#2D5F4C',
    cities: ['Srinagar', 'Jammu', 'Anantnag', 'Baramulla', 'Udhampur', 'Kathua', 'Sopore'],
  },
  {
    name: 'Ladakh',
    code: 'LA',
    kind: 'ut',
    color: '#4D5E2A',
    cities: ['Leh', 'Kargil', 'Diskit', 'Padum', 'Nyoma', 'Drass'],
  },
  {
    name: 'Lakshadweep',
    code: 'LD',
    kind: 'ut',
    color: '#2B5B6C',
    cities: ['Kavaratti', 'Agatti', 'Amini', 'Andrott', 'Minicoy', 'Kalpeni'],
  },
  {
    name: 'Puducherry',
    code: 'PY',
    kind: 'ut',
    color: '#8A5A2B',
    cities: ['Puducherry', 'Karaikal', 'Yanam', 'Mahe', 'Oulgaret', 'Villianur'],
  },
] as const;

export function findIndianState(name: string | null | undefined): IndiaLocationEntry | undefined {
  if (!name || typeof name !== 'string') return undefined;
  const trimmed = name.trim().toLowerCase();
  if (!trimmed) return undefined;
  return INDIA_LOCATIONS.find((loc) => loc.name.toLowerCase() === trimmed);
}

export function isValidIndianState(name: string | null | undefined): boolean {
  return Boolean(findIndianState(name));
}
